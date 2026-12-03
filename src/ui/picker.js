/**
 * Interactive terminal pickers — antigravity-style arrow-key selection with
 * zero dependencies. Works with a host readline interface: pauses it while
 * the menu is open, restores it cleanly afterwards.
 */

import readline from 'node:readline';

const UP = '\x1b[{n}A';
const CLEAR = '\x1b[2K';

/**
 * Arrow-key selection menu.
 * Returns the chosen index (or -1 on Esc/Ctrl+C). Non-TTY falls back to -1.
 *
 *   const i = await arrowSelect({ title, items: ['a', 'b'], rl });
 *   items may be strings or { label, hint? } objects.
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

    const linesCount = items.length + (hint ? 1 : 0);
    let drawn = false;

    const draw = (first = false) => {
      const out = [];
      if (first) out.push(`  ${title}`);
      else out.push(`\x1b[${linesCount}A`); // jump back up to redraw in place
      items.forEach((item, i) => out.push(CLEAR + label(item, i === idx)));
      if (hint) out.push(CLEAR + `  ${hint}`);
      process.stdout.write(out.join('\n') + '\n');
      drawn = true;
    };

    const cleanup = () => {
      process.stdin.removeListener('keypress', onKey);
      if (rl) {
        try { rl.line = ''; } catch { /* older Node */ }
        rl.resume();
      }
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
        cleanup();
        resolve(idx);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        cleanup();
        resolve(-1);
      }
    };

    if (rl) rl.pause();
    readline.emitKeypressEvents(process.stdin);
    process.stdin.resume();
    process.stdin.setRawMode(true);
    process.stdin.on('keypress', onKey);
    draw(true);
  });
}

/**
 * A horizontal "slider" for discrete levels: ←/→ (or +/-) moves between
 * levels, Enter confirms, Esc cancels. Returns the chosen level index or -1.
 */
export function levelSlider({ title, levels, start = 0, rl = null }) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY || !Array.isArray(levels) || levels.length === 0) {
      resolve(-1);
      return;
    }

    let idx = Math.min(Math.max(start, 0), levels.length - 1);
    let drawn = false;

    const draw = (first = false) => {
      const cells = levels.map((l, i) => {
        const name = typeof l === 'string' ? l : l.label;
        return i === idx ? `[ ${name} ]` : `  ${name}  `;
      }).join('   ─   ');
      const parts = [];
      if (!first) parts.push('\x1b[1A');
      parts.push(CLEAR + `  ${title}`);
      parts.push(CLEAR + `  ←/→ ${' '.repeat(4)}${cells}`);
      parts.push(CLEAR + `  Enter apply · Esc cancel`);
      process.stdout.write(parts.join('\n') + '\n');
      drawn = true;
    };

    const cleanup = () => {
      process.stdin.removeListener('keypress', onKey);
      if (rl) {
        try { rl.line = ''; } catch { /* older Node */ }
        rl.resume();
      }
    };

    const onKey = (str, key) => {
      if (!key) return;
      if (key.name === 'right' || key.name === 'up' || str === '+') {
        idx = Math.min(levels.length - 1, idx + 1);
        draw();
      } else if (key.name === 'left' || key.name === 'down' || str === '-') {
        idx = Math.max(0, idx - 1);
        draw();
      } else if (key.name === 'return' || key.name === 'enter') {
        cleanup();
        resolve(idx);
      } else if (key.name === 'escape' || (key.ctrl && key.name === 'c')) {
        cleanup();
        resolve(-1);
      }
    };

    if (rl) rl.pause();
    readline.emitKeypressEvents(process.stdin);
    process.stdin.resume();
    process.stdin.setRawMode(true);
    process.stdin.on('keypress', onKey);
    draw(true);
  });
}
