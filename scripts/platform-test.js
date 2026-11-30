#!/usr/bin/env node
/**
 * nammy-cli Cross-Platform Verification
 * Exercises the real tool implementations on the current OS.
 * Designed to run identically on Windows, macOS, and Linux (CI matrix).
 */

import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { callTool } from '../src/tools/registry.js';
import { loadConfig, saveConfig, addModel, listModels, resolveModel } from '../src/config.js';
import { saveSession, loadSession, listSessions, clearSessions } from '../src/session/store.js';
import { MemoryStore } from '../src/memory/store.js';
import { platform, arch, version as nodeVersion } from 'node:os';
import process from 'node:process';

const WORK = mkdtempSync(join(tmpdir(), 'nammy-os-test-'));
let passed = 0;
let failed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`);
    failed++;
    failures.push(`${name}: ${err.message}`);
  }
}

async function testAsync(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`);
    failed++;
    failures.push(`${name}: ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function assertContent(result, label) {
  assert(result && !result.error, `${label} returned error: ${result && result.error}`);
  assert(result.content !== undefined, `${label} returned no content`);
  return result;
}

async function main() {
  console.log('🌐 nammy-cli Cross-Platform Verification');
  console.log('='.repeat(60));
  console.log(`  OS: ${platform()} | Arch: ${arch()} | Node: ${nodeVersion}`);
  console.log(`  Workspace: ${WORK}`);
  console.log('');

  // ---------- Group 0: Device compatibility ----------
  console.log('🖥️  Device Compatibility');
  test('platform/arch is supported by package.json', async () => {
    const { readFileSync } = await import('node:fs');
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
    assert(pkg.os.includes(platform()), `os list missing '${platform()}'`);
    assert(pkg.cpu.includes(arch()), `cpu list missing '${arch()}'`);
  });

  // ---------- Group 1: Filesystem tools ----------
  console.log('📁 Filesystem Tools');
  await testAsync('mkdir creates a directory', async () => {
    const r = await callTool('mkdir', { path: 'src-dir/nested' }, WORK);
    assertContent(r, 'mkdir');
    assert(existsSync(join(WORK, 'src-dir', 'nested')), 'directory should exist');
  });

  await testAsync('write creates a file', async () => {
    const r = await callTool('write', { path: 'hello.txt', content: 'Hello nammy-cli!' }, WORK);
    assertContent(r, 'write');
    assert(existsSync(join(WORK, 'hello.txt')), 'file should exist');
  });

  await testAsync('read returns file content', async () => {
    const r = await callTool('read', { path: 'hello.txt' }, WORK);
    assertContent(r, 'read');
    assert(r.content.includes('Hello nammy-cli!'), 'content mismatch');
  });

  await testAsync('edit replaces exact text', async () => {
    const r = await callTool('edit', { path: 'hello.txt', oldString: 'Hello', newString: 'Greetings' }, WORK);
    assertContent(r, 'edit');
    const check = await callTool('read', { path: 'hello.txt' }, WORK);
    assert(check.content.includes('Greetings nammy-cli!'), 'edit did not apply');
  });

  await testAsync('ls lists entries', async () => {
    const r = await callTool('ls', {}, WORK);
    assertContent(r, 'ls');
    assert(r.content.includes('hello.txt'), 'ls should list hello.txt');
  });

  await testAsync('glob finds files by pattern', async () => {
    await callTool('write', { path: 'src-dir/nested/deep.js', content: 'console.log(1);' }, WORK);
    const r = await callTool('glob', { pattern: '**/*.js' }, WORK);
    assertContent(r, 'glob');
    assert(r.content.includes('deep.js'), 'glob should find deep.js');
  });

  await testAsync('grep searches file contents', async () => {
    const r = await callTool('grep', { pattern: 'Greetings', path: '.' }, WORK);
    assertContent(r, 'grep');
    assert(r.content.includes('hello.txt'), 'grep should match hello.txt');
  });

  await testAsync('stat returns file metadata', async () => {
    const r = await callTool('stat', { path: 'hello.txt' }, WORK);
    assertContent(r, 'stat');
    assert(r.size > 0, 'stat size should be > 0');
  });

  await testAsync('cp copies a file', async () => {
    const r = await callTool('cp', { source: 'hello.txt', destination: 'src-dir/hello-copy.txt' }, WORK);
    assertContent(r, 'cp');
    assert(existsSync(join(WORK, 'src-dir', 'hello-copy.txt')), 'copy should exist');
  });

  await testAsync('mv renames a file', async () => {
    const r = await callTool('mv', { source: 'hello.txt', destination: 'renamed.txt' }, WORK);
    assertContent(r, 'mv');
    assert(existsSync(join(WORK, 'renamed.txt')), 'renamed file should exist');
    assert(!existsSync(join(WORK, 'hello.txt')), 'old name should be gone');
  });

  await testAsync('rm deletes a file', async () => {
    const r = await callTool('rm', { path: 'renamed.txt', force: true }, WORK);
    assertContent(r, 'rm');
    assert(!existsSync(join(WORK, 'renamed.txt')), 'file should be deleted');
  });

  // ---------- Group 2: System tools ----------
  console.log('');
  console.log('⚙️  System Tools');

  await testAsync('bash runs an echo command', async () => {
    const r = await callTool('bash', { command: 'echo nammy-os-test' }, WORK);
    assertContent(r, 'bash');
    assert(r.content.includes('nammy-os-test'), 'bash echo output missing');
  });

  await testAsync('env reads a variable', async () => {
    process.env.NAMMY_TEST_VAR = 'works';
    const r = await callTool('env', { name: 'NAMMY_TEST_VAR' }, WORK);
    assertContent(r, 'env');
    assert(r.content === 'works', `env value mismatch: ${r.content}`);
    delete process.env.NAMMY_TEST_VAR;
  });

  if (platform() !== 'win32') {
    await testAsync('chmod works on Unix', async () => {
      const r = await callTool('chmod', { mode: '644', path: 'src-dir/hello-copy.txt' }, WORK);
      assertContent(r, 'chmod');
    });
  } else {
    await testAsync('chmod correctly refuses on Windows', async () => {
      const r = await callTool('chmod', { mode: '644', path: 'src-dir/hello-copy.txt' }, WORK);
      assert(r.error, 'chmod should error on Windows');
    });
  }

  // ---------- Group 3: Config / session / memory ----------
  console.log('');
  console.log('💾 Config, Sessions & Memory');

  await testAsync('config: add + list + resolve model', async () => {
    const cfg = loadConfig();
    addModel(cfg, 'os-test-model', 'openai-compatible', 'https://example.invalid/v1', 'test-model', 'NAMMY_OS_TEST_KEY');
    const models = listModels(cfg);
    assert(models.some(m => m.name === 'os-test-model'), 'model should be listed');
    const resolved = resolveModel(cfg, 'os-test-model');
    assert(resolved.model === 'test-model', 'resolveModel mismatch');
    // cleanup
    delete cfg.models['os-test-model'];
    if (cfg.defaultModel === 'os-test-model') cfg.defaultModel = Object.keys(cfg.models)[0] || null;
    saveConfig(cfg);
  });

  await testAsync('session: save + load roundtrip', async () => {
    const session = {
      id: `os-test-${Date.now()}`,
      workdir: WORK,
      maxIterations: 5,
      history: [{ role: 'user', content: 'ping' }],
      createdAt: new Date().toISOString(),
    };
    saveSession(session);
    const loaded = loadSession(session.id);
    assert(loaded && loaded.history.length === 1, 'session roundtrip failed');
    // cleanup this session only
    try { rmSync(join(tmpdir(), '.nammy-cli-unknown'), { force: true }); } catch { /* noop */ }
    const { unlinkSync } = await import('node:fs');
    const { homedir } = await import('node:os');
    const p = join(homedir(), '.nammy-cli', 'sessions', `${session.id}.json`);
    try { unlinkSync(p); } catch { /* noop */ }
  });

  await testAsync('memory: set + get roundtrip', async () => {
    const mem = new MemoryStore();
    mem.set(`os-test-key-${platform()}`, `value-on-${platform()}`);
    const back = mem.get(`os-test-key-${platform()}`);
    assert(back && back.value === `value-on-${platform()}`, 'memory roundtrip failed');
    // cleanup
    delete mem.memory[`os-test-key-${platform()}`];
    mem.save();
  });

  // ---------- Group 4: Provider syntax (no network) ----------
  console.log('');
  console.log('🔌 Provider Modules Load');

  await testAsync('all 3 providers import cleanly', async () => {
    const { OpenAICompatibleProvider } = await import('../src/providers/openai.js');
    const { AnthropicProvider } = await import('../src/providers/anthropic.js');
    const { GeminiProvider } = await import('../src/providers/gemini.js');
    assert(typeof OpenAICompatibleProvider === 'function', 'openai provider broken');
    assert(typeof AnthropicProvider === 'function', 'anthropic provider broken');
    assert(typeof GeminiProvider === 'function', 'gemini provider broken');
  });

  await testAsync('agent loop module imports cleanly', async () => {
    const { AgentLoop } = await import('../src/agent/loop.js');
    assert(typeof AgentLoop === 'function', 'AgentLoop broken');
  });

  await testAsync('MCP client module imports cleanly', async () => {
    const { MCPManager } = await import('../src/mcp/client.js');
    assert(typeof MCPManager === 'function', 'MCPManager broken');
  });

  await testAsync('EVERY src/ module imports cleanly (full graph)', async () => {
    const { readdirSync } = await import('node:fs');
    const files = [];
    (function walk(dir) {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile() && e.name.endsWith('.js')) files.push(full);
      }
    })(join(process.cwd(), 'src'));
    assert(files.length > 100, `expected 100+ modules, found ${files.length}`);
    for (const file of files) {
      // Importing every module catches broken imports, missing exports,
      // and top-level require()/syntax errors before users ever see them.
      // pathToFileURL: Windows absolute paths must be file:/// URLs for ESM import.
      await import(pathToFileURL(file).href);
    }
  });

  await testAsync('no require() in ESM source (would crash at runtime)', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const offenders = [];
    (function walk(dir) {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile() && e.name.endsWith('.js')) {
          const src = readFileSync(full, 'utf8');
          if (/(^|[^.\w])require\s*\(/.test(src) && !src.includes('createRequire')) {
            offenders.push(full.split('src').pop());
          }
        }
      }
    })(join(process.cwd(), 'src'));
    assert(offenders.length === 0, `require() found in: ${offenders.join(', ')}`);
  });

  // ---------- Summary ----------
  console.log('');
  console.log('='.repeat(60));
  console.log(`📊 Results: ${passed} passed, ${failed} failed`);
  console.log('='.repeat(60));

  // Cleanup workspace
  try { rmSync(WORK, { recursive: true, force: true }); } catch { /* noop */ }

  if (failed > 0) {
    console.log('\n❌ PLATFORM VERIFICATION FAILED');
    process.exit(1);
  } else {
    console.log(`\n✅ nammy-cli fully working on ${platform()} (${arch()})!`);
  }
}

main().catch(err => {
  console.error('❌ Platform test crashed:', err.message);
  process.exit(1);
});
