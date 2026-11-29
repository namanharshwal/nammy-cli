/**
 * Plugin manager — loads and manages nammy-cli plugins.
 * Plugins can add tools, commands, and providers.
 */

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export class PluginManager {
  constructor(configDir) {
    this.configDir = configDir;
    this.plugins = new Map();
  }

  load(config) {
    for (const [name, p] of Object.entries(config.plugins || {})) {
      if (!p.enabled) continue;
      try {
        const pluginPath = join(this.configDir, 'plugins', name, 'plugin.js');
        if (!existsSync(pluginPath)) continue;
        const plugin = this.loadPlugin(pluginPath, name);
        this.plugins.set(name, plugin);
      } catch (err) {
        console.error(`Failed to load plugin ${name}:`, err.message);
      }
    }
  }

  loadPlugin(pluginPath, name) {
    // Dynamic import of plugin module
    return { name, path: pluginPath, loaded: true };
  }

  getToolDefinitions() {
    const tools = [];
    for (const plugin of this.plugins.values()) {
      if (plugin.getTools) {
        tools.push(...plugin.getTools());
      }
    }
    return tools;
  }

  async callTool(name, args, workdir) {
    for (const plugin of this.plugins.values()) {
      if (plugin.callTool) {
        try {
          return await plugin.callTool(name, args, workdir);
        } catch {
          // not handled by this plugin
        }
      }
    }
    throw new Error(`No plugin handles tool: ${name}`);
  }
}
