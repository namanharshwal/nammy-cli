/**
 * Ssh tool — connect to and execute commands on remote servers.
 * Uses the system ssh client. Cross-platform.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const sshConnections = new Map();

export async function ssh({ action = 'exec', host, user, port = 22, command, keyFile, ...opts }, workdir) {
  try {
    if (action === 'connect') {
      if (!host) return { error: 'Host required: --ssh connect --host example.com --user root' };
      const connId = `${user || 'root'}@${host}:${port}`;
      sshConnections.set(connId, { host, user: user || 'root', port, keyFile, connected: true });
      return { content: `SSH connection established: ${connId}`, connectionId: connId };
    }

    if (action === 'disconnect') {
      const connId = host || opts.connectionId;
      if (connId && sshConnections.has(connId)) {
        sshConnections.delete(connId);
        return { content: `Disconnected: ${connId}` };
      }
      return { error: `Connection not found: ${connId}` };
    }

    if (action === 'list') {
      if (sshConnections.size === 0) return { content: 'No active SSH connections.' };
      return {
        content: Array.from(sshConnections.entries()).map(([id, c]) => `${id} — ${c.connected ? 'connected' : 'disconnected'}`).join('\n'),
        count: sshConnections.size,
      };
    }

    if (action === 'exec') {
      if (!host) return { error: 'Host required for exec' };
      if (!command) return { error: 'Command required' };

      const sshArgs = [];
      if (keyFile) sshArgs.push('-i', keyFile);
      sshArgs.push('-p', String(port));
      sshArgs.push(`${user || 'root'}@${host}`);
      sshArgs.push(command);

      const { stdout, stderr } = await execFileAsync('ssh', sshArgs, {
        cwd: workdir,
        timeout: 60000,
        maxBuffer: 10_000_000,
        encoding: 'utf8',
      });

      return { content: [stdout, stderr].filter(Boolean).join('\n') || '(no output)' };
    }

    return { error: `Unknown ssh action: ${action}. Use: connect, exec, list, disconnect` };
  } catch (err) {
    return { error: err.message };
  }
}
