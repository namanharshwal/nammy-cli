import { fetchT } from '../http.js';
/**
 * Load testing tools — k6-style load testing.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function loadtest({ action = 'run', script, url, vus = 10, duration = '30s', rps, method = 'GET', body, headers }, workdir) {
  try {
    switch (action) {
      case 'run': {
        if (!url && !script) return { error: 'URL or k6 script required' };

        if (script) {
          // Run k6 script
          const { stdout, stderr } = await execFileAsync('k6', ['run', script], {
            cwd: workdir,
            timeout: 300000,
            maxBuffer: 10_000_000,
            encoding: 'utf8',
          });
          return { content: [stdout, stderr].filter(Boolean).join('\n') };
        }

        // Simple HTTP load test without k6
        const results = await simpleLoadTest(url, vus, duration, rps, method, body, headers);
        return { content: `Load test completed:\n${JSON.stringify(results, null, 2)}`, results };
      }

      case 'script': {
        if (!script) return { error: 'Script path required' };
        const { stdout, stderr } = await execFileAsync('k6', ['run', script], {
          cwd: workdir,
          timeout: 300000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'validate': {
        if (!script) return { error: 'Script path required' };
        const { stdout, stderr } = await execFileAsync('k6', ['validate', script], {
          cwd: workdir,
          timeout: 30000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      case 'archive': {
        if (!script) return { error: 'Script path required' };
        const { stdout, stderr } = await execFileAsync('k6', ['archive', script], {
          cwd: workdir,
          timeout: 30000,
          maxBuffer: 10_000_000,
          encoding: 'utf8',
        });
        return { content: [stdout, stderr].filter(Boolean).join('\n') };
      }

      default:
        return { error: `Unknown loadtest action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}

async function simpleLoadTest(url, vus, duration, rps, method, body, headers) {
  const startTime = Date.now();
  const durationMs = parseDuration(duration);
  const endTime = startTime + durationMs;
  let requests = 0;
  let errors = 0;
  let totalLatency = 0;
  let minLatency = Infinity;
  let maxLatency = 0;

  const fetchHeaders = { 'User-Agent': 'nammy-cli/loadtest', ...(headers || {}) };
  const fetchOpts = { method, headers: fetchHeaders };

  if (body) {
    if (typeof body === 'object') {
      fetchOpts.headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(body);
    } else {
      fetchOpts.body = String(body);
    }
  }

  const promises = [];
  for (let i = 0; i < vus; i++) {
    promises.push(runVirtualUser());
  }
  await Promise.all(promises);

  return {
    requests,
    errors,
    errorRate: requests > 0 ? (errors / requests * 100).toFixed(2) : 0,
    avgLatency: requests > 0 ? (totalLatency / requests).toFixed(2) : 0,
    minLatency: minLatency === Infinity ? 0 : minLatency,
    maxLatency,
    throughput: (requests / (durationMs / 1000)).toFixed(2),
  };

  async function runVirtualUser() {
    while (Date.now() < endTime) {
      const reqStart = Date.now();
      try {
        const opts = { ...fetchOpts };
        if (rps) {
          await new Promise(r => setTimeout(r, 1000 / rps));
        }
        await fetchT(url, opts);
        requests++;
      } catch {
        errors++;
      }
      const latency = Date.now() - reqStart;
      totalLatency += latency;
      minLatency = Math.min(minLatency, latency);
      maxLatency = Math.max(maxLatency, latency);
    }
  }
}

function parseDuration(str) {
  const match = str.match(/^(\d+)([smh])$/);
  if (!match) return 30000;
  const val = parseInt(match[1]);
  const unit = match[2];
  return unit === 's' ? val * 1000 : unit === 'm' ? val * 60000 : val * 3600000;
}