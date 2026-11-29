/**
 * Health checks — check system and service health.
 */

import { platform, totalmem, freemem, cpus, loadavg, uptime, networkInterfaces } from 'node:os';

export async function healthCheck() {
  const checks = [];
  let overall = 'healthy';

  // System health
  const memUsed = totalmem() - freemem();
  const memPercent = (memUsed / totalmem()) * 100;
  checks.push({
    name: 'memory',
    status: memPercent > 90 ? 'warning' : 'healthy',
    detail: `${memPercent.toFixed(1)}% used`,
  });
  if (memPercent > 90) overall = 'degraded';

  const cpuPercent = (loadavg()[0] / cpus().length) * 100;
  checks.push({
    name: 'cpu',
    status: cpuPercent > 90 ? 'warning' : 'healthy',
    detail: `${cpuPercent.toFixed(1)}% (1-min load)`,
  });
  if (cpuPercent > 90) overall = 'degraded';

  // Disk health (check workdir)
  const { statSync } = await import('node:fs');
  try {
    statSync(process.cwd());
    checks.push({ name: 'workspace', status: 'healthy', detail: 'accessible' });
  } catch {
    checks.push({ name: 'workspace', status: 'critical', detail: 'not accessible' });
    overall = 'critical';
  }

  // Nammy config health
  const { homedir } = await import('node:os');
  const { existsSync } = await import('node:fs');
  const { join } = await import('node:path');
  const configPath = join(homedir(), '.nammy-cli', 'config.json');
  if (existsSync(configPath)) {
    checks.push({ name: 'config', status: 'healthy', detail: 'configured' });
  } else {
    checks.push({ name: 'config', status: 'warning', detail: 'not configured' });
    if (overall === 'healthy') overall = 'degraded';
  }

  return {
    overall,
    timestamp: new Date().toISOString(),
    checks,
    summary: {
      healthy: checks.filter(c => c.status === 'healthy').length,
      warning: checks.filter(c => c.status === 'warning').length,
      critical: checks.filter(c => c.status === 'critical').length,
    },
  };
}
