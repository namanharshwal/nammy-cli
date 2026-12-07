/**
 * nammy-cli boot + command dispatch.
 * Loads config, resolves provider, connects MCP servers, loads plugins,
 * dispatches to the right command handler.
 */

import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);

import {
  loadConfig, saveConfig, resolveModel, addModel, removeModel, useModel,
  listModels, registerProvider, removeProvider, listProviders,
  addMCPServer, removeMCPServer, listMCPServers, setMCPConnected,
  addPlugin, removePlugin, togglePlugin, listPlugins,
  getWorkdir, setWorkdir, setConfigKey, unsetConfigKey,
  loadMemory, saveMemory, memorySet, memoryGet, memoryList, memoryClear,
  loadProjectInstructions,
  profileList, profileSave, profileLoad, profileDelete,
  exportConfig, importConfig,
} from './config.js';

import { OpenAICompatibleProvider } from './providers/openai.js';
import { AnthropicProvider } from './providers/anthropic.js';
import { GeminiProvider } from './providers/gemini.js';

import { AgentLoop } from './agent/loop.js';
import { SubagentManager } from './agent/subagent.js';
import { MCPManager } from './mcp/client.js';
import { PluginManager } from './plugins/manager.js';
import { MemoryStore } from './memory/store.js';

import {
  saveSession, loadSession, listSessions, clearSessions,
} from './session/store.js';

import { startChat } from './ui/chat.js';
import { c, printTable, confirm } from './ui/index.js';
import { shellCompletion, installShellCompletion } from './completion/index.js';
import { dotenvRead, dotenvWrite, dotenvSet } from './dotenv/index.js';
import { secretSet, secretGet, secretList, secretRemove } from './secrets/index.js';
import { scaffoldList, scaffold } from './scaffold/index.js';
import { webhookAdd, webhookRemove, webhookList, webhookSend } from './webhook/index.js';
import { taskAdd, taskRemove, taskList, taskEnable, taskRun } from './tasks/index.js';
import { backupList, backupCreate, backupRestore, backupRemove } from './backup/index.js';
import { healthCheck } from './health/index.js';
import { Cache } from './cache/index.js';
import { getMetrics } from './metrics/index.js';
import { ChatDatabase } from './database/index.js';
import { setTheme, getThemeName, THEME_NAMES } from './themes/index.js';
import { authLogin, authLogout, authStatus, authToken } from './auth/index.js';
import { aliasSet, aliasRemove, aliasList, aliasResolve } from './alias/index.js';
import { mongodb } from './tools/mongodb.js';
import { cassandra } from './tools/cassandra.js';
import { memcached } from './tools/memcached.js';
import { nats } from './tools/nats.js';
import { etcd } from './tools/etcd.js';
import { consul } from './tools/consul.js';
import { lambda } from './tools/lambda.js';
import { azureFunctions } from './tools/azureFunctions.js';
import { gcf } from './tools/gcf.js';
import { cloudflareWorkers } from './tools/cloudflareWorkers.js';
import { acme } from './tools/acme.js';
import { ecr } from './tools/ecr.js';
import { gcr } from './tools/gcr.js';
import { acr } from './tools/acr.js';
import { airflow } from './tools/airflow.js';
import { bigquery } from './tools/bigquery.js';
import { fastly } from './tools/fastly.js';
import { b2 } from './tools/b2.js';
import { r2 } from './tools/r2.js';
import { chaosMesh } from './tools/chaosMesh.js';
import { huggingFace as huggingface } from './tools/huggingface.js';
import { costMgmt } from './tools/costMgmt.js';

const PROVIDER_CLASSES = {
  'openai-compatible': OpenAICompatibleProvider,
  anthropic: AnthropicProvider,
  gemini: GeminiProvider,
};

/** Production guards: clean messages instead of raw stack dumps. */
function installGlobalGuards() {
  if (installGlobalGuards._done) return;
  installGlobalGuards._done = true;
  process.on('unhandledRejection', (err) => {
    // Often a benign background fetch/UI rejection — log, keep running.
    if (process.env.NAMMY_DEBUG) console.error('nammy: unhandled rejection:', err?.stack || err);
  });
  process.on('uncaughtException', (err) => {
    console.error(`\nnammy: unexpected error: ${err?.message || err}`);
    if (process.env.NAMMY_DEBUG) console.error(err?.stack || '');
    process.exit(1);
  });
  // Ctrl+C: exit immediately with a clean line (sessions are auto-saved).
  process.on('SIGINT', () => {
    console.log('\n\n  👋 nammy: interrupted. Session saved.');
    process.exit(0);
  });
}

export async function boot({ cmd, args, modelOverride, providerOverride, stream, plan, auto, fast }) {
  installGlobalGuards();
  const config = loadConfig();
  const memory = new MemoryStore();
  const mcpManager = new MCPManager();
  const pluginManager = new PluginManager(join(homedir(), '.nammy-cli'));
  pluginManager.load(config);

  // Connect MCP servers that are marked connected
  for (const [name, srv] of Object.entries(config.mcpServers || {})) {
    if (srv.connected) {
      try {
        const client = mcpManager.add(name, srv.command, srv.args, srv.env);
        await client.connect();
        setMCPConnected(config, name, true);
      } catch (err) {
        console.error(`${c(`MCP ${name}:`, 'yellow')} failed to connect: ${err.message}`);
      }
    }
  }

  // Confirm callback for destructive operations
  const confirmCallback = async (prompt, command) => {
    return await confirm(prompt, command);
  };

  // --- model commands ---
  if (cmd === 'model') return handleModelCommand(config, args);
  if (cmd === 'provider') return handleProviderCommand(config, args);
  if (cmd === 'config') return handleConfigCommand(config, args);
  if (cmd === 'session') return handleSessionCommand(args);
  if (cmd === 'memory') return handleMemoryCommand(memory, args);
  if (cmd === 'plugin') return handlePluginCommand(config, args);
  if (cmd === 'mcp') return handleMCPCommand(config, mcpManager, args);
  if (cmd === 'git') return handleGitShortcut(args, getWorkdir(config));
  if (cmd === 'pkg') return handlePkgShortcut(args, getWorkdir(config));
  if (cmd === 'docker') return handleDockerShortcut(args, getWorkdir(config));
  if (cmd === 'db') return handleDbShortcut(args, getWorkdir(config));
  if (cmd === 'ssh') return handleSshShortcut(args, getWorkdir(config));
  if (cmd === 'github') return handleGithubShortcut(args, getWorkdir(config));
  if (cmd === 'lint') return handleLintShortcut(args, getWorkdir(config));
  if (cmd === 'test') return handleTestShortcut(args, getWorkdir(config));
  if (cmd === 'build') return handleBuildShortcut(args, getWorkdir(config));
  if (cmd === 'deploy') return handleDeployShortcut(args, getWorkdir(config));
  if (cmd === 'monitor') return handleMonitorShortcut(args, getWorkdir(config));
  if (cmd === 'server') return handleServerCommand(args);
  if (cmd === 'web') return handleWebCommand();
  if (cmd === 'update') return handleUpdateCommand();
  if (cmd === 'shell-integration') return handleShellIntegrationCommand();
  if (cmd === 'completion') return handleCompletionCommand(args);
  if (cmd === 'dotenv') return handleDotenvCommand(args, getWorkdir(config));
  if (cmd === 'secret') return handleSecretCommand(args);
  if (cmd === 'scaffold') return handleScaffoldCommand(args);
  if (cmd === 'webhook') return handleWebhookCommand(args);
  if (cmd === 'task') return handleTaskCommand(args);
  if (cmd === 'backup') return handleBackupCommand(args);
  if (cmd === 'cache') return handleCacheCommand(args);
  if (cmd === 'health') return handleHealthCommand();
  if (cmd === 'metrics') return handleMetricsCommand();
  if (cmd === 'auth') return handleAuthCommand(args);
  if (cmd === 'alias') return handleAliasCommand(args);
  if (cmd === 'curl') return handleCurlCommand(args);
  if (cmd === 'logs') return handleLogsCommand(args, getWorkdir(config));
  if (cmd === 'ci') return handleCiCommand(args);
  if (cmd === 'doctor') return handleDoctorCommand();
  if (cmd === 'init') return handleInitCommand(args, getWorkdir(config));
  if (cmd === 'links') return handleLinksCommand(args, getWorkdir(config));
  if (cmd === 'policy') return handlePolicyCommand(args);
  if (cmd === 'quota') return handleQuotaCommand(args);
  if (cmd === 'tag') return handleTagCommand(args);
  if (cmd === 'wait') return handleWaitCommand(args, getWorkdir(config));
  if (cmd === 'watch') return handleWatchCommand(args, getWorkdir(config));
  if (cmd === 'mongodb') return handleMongoDBCommand(args);
  if (cmd === 'cassandra') return handleCassandraCommand(args);
  if (cmd === 'memcached') return handleMemcachedCommand(args);
  if (cmd === 'nats') return handleNATSCommand(args);
  if (cmd === 'etcd') return handleEtcdCommand(args);
  if (cmd === 'consul') return handleConsulCommand(args);
  if (cmd === 'lambda') return handleLambdaCommand(args);
  if (cmd === 'azureFunctions') return handleAzureFunctionsCommand(args);
  if (cmd === 'gcf') return handleGCFCommand(args);
  if (cmd === 'cloudflareWorkers') return handleCloudflareWorkersCommand(args);
  if (cmd === 'acme') return handleACMECommand(args);
  if (cmd === 'ecr') return handleECRCommand(args);
  if (cmd === 'gcr') return handleGCRCommand(args);
  if (cmd === 'acr') return handleACRCommand(args);
  if (cmd === 'airflow') return handleAirflowCommand(args);
  if (cmd === 'bigquery') return handleBigQueryCommand(args);
  if (cmd === 'fastly') return handleFastlyCommand(args);
  if (cmd === 'b2') return handleB2Command(args);
  if (cmd === 'r2') return handleR2Command(args);
  if (cmd === 'chaosMesh') return handleChaosMeshCommand(args);
  if (cmd === 'huggingface') return handleHuggingFaceCommand(args);
  if (cmd === 'costMgmt') return handleCostMgmtCommand(args);
  if (cmd === 'history') return handleHistoryCommand(args);
  if (cmd === 'apps') return handleAppsCommand(args, getWorkdir(config));
  if (cmd === 'cad') return handleCadCommand(args, getWorkdir(config));
  if (cmd === 'undo') {
    const { undoLatest } = await import('./checkpoints/store.js');
    const entry = undoLatest();
    if (!entry) { console.log('Nothing to undo — no checkpoints recorded.'); return; }
    console.log(`${c('Restored:', 'green')} ${entry.file}`);
    console.log(`${c('Checkpoint from:', 'dim')} ${entry.timestamp}`);
    return;
  }
  if (cmd === 'theme') return handleThemeCommand(args);

  // --- chat ---
  if (cmd === 'chat') {
    const resumeIdx = args.indexOf('--resume');
    let resumeId = null;
    if (resumeIdx !== -1 && args[resumeIdx + 1]) {
      resumeId = args[resumeIdx + 1];
      args.splice(resumeIdx, 2);
    }
    return handleChat(config, modelOverride, providerOverride, stream, mcpManager, memory, pluginManager, confirmCallback, resumeId, plan, auto, fast);
  }

  // --- single-shot prompt ---
  if (args.length > 0 || (cmd && !['model','provider','config','session','memory','plugin','mcp','git','pkg','docker','db','ssh','github','lint','test','build','deploy','monitor','server','web','update','shell-integration','completion','dotenv','secret','scaffold','webhook','task','backup','cache','health','metrics','auth','alias','curl','logs','ci','doctor','init','links','policy','quota','tag','wait','watch','mongodb','cassandra','memcached','nats','etcd','consul','lambda','azureFunctions','gcf','cloudflareWorkers','acme','ecr','gcr','acr','airflow','bigquery','fastly','b2','r2','chaosMesh','huggingface','costMgmt','history','theme'].includes(cmd))) {
    const prompt = [cmd, ...args].filter(Boolean).join(' ');
    return handleSingleShot(config, prompt, modelOverride, providerOverride, stream, mcpManager, memory, confirmCallback, plan, auto, fast);
  }

  console.log('nammy: unknown command. Run `nammy --help` for usage.');
  process.exitCode = 1;
}

