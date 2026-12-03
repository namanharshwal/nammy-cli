/**
 * nammy-cli configuration — models, providers, MCP servers, plugins, memory,
 * workdir, safety, and project instructions (NAMMY.md).
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, readdirSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFileAtomic } from './atomic.js';

const CONFIG_DIR = join(homedir(), '.nammy-cli');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');
const SESSIONS_DIR = join(CONFIG_DIR, 'sessions');
const MEMORY_FILE = join(CONFIG_DIR, 'memory.json');
const PLUGINS_DIR = join(CONFIG_DIR, 'plugins');
const MCP_FILE = join(CONFIG_DIR, 'mcp.json');
const PROFILES_DIR = join(CONFIG_DIR, 'profiles');
const EXPORT_FILE = join(CONFIG_DIR, 'export.json');

const DEFAULT_CONFIG = {
  version: 2,
  defaultModel: null,
  models: {},
  providers: {
    'openai-compatible': { name: 'openai-compatible', module: './providers/openai.js' },
    anthropic: { name: 'anthropic', module: './providers/anthropic.js' },
    gemini: { name: 'gemini', module: './providers/gemini.js' },
  },
  mcpServers: {},
  plugins: {},
  workdir: process.cwd(),
  maxIterations: 50,
  maxToolCallsPerTurn: 10,
  temperature: 0.3,
  maxTokens: 8192,
  stream: false,
  confirmDestructive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export function ensureDirs() {
  for (const dir of [CONFIG_DIR, SESSIONS_DIR, PLUGINS_DIR]) {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  }
}

export function loadConfig() {
  ensureDirs();
  if (!existsSync(CONFIG_FILE)) return { ...DEFAULT_CONFIG };
  try {
    const raw = readFileSync(CONFIG_FILE, 'utf8');
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(config) {
  ensureDirs();
  config.updatedAt = new Date().toISOString();
  writeFileAtomic(CONFIG_FILE, JSON.stringify(config, null, 2));
}

export function resolveModel(config, modelOverride, providerOverride) {
  if (modelOverride) {
    const m = config.models[modelOverride];
    if (!m) throw new Error(`Model '${modelOverride}' not configured. Run: nammy model list`);
    return { name: modelOverride, ...m };
  }
  if (config.defaultModel) {
    const m = config.models[config.defaultModel];
    if (m) return { name: config.defaultModel, ...m };
  }
  const first = Object.entries(config.models)[0];
  if (first) return { name: first[0], ...first[1] };
  throw new Error('No model configured. Run: nammy model set <name> <provider> <endpoint> <model> <apiKeyEnv>');
}

export function addModel(config, name, providerId, endpoint, model, apiKeyEnv) {
  if (!config.providers[providerId]) {
    throw new Error(`Provider '${providerId}' not registered. Run: nammy provider list`);
  }
  config.models[name] = { provider: providerId, endpoint, model, apiKeyEnv };
  if (!config.defaultModel) config.defaultModel = name;
  saveConfig(config);
  return config;
}

export function removeModel(config, name) {
  if (!config.models[name]) throw new Error(`Model '${name}' not configured.`);
  delete config.models[name];
  if (config.defaultModel === name) config.defaultModel = Object.keys(config.models)[0] || null;
  saveConfig(config);
  return config;
}

export function useModel(config, name) {
  if (!config.models[name]) throw new Error(`Model '${name}' not configured.`);
  config.defaultModel = name;
  saveConfig(config);
  return config;
}

export function listModels(config) {
  return Object.entries(config.models).map(([name, m]) => ({
    name,
    provider: m.provider,
    endpoint: m.endpoint,
    model: m.model,
    apiKeyEnv: m.apiKeyEnv,
    isDefault: name === config.defaultModel,
  }));
}

export function registerProvider(config, id, name, modulePath) {
  config.providers[id] = { name, module: modulePath };
  saveConfig(config);
  return config;
}

export function removeProvider(config, id) {
  if (!config.providers[id]) throw new Error(`Provider '${id}' not registered.`);
  // Remove models using this provider
  for (const [mname, m] of Object.entries(config.models)) {
    if (m.provider === id) delete config.models[mname];
  }
  delete config.providers[id];
  if (config.defaultModel && !config.models[config.defaultModel]) {
    config.defaultModel = Object.keys(config.models)[0] || null;
  }
  saveConfig(config);
  return config;
}

export function listProviders(config) {
  return Object.entries(config.providers).map(([id, p]) => ({
    id,
    name: p.name,
    module: p.module,
  }));
}

export function addMCPServer(config, name, command, args = [], env = {}) {
  config.mcpServers[name] = { command, args, env, connected: false };
  saveConfig(config);
  return config;
}

export function removeMCPServer(config, name) {
  if (!config.mcpServers[name]) throw new Error(`MCP server '${name}' not configured.`);
  delete config.mcpServers[name];
  saveConfig(config);
  return config;
}

export function listMCPServers(config) {
  return Object.entries(config.mcpServers).map(([name, m]) => ({
    name,
    command: m.command,
    args: m.args,
    connected: m.connected || false,
  }));
}

export function setMCPConnected(config, name, connected) {
  if (config.mcpServers[name]) {
    config.mcpServers[name].connected = connected;
    saveConfig(config);
  }
}

export function addPlugin(config, name, path, enabled = true) {
  config.plugins[name] = { path, enabled, installedAt: new Date().toISOString() };
  saveConfig(config);
  return config;
}

export function removePlugin(config, name) {
  if (!config.plugins[name]) throw new Error(`Plugin '${name}' not installed.`);
  delete config.plugins[name];
  saveConfig(config);
  return config;
}

export function togglePlugin(config, name, enabled) {
  if (!config.plugins[name]) throw new Error(`Plugin '${name}' not installed.`);
  config.plugins[name].enabled = enabled;
  saveConfig(config);
  return config;
}

export function listPlugins(config) {
  return Object.entries(config.plugins).map(([name, p]) => ({ name, path: p.path, enabled: p.enabled }));
}

export function getWorkdir(config) {
  return config.workdir || process.cwd();
}

export function setWorkdir(config, path) {
  config.workdir = path;
  saveConfig(config);
  return config;
}

export function setConfigKey(config, key, value) {
  // Parse JSON values
  try { value = JSON.parse(value); } catch { /* keep as string */ }
  config[key] = value;
  saveConfig(config);
  return config;
}

