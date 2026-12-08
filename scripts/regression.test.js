import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { AgentLoop } from '../src/agent/loop.js';
import { OpenAICompatibleProvider } from '../src/providers/openai.js';
import { fetchWithRetry } from '../src/providers/base.js';
import { AnthropicProvider } from '../src/providers/anthropic.js';
import { GeminiProvider } from '../src/providers/gemini.js';
import { ActivityFeed, collapsedSummary } from '../src/ui/activity.js';
import { Spinner } from '../src/ui/index.js';
import { bash } from '../src/tools/bash.js';

const ROOT = process.cwd();
const modelInfo = {
  name: 'test-model',
  provider: 'openai-compatible',
  endpoint: 'https://models.test/v1',
  model: 'test-model',
  apiKeyEnv: 'NAMMY_TEST_KEY',
};

function chatDbStub() {
  return {
    currentConv: { id: 'test-conversation' },
    currentConvId: 'test-conversation',
    addUserMessage() {},
    addAssistantMessage() {},
    addToolCall() {},
    addErrorMessage() {},
  };
}

function sessionStub() {
  const session = AgentLoop.createSession(ROOT, 5, '');
  session.maxTokens = 1024;
  return session;
}

test('narration-only response is continued and tool names reach the system prompt', async () => {
  const calls = [];
  const notices = [];
  const provider = {
    async chat(messages) {
      calls.push(structuredClone(messages));
      if (calls.length === 1) {
        return { text: 'Let me first look at your workspace.', toolCalls: [], finishReason: 'stop' };
      }
      return { text: 'Workspace inspection completed.', toolCalls: [], finishReason: 'stop' };
    },
  };
  const loop = new AgentLoop({
    provider,
    modelInfo,
    session: sessionStub(),
    chatDb: chatDbStub(),
    onNotice: (note) => notices.push(note),
  });
  const result = await loop.run('Inspect this project');

  assert.equal(result.text, 'Workspace inspection completed.');
  assert.equal(result.iterations, 1, 'narration recovery must not consume task iterations');
  assert.equal(calls.length, 2);
  assert.match(calls[0][0].content, /- read: Read a file from the workspace/);
  assert.doesNotMatch(calls[0][0].content, /undefined: undefined/);
  assert.ok(calls[1].some((m) => m.role === 'user' && m.content.includes('announced an action')));
  assert.ok(notices.some((note) => note.includes('narrated without acting')));
});

test('an idle SSE stream falls back to a non-streaming request and completes', async (t) => {
  const oldFetch = globalThis.fetch;
  const oldIdle = process.env.NAMMY_STREAM_IDLE_MS;
  const oldKey = process.env.NAMMY_TEST_KEY;
  const requests = [];
  const notices = [];
  const stages = [];
  process.env.NAMMY_STREAM_IDLE_MS = '25';
  process.env.NAMMY_TEST_KEY = 'test-key';

  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body);
    if (body.stream) {
      const event = `data: ${JSON.stringify({
        choices: [{ delta: { content: 'Let me first look at your workspace.' } }],
      })}\n\n`;
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(event));
          // Deliberately leave the response open to reproduce the live hang.
        },
      });
      return new Response(stream, { status: 200 });
    }
    return new Response(JSON.stringify({
      model: 'test-model',
      choices: [{
        message: { content: 'Recovered through the non-streaming fallback.' },
        finish_reason: 'stop',
      }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  t.after(() => {
    globalThis.fetch = oldFetch;
    if (oldIdle == null) delete process.env.NAMMY_STREAM_IDLE_MS;
    else process.env.NAMMY_STREAM_IDLE_MS = oldIdle;
    if (oldKey == null) delete process.env.NAMMY_TEST_KEY;
    else process.env.NAMMY_TEST_KEY = oldKey;
  });

  const provider = new OpenAICompatibleProvider(modelInfo);
  const loop = new AgentLoop({
    provider,
    modelInfo,
    session: sessionStub(),
    stream: true,
    chatDb: chatDbStub(),
    onToken() {},
    onNotice: (note) => notices.push(note),
    onStage: (stage) => stages.push(stage),
  });
  const result = await loop.run('Inspect this project');

  assert.equal(result.text, 'Recovered through the non-streaming fallback.');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].stream, true);
  assert.equal(requests[1].stream, false);
  assert.ok(requests[1].messages.some((m) => m.role === 'assistant' && m.content.includes('Let me first')));
  assert.ok(notices.some((note) => note.includes('retrying without streaming')));
  assert.ok(stages.includes('connected-stream'));
  assert.ok(stages.includes('connected-response'));
  assert.ok(stages.includes('fallback'));
  assert.equal(result.iterations, 1, 'transport recovery must not consume task iterations');
});

