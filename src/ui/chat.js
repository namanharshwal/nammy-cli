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
import { loadProjectInstructions } from '../config.js';
import { ChatDatabase } from '../database/index.js';
import { NAMMY_DIAMOND } from './logo.js';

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
  });

  const subagentManager = new SubagentManager({
    provider, modelInfo, session, mcpManager, memory, confirmCallback,
  });

  const projectInstructions = loadProjectInstructions(session.workdir);

  // ---- Header ----
  console.log(NAMMY_DIAMOND);
  console.log(t(`  ⚡ nammy-cli — ${modelInfo.name}`, 'header'));
  console.log(t(`  ${modelInfo.name} — ${modelInfo.endpoint}`, 'dim'));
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

    // ---- Slash commands ----
    if (input.startsWith('/')) {
      await handleCommand(input, { provider, modelInfo, session, saveSessionFn, mcpManager, memory, confirmCallback, chatDb, subagentManager, rl });
      prompt();
      return;
    }

    // ---- Regular task ----
    chatDb.addUserMessage(input);
    const spinner = new Spinner(t('  thinking…', 'spinner'));
    spinner.start();

    try {
      const result = await new AgentLoop({
        provider, modelInfo, session,
        maxIterations: session.maxIterations,
        stream, mcpManager, memory, confirmCallback,
      }).run(input);

      spinner.stop();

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

      // Show metadata
      const meta = [];
      if (result.iterations > 1) meta.push(`${result.iterations} iterations`);
      if (result.usageTotals) meta.push(`${result.usageTotals.total} tokens`);
      else if (result.usage) meta.push(`${result.usage.totalTokens || result.usage.total_tokens || '?'} tokens`);
      if (!done(result)) meta.push(`incomplete`);
      if (meta.length) console.log(t(`  ${meta.join(' · ')}`, 'dim'));
      console.log('');

      chatDb.addAssistantMessage(result.text, {
        toolCalls: session.history?.filter(m => m.role === 'assistant' && m.toolCalls).slice(-1)[0]?.toolCalls || [],
        usage: result.usage,
        finishReason: result.finishReason,
        model: modelInfo.model,
      });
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
async function handleCommand(input, ctx) {
  const { provider, modelInfo, session, saveSessionFn, mcpManager, memory, confirmCallback, chatDb, subagentManager, rl } = ctx;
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
      if (args.length === 0) {
        console.log(t(`  📌 Current model: ${modelInfo.name}`, 'info'));
        console.log(t(`     Provider: ${modelInfo.provider}`, 'dim'));
        console.log(t(`     Endpoint: ${modelInfo.endpoint}`, 'dim'));
        console.log(t(`     Model ID: ${modelInfo.model}`, 'dim'));
        console.log(t(`     Key env: ${modelInfo.apiKeyEnv}`, 'dim'));
        console.log(t(`     Switch: ${tc('highlight')}nammy model use <name>${t('', 'reset')}${t(' or /models', 'dim')}`.replace(/\$\{tc\('highlight'\)\}/g, tc('highlight')).replace(/\$\{t\('', 'reset'\)\}/g, ''), 'dim'));
        return;
      }
      console.log(t('  ℹ Use: nammy model use <name> (outside chat) to switch models.', 'info'));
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
    ['/model', 'Show current model info'],
    ['/models', 'List all configured models'],
    ['/memory [list|get|set|clear]', 'Manage persistent memory'],
    ['/session [list|clear|switch]', 'Manage sessions'],
    ['/theme [name]', 'Switch color theme'],
    ['/tools', 'List all available tools'],
    ['/stats', 'Show database statistics'],
    ['/export [json|markdown]', 'Export conversation history'],
    ['/nvidia-api list', 'List available models on NVIDIA NIM'],
    ['/nvidia-api use <model>', 'Switch to a different NVIDIA model'],
    ['/stats', 'Show database statistics'],
    ['/export [json|markdown]', 'Export conversation history'],
    ['/subagent <name> <task>', 'Spawn a subagent'],
  ];
  for (const [cmd, desc] of rows) {
    console.log(t(`    ${cmd.padEnd(30)}`, 'highlight') + t(desc, 'dim'));
  }
  console.log('');
  console.log(t('  Type any task in plain English — nammy will plan, use tools, and iterate.', 'dim'));
  console.log('');
}
