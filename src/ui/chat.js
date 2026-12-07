/**
 * Interactive chat REPL for nammy-cli.
 * Rich terminal UI with themes, markdown rendering, and full command support.
 */

import { createInterface } from 'node:readline';
import { Spinner, confirm, printTable } from './index.js';
import { t, tc, separator, renderMarkdown, setTheme, getThemeName, THEME_NAMES, THEMES } from '../themes/index.js';
import { AgentLoop } from '../agent/loop.js';
import { SubagentManager } from '../agent/subagent.js';
import { saveSession, loadSession, listSessions, clearSessions } from '../session/store.js';
import { loadProjectInstructions, useModel, saveConfig } from '../config.js';
import { ChatDatabase } from '../database/index.js';
import { NAMMY_DIAMOND } from './logo.js';
import { getTodos } from '../tools/todowrite.js';
import { arrowSelect, reasoningPicker, REASONING_LEVELS } from './picker.js';
import { loadPromptHistory, recordPrompt, clearPromptHistory } from '../prompt-history/store.js';
import { OpenAICompatibleProvider } from '../providers/openai.js';
import { AnthropicProvider } from '../providers/anthropic.js';
import { GeminiProvider } from '../providers/gemini.js';

const PROVIDER_CLASSES = {
  'openai-compatible': OpenAICompatibleProvider,
  anthropic: AnthropicProvider,
  gemini: GeminiProvider,
};

