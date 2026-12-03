/**
 * Dependency scanning — scan for vulnerabilities in dependencies.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

export async function depscan({ action = 'scan', target = '.', format = 'json', severity = 'medium', registry }, workdir) {
  try {
    const targetPath = join(workdir, target);

    switch (action) {
      case 'scan': {
        // Try multiple scanners
        const results = [];

        // npm audit
        if (existsSync(join(targetPath, 'package.json'))) {
          try {
            const { stdout } = await execFileAsync('npm', ['audit', '--json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
            const audit = JSON.parse(stdout);
            results.push({ tool: 'npm-audit', vulnerabilities: audit.vulnerabilities || {}, metadata: audit.metadata });
          } catch (err) {
            results.push({ tool: 'npm-audit', error: err.message });
          }
        }

        // pip-audit for Python
        if (existsSync(join(targetPath, 'requirements.txt')) || existsSync(join(targetPath, 'pyproject.toml'))) {
          try {
            const { stdout } = await execFileAsync('pip-audit', ['--format', 'json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
            results.push({ tool: 'pip-audit', vulnerabilities: JSON.parse(stdout) });
          } catch (err) {
            results.push({ tool: 'pip-audit', error: err.message });
          }
        }

        // cargo audit for Rust
        if (existsSync(join(targetPath, 'Cargo.toml'))) {
          try {
            const { stdout } = await execFileAsync('cargo', ['audit', '--json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
            results.push({ tool: 'cargo-audit', vulnerabilities: JSON.parse(stdout) });
          } catch (err) {
            results.push({ tool: 'cargo-audit', error: err.message });
          }
        }

        // govulncheck for Go
        if (existsSync(join(targetPath, 'go.mod'))) {
          try {
            const { stdout } = await execFileAsync('govulncheck', ['-json', './...'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
            results.push({ tool: 'govulncheck', vulnerabilities: JSON.parse(stdout) });
          } catch (err) {
            results.push({ tool: 'govulncheck', error: err.message });
          }
        }

        // Trivy for container/image scanning
        if (existsSync(join(targetPath, 'Dockerfile'))) {
          try {
            const { stdout } = await execFileAsync('trivy', ['fs', '--format', 'json', targetPath], { timeout: 120000, cwd: workdir, encoding: 'utf8' });
            results.push({ tool: 'trivy', vulnerabilities: JSON.parse(stdout) });
          } catch (err) {
            results.push({ tool: 'trivy', error: err.message });
          }
        }

        // OSS Index / Sonatype
        try {
          const { stdout } = await execFileAsync('ossindex-cli', ['-i', targetPath, '-f', 'json'], { timeout: 120000, cwd: workdir, encoding: 'utf8' });
          results.push({ tool: 'ossindex', vulnerabilities: JSON.parse(stdout) });
        } catch {
          // optional
        }

        // Filter by severity
        const allVulns = results.flatMap(r => r.vulnerabilities || []);
        const filtered = allVulns.filter(v => {
          const sev = (v.severity || v.Severity || '').toLowerCase();
          const order = { critical: 4, high: 3, medium: 2, low: 1 };
          return order[sev] >= order[severity.toLowerCase()];
        });

        return {
          content: `Scanned ${target}. Found ${filtered.length} vulnerabilities (${severity}+).`,
          tools: results,
          vulnerabilities: filtered,
          total: filtered.length,
        };
      }

      case 'audit': {
        // Run npm audit fix
        if (existsSync(join(targetPath, 'package.json'))) {
          const { stdout, stderr } = await execFileAsync('npm', ['audit', 'fix', '--json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
          return { content: [stdout, stderr].filter(Boolean).join('\n') };
        }
        return { error: 'No package.json found for npm audit fix' };
      }

      case 'licenses': {
        // Check license compliance
        if (existsSync(join(targetPath, 'package.json'))) {
          const { stdout } = await execFileAsync('npx', ['license-checker', '--json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
          return { content: stdout, licenses: JSON.parse(stdout) };
        }
        return { error: 'No package.json found for license check' };
      }

      case 'outdated': {
        if (existsSync(join(targetPath, 'package.json'))) {
          const { stdout } = await execFileAsync('npm', ['outdated', '--json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
          return { content: stdout, outdated: JSON.parse(stdout) };
        }
        if (existsSync(join(targetPath, 'requirements.txt'))) {
          const { stdout } = await execFileAsync('pip', ['list', '--outdated', '--format=json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
          return { content: stdout, outdated: JSON.parse(stdout) };
        }
        if (existsSync(join(targetPath, 'Cargo.toml'))) {
          const { stdout } = await execFileAsync('cargo', ['outdated', '--format', 'json'], { timeout: 120000, cwd: targetPath, encoding: 'utf8' });
          return { content: stdout, outdated: JSON.parse(stdout) };
        }
        return { error: 'No supported package manager found' };
      }

      default:
        return { error: `Unknown depscan action: ${action}` };
    }
  } catch (err) {
    return { error: err.message };
  }
}