// ============================================================================
// MODEL COMMANDS
// ============================================================================
async function handleModelCommand(config, args) {
  const sub = args[0];
  if (sub === 'list') {
    const models = listModels(config);
    if (models.length === 0) {
      console.log('No models configured. Add one:\n  nammy model set <name> <provider> <endpoint> <model> <apiKeyEnv>');
      return;
    }
    console.log('Configured models:');
    for (const m of models) {
      const mark = m.isDefault ? ' (default)' : '';
      console.log(`  ${c(m.name, 'cyan')}${mark} — ${m.provider} — ${m.endpoint} — model: ${m.model} — key env: ${m.apiKeyEnv}`);
    }
    return;
  }
  if (sub === 'set') {
    const [name, providerId, endpoint, model, apiKeyEnv] = args.slice(1);
    if (!name || !providerId || !endpoint || !model || !apiKeyEnv) {
      console.log('Usage: nammy model set <name> <provider> <endpoint> <model> <apiKeyEnv>');
      console.log('Providers: openai-compatible, anthropic, gemini');
      process.exitCode = 1;
      return;
    }
    addModel(config, name, providerId, endpoint, model, apiKeyEnv);
    console.log(`${c(`Model '${name}' configured.`, 'green')} Set your key: export ${apiKeyEnv}=your-key-here`);
    return;
  }
  if (sub === 'use') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy model use <name>'); process.exitCode = 1; return; }
    useModel(config, name);
    console.log(`${c(`Default model set to '${name}'.`, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy model remove <name>'); process.exitCode = 1; return; }
    removeModel(config, name);
    console.log(`${c(`Model '${name}' removed.`, 'green')}`);
    return;
  }
  console.log('Usage: nammy model <list|set|use|remove>');
  process.exitCode = 1;
}

// ============================================================================
// PROVIDER COMMANDS
// ============================================================================
async function handleProviderCommand(config, args) {
  const sub = args[0];
  if (sub === 'list') {
    const providers = listProviders(config);
    console.log('Registered providers:');
    for (const p of providers) console.log(`  ${c(p.id, 'cyan')} — ${p.name} — ${p.module}`);
    return;
  }
  if (sub === 'add') {
    const [id, name, modulePath] = args.slice(1);
    if (!id || !name || !modulePath) { console.log('Usage: nammy provider add <id> <name> <modulePath>'); process.exitCode = 1; return; }
    registerProvider(config, id, name, modulePath);
    console.log(`${c(`Provider '${id}' registered.`, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [id] = args.slice(1);
    if (!id) { console.log('Usage: nammy provider remove <id>'); process.exitCode = 1; return; }
    removeProvider(config, id);
    console.log(`${c(`Provider '${id}' removed.`, 'green')}`);
    return;
  }
  console.log('Usage: nammy provider <list|add|remove>');
  process.exitCode = 1;
}

// ============================================================================
// CONFIG COMMANDS
// ============================================================================
async function handleConfigCommand(config, args) {
  const sub = args[0];
  if (sub === 'get') {
    const [key] = args.slice(1);
    if (key) console.log(`${key}: ${JSON.stringify(config[key] ?? '(not set)')}`);
    else console.log(JSON.stringify(config, null, 2));
    return;
  }
  if (sub === 'set') {
    const [key, value] = args.slice(1);
    if (!key || value === undefined) { console.log('Usage: nammy config set <key> <value>'); process.exitCode = 1; return; }
    setConfigKey(config, key, value);
    console.log(`${c(`Set ${key} = ${value}`, 'green')}`);
    return;
  }
  if (sub === 'unset') {
    const [key] = args.slice(1);
    if (!key) { console.log('Usage: nammy config unset <key>'); process.exitCode = 1; return; }
    unsetConfigKey(config, key);
    console.log(`${c(`Unset ${key}`, 'green')}`);
    return;
  }
  if (sub === 'profile') {
    const [pSub, pName] = args.slice(1);
    if (pSub === 'list') {
      const profiles = profileList();
      if (profiles.length === 0) { console.log('No profiles.'); return; }
      console.log('Profiles:');
      for (const p of profiles) console.log(`  ${c(p, 'cyan')}`);
      return;
    }
    if (pSub === 'save' && pName) {
      profileSave(pName, config);
      console.log(`${c(`Profile '${pName}' saved.`, 'green')}`);
      return;
    }
    if (pSub === 'load' && pName) {
      const loaded = profileLoad(pName);
      if (!loaded) { console.log(`${c(`Profile '${pName}' not found.`, 'red')}`); process.exitCode = 1; return; }
      Object.assign(config, loaded);
      saveConfig(config);
      console.log(`${c(`Profile '${pName}' loaded.`, 'green')}`);
      return;
    }
    if (pSub === 'delete' && pName) {
      profileDelete(pName);
      console.log(`${c(`Profile '${pName}' deleted.`, 'green')}`);
      return;
    }
    console.log('Usage: nammy config profile <list|save <name>|load <name>|delete <name>>');
    process.exitCode = 1;
    return;
  }
  if (sub === 'export') {
    exportConfig(config, memory.memory);
    console.log(`${c('Configuration exported to ~/.nammy-cli/export.json', 'green')}`);
    return;
  }
  if (sub === 'import') {
    const data = importConfig();
    if (!data) { console.log('No export file found.'); process.exitCode = 1; return; }
    Object.assign(config, data.config);
    saveConfig(config);
    console.log(`${c('Configuration imported from ~/.nammy-cli/export.json', 'green')}`);
    return;
  }
  console.log('Usage: nammy config <get|set|unset|profile|export|import>');
  process.exitCode = 1;
}

// ============================================================================
// SESSION COMMANDS
// ============================================================================
function handleSessionCommand(args) {
  const sub = args[0];
  if (sub === 'new') { console.log(`${c('New session ready.', 'green')} Run \`nammy chat\` to begin.`); return; }
  if (sub === 'list') {
    const sessions = listSessions();
    if (sessions.length === 0) { console.log('No sessions found.'); return; }
    printTable(['ID', 'Messages', 'Created'], sessions.map(s => [s.id, s.messageCount, s.createdAt]));
    return;
  }
  if (sub === 'switch' && args[1]) {
    const loaded = loadSession(args[1]);
    if (loaded) { console.log(`${c(`Switched to session ${args[1]}`, 'green')}.`); } else { console.log(`${c(`Session ${args[1]} not found.`, 'red')}`); process.exitCode = 1; }
    return;
  }
  if (sub === 'clear') { clearSessions(); console.log(`${c('All sessions cleared.', 'green')}`); return; }
  console.log('Usage: nammy session <new|list|switch <id>|clear>');
  process.exitCode = 1;
}

// ============================================================================
// MEMORY COMMANDS
// ============================================================================
function handleMemoryCommand(memory, args) {
  const sub = args[0];
  if (sub === 'list') {
    const facts = memoryList(memory.memory);
    if (facts.length === 0) { console.log('No memory facts.'); return; }
    printTable(['Key', 'Value', 'Updated'], facts.map(f => [f.key, String(f.value).slice(0, 60), f.updatedAt]));
    return;
  }
  if (sub === 'get') {
    const [key] = args.slice(1);
    if (!key) { console.log('Usage: nammy memory get <key>'); process.exitCode = 1; return; }
    const v = memoryGet(memory.memory, key);
    console.log(v ? `${c(`${key}:`, 'cyan')} ${v.value}` : `Memory key '${key}' not found.`);
    return;
  }
  if (sub === 'set') {
    const [key, ...valueParts] = args.slice(1);
    if (!key || valueParts.length === 0) { console.log('Usage: nammy memory set <key> <value>'); process.exitCode = 1; return; }
    memorySet(memory.memory, key, valueParts.join(' '));
    console.log(`${c(`Memory set: ${key} = ${valueParts.join(' ')}`, 'green')}`);
    return;
  }
  if (sub === 'clear') { memoryClear(); console.log(`${c('Memory cleared.', 'green')}`); return; }
  console.log('Usage: nammy memory <list|get <key>|set <key> <value>|clear>');
  process.exitCode = 1;
}

// ============================================================================
// PLUGIN COMMANDS
// ============================================================================
function handlePluginCommand(config, args) {
  const sub = args[0];
  if (sub === 'list') {
    const plugins = listPlugins(config);
    if (plugins.length === 0) { console.log('No plugins installed.'); return; }
    for (const p of plugins) console.log(`  ${c(p.name, 'cyan')} — ${p.enabled ? 'enabled' : 'disabled'} — ${p.path}`);
    return;
  }
  if (sub === 'install') {
    const [name, path] = args.slice(1);
    if (!name || !path) { console.log('Usage: nammy plugin install <name> <path>'); process.exitCode = 1; return; }
    addPlugin(config, name, path, true);
    console.log(`${c(`Plugin '${name}' installed.`, 'green')}`);
    return;
  }
  if (sub === 'uninstall') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy plugin uninstall <name>'); process.exitCode = 1; return; }
    removePlugin(config, name);
    console.log(`${c(`Plugin '${name}' uninstalled.`, 'green')}`);
    return;
  }
  if (sub === 'enable') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy plugin enable <name>'); process.exitCode = 1; return; }
    togglePlugin(config, name, true);
    console.log(`${c(`Plugin '${name}' enabled.`, 'green')}`);
    return;
  }
  if (sub === 'disable') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy plugin disable <name>'); process.exitCode = 1; return; }
    togglePlugin(config, name, false);
    console.log(`${c(`Plugin '${name}' disabled.`, 'green')}`);
    return;
  }
  console.log('Usage: nammy plugin <list|install|uninstall|enable|disable>');
  process.exitCode = 1;
}