export async function startChat({
  provider,
  modelInfo,
  session,
  saveSessionFn,
  mcpManager,
  memory,
  confirmCallback,
  stream = false,
  chatDb = null,
}) {
  if (!chatDb) chatDb = new ChatDatabase();
  if (!chatDb.currentConv) {
    chatDb.startConversation({
      model: modelInfo.model,
      provider: modelInfo.provider,
      endpoint: modelInfo.endpoint,
      workdir: session.workdir,
    });
  }

  // The chat readline is created/destroyed around arrow-pickers: two
  // consumers on one stdin corrupt each other's display (especially on
  // Windows), so pickers run with the interface fully closed.
  let rl = null;
  let busy = false;
  const createChatRl = () => {
    const iface = createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt: '',
      terminal: true,
      // Persisted prompt history: ↑/↓ recalls previous prompts across sessions
      history: loadPromptHistory(),
      historySize: 500,
    });
    iface.on('line', onLine);
    return iface;
  };

  // Mutable provider holder: /model can swap providers live (cross-dialect);
  // the agent loop reads .current on every message.
  const providerHolder = { current: provider };

  const subagentManager = new SubagentManager({
    provider, modelInfo, session, mcpManager, memory, confirmCallback,
  });

  const projectInstructions = loadProjectInstructions(session.workdir);

  // ---- Header ----
  console.log(NAMMY_DIAMOND);
  console.log(t(`  ⚡ nammy-cli — ${modelInfo.name}${session.planMode ? '  🔒 PLAN (read-only)' : session.autoMode ? '  ⚡ AUTO (full access)' : ''}${session.fastMode ? '  ⚡ FAST' : ''}`, 'header'));
  console.log(t(`  ${modelInfo.name} — ${modelInfo.endpoint}${stream ? '  (streaming)' : ''}`, 'dim'));
  if (projectInstructions) console.log(t(`  📄 Project instructions loaded (NAMMY.md)`, 'dim'));
  console.log(t('  ' + separator(), 'border'));
  console.log('');
  console.log(t(`  Type a task, or /help for commands. /exit to quit.`, 'dim'));
  console.log('');

  const prompt = () => {
    rl.setPrompt(t(`  ${tc('promptSymbol')} `, 'prompt'));
    rl.prompt();
  };
  rl = createChatRl();
  prompt();

  async function onLine(line) {
    const input = line.trim();
    if (!input) { prompt(); return; }
    recordPrompt(input);
    try {
      const { runHooks } = await import('../agent/hooks.js');
      const hook = await runHooks('UserPromptSubmit', { prompt: input }, session.workdir);
      if (hook.blocked) {
        console.log(t('  ⛔ Prompt blocked by hook: ' + (hook.reason || 'no reason'), 'error'));
        prompt();
        return;
      }
    } catch { /* hooks must never break the REPL */ }

    // ---- Slash commands ----
    if (input.startsWith('/')) {
      await handleCommand(input, { providerHolder, modelInfo, session, saveSessionFn, mcpManager, memory, confirmCallback, chatDb, subagentManager, rl, prompt });
      prompt();
      return;
    }

    // ---- Regular task — structured activity feed (antigravity-style) ----
    if (busy) {
      session.queuedFeedback = session.queuedFeedback || [];
      session.queuedFeedback.push(input);
      console.log(t('  📥 queued — the agent will read this after the current step', 'dim'));
      return;
    }
    busy = true;
    const useStreaming = !!stream;
    let streamedText = false;
    let streamNeedsNewline = false;
    const spinner = process.stdout.isTTY
      ? new Spinner(t('  ⚡ Waiting for model…', 'spinner'))
      : null;
    spinner?.start();
    const breakStreamLine = () => {
      if (!streamNeedsNewline) return;
      process.stdout.write('\n');
      streamNeedsNewline = false;
    };

    // ---- activity feed state ----
    let thought = null;            // {start, preview} while reasoning streams
    let actShown = 0;              // activity lines printed this run
    const ACT_MAX = 10;            // collapse the rest into '… N more actions'
    let actHidden = 0;
    const actsByKind = {};         // trailing summary counts

    const fmtDur = (ms) => {
      const s = Math.max(1, Math.round(ms / 1000));
      return s >= 60 ? (Math.floor(s / 60) + 'm ' + (s % 60) + 's') : (s + 's');
    };
    const width = () => process.stdout.columns || 80;

    // live animated '⟨frame⟩ Thinking… (Ns)' line, overwritten in place
    // via \r (VT-independent) — blinks/advances 8x per second with elapsed time
    let thinkTimer = null;
    let thinkFrame = 0;
    const THINK_FRAMES = ['◆', '◇', '◈', '◇'];
    const showThinkingLive = () => {
      const w = width();
      const col = tc('spinner') || tc('info');
      const secs = thought ? Math.round((Date.now() - thought.start) / 1000) : 0;
      const line = '  ' + col + THINK_FRAMES[thinkFrame] + ' Thinking…' + (secs > 0 ? ' ' + secs + 's' : '') + '\x1b[0m';
      process.stdout.write('\r' + (line + ' '.repeat(Math.max(0, w - line.length))).slice(0, w));
    };
    const startThinkingTimer = () => {
      stopThinkingTimer();
      thinkTimer = setInterval(() => {
        thinkFrame = (thinkFrame + 1) % THINK_FRAMES.length;
        showThinkingLive();
      }, 140);
    };
    const stopThinkingTimer = () => {
      if (thinkTimer) { clearInterval(thinkTimer); thinkTimer = null; }
    };
    const clearLive = () => {
      const w = width();
      process.stdout.write('\r' + ' '.repeat(w) + '\r');
    };
    // flush one completed thought:  ○ Thought for 12s (preview…)
    const flushThought = () => {
      if (!thought) return;
      stopThinkingTimer();
      const dur = fmtDur(Date.now() - thought.start);
      const prev = thought.preview.length > 84
        ? thought.preview.slice(0, 81) + '…' : thought.preview;
      clearLive();
      console.log(t(`  ○ Thought for ${dur}`, 'accent') + t(prev ? ' (' + prev + ')' : '', 'dim'));
      thought = null;
    };

    // categorize a tool call into an antigravity-style action line
    const describeAction = (name, input) => {
      const inp = input && typeof input === 'object' ? input : {};
      const p = (v) => (v == null ? '' : String(v));
      switch (name) {
        case 'bash': {
          const c = p(inp.command).replace(/\s+/g, ' ').slice(0, 52);
          return { verb: 'Ran 1 command', detail: c };
        }
        case 'read': case 'ls': case 'stat':
          return { verb: 'Read 1 file', detail: p(inp.path).split(/[\\/]/).pop() };
        case 'glob': case 'grep':
          return { verb: 'Searched', detail: p(inp.pattern).slice(0, 40) };
        case 'write': case 'edit':
          return { verb: 'Edited 1 file', detail: p(inp.path).split(/[\\/]/).pop() };
        case 'todowrite':
          return { verb: 'Updated tasks', detail: '' };
        case 'skill':
          return { verb: 'Loaded skill', detail: p(inp.name) };
        default:
          if (/agent/i.test(name)) return { verb: 'Agent task', detail: p(inp.task || inp.name).slice(0, 40) };
          return { verb: 'Used ' + name, detail: '' };
      }
    };

    const showAction = (name, input, res) => {
      if (thought) flushThought();
      spinner?.stop();
      breakStreamLine();
      if (name === 'todowrite') { renderTodos(); spinner?.start(); return; }
      const d = describeAction(name, input);
      const status = res?.error ? t(' ✗', 'error') : '';
      if (actShown < ACT_MAX) {
        const verbCol = d.verb.startsWith('Ran') ? 'header' : d.verb.startsWith('Edited') ? 'success' : d.verb.startsWith('Read') || d.verb.startsWith('Searched') ? 'info' : 'accent';
        const detail = d.detail ? t(' (' + d.detail + ')', 'dim') : '';
        console.log(t('  ● ', 'accent') + t(d.verb, verbCol) + detail + status);
        actShown++;
      } else {
        actHidden++;
        const w = width();
        const line = t(`  … ${actHidden} more action${actHidden === 1 ? '' : 's'} — collapsed`, 'dim');
        process.stdout.write('\r' + (line + ' '.repeat(Math.max(0, w - line.length))).slice(0, w));
      }
      spinner?.start();
    };

    const renderTodos = () => {
      try {
        const todos = getTodos();
        if (!todos || todos.length === 0) return;
        const done = todos.filter((x) => x.status === 'completed').length;
        const spin = ['⣾', '⣽', '⣻', '⢿', '⡿', '⣟', '⣯', '⣷'][Math.floor(Date.now() / 120) % 8];
        console.log(t('  ' + spin, 'accent') + t(`  ${done}/${todos.length} steps`, 'header'));
        for (const td of todos) {
          const mark = td.status === 'completed' ? '✓' : td.status === 'in_progress' ? '●' : '○';
          const markCol = td.status === 'completed' ? 'success' : td.status === 'in_progress' ? 'accent' : 'dim';
          console.log(t('     ' + mark + ' ', markCol) + t(td.content, td.status === 'in_progress' ? 'header' : 'dim'));
        }
      } catch { /* todo render must never break the run */ }
    };

    try {
      const result = await new AgentLoop({
        provider: providerHolder.current, modelInfo, session,
        maxIterations: session.maxIterations,
        stream, mcpManager, memory, confirmCallback, chatDb,
        onNotice: (note) => {
          if (thought) flushThought();
          spinner?.stop();
          breakStreamLine();
          console.log(t(`  ⚙ ${note}`, 'dim'));
          spinner?.start();
        },
        onReasoning: (delta) => {
          if (!useStreaming) return;   // non-streaming: full block after result
          spinner?.stop();
          if (!thought) { thought = { start: Date.now(), preview: '' }; showThinkingLive(); startThinkingTimer(); }
          if (thought.preview.length < 90) thought.preview += String(delta).replace(/\s+/g, ' ');
        },
        onToken: (delta) => {
          spinner?.stop();
          if (thought) { flushThought(); }
          if (!streamedText) { clearLive(); streamedText = true; }
          process.stdout.write(delta);
          streamNeedsNewline = !String(delta).endsWith('\n');
        },
        onToolCall: showAction,
      }).run(input);

      spinner?.stop();
      stopThinkingTimer();
      if (thought) flushThought();
      if (actHidden > 0) console.log(t(`  … ${actHidden} more actions in this run`, 'dim'));
      actShown = 0; actHidden = 0;

      // Skip re-render only when THIS final response was streamed. After an
      // SSE stall the fallback is non-streaming, even if an earlier attempt
      // printed partial text, so its final answer must still be rendered.
      breakStreamLine();
      if (!streamedText || !result.streamed) {
        if (result.reasoningContent) {
          console.log('');
          console.log(t(`  💭 reasoning`, 'dim'));
          const rText = String(result.reasoningContent);
          const rLines = rText.split('\n');
          const shown = rLines.slice(0, 24);
          for (const l of shown) console.log(t(`  ${(l.length > 110 ? l.slice(0, 107) + '…' : l)}`, 'dim'));
          if (rLines.length > 24) console.log(t(`  …(${rLines.length - 24} more lines)`, 'dim'));
          console.log(t('  ' + separator(), 'border'));
        }
        const rendered = renderMarkdown(result.text || '(no response)');
        console.log('');
        console.log(t(`  🤖 nammy`, 'assistantName'));
        console.log(t('  ' + separator(), 'border'));
        const indented = rendered.split('\n').map(l => `  ${l}`).join('\n');
        console.log(indented);
        console.log(t('  ' + separator(), 'border'));
      } else {
        process.stdout.write('\n\n');
      }

      const meta = [];
      if (result.iterations > 1) meta.push(`${result.iterations} iterations`);
      if (result.usageTotals) meta.push(`${result.usageTotals.total} tokens`);
      else if (result.usage) meta.push(`${result.usage.totalTokens || result.usage.total_tokens || '?'} tokens`);
      if (!done(result)) meta.push(`incomplete`);
      if (meta.length) console.log(t(`  ${meta.join(' · ')}`, 'dim'));
      console.log('');
      busy = false;

      // Recording (user msg, tool calls, assistant reply) happens inside the
      // agent loop via the shared chatDb — one source of truth, no dupes.
      saveSessionFn(session);
    } catch (err) {
      spinner?.stop();
      stopThinkingTimer();
      breakStreamLine();
      chatDb.addErrorMessage(err.message);
      console.log('');
      console.log(t(`  ❌ Error: ${err.message}`, 'error'));
      console.log('');
      busy = false;
    }

    prompt();
  }
}

