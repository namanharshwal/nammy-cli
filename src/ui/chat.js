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
import { loadProjectInstructions, useModel } from '../config.js';
import { ChatDatabase } from '../database/index.js';
import { NAMMY_DIAMOND } from './logo.js';
import { arrowSelect, levelSlider } from './picker.js';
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

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: '',
    terminal: true,
    // Persisted prompt history: ↑/↓ recalls previous prompts across sessions
    history: loadPromptHistory(),
    historySize: 500,
  });
  // While an arrow-picker menu is open, swallow any 'line' the paused
  // interface might emit so leaked keys never reach the agent.
  let picking = false;

  // Mutable provider holder: /model can swap providers live (cross-dialect);
  // the agent loop reads .current on every message.
  const providerHolder = { current: provider };

  const subagentManager = new SubagentManager({
    provider, modelInfo, session, mcpManager, memory, confirmCallback,
  });

  const projectInstructions = loadProjectInstructions(session.workdir);

  // ---- Header ----
  console.log(NAMMY_DIAMOND);
  console.log(t(`  ⚡ nammy-cli — ${modelInfo.name}${session.planMode ? '  🔒 PLAN MODE (read-only)' : ''}`, 'header'));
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
  prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (!input) { prompt(); return; }
    if (picking) { prompt(); return; } // keys leaked from an open picker
    recordPrompt(input);

    // ---- Slash commands ----
    if (input.startsWith('/')) {
      await handleCommand(input, { providerHolder, modelInfo, session, saveSessionFn, mcpManager, memory, confirmCallback, chatDb, subagentManager, rl, pickingRef: { get: () => picking, set: (v) => { picking = v; } }, prompt });
      prompt();
      return;
    }

    // ---- Regular task ----
    const useStreaming = !!stream;
    let streamedReasoning = false;
    let streamedText = false;
    const spinner = useStreaming ? null : new Spinner(t('  thinking…', 'spinner'));
    if (spinner) spinner.start();

    const showToolLine = (name, input, res) => {
      if (spinner) spinner.stop();
      let brief = '';
      const firstVal = input && typeof input === 'object' ? (input.command || input.path || input.pattern || input.url || '') : '';
      if (firstVal) brief = String(firstVal).slice(0, 60);
      const tail = res?.error ? t(` → ${String(res.error).slice(0, 70)}`, 'error') : '';
      console.log(t(`  🔧 ${name}${brief ? ` — ${brief}` : ''}${tail}`, 'dim'));
      if (spinner) spinner.start();
    };

    try {
      const result = await new AgentLoop({
        provider: providerHolder.current, modelInfo, session,
        maxIterations: session.maxIterations,
        stream, mcpManager, memory, confirmCallback, chatDb,
        onReasoning: (delta) => {
          if (spinner) spinner.stop();
          if (!streamedReasoning) { process.stdout.write(t('\n  💭 ', 'dim')); streamedReasoning = true; }
          process.stdout.write(t(String(delta).replace(/\n+/g, ' '), 'dim'));
        },
        onToken: (delta) => {
          if (spinner) spinner.stop();
          if (streamedReasoning) { process.stdout.write('\n'); streamedReasoning = false; }
          if (!streamedText) { process.stdout.write('\n'); streamedText = true; }
          process.stdout.write(delta);
        },
        onToolCall: showToolLine,
      }).run(input);

      if (spinner) spinner.stop();

      // When tokens streamed live they are already on screen — skip re-render.
      if (!streamedText) {
        // Render reasoning trace (deep-thinking models), dimmed and capped
        if (result.reasoningContent) {
          console.log('');
          console.log(t(`  💭 reasoning`, 'dim'));
          const rText = String(result.reasoningContent);
          const rLines = rText.split('\n');
          const shown = rLines.slice(0, 24);
          for (const l of shown) console.log(t(`  ${(l.length > 110 ? l.slice(0, 107) + '…' : l)}`, 'dim'));
          if (rLines.length > 24) console.log(t(`  …(${rLines.length - 24} more lines)`, 'dim'));
          else if (shown.length && shown[shown.length - 1].length > 110) console.log(t('  …', 'dim'));
          console.log(t('  ' + separator(), 'border'));
        }

        // Render response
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

      // Show metadata
      const meta = [];
      if (result.iterations > 1) meta.push(`${result.iterations} iterations`);
      if (result.usageTotals) meta.push(`${result.usageTotals.total} tokens`);
      else if (result.usage) meta.push(`${result.usage.totalTokens || result.usage.total_tokens || '?'} tokens`);
      if (!done(result)) meta.push(`incomplete`);
      if (meta.length) console.log(t(`  ${meta.join(' · ')}`, 'dim'));
      console.log('');

      // Recording (user msg, tool calls, assistant reply) happens inside the
      // agent loop via the shared chatDb — one source of truth, no dupes.
      saveSessionFn(session);
    } catch (err) {
      spinner.stop();
      chatDb.addErrorMessage(err.message);
      console.log('');
      console.log(t(`  ❌ Error: ${err.message}`, 'error'));
      console.log('');
    }

    prompt();
  });

  rl.on('close', () => {
    console.log('');
    console.log(t('  ⚡ nammy-cli — goodbye!', 'accent'));
    process.exit(0);
  });
}

