/**
 * Interactive terminal pickers — antigravity-style arrow-key selection with
 * zero dependencies.
 *
 * SUSPENSION MODEL (fixes Windows display corruption): the chat readline
 * stays OPEN (closing it disables the console's VT processing on Windows,
 * which is what broke in-place redraws). Instead, its keypress processor
 * (rl._ttyWrite) is temporarily detached so it cannot redraw the prompt
 * over the menu, and re-attached on cleanup.
 */

import readline from 'node:readline';

const CLEAR = '\x1b[2K';

function suspendReadline(rl) {
  if (!rl) return () => {};
  rl.pause();
  // Detach ALL existing keypress listeners — readline registers an internal
  // `onkeypress` closure (NOT rl._ttyWrite), so a targeted removal by
  // _ttyWrite silently removes nothing and the interface keeps redrawing
  // its prompt over the menu. Detaching every foreign listener is the only
  // reliable suspension.
  const detached = process.stdin.listeners('keypress').slice();
  for (const l of detached) process.stdin.removeListener('keypress', l);
  process.stdin.resume();
  return () => {
    for (const l of detached) process.stdin.on('keypress', l);
    try { rl.line = ''; } catch { /* older Node */ }
    rl.resume();
  };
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
    const label = (item, selected) => {
      const text = typeof item === 'string' ? item : item.label;
      const h = typeof item === 'object' && item.hint ? `  ${item.hint}` : '';
      return selected ? `  ❯ ${text}${h}` : `    ${text}${h}`;
    };

    const bodyLines = items.length + (hint ? 1 : 0);
    let first = true;

    const draw = () => {
      const out = [];
      if (first) { out.push(`  ${title}`); first = false; }
      else out.push(`\x1b[${bodyLines}A`);
      items.forEach((item, i) => out.push(CLEAR + label(item, i === idx)));
      if (hint) out.push(CLEAR + `  ${hint}`);
      process.stdout.write(out.join('\n') + '\n');
    };

    const resumeAll = suspendReadline(rl);
    const finish = (val) => {
      process.stdin.removeListener('keypress', onKey);
      resumeAll();
      resolve(val);
    };

    const onKey = (str, key) => {
      if (!key) return;
      // number keys 1-9 jump-select directly (reliability net)
      if (str && /^[1-9]$/.test(str)) {
        const n = parseInt(str, 10) - 1;
        if (n < items.length) { idx = n; draw(); finish(idx); return; }
      }
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + items.length) % items.length;
        draw();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % items.length;
        draw();
      } else if (key.name === 'return' || key.name === 'enter') {
        finish(idx);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish(-1);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
    draw();
  });
}

export const REASONING_LEVELS = [
  { label: 'Low',      hint: 'fast · precise',        maxTokens: 4096,  temperature: 0.2 },
  { label: 'Standard', hint: 'balanced (default)',    maxTokens: 8192,  temperature: 0.3 },
  { label: 'Deep',     hint: 'long reasoning chains', maxTokens: 16384, temperature: 0.4 },
];

/**
 * Reasoning-level picker rendered as a ladder (antigravity style):
 * ↑/↓ highlights, Enter applies. Returns the chosen level object,
 * or null on Esc / non-TTY.
 */
export function reasoningPicker({ title = 'Reasoning level', start = 1, rl = null }) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) { resolve(null); return; }

    let idx = Math.min(Math.max(start, 0), REASONING_LEVELS.length - 1);
    let first = true;

    const draw = () => {
      const out = [];
      if (first) { out.push(`  ${title}`); first = false; }
      else out.push(`\x1b[${REASONING_LEVELS.length}A`);
      REASONING_LEVELS.forEach((lv, i) => {
        const bar = lv.label === 'Low' ? '●' : lv.label === 'Standard' ? '● ●' : '● ● ●';
        const row = i === idx
          ? `  ❯ ${lv.label.padEnd(9)} ${bar}  ${lv.hint}`
          : `    ${lv.label.padEnd(9)} ${bar}  ${lv.hint}`;
        out.push(CLEAR + row);
      });
      out.push(CLEAR + `  ↑/↓ move · Enter apply · Esc keep current`);
      process.stdout.write(out.join('\n') + '\n');
    };

    const resumeAll = suspendReadline(rl);
    const finish = (val) => {
      process.stdin.removeListener('keypress', onKey);
      resumeAll();
      resolve(val);
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + REASONING_LEVELS.length) % REASONING_LEVELS.length;
        draw();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % REASONING_LEVELS.length;
        draw();
      } else if (key.name === 'return' || key.name === 'enter') {
        finish(REASONING_LEVELS[idx]);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        finish(null);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.on('keypress', onKey);
    draw();
  });
}