test('header-only deadline leaves an active response body alive', async (t) => {
  const oldFetch = globalThis.fetch;
  let aborted = false;
  globalThis.fetch = async (_url, options) => {
    const stream = new ReadableStream({
      start(controller) {
        options.signal.addEventListener('abort', () => {
          aborted = true;
          controller.error(options.signal.reason);
        });
        setTimeout(() => {
          controller.enqueue(new TextEncoder().encode('complete-body'));
          controller.close();
        }, 70);
      },
    });
    return new Response(stream, { status: 200 });
  };
  t.after(() => { globalThis.fetch = oldFetch; });

  const response = await fetchWithRetry('https://models.test/stream', {}, {
    retries: 0,
    timeoutMs: 20,
    headersOnly: true,
  });
  assert.equal(await response.text(), 'complete-body');
  assert.equal(aborted, false, 'header timer must be cleared after headers arrive');
});

test('header-only deadline still rejects a missing response', async (t) => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => new Promise((_, reject) => {
    options.signal.addEventListener('abort', () => reject(options.signal.reason));
  });
  t.after(() => { globalThis.fetch = oldFetch; });
  await assert.rejects(
    fetchWithRetry('https://models.test/missing', {}, { retries: 0, timeoutMs: 20, headersOnly: true }),
    /Provider timed out after 1 attempt/,
  );
});

test('Anthropic and Gemini unwrap OpenAI-format tool definitions', async (t) => {
  const oldFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    if (url.includes('anthropic')) {
      return new Response(JSON.stringify({ content: [{ type: 'text', text: 'ok' }] }), { status: 200 });
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'ok' }] }, finishReason: 'STOP' }],
    }), { status: 200 });
  };
  t.after(() => { globalThis.fetch = oldFetch; });

  const tools = [{
    type: 'function',
    function: {
      name: 'read',
      description: 'Read a file',
      parameters: { type: 'object', properties: {} },
    },
  }];
  const messages = [{ role: 'user', content: 'hello' }];
  const anthropic = new AnthropicProvider({
    ...modelInfo,
    provider: 'anthropic',
    endpoint: 'https://api.anthropic.test/v1',
  });
  const gemini = new GeminiProvider({
    ...modelInfo,
    provider: 'gemini',
    endpoint: 'https://generativelanguage.test/v1beta',
  });
  process.env.NAMMY_TEST_KEY = 'test-key';
  await anthropic.chat(messages, tools);
  await gemini.chat(messages, tools);

  assert.equal(requests[0].body.tools[0].name, 'read');
  assert.deepEqual(requests[0].body.tools[0].input_schema, tools[0].function.parameters);
  assert.equal(requests[1].body.tools[0].functionDeclarations[0].name, 'read');
  assert.deepEqual(requests[1].body.tools[0].functionDeclarations[0].parameters, tools[0].function.parameters);
});

