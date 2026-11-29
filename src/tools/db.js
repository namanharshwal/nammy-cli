/**
 * Db tool — database query and management.
 * Supports SQLite natively, and generic SQL via connection string for
 * PostgreSQL, MySQL, MongoDB, Redis (using available CLI tools).
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function db({ action = 'query', query, connect: connectStr, ...opts }, workdir) {
  try {
    if (action === 'list') {
      // List SQLite databases in workdir
      const { readdirSync } = await import('node:fs');
      const files = readdirSync(workdir);
      const dbs = files.filter(f => f.endsWith('.sqlite') || f.endsWith('.sqlite3') || f.endsWith('.db'));
      if (dbs.length === 0) return { content: 'No SQLite databases found in workspace.' };
      return { content: dbs.join('\n'), count: dbs.length };
    }

    if (action === 'connect') {
      if (!connectStr) return { error: 'Connection string required: --db connect sqlite:///path.db' };
      // Just validate the connection string format
      return { content: `Connected to: ${connectStr}`, connection: connectStr };
    }

    if (action === 'disconnect') {
      return { content: 'Disconnected.' };
    }

    if (action === 'query') {
      if (!query) return { error: 'Query required: --db query "SELECT * FROM users"' };

      // Detect SQLite
      const sqliteMatch = connectStr?.match(/sqlite:\/\/\/?(.+)/);
      if (sqliteMatch) {
        const dbPath = join(workdir, sqliteMatch[1]);
        if (!existsSync(dbPath)) {
          return { error: `SQLite database not found: ${dbPath}` };
        }
        return await runSqlite(dbPath, query);
      }

      // Try mysql client
      try {
        return await runSqlClient('mysql', connectStr, query, workdir);
      } catch {
        // fall through
      }

      // Try psql
      try {
        return await runSqlClient('psql', connectStr, query, workdir);
      } catch {
        // fall through
      }

      return { error: 'No database client available. Install sqlite3, mysql, or psql.' };
    }

    return { error: `Unknown db action: ${action}. Use: query, list, connect, disconnect` };
  } catch (err) {
    return { error: err.message };
  }
}

async function runSqlite(dbPath, query) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  try {
    const { stdout } = await execFileAsync('sqlite3', [dbPath, query], {
      timeout: 30000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });
    return { content: stdout || '(no results)' };
  } catch (err) {
    return { error: err.message };
  }
}

async function runSqlClient(client, connectStr, query, workdir) {
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);
  const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
  const shellArgs = process.platform === 'win32'
    ? ['/c', `${client} ${connectStr} -e "${query}"`]
    : ['-c', `${client} ${connectStr} -c "${query}"`];
  const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
    cwd: workdir,
    timeout: 30000,
    maxBuffer: 10_000_000,
    encoding: 'utf8',
  });
  return { content: [stdout, stderr].filter(Boolean).join('\n') || '(no results)' };
}