export function unsetConfigKey(config, key) {
  delete config[key];
  saveConfig(config);
  return config;
}

/** Memory (persistent facts across sessions) */
export function loadMemory() {
  ensureDirs();
  if (!existsSync(MEMORY_FILE)) return {};
  try {
    return JSON.parse(readFileSync(MEMORY_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function saveMemory(memory) {
  ensureDirs();
  writeFileAtomic(MEMORY_FILE, JSON.stringify(memory, null, 2));
}

export function memorySet(memory, key, value) {
  memory[key] = { value, updatedAt: new Date().toISOString() };
  saveMemory(memory);
  return memory;
}

export function memoryGet(memory, key) {
  return memory[key] || null;
}

export function memoryList(memory) {
  return Object.entries(memory).map(([k, v]) => ({ key: k, ...v }));
}

export function memoryClear() {
  saveMemory({});
}

/** Load NAMMY.md project instructions if present */
export function loadProjectInstructions(workdir) {
  const nammyMd = join(workdir, 'NAMMY.md');
  const claudeMd = join(workdir, 'CLAUDE.md');
  for (const f of [nammyMd, claudeMd]) {
    if (existsSync(f)) {
      try {
        return readFileSync(f, 'utf8');
      } catch { /* ignore */ }
    }
  }
  return null;
}

/** Configuration profiles */
export function ensureProfilesDir() {
  if (!existsSync(PROFILES_DIR)) mkdirSync(PROFILES_DIR, { recursive: true });
}

export function profileList() {
  ensureProfilesDir();
  try {
    return readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json')).map(f => f.replace('.json', ''));
  } catch {
    return [];
  }
}

export function profileSave(name, config) {
  ensureProfilesDir();
  writeFileSync(join(PROFILES_DIR, `${name}.json`), JSON.stringify(config, null, 2), { mode: 0o600 });
}

export function profileLoad(name) {
  ensureProfilesDir();
  const path = join(PROFILES_DIR, `${name}.json`);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

export function profileDelete(name) {
  ensureProfilesDir();
  const path = join(PROFILES_DIR, `${name}.json`);
  if (existsSync(path)) unlinkSync(path);
}

/** Export all configuration */
export function exportConfig(config, memory) {
  ensureDirs();
  const data = {
    config,
    memory,
    exportedAt: new Date().toISOString(),
    version: 2,
  };
  writeFileSync(EXPORT_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
  return EXPORT_FILE;
}

/** Import configuration */
export function importConfig() {
  ensureDirs();
  if (!existsSync(EXPORT_FILE)) return null;
  try {
    return JSON.parse(readFileSync(EXPORT_FILE, 'utf8'));
  } catch {
    return null;
  }
}
