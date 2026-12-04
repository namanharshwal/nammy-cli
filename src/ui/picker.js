/**
 * Interactive terminal pickers — antigravity-style arrow-key selection with
 * zero dependencies.
 *
 * RENDERING MODEL (VT-independent — works in cmd.exe conhost, Windows
 * Terminal, Linux VTs, everything): the menu prints exactly ONCE and is
 * never redrawn. Arrow keys move the selection, which is shown on a single
 * live status line at the bottom updated via carriage-return overwrite
 * (the same mechanism as the spinner — works everywhere). Number keys
 * select directly. The menu rows stay static, so nothing can ever stack
 * or corrupt, regardless of ANSI/VT support.
 *
 * SUSPENSION: the chat readline stays OPEN (closing it disables the console's
 * VT processing on Windows); ALL of its keypress listeners are detached
 * during the picker (readline registers an internal onkeypress closure, not
 * rl._ttyWrite) and restored on cleanup.
 */

import readline from 'node:readline';

function suspendReadline(rl) {
  if (!rl) return () => {};
  rl.pause();
  const detached = process.stdin.listeners('keypress').slice();
  for (const l of detached) process.stdin.removeListener('keypress', l);
  process.stdin.resume();
  return () => {
    for (const l of detached) process.stdin.on('keypress', l);
    try { rl.line = ''; } catch { /* older Node */ }
    rl.resume();
  };
}

const cols = () => process.stdout.columns || 80;

/** Update ONLY the status line via \r + space-fill (no VT sequences). */
function writeStatus(text) {
  const width = Math.max(cols() - 2, 10);
  const padded = text.length > width ? text.slice(0, width) : text + ' '.repeat(width - text.length);
  process.stdout.write('\r' + padded + '\r' + text);
}

function itemLabel(item, n) {
  const text = typeof item === 'string' ? item : item.label;
  const h = typeof item === 'object' && item.hint ? `  ${item.hint}` : '';
  return `${String(n).padStart(2)}  ${text}${h}`;
}

/**
 * Arrow-key selection menu. Returns the chosen index (or -1 on Esc/Ctrl+C,
 * or in non-TTY contexts). `rl` = the chat readline to suspend during the
 * menu. items: strings or { label, hint? } objects.
 */
export function arrowSelect({ title, items, start = 0, hint = '↑/↓ + Enter · number + Enter · Esc cancel', rl = null }) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY || !Array.isArray(items) || items.length === 0) {
      resolve(-1);
      return;
    }

    let idx = Math.min(Math.max(start, 0), items.length - 1);

    // Menu prints exactly ONCE — rows are never rewritten.
    const out = [`  ${title}`];
    items.forEach((item, i) => out.push('  ' + itemLabel(item, i + 1)));
    if (hint) out.push(`  ${hint}`);
    process.stdout.write(out.join('\n') + '\n');

    const show = () => writeStatus(`  ❯ ${idx + 1} · ${(typeof items[idx] === 'string' ? items[idx] : items[idx].label).slice(0, cols() - 12)}`);

    const resumeAll = suspendReadline(rl);
    const finish = (val) => {
      process.stdout.write('\r' + ' '.repeat(cols()) + '\r');
      process.stdin.removeListener('keypress', onKey);
      resumeAll();
      resolve(val);
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + items.length) % items.length;
        show();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % items.length;
        show();
      } else if (str && /^[0-9]$/.test(str)) {
        const n = parseInt(str, 10) - (str === '0' ? 10 : 1);
        if (n >= 0 && n < items.length) { idx = n; show(); finish(idx); return; }
      } else if (key.name === 'return' || key.name === 'enter') {
        finish(idx);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish(-1);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
    show();
  });
}

export const REASONING_LEVELS = [
  { label: 'Low',      hint: 'fast · precise',        maxTokens: 4096,  temperature: 0.2 },
  { label: 'Standard', hint: 'balanced (default)',    maxTokens: 8192,  temperature: 0.3 },
  { label: 'Deep',     hint: 'long reasoning chains', maxTokens: 16384, temperature: 0.4 },
];

/**
 * Reasoning-level picker (antigravity style). Returns the chosen level
 * object, or null on Esc / non-TTY.
 */
export function reasoningPicker({ title = 'Reasoning level', start = 1, rl = null }) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) { resolve(null); return; }

    let idx = Math.min(Math.max(start, 0), REASONING_LEVELS.length - 1);

    // Menu prints exactly ONCE.
    const out = [`  ${title}`];
    REASONING_LEVELS.forEach((lv, i) => {
      const bar = lv.label === 'Low' ? '●' : lv.label === 'Standard' ? '● ●' : '● ● ●';
      out.push(`  ${String(i + 1).padStart(2)}  ${lv.label.padEnd(9)} ${bar}  ${lv.hint}`);
    });
    out.push(`  ↑/↓ + Enter · 1/2/3 quick-pick · Esc keep current`);
    process.stdout.write(out.join('\n') + '\n');

    const show = () => writeStatus(`  ❯ ${REASONING_LEVELS[idx].label} — ${REASONING_LEVELS[idx].maxTokens} tokens`);

    const resumeAll = suspendReadline(rl);
    const finish = (val) => {
      process.stdout.write('\r' + ' '.repeat(cols()) + '\r');
      process.stdin.removeListener('keypress', onKey);
      resumeAll();
      resolve(val);
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + REASONING_LEVELS.length) % REASONING_LEVELS.length;
        show();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % REASONING_LEVELS.length;
        show();
      } else if (str && /^[1-3]$/.test(str)) {
        idx = parseInt(str, 10) - 1;
        finish(REASONING_LEVELS[idx]);
        return;
      } else if (key.name === 'return' || key.name === 'enter') {
        finish(REASONING_LEVELS[idx]);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish(null);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
    show();
  });
}
