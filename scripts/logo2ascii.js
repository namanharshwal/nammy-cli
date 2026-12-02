/**
 * logo2ascii — dev tool: converts logo PNG to truecolor half-block terminal art.
 * Zero dependencies: PNG decode via node:zlib inflate + manual unfiltering.
 * Output: ANSI 256-color "▀" half-block art (2 pixels per character row).
 *
 * Usage: node scripts/logo2ascii.js <image.png> [cols] [outFile]
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

const [, , input, colsArg, outArg] = process.argv;
const COLS = parseInt(colsArg || '72', 10);

// ---------- PNG decode ----------
function decodePNG(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let pos = 8, width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (bitDepth !== 8) throw new Error(`bit depth ${bitDepth} unsupported (need 8)`);
  const channels = { 2: 3, 6: 4, 0: 1, 4: 2 }[colorType];
  if (!channels) throw new Error(`color type ${colorType} unsupported`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const px = Buffer.alloc(width * height * 4); // RGBA

  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? cur[i - channels] : 0;
      const b = prev[i];
      const c = i >= channels ? prev[i - channels] : 0;
      let v = line[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[i] = v & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (colorType === 2) { px[o] = cur[x*3]; px[o+1] = cur[x*3+1]; px[o+2] = cur[x*3+2]; px[o+3] = 255; }
      else if (colorType === 6) { px[o] = cur[x*4]; px[o+1] = cur[x*4+1]; px[o+2] = cur[x*4+2]; px[o+3] = cur[x*4+3]; }
      else if (colorType === 0) { px[o] = px[o+1] = px[o+2] = cur[x]; px[o+3] = 255; }
      else if (colorType === 4) { px[o] = px[o+1] = px[o+2] = cur[x*2]; px[o+3] = cur[x*2+1]; }
    }
    prev = cur;
  }
  return { width, height, px };
}

// ---------- downsample (box average + max-luminance sparkle tracking) ----------
function sample(img, cols, rows, bg, effHeight) {
  const { width: W, px } = img;
  const H = effHeight; // may be less than img.height when --crop-bottom is used
  const grid = [];
  for (let gy = 0; gy < rows; gy++) {
    const row = [];
    for (let gx = 0; gx < cols; gx++) {
      const x0 = Math.floor(gx * W / cols), x1 = Math.max(x0 + 1, Math.floor((gx + 1) * W / cols));
      const y0 = Math.floor(gy * H / rows), y1 = Math.max(y0 + 1, Math.floor((gy + 1) * H / rows));
      let r = 0, g = 0, b = 0, a = 0, n = 0, maxL = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const o = (y * W + x) * 4;
        const al = px[o + 3] / 255;
        r += px[o] * al; g += px[o + 1] * al; b += px[o + 2] * al; a += al; n++;
        const L = (px[o] + px[o + 1] + px[o + 2]) / 3 * al;
        if (L > maxL) maxL = L;
      }
      if (a > 0.01) { r /= a; g /= a; b /= a; }
      const alpha = a / n;
      // composite over bg for alpha; 4th slot = brightest raw pixel (sparkle energy)
      row.push([
        Math.round(r * alpha + bg[0] * (1 - alpha)),
        Math.round(g * alpha + bg[1] * (1 - alpha)),
        Math.round(b * alpha + bg[2] * (1 - alpha)),
        maxL,
      ]);
    }
    grid.push(row);
  }
  return grid;
}

// ---------- RGB -> ANSI 256 ----------
function to256(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const v = (r + g + b) / 3;
  // Desaturated colors -> grayscale ramp (232-255, 24 levels).
  // The 6x6x6 cube's dark entries are heavily saturated (e.g. 22 => pure green),
  // which wrecks near-gray hues; the gray ramp is faithful for this chrome/silver art.
  if (mx - mn < 32) {
    if (v < 8) return 16;
    if (v > 244) return 231;
    return 232 + Math.min(23, Math.max(0, Math.round((v - 8) / 10)));
  }
  const q = (x) => (x < 48 ? 0 : x < 115 ? 1 : Math.min(5, Math.round((x - 115) / 40)));
  return 16 + 36 * q(r) + 6 * q(g) + q(b);
}

// ---------- render half-blocks (state-machine: emit escapes only on change) ----------
// Contrast curve: expands separation so small sizes read crisp instead of muddy.
const sharpen = (v, k) => Math.max(0, Math.min(255, Math.round((v - 36) * k + 30)));

function render(grid, opts) {
  const { darkThreshold = 26, faintThreshold = 46, brightBoost = 0, contrast = 1, glint = 0 } = opts;
  const lines = [];
  let curF = -1, curB = -1;
  const setFG = (c) => { if (c !== curF) { out += `\x1b[38;5;${c}m`; curF = c; } };
  const setBG = (c) => { if (c !== curB) { out += `\x1b[48;5;${c}m`; curB = c; } };
  const reset = () => { if (curF !== -1 || curB !== -1) { out += '\x1b[0m'; curF = curB = -1; } };
  let out = '';
  for (let y = 0; y < grid.length - 1; y += 2) {
    for (let x = 0; x < grid[y].length; x++) {
      const [r1, g1, b1, m1] = grid[y][x];
      const [r2, g2, b2, m2] = grid[y + 1][x];
      const l1 = (r1 + g1 + b1) / 3, l2 = (r2 + g2 + b2) / 3;
      const bgBright = Math.max(l1, l2);
      const sparkle = Math.max(m1, m2); // brightest raw pixel in this cell
      // Isolated glints: dark mean but a bright raw pixel lives here (starfield)
      if (bgBright < darkThreshold) {
        if (glint && sparkle > glint) { reset(); out += '\x1b[38;5;255m✦\x1b[0m'; continue; }
        reset(); out += ' '; continue;
      }
      if (bgBright < faintThreshold) { // faint sparkle dot
        reset(); out += '\x1b[38;5;240m·\x1b[0m'; continue;
      }
      const sh = (v) => (contrast !== 1 ? sharpen(v, contrast) : Math.min(255, v + brightBoost * (v / 255)));
      setFG(to256(sh(r1), sh(g1), sh(b1)));
      setBG(to256(sh(r2), sh(g2), sh(b2)));
      out += '▀';
    }
    reset();
    lines.push(out);
    out = '';
  }
  return lines.join('\n');
}

// ---------- main ----------
const img = decodePNG(fs.readFileSync(input));
// --crop-bottom <px>: drop the bottom N pixel rows (e.g. to separate an
// embedded wordmark from the emblem and typeset the name as crisp text).
const cropPx = process.argv.includes('--crop-bottom')
  ? parseInt(process.argv[process.argv.indexOf('--crop-bottom') + 1], 10) : 0;
const effHeight = img.height - cropPx;
const bg = [18, 22, 34]; // navy — matches logo background so terminal dark themes blend
const aspect = 0.5;      // half-blocks: 2 px rows per char row (term chars ~2:1 h:w)
const COLROW = Math.round(COLS * (effHeight / img.width) * aspect);
const grid = sample(img, COLS, COLROW * 2, bg, effHeight);
const art = render(grid, {
  brightBoost: parseFloat(process.env.BOOST || '0'),
  contrast: parseFloat(process.env.CONTRAST || '1.9'),
  glint: parseFloat(process.env.GLINT || '100'),
});

// HTML preview mode: node scripts/logo2ascii.js <png> [cols] out.html --html
if (process.argv.includes('--html')) {
  const CSS = { 16: '#000000', 231: '#ffffff' };
  const gray = (n) => { const v = 8 + (n - 232) * 10; return `rgb(${v},${v},${v})`; };
  const cube = [0, 95, 135, 175, 215, 255];
  const color256 = (n) => CSS[n] || (n >= 232 ? gray(n) : (() => { const c = n - 17; return `rgb(${cube[(c / 36) | 0]},${cube[((c % 36) / 6) | 0]},${cube[c % 6]})`; })());
  // tokenize art: states per char
  let fg = null, bgc = null, html = '';
  const spanOpen = () => { const s = []; if (fg !== null) s.push('color:' + color256(fg)); if (bgc !== null) s.push('background:' + color256(bgc)); html += s.length ? `<span style="${s.join(';')}">` : ''; };
  const spanClose = () => { html += fg !== null || bgc !== null ? '</span>' : ''; };
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  for (let i = 0; i < art.length;) {
    if (art[i] === '\x1b') {
      const m = /^\x1b\[(38|48);5;(\d+)m/.exec(art.slice(i));
      if (m) { spanClose(); if (m[1] === '38') fg = +m[2]; else bgc = +m[2]; spanOpen(); i += m[0].length; continue; }
      if (art.startsWith('\x1b[0m', i)) { spanClose(); fg = bgc = null; i += 4; continue; }
      i++; continue;
    }
    html += esc(art[i]); i++;
  }
  const page = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:rgb(18,22,34)"><pre style="font:10px/10px Consolas,'Cascadia Mono',monospace;margin:12px">${html}</pre></body></html>`;
  fs.writeFileSync(outArg, page);
  console.error(`[html preview] -> ${outArg}`);
} else if (process.argv.includes('--module')) {
  const modPath = outArg;
  const body = art.split('\n').map(l => JSON.stringify(l + '\n')).join(' +\n    ');
  fs.writeFileSync(modPath, `/**
 * nammy-cli logo — generated terminal art (truecolor half-block dot matrix).
 * Auto-generated from logo-crystal.png by scripts/logo2ascii.js — do not edit by hand.
 * Regenerate: node scripts/logo2ascii.js logo-crystal.png 72 src/ui/logo-art.js --module
 */
export const NAMMY_ART =
    ${body};
`);
  console.error(`[module] -> ${modPath} (${(fs.statSync(modPath).size / 1024).toFixed(1)} KB)`);
} else {
  if (outArg) fs.writeFileSync(outArg, art);
  console.log(art);
  console.error(`\n[cols=${COLS} rows=${COLROW}] -> ${outArg || '(stdout)'}`);
}
