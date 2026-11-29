/**
 * Performance metrics — track nammy-cli performance.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const METRICS_DIR = join(homedir(), '.nammy-cli');
const METRICS_FILE = join(METRICS_DIR, 'metrics.json');

export class Metrics {
  constructor() {
    this.metrics = {
      commandsRun: 0,
      toolsUsed: {},
      modelCalls: 0,
      errors: 0,
      startTime: Date.now(),
    };
    this.load();
  }

  load() {
    if (!existsSync(METRICS_DIR)) mkdirSync(METRICS_DIR, { recursive: true });
    if (existsSync(METRICS_FILE)) {
      try {
        this.metrics = JSON.parse(readFileSync(METRICS_FILE, 'utf8'));
      } catch { /* keep defaults */ }
    }
  }

  save() {
    writeFileSync(METRICS_FILE, JSON.stringify(this.metrics, null, 2), { mode: 0o600 });
  }

  incrementCommand() {
    this.metrics.commandsRun += 1;
    this.save();
  }

  incrementTool(toolName) {
    this.metrics.toolsUsed[toolName] = (this.metrics.toolsUsed[toolName] || 0) + 1;
    this.save();
  }

  incrementModelCall() {
    this.metrics.modelCalls += 1;
    this.save();
  }

  incrementError() {
    this.metrics.errors += 1;
    this.save();
  }

  getStats() {
    const uptime = Date.now() - this.metrics.startTime;
    return {
      ...this.metrics,
      uptimeMs: uptime,
      uptimeFormatted: `${Math.floor(uptime / 86400)}d ${Math.floor((uptime % 86400) / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`,
    };
  }
}

const globalMetrics = new Metrics();

export function getMetrics() {
  return globalMetrics;
}