function done(result) {
  return result.done !== false;
}

// ---- Command handler ----
/** Map the session's current maxTokens onto a reasoning-level index. */
function currentLevelIdx(session) {
  const cur = session?.maxTokens ?? 8192;
  const idx = REASONING_LEVELS.findIndex((l) => l.maxTokens === cur);
  return idx === -1 ? 1 : idx;
}

/** Live model catalog from the current provider (GET /models, 15s timeout). */
async function fetchProviderModels(modelInfo) {
  try {
    const apiKey = process.env[modelInfo.apiKeyEnv];
    const res = await fetch(`${modelInfo.endpoint.replace(/\/$/, '')}/models`, {
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.data || []).map((m) => m.id).filter(Boolean).sort();
  } catch {
    return [];
  }
}

/** Switch the CURRENT provider to a raw model id (live catalog selection). */
function applyModelId(ctx, cfg, modelId, modelInfo) {
  if (!modelId) return;
  modelInfo.model = modelId;
  if (cfg.models[modelInfo.name]) {
    cfg.models[modelInfo.name].model = modelId;
    saveConfig(cfg);
  }
  console.log(t(`  ✓ Model set to ${modelId} — active immediately.`, 'success'));
}

/** Reasoning-level picker (opens/closes rl) + apply to session and config. */
async function applyReasoningLevel(ctx, cfg, modelInfo, session, level = null) {
  let chosen = level;
  if (!chosen) {
    console.log('');
    chosen = await reasoningPicker({
      title: `Reasoning level  (current: ${session.maxTokens ?? 8192} tokens)`,
      start: currentLevelIdx(session),
      rl: ctx.rl,
    });
    console.log('');
  }
  if (!chosen) {
    console.log(t('  Level unchanged.', 'dim'));
    return;
  }
  session.temperature = chosen.temperature;
  session.maxTokens = chosen.maxTokens;
  if (cfg.models[modelInfo.name]) {
    cfg.models[modelInfo.name].temperature = chosen.temperature;
    cfg.models[modelInfo.name].maxTokens = chosen.maxTokens;
    const { saveConfig } = await import('../config.js');
    saveConfig(cfg);
  }
  console.log(t(`  ✓ Reasoning level: ${chosen.label} — temperature ${chosen.temperature}, ${chosen.maxTokens} tokens`, 'success'));
}

/** Switch the live chat session to a configured model (any dialect). */
function switchModel(ctx, cfg, targetName, modelInfo) {
  const m = cfg.models[targetName];
  if (!m) return;
  Object.assign(modelInfo, {
    name: targetName,
    provider: m.provider,
    endpoint: m.endpoint,
    model: m.model,
    apiKeyEnv: m.apiKeyEnv,
  });
  // Per-model levels follow the model when configured
  if (m.temperature != null) ctx.session.temperature = m.temperature;
  if (m.maxTokens != null) ctx.session.maxTokens = m.maxTokens;
  const Cls = PROVIDER_CLASSES[m.provider] || OpenAICompatibleProvider;
  ctx.providerHolder.current = new Cls(modelInfo);
  useModel(cfg, targetName);
  console.log(t(`  ✓ Switched to ${targetName} — ${m.provider} · ${m.model}`, 'success'));
  console.log(t(`  ✓ Active immediately in this session. Key env: ${m.apiKeyEnv}`, 'dim'));
}

async function handleCommand(input, ctx) {
  const { modelInfo, session, saveSessionFn, mcpManager, memory, confirmCallback, chatDb, subagentManager, rl } = ctx;
  const provider = ctx.providerHolder.current;
  const parts = input.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  switch (cmd) {
    case '/exit':
    case '/quit':
    case '/q':
    case '.exit':
      console.log(t('  ⚡ nammy-cli — goodbye!', 'accent'));
      process.exit(0);
      return;

    case '/help':
    case '/h':
      printHelp();
      return;

    case '/clear': {
      session.history = [];
      saveSessionFn(session);
      console.log(t('  ✓ Conversation cleared.', 'success'));
      return;
    }

    case '/model': {
      const { loadConfig } = await import('../config.js');
      const cfg = loadConfig();
      const modelNames = Object.keys(cfg.models || {});

      // /model use <name> — typed switching still works
      if (args[0] === 'use' && args[1]) {
        const targetName = args.slice(1).join(' ');
        if (cfg.models[targetName]) {
          switchModel(ctx, cfg, targetName, modelInfo);
        } else if (modelNames.length > 0) {
          // treat as a raw model id for the CURRENT provider
          applyModelId(ctx, cfg, targetName, modelInfo);
        } else {
          console.log(t(`  ✗ No configured models. Run: nammy model set <name> ...`, 'error'));
        }
        return;
      }

      if (args.length > 0) {
        console.log(t('  Usage: /model  (interactive picker) · /model use <name|model-id>', 'dim'));
        return;
      }

      // ---- Interactive antigravity-style flow ----
      if (modelNames.length === 0) {
        console.log(t('  No models configured. Run: nammy model set <name> <dialect> <endpoint> <model> <apiKeyEnv>', 'dim'));
        return;
      }

      console.log('');

      // 1) model selection: configured models + live provider catalog
      const items = modelNames.map((name) => {
        const m = cfg.models[name];
        const isCurrent = name === modelInfo.name;
        return { label: `${isCurrent ? '● ' : '○ '}${name}`, hint: `${m.provider} · ${m.model}`, kind: 'configured', name };
      });
      items.push({ label: '🔍  Browse all models on this provider', hint: 'live catalog', kind: 'browse' });
      items.push({ label: '⚙   Reasoning level', hint: 'Low / Standard / Deep', kind: 'levels' });

      const choice = await arrowSelect({
        title: `Model  (current: ${modelInfo.name})`,
        items,
        start: Math.max(0, modelNames.indexOf(modelInfo.name)),
        rl,
      });

      if (choice === -1) { return; }

      const picked = items[choice];

      // Browse: fetch the provider's live catalog and pick from ALL models
      let browseModelId = null;
      if (picked.kind === 'browse') {
        console.log(t(`  ⋯ fetching live catalog from ${modelInfo.endpoint} …`, 'dim'));
        const catalog = await fetchProviderModels(modelInfo);
        if (catalog.length === 0) {
          console.log(t(`  ✗ Could not fetch the model catalog. Use /model use <model-id>.`, 'error'));
          return;
        }
        const catItems = catalog.map((id) => ({
          label: id,
          hint: id === modelInfo.model ? 'current' : '',
        }));
        const ci = await arrowSelect({
          title: `All models on ${modelInfo.name} (${catalog.length})`,
          items: catItems,
          start: Math.max(0, catalog.indexOf(modelInfo.model)),
          hint: '↑/↓ move · Enter select · Esc cancel',
          rl,
        });
        if (ci === -1) { return; }
        browseModelId = catalog[ci];
      }

      // 2) reasoning level — antigravity asks it right after the model
      let level = null;
      if (picked.kind !== 'levels') {
        level = await reasoningPicker({
          title: `Reasoning level for ${picked.kind === 'browse' ? browseModelId : picked.name}`,
          start: currentLevelIdx(session),
        });
      }

      console.log('');

      if (picked.kind === 'levels') {
        await applyReasoningLevel(ctx, cfg, modelInfo, session);
        return;
      }

      if (picked.kind === 'browse') {
        applyModelId(ctx, cfg, browseModelId, modelInfo);
      } else if (picked.name !== modelInfo.name) {
        switchModel(ctx, cfg, picked.name, modelInfo);
      } else {
        console.log(t(`  📌 Already on ${picked.name}`, 'dim'));
      }

      if (level) {
        session.temperature = level.temperature;
        session.maxTokens = level.maxTokens;
        if (cfg.models[modelInfo.name]) {
          cfg.models[modelInfo.name].temperature = level.temperature;
          cfg.models[modelInfo.name].maxTokens = level.maxTokens;
          const { saveConfig } = await import('../config.js');
          saveConfig(cfg);
        }
        console.log(t(`  ✓ Reasoning level: ${level.label} (${level.maxTokens} tokens)`, 'success'));
      }
      return;
    }

    case '/levels': {
      const { loadConfig } = await import('../config.js');
      const cfg = loadConfig();
      console.log('');
      const level = await reasoningPicker({
        title: `Reasoning level  (current: ${session.maxTokens ?? 8192} tokens)`,
        start: currentLevelIdx(session),
        rl,
      });
      console.log('');
      if (level) await applyReasoningLevel(ctx, cfg, modelInfo, session, level);
      return;
    }

    case '/context': {
      const { estimateTokens } = await import('../agent/context-engine.js');
      const window = session.contextWindow ?? 128_000;
      const used = estimateTokens(session.history || []);
      const pct = Math.min(100, Math.round((used / window) * 100));
      const barLen = 30;
      const filled = Math.round((pct / 100) * barLen);
      const bar = '█'.repeat(filled) + '░'.repeat(barLen - filled);
      console.log(t(`  📊 Context usage:`, 'info'));
      console.log(t(`     [${bar}] ${pct}%  (${used.toLocaleString()} / ${window.toLocaleString()} tokens)`, used / window > 0.75 ? 'error' : 'dim'));
      if (session.planMode) console.log(t('     🔒 plan mode active', 'dim'));
      if (session.autoMode) console.log(t('     ⚡ auto mode (full access)', 'dim'));
      if ((session.touchedFiles || []).length) console.log(t(`     📝 touched files: ${session.touchedFiles.join(', ')}`, 'dim'));
      return;
    }

    case '/skills': {
      const { TOOL_IMPL } = await import('../tools/registry.js');
      const r = await TOOL_IMPL.skill({ action: args[0] || 'list', name: args[1] || '' }, session.workdir);
      console.log(t('  ' + (r.content || r.error || '(no output)'), r.error ? 'error' : 'dim'));
      return;
    }

    case '/undo': {
      const { undoLatest } = await import('../checkpoints/store.js');
      const entry = undoLatest();
      if (!entry) {
        console.log(t('  Nothing to undo — no checkpoints.', 'dim'));
        return;
      }
      console.log(t(`  ↩️  Restored ${entry.file} (checkpoint from ${entry.timestamp})`, 'success'));
      return;
    }

    case '/auto': {
      const on = args[0] === 'on' ? true : args[0] === 'off' ? false : !session.autoMode;
      session.autoMode = on;
      if (on) {
        if (session.planMode) { session.planMode = false; console.log(t('  🔓 Plan mode off.', 'dim')); }
        console.log(t('  ⚡ AUTO MODE — full system access. All operations run without confirmation.', 'success'));
        console.log(t('  Catastrophic commands (disk wipe, fork bombs) remain blocked. /auto off to disable.', 'dim'));
      } else {
        console.log(t('  ✅ Auto mode OFF — confirmations restored.', 'success'));
      }
      return;
    }

    case '/plan': {
      const on = args[0] === 'on' ? true : args[0] === 'off' ? false : !session.planMode;
      session.planMode = on;
      if (on) {
        console.log(t('  🔒 PLAN MODE — read-only investigation. Mutating tools are blocked.', 'error'));
        console.log(t('  The agent will produce a precise execution plan for your approval.', 'dim'));
        console.log(t('  Run /plan (or /plan off) to exit and execute.', 'dim'));
      } else {
        console.log(t('  ✅ Plan mode OFF — full execution enabled.', 'success'));
      }
      return;
    }

    case '/fast': {
      session.fastMode = args[0] === 'on' ? true : args[0] === 'off' ? false : !session.fastMode;
      if (session.fastMode) {
        session.temperature = 0.15;
        session.maxIterations = 25;
        if ((session.maxTokens ?? 8192) > 2048) session.maxTokens = 2048;
        console.log(t('  ⚡ FAST mode: compact prompts, temperature 0.15, 25 iterations cap, 2048-token budget.', 'success'));
      } else {
        session.temperature = 0.3;
        session.maxIterations = 50;
        if ((session.maxTokens ?? 8192) < 8192) session.maxTokens = 8192;
        console.log(t('  ✅ Deep mode restored.', 'success'));
      }
      return;
    }

    case '/clear-history': {
      clearPromptHistory();
      try { rl.history = []; } catch { /* older Node */ }
      console.log(t('  🧹 Prompt history cleared.', 'success'));
      return;
    }

    case '/models': {
      const { listModels, loadConfig } = await import('../config.js');
      const config = loadConfig();
      const models = listModels(config);
      if (models.length === 0) {
        console.log(t('  No models configured.', 'dim'));
        return;
      }
      console.log(t('  📌 Configured models:', 'info'));
      for (const m of models) {
        const mark = m.isDefault ? t(' (default)', 'success') : '';
        console.log(t(`    ${m.name} — ${m.provider} — ${m.model}${mark}`, 'dim'));
      }
      return;
    }

    case '/memory': {
      if (args.length === 0 || args[0] === 'list') {
        const facts = memory.list();
        if (facts.length === 0) { console.log(t('  No memory facts saved.', 'dim')); return; }
        console.log(t('  🧠 Memory:', 'info'));
        for (const f of facts) console.log(t(`    ${f.key}: ${String(f.value).slice(0, 60)}`, 'dim'));
        return;
      }
      if (args[0] === 'get' && args[1]) {
        const v = memory.get(args[1]);
        console.log(v ? t(`  ${args[1]}: ${v.value}`, 'info') : t(`  '${args[1]}' not found.`, 'dim'));
        return;
      }
      if (args[0] === 'set' && args[1] && args[2]) {
        memory.set(args[1], args.slice(2).join(' '));
        console.log(t(`  ✓ Memory set: ${args[1]}`, 'success'));
        return;
      }
      if (args[0] === 'clear') {
        memory.clear();
        console.log(t('  ✓ Memory cleared.', 'success'));
        return;
      }
      console.log(t('  Usage: /memory [list|get <key>|set <key> <value>|clear]', 'dim'));
      return;
    }

    case '/session': {
      const { listSessions, clearSessions, loadSession } = await import('../session/store.js');
      if (args.length === 0 || args[0] === 'list') {
        const sessions = listSessions();
        if (sessions.length === 0) { console.log(t('  No sessions saved.', 'dim')); return; }
        printTable(['ID', 'Messages', 'Created'], sessions.map(s => [s.id, s.messageCount, s.createdAt]));
        return;
      }
      if (args[0] === 'clear') {
        clearSessions();
        console.log(t('  ✓ All sessions cleared.', 'success'));
        return;
      }
      if (args[0] === 'switch' && args[1]) {
        const loaded = loadSession(args[1]);
        if (loaded) {
          Object.assign(session, loaded);
          console.log(t(`  ✓ Switched to session ${args[1]}`, 'success'));
        } else {
          console.log(t(`  ✗ Session ${args[1]} not found.`, 'error'));
        }
        return;
      }
      console.log(t('  Usage: /session [list|clear|switch <id>]', 'dim'));
      return;
    }

    case '/theme': {
      const { setTheme, THEME_NAMES, THEMES } = await import('../themes/index.js');
      if (args.length === 0) {
        console.log(t(`  🎨 Current theme: ${getThemeName()}`, 'info'));
        console.log(t(`  Available: ${THEME_NAMES.join(', ')}`, 'dim'));
        console.log(t(`  Usage: /theme <name>`, 'dim'));
        return;
      }
      const themeName = args[0].toLowerCase();
      if (setTheme(themeName)) {
        console.log(t(`  ✓ Theme set to '${themeName}'`, 'success'));
      } else {
        console.log(t(`  ✗ Theme '${themeName}' not found. Available: ${THEME_NAMES.join(', ')}`, 'error'));
      }
      return;
    }

    case '/tools': {
      const { getToolNames } = await import('../tools/registry.js');
      const names = getToolNames();
      console.log(t(`  🔧 ${names.length} tools available:`, 'info'));
      console.log(t(`    ${names.join(', ')}`, 'dim'));
      return;
    }

    case '/subagent': {
      const name = args[0];
      const prompt = args.slice(1).join(' ');
      if (!name || !prompt) {
        console.log(t('  Usage: /subagent <name> <prompt>', 'dim'));
        return;
      }
      const spinner = new Spinner(t(`  ⚡ subagent ${name} working…`, 'spinner'));
      spinner.start();
      try {
        const result = await subagentManager.spawn(name, prompt);
        spinner.stop();
        console.log(t(`  ⚡ Subagent ${name}:`, 'accent'));
        console.log(renderMarkdown(result.text));
      } catch (err) {
        spinner.stop();
        console.log(t(`  ❌ Subagent error: ${err.message}`, 'error'));
      }
      return;
    }

    case '/nvidia-api':
    case '/api-models': {
      const action = args[0];
      const apiKey = process.env[modelInfo.apiKeyEnv];
      if (!apiKey) {
        console.log(t(`  ❌ API key not found. Set: set ${modelInfo.apiKeyEnv}=your-key`, 'error'));
        return;
      }
      const endpoint = modelInfo.endpoint.replace(/\/$/, '');

      // List available models from the provider's API
      if (!action || action === 'list') {
        const spinner = new Spinner(t('  Fetching available models…', 'spinner'));
        spinner.start();
        try {
          const res = await fetch(`${endpoint}/models`, {
            headers: { 'Authorization': `Bearer ${apiKey}` },
          });
          const data = await res.json();
          spinner.stop();
          if (!data.data || data.data.length === 0) {
            console.log(t('  No models available.', 'dim'));
            return;
          }
          console.log(t(`  📋 Available models on ${modelInfo.name}:`, 'info'));
          console.log('');
          data.data.forEach((m, i) => {
            console.log(t(`    ${i + 1}. ${m.id}`, 'highlight'));
            if (m.context_window) console.log(t(`       context: ${m.context_window} tokens`, 'dim'));
            if (m.owned_by) console.log(t(`       owned by: ${m.owned_by}`, 'dim'));
          });
          console.log('');
          console.log(t(`  To switch: /nvidia-api use <model-name>`, 'dim'));
          console.log(t(`  Example: /nvidia-api use ${data.data[0]?.id || 'model-name'}`, 'dim'));
        } catch (err) {
          spinner.stop();
          console.log(t(`  ❌ Failed to fetch models: ${err.message}`, 'error'));
        }
        return;
      }

      // Switch to a specific model — verified instantly via the free
      // GET /models list instead of a slow, token-burning chat test call.
      if (action === 'use' && args[1]) {
        const newModel = args.slice(1).join(' ');
        const spinner = new Spinner(t(`  Switching to ${newModel}…`, 'spinner'));
        spinner.start();
        let verified = null; // true | false | 'unverified'
        try {
          const listRes = await fetch(`${endpoint}/models`, {
            headers: { 'Authorization': `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(15000),
          });
          if (listRes.ok) {
            const data = await listRes.json();
            const ids = new Set((data.data || []).map((m) => m.id));
            verified = ids.size === 0 ? 'unverified' : ids.has(newModel);
          } else {
            verified = 'unverified'; // provider without /models — don't block switching
          }
        } catch {
          verified = 'unverified';
        }
        spinner.stop();

        if (verified === false) {
          console.log(t(`  ✗ Model '${newModel}' is not in ${modelInfo.name}'s model list`, 'error'));
          console.log(t(`  Tip: /nvidia-api list to see available models`, 'dim'));
          return;
        }

        // Update config file
        const { loadConfig, saveConfig } = await import('../config.js');
        const cfg = loadConfig();
        if (cfg.models[modelInfo.name]) {
          cfg.models[modelInfo.name].model = newModel;
          saveConfig(cfg);
        }
        // Update current session
        modelInfo.model = newModel;
        console.log(t(`  ✓ Switched to model: ${newModel}`, 'success'));
        if (verified === 'unverified') console.log(t(`  ⚠ Could not verify against /models (switched anyway)`, 'dim'));
        console.log(t(`  ✓ Config updated — the new model is active immediately.`, 'dim'));
        return;
      }

      console.log(t('  Usage: /nvidia-api [list|use <model-name>]', 'dim'));
      return;
    }

    case '/stats': {
      const stats = chatDb.getStats();
      console.log(t('  📊 Database stats:', 'info'));
      console.log(t(`    Conversations: ${stats.conversations}`, 'dim'));
      console.log(t(`    Messages: ${stats.totalMessages}`, 'dim'));
      console.log(t(`    Tool calls: ${stats.totalToolCalls}`, 'dim'));
      console.log(t(`    Tokens used: ${stats.totalTokens}`, 'dim'));
      return;
    }

    case '/export': {
      const format = args[0] || 'markdown';
      const result = chatDb.exportAll(format);
      if (format === 'json') {
        console.log(JSON.stringify(result.data, null, 2));
      } else {
        console.log(result.data);
      }
      return;
    }

    default:
      console.log(t(`  Unknown command: ${cmd}`, 'error'));
      console.log(t(`  Type /help for available commands.`, 'dim'));
      return;
  }
}

function printHelp() {
  console.log('');
  console.log(t('  ⚡ nammy chat commands:', 'header'));
  console.log('');
  const rows = [
    ['/exit, /q', 'Leave the chat'],
    ['/help, /h', 'Show this help'],
    ['/clear', 'Clear conversation history'],
    ['/model', 'Interactive model picker (↑/↓ + Enter) — switch live'],
    ['/model use <name>', 'Switch model by name'],
    ['/levels', 'Sliders: temperature (response style) + reasoning depth'],
    ['/models', 'List all configured models'],
    ['/clear-history', 'Clear saved ↑/↓ prompt history'],
    ['/memory [list|get|set|clear]', 'Manage persistent memory'],
    ['/session [list|clear|switch]', 'Manage sessions'],
    ['/theme [name]', 'Switch color theme'],
    ['/plan [on|off]', 'Plan mode: read-only investigation, then approve'],
    ['/auto [on|off]', 'AUTO mode: full system access, no confirmations'],
    ['/context', 'Show context window usage'],
    ['/undo', 'Restore the last checkpointed file'],
    ['/tools', 'List all available tools'],
    ['/stats', 'Show database statistics'],
    ['/export [json|markdown]', 'Export conversation history'],
    ['/nvidia-api list', 'List available models on NVIDIA NIM'],
    ['/nvidia-api use <model>', 'Switch to a different NVIDIA model'],
    ['/subagent <name> <task>', 'Spawn a subagent'],
  ];
  for (const [cmd, desc] of rows) {
    console.log(t(`    ${cmd.padEnd(30)}`, 'highlight') + t(desc, 'dim'));
  }
  console.log('');
  console.log(t('  Type any task in plain English — nammy will plan, use tools, and iterate.', 'dim'));
  console.log('');
}
