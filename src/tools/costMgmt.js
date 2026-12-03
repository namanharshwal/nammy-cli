/**
 * Cost management wrapper for AWS, Azure, GCP.
 */

export async function costMgmt({ action = 'list', provider = 'aws', ...opts }, workdir) {
  try {
    switch (provider) {
      case 'aws': {
        const { execFile } = await import('node:child_process');
        const { promisify } = await import('node:util');
        const execFileAsync = promisify(execFile);

        switch (action) {
          case 'list': {
            const { stdout } = await execFileAsync('aws', ['ce', 'get-cost-and-usage', '--time-period', `StartTime=${opts.start || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]},EndTime=${opts.end || new Date().toISOString().split('T')[0]}`, '--granularity', opts.granularity || 'MONTHLY', '--metrics', 'UnblendedCost', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'forecast': {
            const { stdout } = await execFileAsync('aws', ['ce', 'get-cost-forecast', '--time-period', `StartTime=${opts.start},EndTime=${opts.end}`, '--granularity', opts.granularity || 'MONTHLY', '--metric', 'UNBLENDED_COST', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'tags': {
            const { stdout } = await execFileAsync('aws', ['ce', 'get-tags', '--time-period', `StartTime=${opts.start},EndTime=${opts.end}`, '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'dimension-values': {
            if (!opts.dimension) return { error: 'Dimension required' };
            const { stdout } = await execFileAsync('aws', ['ce', 'get-dimension-values', '--dimension', opts.dimension, '--time-period', `StartTime=${opts.start},EndTime=${opts.end}`, '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'usage': {
            if (!opts.service) return { error: 'Service required' };
            const { stdout } = await execFileAsync('aws', ['ce', 'get-usage', '--service', opts.service, '--time-period', `StartTime=${opts.start},EndTime=${opts.end}`, '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'savings-plans': {
            const { stdout } = await execFileAsync('aws', ['ce', 'describe-savings-plans', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'reservations': {
            const { stdout } = await execFileAsync('aws', ['ce', 'describe-reservation-coverage', '--time-period', `StartTime=${opts.start},EndTime=${opts.end}`, '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'recommendations': {
            const { stdout } = await execFileAsync('aws', ['ce', 'get-reservation-purchase-recommendation', '--service', opts.service || 'AmazonEC2', '--term', opts.term || 'ONE_YEAR', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          default:
            return { error: `Unknown AWS Cost action: ${action}` };
        }
      }

      case 'azure': {
        const { execFile } = await import('node:child_process');
        const { promisify } = await import('node:util');
        const execFileAsync = promisify(execFile);

        switch (action) {
          case 'list': {
            const { stdout } = await execFileAsync('az', ['costmanagement', 'query', '--dataset', JSON.stringify({ granularity: opts.granularity || 'Monthly', timeframe: opts.timeframe || 'MonthToDate' }), '--output', 'json'], {
              cwd: workdir, encoding: 'utf8'
            }, { timeout: 120000 });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'forecast': {
            const { stdout } = await execFileAsync('az', ['costmanagement', 'forecast', '--scope', opts.scope || '', '--timeframe', opts.timeframe || 'MonthToDate', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'budget': {
            const { stdout } = await execFileAsync('az', ['costmanagement', 'budget', 'list', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'create-budget': {
            if (!opts.name || !opts.amount || !opts.timePeriod) return { error: 'Budget name, amount, and time period required' };
            const { stdout } = await execFileAsync('az', ['costmanagement', 'budget', 'create', '--name', opts.name, '--amount', opts.amount, '--time-period', opts.timePeriod, '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: `Budget created: ${opts.name}`, data: JSON.parse(stdout) };
          }

          case 'export': {
            const { stdout } = await execFileAsync('az', ['costmanagement', 'export', 'list', '--output', 'json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          default:
            return { error: `Unknown Azure Cost action: ${action}` };
        }
      }

      case 'gcp': {
        const { execFile } = await import('node:child_process');
        const { promisify } = await import('node:util');
        const execFileAsync = promisify(execFile);

        switch (action) {
          case 'list': {
            const { stdout } = await execFileAsync('gcloud', ['billing', 'accounts', 'list', '--format=json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'projects': {
            const { stdout } = await execFileAsync('gcloud', ['projects', 'list', '--format=json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'budgets': {
            if (!opts.billingAccount) return { error: 'Billing account required' };
            const { stdout } = await execFileAsync('gcloud', ['billing', 'budgets', 'list', '--billing-account', opts.billingAccount, '--format=json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: stdout, data: JSON.parse(stdout) };
          }

          case 'create-budget': {
            if (!opts.billingAccount || !opts.name || !opts.amount) return { error: 'Billing account, name, and amount required' };
            const { stdout } = await execFileAsync('gcloud', ['billing', 'budgets', 'create', opts.name, '--billing-account', opts.billingAccount, '--amount', opts.amount, '--format=json'], { timeout: 120000,
              cwd: workdir, encoding: 'utf8'
            });
            return { content: `Budget created: ${opts.name}`, data: JSON.parse(stdout) };
          }

          default:
            return { error: `Unknown GCP Cost action: ${action}` };
        }
      }

      default:
        return { error: `Unknown cloud provider: ${provider}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}