function done(result) {
  return result.done !== false;
}

// ---- Command handler ----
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
      rl.close();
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
      // No args → interactive antigravity-style picker with level sliders.
      const { loadConfig, saveConfig } = await import('../config.js');
      const cfg = loadConfig();
      const modelNames = Object.keys(cfg.models || {});

      if (args.length === 0) {
        if (modelNames.length === 0) {
          console.log(t('  No models configured. Run: nammy model set <name> <dialect> <endpoint> <model> <apiKeyEnv>', 'dim'));
          return;
        }
        ctx.pickingRef.set(true);
        const items = modelNames.map((name) => {
          const m = cfg.models[name];
          const isCurrent = name === modelInfo.name;
          return {
            label: `${isCurrent ? '● ' : '○ '}${name}`,
            hint: `${m.provider} · ${m.model}`,
          };
        });
        items.push({ label: '⚙  Adjust levels', hint: 'temperature · reasoning depth' });
        const startIdx = Math.max(0, modelNames.indexOf(modelInfo.name));
        console.log('');
        const choice = await arrowSelect({
          title: `Select model (current: ${modelInfo.name})`,
          items,
          start: startIdx,
          rl,
        });
        ctx.pickingRef.set(false);
        console.log('');

        if (choice === -1) { ctx.prompt(); return; }
        if (choice === modelNames.length) {
          await handleCommand('/levels', ctx);
          ctx.prompt();
          return;
        }

        const targetName = modelNames[choice];
        if (targetName === modelInfo.name) {
          console.log(t(`  📌 Already on ${targetName}`, 'dim'));
          ctx.prompt();
          return;
        }
        switchModel(ctx, cfg, targetName, modelInfo);
        ctx.prompt();
        return;
      }

      // /model use <name> still works for typed switching
      if (args[0] === 'use' && args[1]) {
        const targetName = args[1];
        if (!cfg.models[targetName]) {
          console.log(t(`  ✗ Unknown model '${targetName}'. Configured: ${modelNames.join(', ')}`, 'error'));
          return;
        }
        switchModel(ctx, cfg, targetName, modelInfo);
        return;
      }
      console.log(t('  Usage: /model  (interactive picker) · /model use <name>', 'dim'));
      return;
    }

    case '/levels': {
      // Interactive level sliders for the CURRENT model, applied live.
      const { loadConfig, saveConfig } = await import('../config.js');
      const cfg = loadConfig();
      const TEMP_LEVELS = [
        { label: 'Precision', value: 0.2, hint: 'exact code & facts' },
        { label: 'Balanced', value: 0.4, hint: 'default accuracy' },
        { label: 'Creative', value: 0.8, hint: 'brainstorming, prose' },
      ];
      const TOKEN_LEVELS = [
        { label: 'Standard', value: 4096, hint: 'fast' },
        { label: 'Deep', value: 8192, hint: 'thorough reasoning' },
        { label: 'Maximum', value: 16384, hint: 'longest chains' },
      ];
      const curTempIdx = Math.max(0, TEMP_LEVELS.findIndex((l) => l.value === (session.temperature ?? 0.4)));
      const curTokIdx = Math.max(0, TOKEN_LEVELS.findIndex((l) => l.value === (session.maxTokens ?? 8192)));

      ctx.pickingRef.set(true);
      console.log('');
      const tempIdx = await levelSlider({
        title: 'Response style (temperature)',
        levels: TEMP_LEVELS,
        start: curTempIdx === -1 ? 1 : curTempIdx,
        rl,
      });
      let tokIdx = -1;
      if (tempIdx !== -1) {
        tokIdx = await levelSlider({
          title: 'Reasoning depth (max output tokens)',
          levels: TOKEN_LEVELS,
          start: curTokIdx === -1 ? 1 : curTokIdx,
          rl,
        });
      }
      ctx.pickingRef.set(false);
      console.log('');
      if (tempIdx === -1) { console.log(t('  Levels unchanged.', 'dim')); ctx.prompt(); return; }
      session.temperature = TEMP_LEVELS[tempIdx].value;
      if (tokIdx !== -1) session.maxTokens = TOKEN_LEVELS[tokIdx].value;
      if (cfg.models[modelInfo.name]) {
        cfg.models[modelInfo.name].temperature = session.temperature;
        if (tokIdx !== -1) cfg.models[modelInfo.name].maxTokens = session.maxTokens;
        saveConfig(cfg);
      }
      console.log(t(`  ✓ Levels applied: temperature ${session.temperature} (${TEMP_LEVELS[tempIdx].label})`, 'success'));
      if (tokIdx !== -1) console.log(t(`  ✓ Reasoning depth: ${session.maxTokens} tokens (${TOKEN_LEVELS[tokIdx].label})`, 'success'));
      ctx.prompt();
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
