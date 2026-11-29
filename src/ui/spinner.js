/**
 * Simple CLI spinner for showing activity while model/tool runs.
 */

const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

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
