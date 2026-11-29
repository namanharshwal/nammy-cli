/**
 * Alibaba Cloud CLI wrapper (aliyun).
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function aliyun({ action, service, ...opts }, workdir) {
  try {
    if (!service) return { error: 'Alibaba Cloud service required (e.g., ecs, rds, oss, slb, vpc, ram, sts, eip, nat, dns, cdn, cms, cs, ack, ask, ack, container-registry, function-compute, fc, log, sns, mns, ons, amqp, rocketmq, kafka, datahub, dts, drds, polaradb, rds, redis, mongodb, hbase, lindorm, tablestore, ots, graph-db, elasticsearch, opensearch, analytical-db, clickhouse, adb, gpdb, dataworks, dataphin, quick-bi, quick-audit, data-security-center, security-center, bastionhost, cloud-firewall, ddos-protection, anti-ddos, ssl-certificates, kms, secrets-manager, actiontrail, config, resource-manager, tag, ros, oos, oos, cfn, edas, sae, mse, arms, prometheus, grafana, trace, apm, log-service, sls, sls, realtime-compute, flink, realtime-compute, datastream, data-lake, dlf, dms, data-transmission, dts, data-integration, di, data-quality, data-governance, data-map, data-security-center, data-protection, sensitive-data-discovery, data-encryption, key-management, kms, secrets-manager, certificate, ssl-certificates, certificate-authority, ca, private-ca, public-ca, acme, certificate-manager, acm, acm, nacos, schedulerx, schedulerx, schedulerx, schedulerx, schedulerx)' };

    const baseArgs = [service];
    if (action) baseArgs.push(action);

    const cliArgs = [...baseArgs];
    for (const [key, value] of Object.entries(opts)) {
      if (key === 'region-id') cliArgs.push('--region-id', value);
      else if (key === 'output') cliArgs.push('--output', value);
      else if (key === 'profile') cliArgs.push('--profile', value);
      else if (typeof value === 'boolean' && value) cliArgs.push(`--${key}`);
      else if (value !== undefined && value !== null && value !== '') cliArgs.push(`--${key}`, String(value));
    }

    const { stdout, stderr } = await execFileAsync('aliyun', cliArgs, {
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