/**
 * Interactive terminal pickers — antigravity-style arrow-key selection with
 * zero dependencies.
 *
 * IMPORTANT: the caller must CLOSE any active readline interface before
 * opening a picker (two consumers on the same stdin corrupt each other's
 * display on Windows), and recreate it afterwards.
 */

import readline from 'node:readline';

const CLEAR = '\x1b[2K';

/**
 * Arrow-key selection menu. Returns the chosen index (or -1 on Esc/Ctrl+C,
 * or in non-TTY contexts).
 * items: strings or { label, hint? } objects.
 */
export function arrowSelect({ title, items, start = 0, hint = '↑/↓ move · Enter select · Esc cancel' }) {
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

    // lines the redraw must repaint (everything below the title)
    const bodyLines = items.length + (hint ? 1 : 0);
    let first = true;

    const draw = () => {
      const out = [];
      if (first) {
        out.push(`  ${title}`);
        first = false;
      } else {
        out.push(`\x1b[${bodyLines}A`);
      }
      items.forEach((item, i) => out.push(CLEAR + label(item, i === idx)));
      if (hint) out.push(CLEAR + `  ${hint}`);
      process.stdout.write(out.join('\n') + '\n');
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + items.length) % items.length;
        draw();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % items.length;
        draw();
      } else if (key.name === 'return' || key.name === 'enter') {
        process.stdin.removeListener('keypress', onKey);
        process.stdin.setRawMode(false);
        resolve(idx);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        process.stdin.removeListener('keypress', onKey);
        process.stdin.setRawMode(false);
        resolve(-1);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('keypress', onKey);
    draw();
  });
}

const REASONING_LEVELS = [
  { label: 'Low',      hint: 'fast · precise',      maxTokens: 4096,  temperature: 0.2 },
  { label: 'Standard', hint: 'balanced (default)',  maxTokens: 8192,  temperature: 0.3 },
  { label: 'Deep',     hint: 'long reasoning chains', maxTokens: 16384, temperature: 0.4 },
];

export { REASONING_LEVELS };

/**
 * Reasoning-level picker rendered as a connected ladder (antigravity style):
 * each level is one row, ↑/↓ highlights, Enter applies. Returns the chosen
 * level object or null on Esc / non-TTY.
 */
export function reasoningPicker({ title = 'Reasoning level', start = 1 }) {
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

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'up' || (key.ctrl && key.name === 'p')) {
        idx = (idx - 1 + REASONING_LEVELS.length) % REASONING_LEVELS.length;
        draw();
      } else if (key.name === 'down' || (key.ctrl && key.name === 'n')) {
        idx = (idx + 1) % REASONING_LEVELS.length;
        draw();
      } else if (key.name === 'return' || key.name === 'enter') {
        process.stdin.removeListener('keypress', onKey);
        process.stdin.setRawMode(false);
        resolve(REASONING_LEVELS[idx]);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        process.stdin.removeListener('keypress', onKey);
        process.stdin.setRawMode(false);
        resolve(null);
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('keypress', onKey);
    draw();
  });
}
