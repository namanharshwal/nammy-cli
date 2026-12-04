/**
 * Apps tool — discover and launch ANY application installed on the system.
 * Windows: Start Menu (.lnk) scan · Linux: .desktop entries · macOS:
 * /Applications. Launch by name or path, open files with the default
 * application. This is how nammy connects to the user's desktop software.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const execFileAsync = promisify(execFile);

/** Collect .lnk shortcuts recursively from a Start Menu directory. */
function scanStartMenu(dir, found, depth = 0) {
  if (depth > 3 || !existsSync(dir)) return;
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) scanStartMenu(full, found, depth + 1);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
        found.push({ name: entry.name.replace(/\.lnk$/i, ''), path: full });
      }
    }
  } catch { /* permission denied — skip */ }
}

/** List installed applications per platform. */
function listApps() {
  const apps = [];
  const seen = new Set();
  const add = (name, path) => {
    const key = name.toLowerCase();
    if (!seen.has(key)) { seen.add(key); apps.push({ name, path }); }
  };

  if (process.platform === 'win32') {
    const progData = process.env.ProgramData || 'C:\\ProgramData';
    scanStartMenu(join(process.env.AppData || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs'), apps);
    scanStartMenu(join(progData, 'Microsoft', 'Windows', 'Start Menu', 'Programs'), apps);
  } else if (process.platform === 'darwin') {
    for (const dir of ['/Applications', join(homedir(), 'Applications')]) {
      if (!existsSync(dir)) continue;
      try {
        for (const entry of readdirSync(dir)) {
          if (entry.endsWith('.app')) add(entry.replace(/\.app$/, ''), join(dir, entry));
        }
      } catch { /* skip */ }
    }
  } else {
    for (const dir of ['/usr/share/applications', join(homedir(), '.local', 'share', 'applications')]) {
      if (!existsSync(dir)) continue;
      try {
        for (const entry of readdirSync(dir)) {
          if (!entry.endsWith('.desktop')) continue;
          try {
            const content = readFileSync(join(dir, entry), 'utf8');
            const name = /^Name=(.+)$/m.exec(content)?.[1];
            const exec = /^Exec=(.+)$/m.exec(content)?.[1];
            const noDisplay = /^NoDisplay=true$/m.test(content);
            if (name && exec && !noDisplay) add(name, exec.trim());
          } catch { /* skip */ }
        }
      } catch { /* skip */ }
    }
  }
  return apps;
}

/** Launch an application or open a file with its default app (detached). */
async function launch(target) {
  if (process.platform === 'win32') {
    await execFileAsync('cmd.exe', ['/c', 'start', '', target], { windowsHide: true, timeout: 15000 });
  } else if (process.platform === 'darwin') {
    await execFileAsync('open', [target], { timeout: 15000 });
  } else {
    await execFileAsync('sh', ['-c', `nohup "$0" >/dev/null 2>&1 &`, target], { timeout: 15000 });
  }
  return target;
}

export async function apps({ action = 'list', name = '', path = '' }, workdir) {
  try {
    if (action === 'list') {
      const found = listApps();
      return {
        content: found.length
          ? [`Installed applications (${found.length}):`, ...found.map((a) => `  • ${a.name}${a.path ? `  —  ${a.path}` : ''}`)].join('\n')
          : 'No applications found.',
        count: found.length,
        apps: found,
      };
    }

    if (action === 'launch') {
      if (!name && !path) return { error: 'apps launch requires "name" (app name) or "path"' };
      let target = path;
      if (!target && name) {
        const found = listApps();
        const match = found.find((a) => a.name.toLowerCase() === name.toLowerCase())
          || found.find((a) => a.name.toLowerCase().includes(name.toLowerCase()));
        if (!match) return { error: `App '${name}' not found. Use action "list" to see installed apps.` };
        target = match.path;
      }
      await launch(target);
      return { content: `Launched: ${target}`, launched: target };
    }

    if (action === 'open') {
      if (!path) return { error: 'apps open requires "path" (file to open with default app)' };
      const target = join(workdir, path);
      await launch(target);
      return { content: `Opened with default application: ${target}` };
    }

    return { error: `Unknown apps action: ${action}. Use list | launch | open.` };
  } catch (err) {
    return { error: err.message };
  }
}
