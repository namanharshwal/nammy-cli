/**
 * Hooks — user-defined shell commands that run on agent lifecycle events
 * and can BLOCK actions (exit code 2 or {"decision":"block"} JSON stdout).
 *
 * Config: .nammy/hooks.json in the workspace (project) or ~/.nammy-cli/hooks.json:
 * {
 *   "PreToolUse":    [{ "matcher": "bash", "command": "node check.js" }],
 *   "PostToolUse":   [{ "matcher": "edit", "command": "npm run format" }],
 *   "UserPromptSubmit": [...],
 *   "Stop": [...]
 * }
 * The hook receives JSON on stdin: { event, tool_name, tool_input, prompt }.
 * Exit 0 = allow · exit 2 = BLOCK (stderr is the reason fed to the model) ·
 * other exits = allow with stderr logged · stdout {"decision":"block","reason"}
 * also blocks.
 */

import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const HOOK_EVENTS = ['PreToolUse', 'PostToolUse', 'UserPromptSubmit', 'Stop'];

/** Load hook configs from workspace then user scope (both apply, project first). */
export function loadHooks(workdir) {
  const configs = [];
  for (const file of [join(workdir, '.nammy', 'hooks.json'), join(process.env.NAMMY_HOME || '', 'hooks.json')]) {
    try {
      if (file && existsSync(file)) {
        const parsed = JSON.parse(readFileSync(file, 'utf8'));
        if (parsed && typeof parsed === 'object') configs.push(parsed);
      }
    } catch { /* bad config — skip that file */ }
  }
  return configs;
}

function matchMatcher(matcher, toolName) {
  if (!matcher || matcher === '*' || matcher === toolName) return true;
  try { return new RegExp(`^${matcher}$`).test(toolName || ''); } catch { return false; }
}

function runHookCommand(command, payload, timeoutMs = 30_000) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; resolve(r); } };
    let child;
    try {
      // shell:true → correct per-platform handling (cmd /s /c "..." on
      // Windows, sh -c on POSIX) without hand-rolled quoting bugs.
      child = spawn(command, { shell: true, cwd: process.cwd(), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      done({ blocked: false, error: err.message });
      return;
    }
    const timer = setTimeout(() => { try { child.kill(); } catch { /* */ } done({ blocked: false, error: 'hook timeout' }); }, timeoutMs);
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (err) => { clearTimeout(timer); done({ blocked: false, error: err.message }); });
    child.on('close', (code) => {
      clearTimeout(timer);
      let decision = null;
      const trimmed = stdout.trim();
      if (trimmed.startsWith('{')) {
        try {
          const j = JSON.parse(trimmed);
          if (j && j.decision === 'block') decision = { blocked: true, reason: j.reason || stderr || 'blocked by hook' };
          else if (j && j.decision === 'approve') decision = { blocked: false, approved: true };
        } catch { /* plain stdout */ }
      }
      if (code === 2) done({ blocked: true, reason: stderr.trim() || `blocked by hook (exit 2): ${command}` });
      else if (decision) done(decision);
      else done({ blocked: false, stdout: trimmed, stderr: stderr.trim(), exitCode: code });
    });
    try {
      child.stdin.write(JSON.stringify(payload) + '\n');
      child.stdin.end();
    } catch { /* stdin closed early */ }
  });
}

/**
 * Run all hooks for an event. Returns { blocked, reason, outputs[] }.
 * Never throws — hook failures must not break the agent.
 */
export async function runHooks(event, payload, workdir) {
  const result = { blocked: false, reason: null, outputs: [] };
  if (!HOOK_EVENTS.includes(event)) return result;
  let configs;
  try { configs = loadHooks(workdir); } catch { return result; }
  for (const config of configs) {
    const hooks = config[event];
    if (!Array.isArray(hooks)) continue;
    for (const hook of hooks) {
      if (!hook || !hook.command) continue;
      if (!matchMatcher(hook.matcher, payload.tool_name)) continue;
      try {
        const r = await runHookCommand(hook.command, { event, ...payload }, hook.timeoutMs);
        if (r.stdout) result.outputs.push(r.stdout);
        if (r.blocked) {
          result.blocked = true;
          result.reason = r.reason || `blocked by hook: ${hook.command}`;
          return result;
        }
      } catch { /* a failing hook must never break the agent */ }
    }
  }
  return result;
}

/** convenience: does this workspace have any hooks at all? */
export function hasHooks(workdir) {
  const configs = loadHooks(workdir);
  return configs.some((c) => HOOK_EVENTS.some((e) => Array.isArray(c[e]) && c[e].length > 0));
}
