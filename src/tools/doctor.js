/**
 * Doctor tool — health diagnostic for nammy-cli setup.
 * Checks Node, npm, config, API keys, MCP servers, plugins.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';

export async function doctor() {
  const checks = [];
  let allOk = true;

  // Node.js
  const nodeVer = process.version;
  checks.push({ name: 'Node.js', status: 'ok', detail: nodeVer });

  // npm
  try {
    const npmVer = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim();
    checks.push({ name: 'npm', status: 'ok', detail: npmVer });
  } catch {
    checks.push({ name: 'npm', status: 'error', detail: 'not found' });
    allOk = false;
  }

  // Config
  const configPath = join(homedir(), '.nammy-cli', 'config.json');
  if (existsSync(configPath)) {
    checks.push({ name: 'Config', status: 'ok', detail: 'configured' });
  } else {
    checks.push({ name: 'Config', status: 'warning', detail: 'not configured' });
    allOk = false;
  }

  // API keys
  const providers = ['NVIDIA_API_KEY', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'GITHUB_TOKEN'];
  for (const key of providers) {
    if (process.env[key]) {
      checks.push({ name: key, status: 'ok', detail: 'set' });
    } else {
      checks.push({ name: key, status: 'warning', detail: 'not set' });
    }
  }

  // MCP servers
  const mcpPath = join(homedir(), '.nammy-cli', 'mcp.json');
  if (existsSync(mcpPath)) {
    try {
      const mcp = JSON.parse(readFileSync(mcpPath, 'utf8'));
      const count = Object.keys(mcp.mcpServers || {}).length;
      checks.push({ name: 'MCP Servers', status: count > 0 ? 'ok' : 'warning', detail: `${count} configured` });
    } catch {
      checks.push({ name: 'MCP Servers', status: 'error', detail: 'invalid config' });
      allOk = false;
    }
  } else {
    checks.push({ name: 'MCP Servers', status: 'warning', detail: 'none configured' });
  }

  // Platform
  checks.push({ name: 'Platform', status: 'ok', detail: process.platform });

  console.log('nammy-cli Doctor — System Diagnostics');
  console.log('=====================================');
  for (const check of checks) {
    const icon = check.status === 'ok' ? '✅' : check.status === 'warning' ? '⚠️' : '❌';
    console.log(`  ${icon} ${check.name}: ${check.detail}`);
  }
  console.log('');
  console.log(allOk ? '✅ All checks passed!' : '⚠️ Some issues detected. Run nammy config set to fix.');
  process.exitCode = allOk ? 0 : 1;
  return {
    content: `Doctor check: ${allOk ? 'all passed' : 'some issues detected'}`,
    allOk,
    checks,
  };
}
