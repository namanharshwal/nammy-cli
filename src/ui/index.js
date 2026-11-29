/**
 * UI components — colors, table, spinner, confirm, rich output.
 */

export const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

function supportsColor() {
  return process.stdout.isTTY && !process.env.NO_COLOR;
}

export function c(text, color) {
  if (!supportsColor()) return text;
  return `${colors[color] || ''}${text}${colors.reset}`;
}

export function printTable(headers, rows) {
  const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i] || '').length)));
  const line = widths.map((w) => '-'.repeat(w)).join('+-');
  const formatRow = (row) => widths.map((w, i) => String(row[i] || '').padEnd(w)).join(' | ');
  console.log(c(formatRow(headers), 'bold'));
  console.log(line);
  for (const row of rows) {
    console.log(formatRow(row));
  }
}

export class Spinner {
  constructor(text = '') {
    this.text = text;
    this.interval = null;
    this.idx = 0;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.idx = 0;
    const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    process.stdout.write(`\r${frames[0]} ${this.text}`);
    this.interval = setInterval(() => {
      this.idx = (this.idx + 1) % frames.length;
      process.stdout.write(`\r${frames[this.idx]} ${this.text}`);
    }, 80);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this.interval);
    process.stdout.write('\r' + ' '.repeat(this.text.length + 2) + '\r');
  }
}

export async function confirm(prompt, command) {
  if (!process.stdout.isTTY) return false;
  const { createInterface } = await import('node:readline');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(`${c(prompt, 'yellow')} (y/N): `, (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'y' || answer.trim().toLowerCase() === 'yes');
    });
  });
}
