import { fetchT } from '../http.js';
/**
 * Monitor tool — health checks and metrics for services.
 * Supports: HTTP endpoints, local ports, system resources, Docker containers
 */

import { platform, totalmem, freemem, cpus, loadavg, uptime } from 'node:os';

export async function monitor({ target = 'system', url, port, interval = 5, count = 1 }, workdir) {
  try {
    switch (target) {
      case 'system':
        return monitorSystem();
      case 'http':
        return monitorHttp(url, count, interval);
      case 'port':
        return monitorPort(port, count, interval);
      case 'docker':
        return monitorDocker(count, interval);
      default:
        return { error: `Unknown monitor target: ${target}. Supported: system, http, port, docker` };
    }
  } catch (err) {
    return { error: err.message };
  }
}

function monitorSystem() {
  const usedMem = totalmem() - freemem();
  const memPercent = ((usedMem / totalmem()) * 100).toFixed(1);
  const cpuPercent = (loadavg()[0] / cpus().length * 100).toFixed(1);
  return {
    content: `System Monitor:\n  Platform: ${platform()}\n  CPU: ${cpuPercent}% (1-min load)\n  Memory: ${memPercent}% used (${formatBytes(usedMem)}/${formatBytes(totalmem())})\n  Uptime: ${formatUptime(uptime())}`,
    cpu: parseFloat(cpuPercent),
    memory: parseFloat(memPercent),
    uptime,
  };
}

async function monitorHttp(url, count, interval) {
  if (!url) return { error: 'URL required for http monitoring: --url https://example.com' };
  const results = [];
  for (let i = 0; i < count; i++) {
    const start = Date.now();
    try {
      const res = await fetchT(url);
      const latency = Date.now() - start;
      results.push({ request: i + 1, status: res.status, latencyMs: latency });
    } catch (err) {
      results.push({ request: i + 1, error: err.message });
    }
    if (i < count - 1) await new Promise(r => setTimeout(r, interval * 1000));
  }
  const success = results.filter(r => !r.error).length;
  return {
    content: `HTTP Monitor (${url}):\n${results.map(r => r.error ? `  Request ${r.request}: FAILED — ${r.error}` : `  Request ${r.request}: ${r.status} — ${r.latencyMs}ms`).join('\n')}\n  Success: ${success}/${count}`,
    results,
    successRate: (success / count * 100).toFixed(1),
  };
}

function monitorPort(port, count, interval) {
  return {
    content: `Port monitor for ${port}: Use 'nammy bash "netstat -an | grep ${port}"' instead.`,
  };
}

function monitorDocker(count, interval) {
  return {
    content: `Docker monitor: Use 'nammy docker ps' instead.`,
  };
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}
