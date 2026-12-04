/**
 * Interactive terminal pickers — antigravity-style arrow-key selection with
 * zero dependencies.
 *
 * TWO rendering modes, chosen automatically per terminal:
 *
 * 1. IN-PLACE HIGHLIGHT (VT terminals — Windows Terminal, VS Code, iTerm,
 *    mintty, Linux VTs): the menu prints once and the ❯ highlight moves
 *    inside the list via cursor-up + clear-line redraws.
 *
 * 2. STATIC MENU + STATUS LINE (terminals without VT — classic Windows
 *    conhost): the menu prints exactly ONCE and is never rewritten; the
 *    selection shows on a single status line updated via \r (the same
 *    mechanism as the spinner, which works everywhere). Nothing can stack.
 *
 * Both modes: ↑/↓ move, Enter selects, number keys select directly,
 * Esc cancels.
 *
 * SUSPENSION: the chat readline stays OPEN (closing it disables the console's
 * VT processing on Windows); ALL of its keypress listeners are detached
 * during the picker (readline registers an internal onkeypress closure, not
 * rl._ttyWrite) and restored on cleanup.
 */

import readline from 'node:readline';

const CLEAR = '\x1b[2K';

/** Does this terminal support cursor positioning (VT)? */
function detectVT() {
  if (!process.stdin.isTTY) return false;
  if (process.platform === 'win32') {
    // Windows Terminal / VS Code terminal / ANSICON: full VT.
    // Classic conhost (plain cmd window): no reliable VT.
    return !!(process.env.WT_SESSION || process.env.TERM_PROGRAM || process.env.ANSICON);
  }
  return !!process.env.TERM && process.env.TERM !== 'dumb';
}
const VT = detectVT();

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

function itemLabel(item, n) {
  const text = typeof item === 'string' ? item : item.label;
  const h = typeof item === 'object' && item.hint ? `  ${item.hint}` : '';
  return `${text}${h}`;
}

/**
 * Arrow-key selection menu. Returns the chosen index (or -1 on Esc/Ctrl+C,
 * or in non-TTY contexts). `rl` = the chat readline to suspend during the
 * menu. items: strings or { label, hint? } objects.
 */
export function arrowSelect({ title, items, start = 0, hint = '↑/↓ move · Enter select · Esc cancel', rl = null }) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY || !Array.isArray(items) || items.length === 0) {
      resolve(-1);
      return;
    }

    let idx = Math.min(Math.max(start, 0), items.length - 1);
    const row = (i) => {
      const selected = i === idx;
      const text = itemLabel(items[i], i + 1);
      return VT
        ? (selected ? `  ❯ ${text}` : `    ${text}`)
        : `${String(i + 1).padStart(2)}  ${text}`;
    };

    // ---------- IN-PLACE MODE (VT) ----------
    let bodyLines = items.length + (hint ? 1 : 0);
    let first = true;
    const drawInPlace = () => {
      const out = [];
      if (first) { out.push(`  ${title}`); first = false; }
      else out.push(`\x1b[${bodyLines}A`);
      items.forEach((item, i) => out.push(CLEAR + row(i)));
      if (hint) out.push(CLEAR + `  ${hint}`);
      process.stdout.write(out.join('\n') + '\n');
    };

    // ---------- STATIC MODE (no VT) ----------
    const drawStatic = () => {
      const lines = [`  ${title}`];
      items.forEach((item, i) => lines.push('  ' + `${String(i + 1).padStart(2)}  ${itemLabel(item, i + 1)}`));
      if (hint) lines.push(`  ${hint}`);
      lines.push('');
      process.stdout.write(lines.join('\n') + '\n');
    };
    const showStatic = () => {
      const width = Math.max(process.stdout.columns || 80, 10);
      const text = `  ❯ ${idx + 1} · ${itemLabel(items[idx], idx + 1)}`;
      const padded = text.length > width ? text.slice(0, width) : text + ' '.repeat(width - text.length);
      process.stdout.write('\r' + padded + '\r' + text);
    };

    if (VT) drawInPlace();
    else {
      drawStatic();
      showStatic();
    }

    const resumeAll = suspendReadline(rl);
    const finish = (val) => {
      process.stdin.removeListener('keypress', onKey);
      resumeAll();
      if (!VT) process.stdout.write('\r' + ' '.repeat(process.stdout.columns || 80) + '\r');
      resolve(val);
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + items.length) % items.length;
        VT ? drawInPlace() : showStatic();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % items.length;
        VT ? drawInPlace() : showStatic();
      } else if (str && /^[0-9]$/.test(str)) {
        const n = str === '0' ? 9 : parseInt(str, 10) - 1;
        if (n >= 0 && n < items.length) { idx = n; VT ? drawInPlace() : showStatic(); finish(idx); return; }
      } else if (key.name === 'return' || key.name === 'enter') {
        finish(idx);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish(-1);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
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
    const row = (i) => {
      const lv = REASONING_LEVELS[i];
      const bar = lv.label === 'Low' ? '●' : lv.label === 'Standard' ? '● ●' : '● ● ●';
      const selected = i === idx;
      return VT
        ? (selected ? `  ❯ ${lv.label.padEnd(9)} ${bar}  ${lv.hint}` : `    ${lv.label.padEnd(9)} ${bar}  ${lv.hint}`)
        : `${String(i + 1).padStart(2)}  ${lv.label.padEnd(9)} ${bar}  ${lv.hint}`;
    };

    let bodyLines = REASONING_LEVELS.length + 1;
    let first = true;
    const drawInPlace = () => {
      const out = [];
      if (first) { out.push(`  ${title}`); first = false; }
      else out.push(`\x1b[${bodyLines}A`);
      REASONING_LEVELS.forEach((lv, i) => out.push(CLEAR + row(i)));
      out.push(CLEAR + `  ↑/↓ move · Enter apply · Esc keep current`);
      process.stdout.write(out.join('\n') + '\n');
    };

    const drawStatic = () => {
      const lines = [`  ${title}`];
      REASONING_LEVELS.forEach((lv, i) => lines.push('  ' + row(i)));
      lines.push(`  ↑/↓ + Enter · 1/2/3 quick-pick · Esc keep current`);
      lines.push('');
      process.stdout.write(lines.join('\n') + '\n');
    };
    const showStatic = () => {
      const width = Math.max(process.stdout.columns || 80, 10);
      const text = `  ❯ ${REASONING_LEVELS[idx].label} — ${REASONING_LEVELS[idx].maxTokens} tokens`;
      const padded = text.length > width ? text.slice(0, width) : text + ' '.repeat(width - text.length);
      process.stdout.write('\r' + padded + '\r' + text);
    };

    if (VT) drawInPlace();
    else {
      drawStatic();
      showStatic();
    }

    const resumeAll = suspendReadline(rl);
    const finish = (val) => {
      process.stdin.removeListener('keypress', onKey);
      resumeAll();
      if (!VT) process.stdout.write('\r' + ' '.repeat(process.stdout.columns || 80) + '\r');
      resolve(val);
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + REASONING_LEVELS.length) % REASONING_LEVELS.length;
        VT ? drawInPlace() : showStatic();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % REASONING_LEVELS.length;
        VT ? drawInPlace() : showStatic();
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
  });
}
