/**
 * Oracle Cloud CLI wrapper (oci).
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function oci({ action, service, ...opts }, workdir) {
  try {
    if (!service) return { error: 'OCI service required (e.g., compute, block-storage, object-storage, networking, database, container-engine, functions, monitoring, logging, notifications, queue, streaming, vault, kms, audit, identity, limits, usage-api, resource-manager, os-management, bastion, cloud-guard, data-safe, data-catalog, data-flow, data-integration, data-labeling, ai-vision, ai-language, ai-speech, anomaly-detection, document-understanding, generative-ai, generative-ai-inference, application-migration, database-migration, database-tools, disaster-recovery, full-stack-disaster-recovery, golden-gate, mysql, nosql, postgres, redis, database-management, database-migration, database-tools, globaltags, logging, logging-analytics, logging-ingestion, management-agent, management-dashboard, network-firewall, network-load-balancer, service-mesh, waas, waf, cims, oms, opa, ops-insights, optimizer, osv, resource-manager, resource-scheduler, sch, stack-monitoring, tenant-manager-commands, usage-api, visual-builder, work-requests)' };

    const baseArgs = [service];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'compartment-id') cliArgs.push('--compartment-id', value);
      else if (key === 'output') cliArgs.push('--output', value);
      else if (key === 'profile') cliArgs.push('--profile', value);
      else if (key === 'region') cliArgs.push('--region', value);
      else if (key === 'query') cliArgs.push('--query', value);
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('oci', cliArgs, {
      cwd: workdir,
      timeout: 120000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    return { content: [stdout, stderr].filter(Boolean).join('\n') };
  } catch (err) {
    return { error: err.message };
  }
}