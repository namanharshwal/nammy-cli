/**
 * MCP (Model Context Protocol) client — connects nammy-cli to any MCP server
 * (stdio-based). This allows nammy-cli to connect to any software that
 * exposes an MCP server (filesystem, database, git, etc.).
 */

import { spawn } from 'node:child_process';

export class MCPClient {
  constructor(name, command, args = [], env = {}) {
    this.name = name;
    this.command = command;
    this.args = args;
    this.env = { ...process.env, ...env };
    this.process = null;
    this.connected = false;
    this.tools = [];
    this.requestId = 0;
    this.pendingRequests = new Map();
    this.buffer = '';
    this.onToolList = null;
    this.onError = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      // Handshake deadline: a wedged MCP server must not hang the agent.
      const timer = setTimeout(() => {
        try { this.process?.kill(); } catch { /* already dead */ }
        reject(new Error(`MCP server '${this.name}' timed out during handshake (15s)`));
      }, 15_000);
      const finish = (fn, val) => { clearTimeout(timer); fn(val); };
      try {
        this.process = spawn(this.command, this.args, {
          env: this.env,
          stdio: ['pipe', 'pipe', 'pipe'],
        });

        this.process.stdout.on('data', (data) => {
          this.buffer += data.toString();
          this.processBuffer();
        });

        this.process.stderr.on('data', (data) => {
          if (this.onError) this.onError(data.toString());
        });

        this.process.on('error', (err) => {
          this.connected = false;
          finish(reject, err);
        });

        this.process.on('exit', () => {
          this.connected = false;
        });

        // Send initialize handshake
        this.send('initialize', {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          clientInfo: { name: 'nammy-cli', version: '2.0.0' },
        })
          .then(() => {
            this.connected = true;
            return this.send('tools/list', {});
          })
          .then((result) => {
            this.tools = (result.tools || []).map((t) => ({
              name: `mcp__${this.name}__${t.name}`,
              description: t.description || `MCP tool ${t.name} from ${this.name}`,
              parameters: t.inputSchema || { type: 'object', properties: {} },
            }));
            if (this.onToolList) this.onToolList(this.tools);
            finish(resolve);
          })
          .catch((err) => finish(reject, err));
      } catch (err) {
        finish(reject, err);
      }
    });
  }

  processBuffer() {
    let idx;
    while ((idx = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.slice(0, idx).trim();
      this.buffer = this.buffer.slice(idx + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && this.pendingRequests.has(msg.id)) {
          const { resolve, reject } = this.pendingRequests.get(msg.id);
          this.pendingRequests.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message || 'MCP error'));
          else resolve(msg.result);
        }
      } catch {
        // ignore parse errors
      }
    }
  }

  send(method, params) {
    return new Promise((resolve, reject) => {
      if (!this.process || !this.connected) {
        reject(new Error(`MCP server ${this.name} not connected`));
        return;
      }
      const id = ++this.requestId;
      this.pendingRequests.set(id, { resolve, reject });
      const msg = JSON.stringify({ jsonrpc: '2.0', id, method, params: params || {} });
      this.process.stdin.write(msg + '\n');
    });
  }

  async callTool(toolName, args) {
    // Extract the actual MCP tool name from namespaced name
    const actualName = toolName.replace(`mcp__${this.name}__`, '');
    return this.send('tools/call', { name: actualName, arguments: args || {} });
  }

  disconnect() {
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    this.connected = false;
    this.tools = [];
  }
}

export class MCPManager {
  constructor() {
    this.clients = new Map();
    // Kill spawned MCP servers on any exit path (normal, Ctrl+C, crash) so
    // they never outlive the CLI as zombie processes.
    if (!MCPManager._exitHookInstalled) {
      MCPManager._exitHookInstalled = true;
      process.on('exit', () => {
        for (const client of (MCPManager._live?.values() || [])) {
          try { client.process?.kill(); } catch { /* best effort */ }
        }
      });
    }
    MCPManager._live = this.clients;
  }

  add(name, command, args = [], env = {}) {
    const client = new MCPClient(name, command, args, env);
    this.clients.set(name, client);
    return client;
  }

  get(name) {
    return this.clients.get(name);
  }

  remove(name) {
    const client = this.clients.get(name);
    if (client) {
      client.disconnect();
      this.clients.delete(name);
    }
  }

  list() {
    return Array.from(this.clients.entries()).map(([name, client]) => ({
      name,
      connected: client.connected,
      tools: client.tools.length,
    }));
  }

  getAllTools() {
    const tools = [];
    for (const client of this.clients.values()) {
      tools.push(...client.tools);
    }
    return tools;
  }

  async callMCPTool(namespacedName, args) {
    // Parse mcp__serverName__toolName
    const parts = namespacedName.split('__');
    if (parts.length < 3 || parts[0] !== 'mcp') {
      throw new Error(`Invalid MCP tool name: ${namespacedName}`);
    }
    const serverName = parts[1];
    const toolName = parts.slice(2).join('__');
    const client = this.clients.get(serverName);
    if (!client) throw new Error(`MCP server '${serverName}' not found`);
    if (!client.connected) await client.connect();
    return client.callTool(`mcp__${serverName}__${toolName}`, args);
  }

  disconnectAll() {
    for (const client of this.clients.values()) {
      client.disconnect();
    }
    this.clients.clear();
  }
}