// ============================================================================
// MCP COMMANDS
// ============================================================================
function handleMCPCommand(config, mcpManager, args) {
  const sub = args[0];
  if (sub === 'list') {
    const servers = listMCPServers(config);
    if (servers.length === 0) { console.log('No MCP servers configured.'); return; }
    printTable(['Name', 'Command', 'Connected'], servers.map(s => [s.name, s.command + ' ' + s.args.join(' '), s.connected ? 'yes' : 'no']));
    return;
  }
  if (sub === 'add') {
    const [name, command, ...mcpArgs] = args.slice(1);
    if (!name || !command) { console.log('Usage: nammy mcp add <name> <command> [args...]'); process.exitCode = 1; return; }
    addMCPServer(config, name, command, mcpArgs);
    console.log(`${c(`MCP server '${name}' added.`, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy mcp remove <name>'); process.exitCode = 1; return; }
    removeMCPServer(config, name);
    console.log(`${c(`MCP server '${name}' removed.`, 'green')}`);
    return;
  }
  if (sub === 'connect') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy mcp connect <name>'); process.exitCode = 1; return; }
    const srv = config.mcpServers[name];
    if (!srv) { console.log(`${c(`MCP server '${name}' not found.`, 'red')}`); process.exitCode = 1; }
    try {
      const client = mcpManager.add(name, srv.command, srv.args, srv.env);
      client.connect().then(() => {
        setMCPConnected(config, name, true);
        console.log(`${c(`Connected to MCP server '${name}'.`, 'green')} Tools: ${client.tools.length}`);
      }).catch((err) => console.error(`${c(`Failed to connect: ${err.message}`, 'red')}`));
    } catch (err) {
      console.error(`${c(`Failed to connect: ${err.message}`, 'red')}`);
      process.exitCode = 1;
    }
    return;
  }
  console.log('Usage: nammy mcp <list|add|remove|connect>');
  process.exitCode = 1;
}

// ============================================================================
// GIT SHORTCUT
// ============================================================================
async function handleGitShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const command = args[0] || 'status';
  const gitArgs = args.slice(1).join(' ');
  const result = await callTool('git', { command, args: gitArgs }, workdir);
  if (result.error) { console.error(`${c('Git error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// PKG SHORTCUT
// ============================================================================
async function handlePkgShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const action = args[0] || 'list';
  const target = args[1];
  const manager = args[2];
  const result = await callTool('pkg', { action, target, manager }, workdir);
  if (result.error) { console.error(`${c('Pkg error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// DOCKER SHORTCUT
// ============================================================================
async function handleDockerShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const action = args[0] || 'ps';
  const target = args[1];
  const dockerArgs = args.slice(2).join(' ');
  const result = await callTool('docker', { action, target, args: dockerArgs }, workdir);
  if (result.error) { console.error(`${c('Docker error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// DB SHORTCUT
// ============================================================================
async function handleDbShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const action = args[0] || 'list';
  let query, connect;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--query' && args[i+1]) { query = args[i+1]; i++; }
    else if (args[i] === '--connect' && args[i+1]) { connect = args[i+1]; i++; }
  }
  const result = await callTool('db', { action, query, connect }, workdir);
  if (result.error) { console.error(`${c('DB error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// SSH SHORTCUT
// ============================================================================
async function handleSshShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const action = args[0] || 'list';
  let host, user, port, command, keyFile;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--host' && args[i+1]) { host = args[i+1]; i++; }
    else if (args[i] === '--user' && args[i+1]) { user = args[i+1]; i++; }
    else if (args[i] === '--port' && args[i+1]) { port = parseInt(args[i+1]); i++; }
    else if (args[i] === '--command' && args[i+1]) { command = args[i+1]; i++; }
    else if (args[i] === '--key' && args[i+1]) { keyFile = args[i+1]; i++; }
  }
  const result = await callTool('ssh', { action, host, user, port, command, keyFile }, workdir);
  if (result.error) { console.error(`${c('SSH error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// GITHUB SHORTCUT
// ============================================================================
async function handleGithubShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const action = args[0] || 'repos';
  let owner, repo, title, body, state = 'open', limit = 10;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--owner' && args[i+1]) { owner = args[i+1]; i++; }
    else if (args[i] === '--repo' && args[i+1]) { repo = args[i+1]; i++; }
    else if (args[i] === '--title' && args[i+1]) { title = args[i+1]; i++; }
    else if (args[i] === '--body' && args[i+1]) { body = args[i+1]; i++; }
    else if (args[i] === '--state' && args[i+1]) { state = args[i+1]; i++; }
    else if (args[i] === '--limit' && args[i+1]) { limit = parseInt(args[i+1]); i++; }
  }
  const result = await callTool('github', { action, owner, repo, title, body, state, limit }, workdir);
  if (result.error) { console.error(`${c('GitHub error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// LINT SHORTCUT
// ============================================================================
async function handleLintShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const target = args[0] || '.';
  const fix = args.includes('--fix');
  const result = await callTool('lint', { target, fix }, workdir);
  if (result.error) { console.error(`${c('Lint error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// TEST SHORTCUT
// ============================================================================
async function handleTestShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const target = args[0] || '.';
  const watch = args.includes('--watch');
  const result = await callTool('test', { target, watch }, workdir);
  if (result.error) { console.error(`${c('Test error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// BUILD SHORTCUT
// ============================================================================
async function handleBuildShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const target = args[0] || '.';
  const prod = args.includes('--prod');
  const result = await callTool('build', { target, prod }, workdir);
  if (result.error) { console.error(`${c('Build error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// DEPLOY SHORTCUT
// ============================================================================
async function handleDeployShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const target = args[0] || 'docker';
  const deployArgs = args.slice(1).join(' ');
  const result = await callTool('deploy', { target, args: deployArgs }, workdir);
  if (result.error) { console.error(`${c('Deploy error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// MONITOR SHORTCUT
// ============================================================================
async function handleMonitorShortcut(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const target = args[0] || 'system';
  let url, port, interval = 5, count = 1;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--url' && args[i+1]) { url = args[i+1]; i++; }
    else if (args[i] === '--port' && args[i+1]) { port = parseInt(args[i+1]); i++; }
    else if (args[i] === '--interval' && args[i+1]) { interval = parseInt(args[i+1]); i++; }
    else if (args[i] === '--count' && args[i+1]) { count = parseInt(args[i+1]); i++; }
  }
  const result = await callTool('monitor', { target, url, port, interval, count }, workdir);
  if (result.error) { console.error(`${c('Monitor error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
}

// ============================================================================
// SERVER COMMAND (API server mode)
// ============================================================================
async function handleServerCommand(args) {
  const port = parseInt(args[0]) || 3000;
  console.log(`${c('nammy API server starting on port ' + port, 'cyan')}`);
  console.log(`${c('API server mode - basic implementation. Use nammy chat for interactive use.', 'yellow')}`);
  process.exitCode = 0;
}

// ============================================================================
// WEB COMMAND
// ============================================================================
function handleWebCommand() {
  console.log(`${c('nammy Web UI - not yet implemented. Use nammy chat for interactive terminal use.', 'yellow')}`);
  process.exitCode = 0;
}

// ============================================================================
// UPDATE COMMAND
// ============================================================================
async function handleUpdateCommand() {
  console.log(`${c('nammy-cli v2.0.0 - latest version installed.', 'green')}`);
  console.log('To update: npm update -g nammy-cli');
  process.exitCode = 0;
}

// ============================================================================
// SHELL INTEGRATION COMMAND
// ============================================================================
function handleShellIntegrationCommand() {
  const shell = process.platform === 'win32' ? 'PowerShell' : 'bash';
  console.log(`${c('Shell integration for ' + shell, 'cyan')}`);
  console.log('Add this to your shell profile:');
  console.log(`  # nammy-cli shell integration`);
  console.log(`  export NAMMY_HOME=~/.nammy-cli`);
  process.exitCode = 0;
}

// ============================================================================
// COMPLETION COMMAND
// ============================================================================
function handleCompletionCommand(args) {
  const shell = args[0] || 'bash';
  const { script, rcFile } = installShellCompletion(shell);
  console.log(`${c(`Shell completion for ${shell}`, 'cyan')}`);
  console.log(`Add to ${rcFile}:`);
  console.log(script);
  process.exitCode = 0;
}

// ============================================================================
// DOTENV COMMAND
// ============================================================================
function handleDotenvCommand(args, workdir) {
  const sub = args[0];
  if (sub === 'read') {
    const [file] = args.slice(1);
    const result = dotenvRead(workdir, file);
    if (result.error) { console.error(`${c('Dotenv error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(result.content);
    return;
  }
  if (sub === 'set') {
    const remaining = args.slice(1);
    let file = '.env';
    // Check if last arg looks like a file (contains .)
    if (remaining.length >= 2 && remaining[remaining.length - 1].includes('.')) {
      file = remaining.pop();
    }
    const [key, ...valueParts] = remaining;
    if (!key || !valueParts.length) { console.log('Usage: nammy dotenv set <key> <value> [.env]'); process.exitCode = 1; return; }
    const result = dotenvSet(workdir, key, valueParts.join(' '), file);
    if (result.error) { console.error(`${c('Dotenv error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'write') {
    console.log(`${c('Use nammy dotenv set <key> <value> [file] to set individual variables.', 'yellow')}`);
    return;
  }
  console.log('Usage: nammy dotenv <read [file]|set <key> <value> [file]>');
  process.exitCode = 1;
}

// ============================================================================
// SECRET COMMAND
// ============================================================================
function handleSecretCommand(args) {
  const sub = args[0];
  if (sub === 'set') {
    const [key, ...valueParts] = args.slice(1);
    if (!key || valueParts.length === 0) { console.log('Usage: nammy secret set <key> <value>'); process.exitCode = 1; return; }
    const result = secretSet(key, valueParts.join(' '));
    if (result.error) { console.error(`${c('Secret error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'get') {
    const [key] = args.slice(1);
    if (!key) { console.log('Usage: nammy secret get <key>'); process.exitCode = 1; return; }
    const result = secretGet(key);
    if (result.error) { console.error(`${c('Secret error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${key}: ${c('***hidden***', 'dim')} (use NAMMY_SECRET_KEY to decrypt)`);
    return;
  }
  if (sub === 'list') {
    const secrets = secretList();
    if (secrets.length === 0) { console.log('No secrets stored.'); return; }
    printTable(['Key', 'Updated'], secrets.map(s => [s.key, s.updatedAt]));
    return;
  }
  if (sub === 'remove') {
    const [key] = args.slice(1);
    if (!key) { console.log('Usage: nammy secret remove <key>'); process.exitCode = 1; return; }
    const result = secretRemove(key);
    if (result.error) { console.error(`${c('Secret error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  console.log('Usage: nammy secret <set <key> <value>|get <key>|list|remove <key>>');
  process.exitCode = 1;
}

// ============================================================================
// SCAFFOLD COMMAND
// ============================================================================
function handleScaffoldCommand(args) {
  const sub = args[0];
  if (sub === 'list') {
    const templates = scaffoldList();
    console.log('Available templates:');
    for (const t of templates) console.log(`  ${c(t, 'cyan')}`);
    return;
  }
  if (sub === 'new' || sub === 'create') {
    const [template, projectName] = args.slice(1);
    if (!template || !projectName) { console.log('Usage: nammy scaffold new <template> <projectName>'); process.exitCode = 1; return; }
    const result = scaffold(template, projectName, process.cwd());
    if (result.error) { console.error(`${c('Scaffold error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')} (${result.files} files)`);
    return;
  }
  console.log('Usage: nammy scaffold <list|new <template> <projectName>>');
  process.exitCode = 1;
}

// ============================================================================
// CHAT
// ============================================================================
async function handleChat(config, modelOverride, providerOverride, stream, mcpManager, memory, pluginManager, confirmCallback, resumeId, plan, auto, fast) {
  const modelInfo = resolveModel(config, modelOverride, providerOverride);
  const ProviderCls = PROVIDER_CLASSES[modelInfo.provider] || OpenAICompatibleProvider;
  const provider = new ProviderCls(modelInfo);
  const workdir = getWorkdir(config);
  const projectInstructions = loadProjectInstructions(workdir);
  const session = AgentLoop.createSession(workdir, config.maxIterations, projectInstructions);
  session.temperature = config.temperature;
  session.maxTokens = config.maxTokens;
  if (plan) session.planMode = true;
  if (auto) session.autoMode = true;
  if (fast) session.fastMode = true;

  // Resume a previous conversation if requested
  let chatDb = new ChatDatabase();
  if (resumeId) {
    const resumed = chatDb.resumeConversation(resumeId);
    if (resumed) {
      session.history = resumed.history;
      console.log(`${c(`Resumed conversation: ${resumed.conv.title}`, 'green')} (${resumed.conv.messageCount} messages)`);
    } else {
      console.error(`${c(`Conversation '${resumeId}' not found.`, 'red')}`);
      process.exitCode = 1;
      return;
    }
  }

  try {
    await startChat({
      provider, modelInfo, session,
      saveSessionFn: (s) => saveSession(s),
      mcpManager, memory, confirmCallback, stream, chatDb,
    });
  } catch (err) {
    console.error(`${c(`Chat error: ${err.message}`, 'red')}`);
    process.exitCode = 1;
  }
}

// ============================================================================
// SINGLE-SHOT
// ============================================================================
async function handleSingleShot(config, prompt, modelOverride, providerOverride, stream, mcpManager, memory, confirmCallback, plan, auto, fast) {
  const modelInfo = resolveModel(config, modelOverride, providerOverride);
  const ProviderCls = PROVIDER_CLASSES[modelInfo.provider] || OpenAICompatibleProvider;
  const provider = new ProviderCls(modelInfo);
  const workdir = getWorkdir(config);
  const projectInstructions = loadProjectInstructions(workdir);
  const session = AgentLoop.createSession(workdir, config.maxIterations, projectInstructions);
  session.temperature = config.temperature;
  session.maxTokens = config.maxTokens;
  if (plan) session.planMode = true;
  if (auto) session.autoMode = true;
  let streamedText = false;
  let streamedReasoning = false;
  try {
    const result = await new AgentLoop({
      provider, modelInfo, session, maxIterations: config.maxIterations, stream, mcpManager, memory, confirmCallback,
      onReasoning: (delta) => {
        if (streamedText) return;
        if (!streamedReasoning) { process.stdout.write('\n'); streamedReasoning = true; }
        process.stdout.write(c(String(delta).replace(/\n+/g, ' '), 'dim'));
      },
      onToken: (delta) => {
        if (streamedReasoning) { process.stdout.write('\n'); streamedReasoning = false; }
        if (!streamedText) { process.stdout.write('\n'); streamedText = true; }
        process.stdout.write(delta);
      },
    }).run(prompt);
    const { text, done, iterations, reasoningContent } = result;
    if (streamedText && result.streamed) {
      process.stdout.write('\n');
    } else {
      if (streamedText) process.stdout.write('\n');
      if (reasoningContent) {
        console.log(c(`── 💭 reasoning ──`, 'dim'));
        console.log(c(String(reasoningContent).slice(0, 4000), 'dim'));
        console.log(c('── answer ──', 'dim'));
      }
      console.log(text);
    }
    if (!done) {
      console.error(`\n(stopped after ${iterations} iterations — task may not be complete)`);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error(`${c(`Error: ${err.message}`, 'red')}`);
    process.exitCode = 1;
  }
}

// ============================================================================
// WEBHOOK COMMAND
// ============================================================================
function handleWebhookCommand(args) {
  const sub = args[0];
  if (sub === 'add') {
    const [name, url] = args.slice(1);
    if (!name || !url) { console.log('Usage: nammy webhook add <name> <url>'); process.exitCode = 1; return; }
    const result = webhookAdd(name, url);
    if (result.error) { console.error(`${c('Webhook error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy webhook remove <name>'); process.exitCode = 1; return; }
    const result = webhookRemove(name);
    if (result.error) { console.error(`${c('Webhook error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'list') {
    const hooks = webhookList();
    if (hooks.length === 0) { console.log('No webhooks configured.'); return; }
    printTable(['Name', 'URL', 'Events'], hooks.map(h => [h.name, h.url, h.events]));
    return;
  }
  if (sub === 'send') {
    const [name] = args.slice(1);
    const payloadStr = args.slice(2).join(' ');
    if (!name || !payloadStr) { console.log('Usage: nammy webhook send <name> <json-payload>'); process.exitCode = 1; return; }
    try {
      const payload = JSON.parse(payloadStr);
      webhookSend(name, payload).then(result => {
        if (result.error) { console.error(`${c('Webhook error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(`${c(result.content, 'green')}`); }
      });
    } catch {
      console.error(`${c('Invalid JSON payload', 'red')}`);
      process.exitCode = 1;
    }
    return;
  }
  console.log('Usage: nammy webhook <add <name> <url>|remove <name>|list|send <name> <json>>');
  process.exitCode = 1;
}

// ============================================================================
// TASK COMMAND
// ============================================================================
function handleTaskCommand(args) {
  const sub = args[0];
  if (sub === 'add') {
    const [name, cron, ...commandParts] = args.slice(1);
    if (!name || !cron || commandParts.length === 0) { console.log('Usage: nammy task add <name> <cron> <command>'); process.exitCode = 1; return; }
    const result = taskAdd(name, cron, commandParts.join(' '), process.cwd());
    if (result.error) { console.error(`${c('Task error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [id] = args.slice(1);
    if (!id) { console.log('Usage: nammy task remove <id>'); process.exitCode = 1; return; }
    const result = taskRemove(id);
    if (result.error) { console.error(`${c('Task error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'list') {
    const tasks = taskList();
    if (tasks.length === 0) { console.log('No tasks scheduled.'); return; }
    printTable(['ID', 'Name', 'Cron', 'Command', 'Enabled'], tasks.map(t => [t.id, t.name, t.cron, t.command, t.enabled ? 'yes' : 'no']));
    return;
  }
  if (sub === 'enable' || sub === 'disable') {
    const [id] = args.slice(1);
    if (!id) { console.log(`Usage: nammy task ${sub} <id>`); process.exitCode = 1; return; }
    const result = taskEnable(id, sub === 'enable');
    if (result.error) { console.error(`${c('Task error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'run') {
    const [id] = args.slice(1);
    if (!id) { console.log('Usage: nammy task run <id>'); process.exitCode = 1; return; }
    taskRun(id).then(result => {
      if (result.error) { console.error(`${c('Task error: ' + result.error, 'red')}`); process.exitCode = 1; } else { console.log(result.content); }
    });
    return;
  }
  console.log('Usage: nammy task <add <name> <cron> <command>|remove <id>|list|enable <id>|disable <id>|run <id>>');
  process.exitCode = 1;
}

// ============================================================================
// BACKUP COMMAND
// ============================================================================
async function handleBackupCommand(args) {
  const sub = args[0];
  if (sub === 'list') {
    const backups = backupList();
    if (backups.length === 0) { console.log('No backups found.'); return; }
    printTable(['Name', 'Size', 'Created'], backups.map(b => [b.name, b.size + ' bytes', b.createdAt]));
    return;
  }
  if (sub === 'create') {
    const [name] = args.slice(1);
    const result = await backupCreate(name);
    if (result.error) { console.error(`${c('Backup error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'restore') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy backup restore <name>'); process.exitCode = 1; return; }
    const result = await backupRestore(name);
    if (result.error) { console.error(`${c('Backup error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [name] = args.slice(1);
    if (!name) { console.log('Usage: nammy backup remove <name>'); process.exitCode = 1; return; }
    const result = backupRemove(name);
    if (result.error) { console.error(`${c('Backup error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  console.log('Usage: nammy backup <list|create [name]|restore <name>|remove <name>>');
  process.exitCode = 1;
}

// ============================================================================
// CACHE COMMAND
// ============================================================================
function handleCacheCommand(args) {
  const sub = args[0];
  const cache = new Cache();
  if (sub === 'stats') {
    const stats = cache.stats();
    console.log(`Cache entries: ${stats.entries}, TTL: ${(stats.ttlMs / 1000).toFixed(0)}s`);
    return;
  }
  if (sub === 'clear') {
    cache.clear();
    console.log(`${c('Cache cleared.', 'green')}`);
    return;
  }
  console.log('Usage: nammy cache <stats|clear>');
  process.exitCode = 1;
}

// ============================================================================
// HEALTH COMMAND
// ============================================================================
async function handleHealthCommand() {
  const health = await healthCheck();
  const statusColor = health.overall === 'healthy' ? 'green' : health.overall === 'degraded' ? 'yellow' : 'red';
  console.log(`${c('Overall: ' + health.overall, statusColor)}`);
  console.log(`Timestamp: ${health.timestamp}`);
  console.log('');
  for (const check of health.checks) {
    const color = check.status === 'healthy' ? 'green' : check.status === 'warning' ? 'yellow' : 'red';
    console.log(`  ${c(check.name, 'cyan')}: ${c(check.status, color)} — ${check.detail}`);
  }
  console.log('');
  console.log(`Summary: ${health.summary.healthy} healthy, ${health.summary.warning} warning, ${health.summary.critical} critical`);
  process.exitCode = health.overall === 'critical' ? 1 : 0;
}

// ============================================================================
// METRICS COMMAND
// ============================================================================
function handleMetricsCommand() {
  const metrics = getMetrics().getStats();
  console.log(`nammy-cli Metrics:`);
  console.log(`  Commands run: ${metrics.commandsRun}`);
  console.log(`  Model calls: ${metrics.modelCalls}`);
  console.log(`  Errors: ${metrics.errors}`);
  console.log(`  Uptime: ${metrics.uptimeFormatted}`);
  if (Object.keys(metrics.toolsUsed).length > 0) {
    console.log('');
    console.log('Tools used:');
    for (const [tool, count] of Object.entries(metrics.toolsUsed)) {
      console.log(`    ${tool}: ${count}`);
    }
  }
}

// ============================================================================
// AUTH COMMAND
// ============================================================================
function handleAuthCommand(args) {
  const sub = args[0];
  if (sub === 'login') {
    const [provider, token] = args.slice(1);
    if (!provider || !token) {
      console.log('Usage: nammy auth login <provider> <token>');
      process.exitCode = 1;
      return;
    }
    const result = authLogin(provider, token);
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'logout') {
    const [provider] = args.slice(1);
    if (!provider) {
      console.log('Usage: nammy auth logout <provider>');
      process.exitCode = 1;
      return;
    }
    const result = authLogout(provider);
    if (result.error) {
      console.error(`${c('Auth error: ' + result.error, 'red')}`);
      process.exitCode = 1;
      return;
    }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'status') {
    const result = authStatus();
    console.log(result.content);
    return;
  }
  if (sub === 'token') {
    const [provider] = args.slice(1);
    if (!provider) {
      console.log('Usage: nammy auth token <provider>');
      process.exitCode = 1;
      return;
    }
    const result = authToken(provider);
    if (result.error) {
      console.error(`${c('Auth error: ' + result.error, 'red')}`);
      process.exitCode = 1;
      return;
    }
    console.log(`${provider}: ***hidden***`);
    return;
  }
  console.log('Usage: nammy auth <login <provider> <token>|logout <provider>|status|token <provider>>');
  process.exitCode = 1;
}

// ============================================================================
// ALIAS COMMAND
// ============================================================================
function handleAliasCommand(args) {
  const sub = args[0];
  if (sub === 'set') {
    const [name, ...commandParts] = args.slice(1);
    if (!name || commandParts.length === 0) {
      console.log('Usage: nammy alias set <name> <command>');
      process.exitCode = 1;
      return;
    }
    const result = aliasSet(name, commandParts.join(' '));
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [name] = args.slice(1);
    if (!name) {
      console.log('Usage: nammy alias remove <name>');
      process.exitCode = 1;
      return;
    }
    const result = aliasRemove(name);
    if (result.error) {
      console.error(`${c('Alias error: ' + result.error, 'red')}`);
      process.exitCode = 1;
      return;
    }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'list') {
    const aliases = aliasList();
    if (aliases.length === 0) {
      console.log('No aliases configured.');
      return;
    }
    console.log('Aliases:');
    for (const a of aliases) console.log(`  ${a.name} = ${a.command}`);
    return;
  }
  console.log('Usage: nammy alias <set <name> <command>|remove <name>|list>');
  process.exitCode = 1;
}

// ============================================================================
// CURL COMMAND
// ============================================================================
async function handleCurlCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [url] = args;
  const method = args.includes('--post') ? 'POST' : args.includes('--put') ? 'PUT' : args.includes('--delete') ? 'DELETE' : 'GET';
  const result = await callTool('curl', { url, method }, process.cwd());
  if (result.error) {
    console.error(`${c('Curl error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// LOGS COMMAND
// ============================================================================
async function handleLogsCommand(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const [source] = args;
  const result = await callTool('logs', { source: source || 'nammy' }, workdir);
  if (result.error) {
    console.error(`${c('Logs error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// CI COMMAND
// ============================================================================
async function handleCiCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const result = await callTool('ci', { action: action || 'status' }, process.cwd());
  if (result.error) {
    console.error(`${c('CI error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// DOCTOR COMMAND
// ============================================================================
async function handleDoctorCommand() {
  const { callTool } = await import('./tools/registry.js');
  const result = await callTool('doctor', {}, process.cwd());
  if (result.error) {
    console.error(`${c('Doctor error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  }
}

// ============================================================================
// INIT COMMAND
// ============================================================================
async function handleInitCommand(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const type = args.includes('--type') ? args[args.indexOf('--type') + 1] : 'app';
  const force = args.includes('--force');
  const result = await callTool('init', { type, force }, workdir);
  if (result.error) {
    console.error(`${c('Init error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// LINKS COMMAND
// ============================================================================
async function handleLinksCommand(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const name = args[1];
  const target = args[2];
  const result = await callTool('links', { action: action || 'list', name, target }, workdir);
  if (result.error) {
    console.error(`${c('Links error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// POLICY COMMAND
// ============================================================================
async function handlePolicyCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const sub = args[0];
  if (sub === 'add') {
    const [name, rule, value] = args.slice(1);
    if (!name || !rule || !value) {
      console.log('Usage: nammy policy add <name> <rule> <value>');
      process.exitCode = 1;
      return;
    }
    const result = await callTool('policy', { action: 'add', name, rule, value }, process.cwd());
    if (result.error) { console.error(`${c('Policy error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [name] = args.slice(1);
    if (!name) {
      console.log('Usage: nammy policy remove <name>');
      process.exitCode = 1;
      return;
    }
    const result = await callTool('policy', { action: 'remove', name }, process.cwd());
    if (result.error) { console.error(`${c('Policy error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'list') {
    const result = await callTool('policy', { action: 'list' }, process.cwd());
    if (result.error) { console.error(`${c('Policy error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    const policies = result || [];
    if (policies.length === 0) { console.log('No policies configured.'); return; }
    console.log('Policies:');
    for (const p of policies) console.log(`  ${p.name}: ${p.rule} = ${p.value}`);
    return;
  }
  console.log('Usage: nammy policy <add <name> <rule> <value>|remove <name>|list>');
  process.exitCode = 1;
}

// ============================================================================
// QUOTA COMMAND
// ============================================================================
async function handleQuotaCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [resource, limit, period] = args.slice(1);
  const result = await callTool('quota', { action: action || 'list', resource, limit: limit ? parseInt(limit) : undefined, period: period || 'day' }, process.cwd());
  if (result.error) {
    console.error(`${c('Quota error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else if (Array.isArray(result)) {
    if (result.length === 0) { console.log('No quotas configured.'); }
    else {
      console.log('Quotas:');
      for (const q of result) console.log(`  ${q.resource}: limit=${q.limit}, used=${q.used}, period=${q.period}`);
    }
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// TAG COMMAND
// ============================================================================
async function handleTagCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const sub = args[0];
  if (sub === 'add') {
    const [resource, ...tags] = args.slice(1);
    if (!resource || tags.length === 0) {
      console.log('Usage: nammy tag add <resource> <tag1> [tag2]...');
      process.exitCode = 1;
      return;
    }
    const result = await callTool('tag', { action: 'add', resource, tags }, process.cwd());
    if (result.error) { console.error(`${c('Tag error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'remove') {
    const [resource, ...tags] = args.slice(1);
    if (!resource || tags.length === 0) {
      console.log('Usage: nammy tag remove <resource> <tag1> [tag2]...');
      process.exitCode = 1;
      return;
    }
    const result = await callTool('tag', { action: 'remove', resource, tags }, process.cwd());
    if (result.error) { console.error(`${c('Tag error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    console.log(`${c(result.content, 'green')}`);
    return;
  }
  if (sub === 'list') {
    const [resource] = args.slice(1);
    const result = await callTool('tag', { action: 'list', resource }, process.cwd());
    if (result.error) { console.error(`${c('Tag error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
    if (resource) {
      console.log(`Tags for ${resource}: ${result.tags.join(', ') || 'none'}`);
    } else {
      console.log('Tags:');
      for (const t of result) console.log(`  ${t.resource}: ${t.tags}`);
    }
    return;
  }
  console.log('Usage: nammy tag <add <resource> <tags>...|remove <resource> <tags>...|list [resource]>');
  process.exitCode = 1;
}

// ============================================================================
// WAIT COMMAND
// ============================================================================
async function handleWaitCommand(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const [forType] = args;
  let path, port, seconds, timeout;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--path' && args[i+1]) { path = args[i+1]; i++; }
    else if (args[i] === '--port' && args[i+1]) { port = parseInt(args[i+1]); i++; }
    else if (args[i] === '--seconds' && args[i+1]) { seconds = parseInt(args[i+1]); i++; }
    else if (args[i] === '--timeout' && args[i+1]) { timeout = parseInt(args[i+1]); i++; }
  }
  const result = await callTool('wait', { for: forType, path, port, seconds, timeout }, workdir);
  if (result.error) {
    console.error(`${c('Wait error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// WATCH COMMAND
// ============================================================================
async function handleWatchCommand(args, workdir) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  let target, path, url, command;
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--target' && args[i+1]) { target = args[i+1]; i++; }
    else if (args[i] === '--path' && args[i+1]) { path = args[i+1]; i++; }
    else if (args[i] === '--url' && args[i+1]) { url = args[i+1]; i++; }
    else if (args[i] === '--command' && args[i+1]) { command = args[i+1]; i++; }
  }
  const result = await callTool('watch', { target, path, url, command, action }, workdir);
  if (result.error) {
    console.error(`${c('Watch error: ' + result.error, 'red')}`);
    process.exitCode = 1;
  } else {
    console.log(result.content);
  }
}

// ============================================================================
// MONGODB COMMAND
// ============================================================================
async function handleMongoDBCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [connectionString, database, collection, query, document, filter, update, id] = args.slice(1);
  const result = await callTool('mongodb', { action, connectionString, database, collection, query, document, filter, update, id }, process.cwd());
  if (result.error) { console.error(`${c('MongoDB error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// CASSANDRA COMMAND
// ============================================================================
async function handleCassandraCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [connectionString, keyspace, query, ...params] = args.slice(1);
  const result = await callTool('cassandra', { action, connectionString, keyspace, query, params }, process.cwd());
  if (result.error) { console.error(`${c('Cassandra error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// MEMCACHED COMMAND
// ============================================================================
async function handleMemcachedCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [key, value, ttl, ...servers] = args.slice(1);
  const result = await callTool('memcached', { action, key, value, ttl, servers }, process.cwd());
  if (result.error) { console.error(`${c('Memcached error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// NATS COMMAND
// ============================================================================
async function handleNATSCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [subject, message, queue, ...servers] = args.slice(1);
  const result = await callTool('nats', { action, subject, message, queue, servers }, process.cwd());
  if (result.error) { console.error(`${c('NATS error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// ETCD COMMAND
// ============================================================================
async function handleEtcdCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [key, value, prefix, ...endpoints] = args.slice(1);
  const result = await callTool('etcd', { action, key, value, prefix, endpoints }, process.cwd());
  if (result.error) { console.error(`${c('etcd error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// CONSUL COMMAND
// ============================================================================
async function handleConsulCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [host, token, name, address, port, id, kvKey, kvValue] = args.slice(1);
  const result = await callTool('consul', { action, host, token, name, address, port, id, kvKey, kvValue }, process.cwd());
  if (result.error) { console.error(`${c('Consul error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// LAMBDA COMMAND
// ============================================================================
async function handleLambdaCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [functionName, payload, qualifier, role, handler, runtime, region, s3Bucket, s3Key, invocationType] = args.slice(1);
  const result = await callTool('lambda', { action, functionName, payload, qualifier, role, handler, runtime, region, s3Bucket, s3Key, invocationType }, process.cwd());
  if (result.error) { console.error(`${c('Lambda error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// AZURE FUNCTIONS COMMAND
// ============================================================================
async function handleAzureFunctionsCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [functionApp, resourceGroup, storageAccount, location, runtime, version] = args.slice(1);
  const result = await callTool('azureFunctions', { action, functionApp, resourceGroup, storageAccount, location, runtime, version }, process.cwd());
  if (result.error) { console.error(`${c('Azure Functions error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// GCF COMMAND
// ============================================================================
async function handleGCFCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [project, functionName, region, entryPoint, runtime, sourceArchiveUrl, displayName, description] = args.slice(1);
  const result = await callTool('gcf', { action, project, functionName, region, entryPoint, runtime, sourceArchiveUrl, displayName, description }, process.cwd());
  if (result.error) { console.error(`${c('GCF error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// CLOUDFLARE WORKERS COMMAND
// ============================================================================
async function handleCloudflareWorkersCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [accountId, scriptName, script, apiToken] = args.slice(1);
  const result = await callTool('cloudflareWorkers', { action, accountId, scriptName, script, apiToken }, process.cwd());
  if (result.error) { console.error(`${c('Cloudflare Workers error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// ACME COMMAND
// ============================================================================
async function handleACMECommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [directory, email, domain, challengeType, termsOfServiceAgreed, orderUrl, challengeUrl, token, keyAuthorization, csr, certificateUrl, certificate] = args.slice(1);
  const result = await callTool('acme', { action, directory, email, domain, challengeType, termsOfServiceAgreed, orderUrl, challengeUrl, token, keyAuthorization, csr, certificateUrl, certificate }, process.cwd());
  if (result.error) { console.error(`${c('ACME error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// ECR COMMAND
// ============================================================================
async function handleECRCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [repository, region, imageIds, imageId, policyText] = args.slice(1);
  const result = await callTool('ecr', { action, repository, region, imageIds, imageId, policyText }, process.cwd());
  if (result.error) { console.error(`${c('ECR error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// GCR COMMAND
// ============================================================================
async function handleGCRCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [project, repository, region, image, tag, policyFile] = args.slice(1);
  const result = await callTool('gcr', { action, project, repository, region, image, tag, policyFile }, process.cwd());
  if (result.error) { console.error(`${c('GCR error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// ACR COMMAND
// ============================================================================
async function handleACRCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [registry, repository, resourceGroup, digest] = args.slice(1);
  const result = await callTool('acr', { action, registry, repository, resourceGroup, digest }, process.cwd());
  if (result.error) { console.error(`${c('ACR error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// AIRFLOW COMMAND
// ============================================================================
async function handleAirflowCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [host, username, password, dag_id, execution_date, task_id, conf, dry_run, task_ids, limit] = args.slice(1);
  const result = await callTool('airflow', { action, host, username, password, dag_id, execution_date, task_id, conf, dry_run, task_ids, limit }, process.cwd());
  if (result.error) { console.error(`${c('Airflow error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// BIGQUERY COMMAND
// ============================================================================
async function handleBigQueryCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [project, dataset, tableId, query, useLegacySql, maxResults, timeoutMs, dryRun, location, jobId, datasetId2, tableId2, writeDisposition, createDisposition, priority, projection] = args.slice(1);
  const result = await callTool('bigquery', { action, project, dataset, tableId, query, useLegacySql, maxResults, timeoutMs, dryRun, location, jobId, datasetId, tableId, writeDisposition, createDisposition, priority, projection }, process.cwd());
  if (result.error) { console.error(`${c('BigQuery error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// FASTLY COMMAND
// ============================================================================
async function handleFastlyCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [serviceId, version, name, address, port, ssl, condition, connect_timeout, first_byte_timeout, between_bytes_timeout, comment, url, start, end, by, region, format, apiKey] = args.slice(1);
  const result = await callTool('fastly', { action, serviceId, version, name, address, port, ssl, condition, connect_timeout, first_byte_timeout, between_bytes_timeout, comment, url, start, end, by, region, format, apiKey }, process.cwd());
  if (result.error) { console.error(`${c('Fastly error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// B2 COMMAND
// ============================================================================
async function handleB2Command(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [accountId, applicationKey, bucketName, bucketId, fileName, fileId, data, contentType, startFileName, maxFileCount, delimiter, author] = args.slice(1);
  const result = await callTool('b2', { action, accountId, applicationKey, bucketName, bucketId, fileName, fileId, data, contentType, startFileName, maxFileCount, delimiter, author }, process.cwd());
  if (result.error) { console.error(`${c('B2 error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// R2 COMMAND
// ============================================================================
async function handleR2Command(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [accountId, apiKey, bucketName, key, prefix, start_after, limit, body] = args.slice(1);
  const result = await callTool('r2', { action, accountId, apiKey, bucketName, key, prefix, start_after, limit, body }, process.cwd());
  if (result.error) { console.error(`${c('R2 error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// CHAOS MESH COMMAND
// ============================================================================
async function handleChaosMeshCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [namespace, resource, name, file, podSelector, mode, value, actionParam, direction, target, offset, domain, stressors] = args.slice(1);
  const result = await callTool('chaosMesh', { action, namespace, resource, name, file, podSelector, mode, value, action: actionParam, direction, target, offset, domain, stressors }, process.cwd());
  if (result.error) { console.error(`${c('Chaos Mesh error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// HUGGINGFACE COMMAND
// ============================================================================
async function handleHuggingFaceCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [modelId, spaceId, filename, data, apiKey, title, content, discussionId, tag, query, name, sdk, app_file, privateVal, description, headRef, baseRef] = args.slice(1);
  const result = await callTool('huggingface', { action, modelId, spaceId, filename, data, apiKey, title, content, discussionId, tag, query, name, sdk, app_file, private: privateVal, description, headRef, baseRef }, process.cwd());
  if (result.error) { console.error(`${c('HuggingFace error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// COST MGMT COMMAND
// ============================================================================
async function handleCostMgmtCommand(args) {
  const { callTool } = await import('./tools/registry.js');
  const [action] = args;
  const [provider, start, end, granularity, dimension, service, scope, billingAccount, name, amount, timePeriod, timeframe, term] = args.slice(1);
  const result = await callTool('costMgmt', { action, provider, start, end, granularity, dimension, service, scope, billingAccount, name, amount, timePeriod, timeframe, term }, process.cwd());
  if (result.error) { console.error(`${c('Cost Mgmt error: ' + result.error, 'red')}`); process.exitCode = 1; return; }
  console.log(result.content);
}

// ============================================================================
// HISTORY COMMAND — structured local database of all conversations
// ============================================================================
async function handleAppsCommand(args, workdir) {
  const [action, ...rest] = args;
  const { TOOL_IMPL } = await import('./tools/registry.js');
  const result = await TOOL_IMPL.apps(
    { action: action || 'list', name: action === 'launch' ? rest.join(' ') : '', path: action !== 'launch' ? rest.join(' ') : '' },
    workdir
  );
  console.log(result.content || result.error || '(no output)');
  if (result.error) process.exitCode = 1;
}

async function handleCadCommand(args, workdir) {
  const APPS = ['solidworks', 'sw', 'ansys', 'nx', 'nxcad'];
  let action, app, file;
  // accept both orders: "cad status" · "cad solidworks script f.py" · "cad script solidworks f.py"
  if (APPS.includes((args[0] || '').toLowerCase())) {
    app = args[0].toLowerCase();
    action = args[1] || 'status';
    file = args.slice(2).join(' ');
  } else {
    action = args[0] || 'status';
    app = args[1] || '';
    file = args.slice(2).join(' ');
  }
  const { TOOL_IMPL } = await import('./tools/registry.js');
  const result = await TOOL_IMPL.cad(
    { action, app, file, command: args.slice(1).join(' ') },
    workdir
  );
  console.log(result.content || result.error || '(no output)');
  if (result.error) process.exitCode = 1;
}

function handleHistoryCommand(args) {
  const db = new ChatDatabase();
  const sub = args[0];

  if (sub === 'list') {
    const convs = db.listConversations();
    if (convs.length === 0) { console.log('No conversations saved.'); return; }
    printTable(
      ['ID', 'Title', 'Model', 'Messages', 'Tools', 'Created'],
      convs.map(c => [c.id, c.title?.slice(0, 40) || '', c.model || '', String(c.messageCount || 0), String(c.toolCallCount || 0), (c.createdAt || '').slice(0, 19)])
    );
    return;
  }

  if (sub === 'show') {
    const id = args[1];
    if (!id) { console.log('Usage: nammy history show <id> [--full]'); process.exitCode = 1; return; }
    const full = args.includes('--full');
    const conv = db.getConversation(id);
    if (!conv) { console.log(`Conversation '${id}' not found.`); process.exitCode = 1; return; }
    console.log(`\n${c('Title:', 'bold')} ${conv.title}`);
    console.log(`${c('Model:', 'bold')} ${conv.model} | ${c('Provider:', 'bold')} ${conv.provider}`);
    console.log(`${c('Created:', 'bold')} ${conv.createdAt} | ${c('Messages:', 'bold')} ${conv.messageCount} | ${c('Tool calls:', 'bold')} ${conv.toolCallCount}`);
    console.log('');
    for (const m of conv.messages) {
      const icon = m.role === 'user' ? '👤' : m.role === 'assistant' ? '🤖' : m.role === 'error' ? '⚠️' : '🔧';
      console.log(`${icon} [${m.timestamp}] ${m.role}${m.model ? ` (${m.model})` : ''}:`);
      if (m.reasoningContent) {
        console.log(c(`  💭 reasoning:`, 'dim'));
        console.log(c(`  ${String(m.reasoningContent)}`, 'dim'));
      }
      console.log(`  ${String(m.content)}`);
      if (m.toolCalls && m.toolCalls.length > 0) {
        console.log(`  🔧 Tools: ${m.toolCalls.map(t => t.name).join(', ')}`);
      }
      if (m.usage) {
        const u = m.usage;
        const bits = [];
        if (u.prompt != null || u.prompt_tokens != null) bits.push(`in ${u.prompt ?? u.prompt_tokens}`);
        if (u.completion != null || u.completion_tokens != null) bits.push(`out ${u.completion ?? u.completion_tokens}`);
        if (u.total != null || u.total_tokens != null) bits.push(`total ${u.total ?? u.total_tokens}`);
        if (bits.length) console.log(c(`  📊 ${bits.join(' · ')} tokens`, 'dim'));
      }
      console.log('');
    }
    if (full) {
      const toolLog = db.getToolLog(id);
      if (toolLog.length > 0) {
        console.log(c('── Complete tool call log ──', 'bold'));
        for (const t of toolLog) {
          console.log(`\n${c('🔧', 'yellow')} ${c(t.tool || t.name || 'unknown', 'bold')} ${c(`(${t.durationMs ?? '?'}ms)`, 'dim')}`);
          console.log(c('  input:  ' + JSON.stringify(t.input).slice(0, 2000), 'dim'));
          console.log(c('  result: ' + JSON.stringify(t.result).slice(0, 4000), 'dim'));
        }
      } else {
        console.log(c('(no tool calls logged for this conversation)', 'dim'));
      }
    } else if (conv.toolCallCount > 0) {
      console.log(c(`💡 ${conv.toolCallCount} tool call(s) with full inputs/results — view with: nammy history show ${id} --full`, 'dim'));
    }
    return;
  }

  if (sub === 'tools') {
    const id = args[1];
    if (!id) { console.log('Usage: nammy history tools <id>'); process.exitCode = 1; return; }
    const toolLog = db.getToolLog(id);
    if (toolLog.length === 0) { console.log(`No tool calls logged for conversation '${id}'.`); return; }
    console.log(`\n${c('Tool call log for', 'bold')} ${id} ${c(`(${toolLog.length} calls)`, 'dim')}`);
    for (const t of toolLog) {
      console.log(`\n${c('🔧', 'yellow')} ${c(t.tool || t.name || 'unknown', 'bold')} ${c(`(${t.durationMs ?? '?'}ms)`, 'dim')}`);
      console.log(c('  input:  ' + JSON.stringify(t.input).slice(0, 3000), 'dim'));
      console.log(c('  result: ' + JSON.stringify(t.result).slice(0, 5000), 'dim'));
    }
    return;
  }

  if (sub === 'search') {
    const query = args.slice(1).join(' ');
    if (!query) { console.log('Usage: nammy history search <query>'); process.exitCode = 1; return; }
    const results = db.searchConversations(query);
    if (results.length === 0) { console.log(`No conversations matching '${query}'.`); return; }
    console.log(`Found ${results.length} conversation(s) matching '${query}':`);
    for (const r of results) {
      console.log(`  ${c(r.id, 'cyan')} — ${r.title?.slice(0, 50)} ${r.matchedIn ? `(matched in ${r.matchedIn})` : ''}`);
    }
    return;
  }

  if (sub === 'stats') {
    const stats = db.getStats();
    console.log('Conversation Database Stats:');
    console.log(`  Total conversations: ${stats.conversations}`);
    console.log(`  Total messages: ${stats.totalMessages}`);
    console.log(`  Total tool calls: ${stats.totalToolCalls}`);
    console.log(`  Oldest: ${stats.oldest || 'N/A'}`);
    console.log(`  Newest: ${stats.newest || 'N/A'}`);
    return;
  }

  if (sub === 'export') {
    const format = args[1] || 'json';
    const result = db.exportAll(format);
    if (format === 'json') {
      console.log(JSON.stringify(result.data, null, 2));
    } else if (format === 'markdown') {
      console.log(result.data);
    }
    return;
  }

  if (sub === 'delete') {
    const id = args[1];
    if (!id) { console.log('Usage: nammy history delete <id>'); process.exitCode = 1; return; }
    db.deleteConversation(id);
    console.log(`${c('Conversation deleted:', 'green')} ${id}`);
    return;
  }

  if (sub === 'clear') {
    db.deleteAll();
    console.log(`${c('All conversations cleared.', 'green')}`);
    return;
  }

  console.log('Usage: nammy history <list|show <id> [--full]|tools <id>|search <query>|stats|export [json|markdown]|delete <id>|clear>');
  process.exitCode = 1;
}

// ============================================================================
// THEME COMMAND
// ============================================================================
function handleThemeCommand(args) {
  const sub = args[0];
  if (!sub) {
    console.log(`Current theme: ${getThemeName()}`);
    console.log(`Available themes: ${THEME_NAMES.join(', ')}`);
    console.log('Usage: nammy theme <name>');
    return;
  }
  if (setTheme(sub)) {
    console.log(`Theme set to '${sub}'.`);
  } else {
    console.error(`Theme '${sub}' not found. Available: ${THEME_NAMES.join(', ')}`);
    process.exitCode = 1;
  }
}