test('final agent result preserves streamed delivery state', async () => {
  const provider = {
    async chat(messages, tools, opts) {
      opts.onToken?.('streamed answer');
      return { text: 'streamed answer', toolCalls: [], finishReason: 'stop' };
    },
  };
  const result = await new AgentLoop({
    provider,
    modelInfo,
    session: sessionStub(),
    stream: true,
    chatDb: chatDbStub(),
    onToken() {},
  }).run('Answer once');
  assert.equal(result.text, 'streamed answer');
  assert.equal(result.streamed, true, 'chat must not render a streamed answer twice');
});

test('SolidWorks helpers use strict body checks and backup-preserving saves', () => {
  const source = readFileSync(join(ROOT, 'src/cad/sw_boilerplate.py'), 'utf8');
  assert.match(source, /GetBodies2\(0, False\)/);
  assert.doesNotMatch(source, /GetBodies2\(0, None\)/);
  assert.match(source, /bool\(merge\)/);
  assert.match(source, /REFUSING SAVE: part contains zero solid bodies/);
  assert.match(source, /VERIFIED_SAVE:/);
  assert.match(source, /def hexagonal_pipe\(/);
  assert.match(source, /def modern_speaker\(/);
  assert.match(source, /atexit\.register\(_cleanup_script_documents\)/);
  assert.match(source, /def open_document\(/);
});

test('bash rejects CAD detours and incompatible Windows shell syntax', async () => {
  const detour = await bash({ command: 'nammy cad solidworks script design.py' }, ROOT);
  assert.match(detour.error, /DIRECT cad tool/);
  if (process.platform === 'win32') {
    const unix = await bash({ command: 'ls -la /tmp/design.SLDPRT' }, ROOT);
    assert.match(unix.error, /Windows cmd\.exe/);
  }
});

test('activity feed groups tools and summarizes collapsed failures', (t) => {
  const lines = [];
  const oldLog = console.log;
  console.log = (...args) => lines.push(args.join(' '));
  t.after(() => { console.log = oldLog; });

  const feed = new ActivityFeed({ stream: true, autoMode: true, modelName: 'mock' });
  feed.toolCall('bash', { command: 'node --version' }, { stdout: 'v25.0.0' });
  feed.toolCall('bash', { command: 'npm --version' }, { stdout: '11.0.0' });
  feed.toolCall('bash', { command: 'docker --version' }, { error: 'not installed' });
  feed.toolCall('read', { path: 'package.json' }, { content: '{}' });
  feed.toolCall('read', { path: 'README.md' }, { content: '# nammy' });
  feed.stop();
  const output = lines.join('\n');
  assert.match(output, /Ran 3 commands/);
  assert.match(output, /1 failed/);
  assert.match(output, /Explored 2 files \(package\.json, README\.md\)/);
  assert.match(output, /ctrl\+o to expand/);

  const hidden = [
    ...Array.from({ length: 5 }, () => ({ kind: 'explore', failed: false })),
    { kind: 'edit', failed: false },
    { kind: 'command', failed: true },
    { kind: 'command', failed: false },
  ];
  assert.equal(collapsedSummary(hidden), '… 8 more actions (5 reads, 1 edit, 2 commands: 1 failed) …');
});

test('waiting status reports provider stage and elapsed time', () => {
  const feed = new ActivityFeed({ stream: true, autoMode: true, modelName: 'nvidia' });
  feed.startedAt = Date.now() - 12_000;
  feed.setStage('connected-stream');
  assert.match(feed.statusText(), /Connected · waiting for first token… 12s/);
  feed.toolStart('bash', { command: 'node --version' });
  assert.match(feed.statusText(), /Running bash · 0s/);
  feed.stop();
});

test('spinner erases the entire previous status width', (t) => {
  const writes = [];
  const oldWrite = process.stdout.write;
  process.stdout.write = (chunk) => { writes.push(String(chunk)); return true; };
  t.after(() => { process.stdout.write = oldWrite; });
  const spinner = new Spinner('short');
  spinner.start();
  spinner.setText('x'.repeat(80));
  spinner.setText('short');
  spinner.stop();
  assert.ok(writes[writes.length - 2].length > 70, 'shorter status must pad over the long previous line');
  assert.equal(writes[writes.length - 1], `\r${' '.repeat(7)}\r`);
});

test('interactive chat renders narration recovery and non-streaming fallback', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'nammy-chat-regression-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const fixture = join(temp, 'chat-fixture.mjs');
  const chatUrl = pathToFileURL(join(ROOT, 'src/ui/chat.js')).href;
  const loopUrl = pathToFileURL(join(ROOT, 'src/agent/loop.js')).href;
  writeFileSync(fixture, `
    import { startChat } from ${JSON.stringify(chatUrl)};
    import { AgentLoop } from ${JSON.stringify(loopUrl)};
    let calls = 0;
    const provider = {
      async chat(messages, tools, opts) {
        calls++;
        if (calls === 1) {
          const text = 'Let me first look at your workspace.';
          opts.onToken?.(text);
          return { text, toolCalls: [], finishReason: 'stop' };
        }
        if (calls === 2) {
          const text = 'Partial streamed text.';
          opts.onToken?.(text);
          return { text, toolCalls: [], finishReason: 'stalled' };
        }
        if (opts.stream) throw new Error('fallback must disable streaming');
        if (calls === 3) {
          return {
            text: '', finishReason: 'tool_calls',
            toolCalls: [
              { id: 'read-1', name: 'read', input: { path: 'package.json' } },
              { id: 'read-2', name: 'read', input: { path: 'README.md' } },
              { id: 'cmd-1', name: 'bash', input: { command: 'node --version' } },
              { id: 'cmd-2', name: 'bash', input: { command: 'node --version' } },
              { id: 'cmd-3', name: 'bash', input: { command: 'node --version' } },
            ],
          };
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
        return { text: 'Recovered in chat.', toolCalls: [], finishReason: 'stop' };
      },
    };
    const modelInfo = {
      name: 'mock', provider: 'openai-compatible',
      endpoint: 'https://models.test/v1', model: 'mock', apiKeyEnv: 'NAMMY_TEST_KEY',
    };
    const session = AgentLoop.createSession(process.cwd(), 5, '');
    await startChat({
      provider, modelInfo, session, stream: true,
      saveSessionFn() {}, memory: { list: () => [] },
      confirmCallback: async () => true,
    });
  `, 'utf8');

  const child = spawn(process.execPath, [fixture], {
    cwd: ROOT,
    env: {
      ...process.env,
      HOME: temp,
      USERPROFILE: temp,
      NO_COLOR: '1',
      NAMMY_TEST_KEY: 'test-key',
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let output = '';
  let stderr = '';
  let sentExpansion = false;
  child.stdout.on('data', (chunk) => {
    output += chunk.toString();
    if (output.includes('Ran 3 commands') && !sentExpansion) {
      sentExpansion = true;
      child.stdin.write('\x0f'); // Ctrl+O: expand the most recent tool result
    }
    if (output.includes('Recovered in chat.') && !child.killed) {
      setTimeout(() => child.stdin.write('/exit\n'), 150);
    }
  });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  child.stdin.write('Inspect this project\n');

  const code = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(`interactive chat timed out\nSTDOUT:\n${output}\nSTDERR:\n${stderr}`));
    }, 8000);
    child.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
    child.on('exit', (exitCode) => {
      clearTimeout(timeout);
      resolve(exitCode);
    });
  });

  assert.equal(code, 0, `chat failed\nSTDOUT:\n${output}\nSTDERR:\n${stderr}`);
  assert.match(output, /agent narrated without acting/);
  assert.match(output, /retrying without streaming/);
  assert.match(output, /Explored 2 files/);
  assert.match(output, /Ran 3 commands/);
  assert.match(output, /Last action: bash/);
  assert.match(output, /Result:/);
  assert.match(output, /Recovered in chat\./);
  assert.doesNotMatch(output + stderr, /ReferenceError|spinner is not defined/);
});
