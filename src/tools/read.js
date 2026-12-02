/**
 * Read tool — reads ANY file type safely from the workspace.
 * - Text files: BOM-aware decoding (UTF-8, UTF-16 LE/BE), paged via offset.
 * - Binary files (images, executables, archives, databases): safe hex preview
 *   + metadata instead of mojibake — never crashes, never floods context.
 * - Huge files: only MAX_READ_BYTES are ever loaded from disk (streamed read).
 */

import { openSync, readSync, closeSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

const MAX_READ_BYTES = 200_000;
const BINARY_SNIFF_BYTES = 8_192;
const HEX_PREVIEW_BYTES = 1_024;

export async function read({ path: filePath, offset = 0 }, workdir) {
  const fullPath = resolvePath(filePath, workdir);
  let fd;
  try {
    const stat = statSync(fullPath);
    if (!stat.isFile()) throw new Error(`Not a regular file: ${filePath} (directory? use the glob tool, or bash ls)`);
    if (stat.size === 0) return { content: '', size: 0, note: 'empty file' };

    fd = openSync(fullPath, 'r');
    const start = Math.max(0, offset);
    const available = stat.size - start;
    if (available <= 0) {
      return { content: '', size: stat.size, note: `offset ${start} is past end of file (size ${stat.size})` };
    }

    const toRead = Math.min(MAX_READ_BYTES, available);
    const buf = Buffer.alloc(toRead);
    const bytesRead = readSync(fd, buf, 0, toRead, start);
    const chunk = buf.subarray(0, bytesRead);

    // BOM first: UTF-16 files contain NUL high bytes on ASCII text — they are
    // TEXT, so a BOM short-circuits the binary sniff below.
    const hasUtf16Bom = (chunk[0] === 0xff && chunk[1] === 0xfe) || (chunk[0] === 0xfe && chunk[1] === 0xff);
    if (!hasUtf16Bom) {
      // Binary sniff: a NUL byte in the sampled region means binary content.
      const sniffEnd = Math.min(bytesRead, BINARY_SNIFF_BYTES);
      let isBinary = false;
      for (let i = 0; i < sniffEnd; i++) {
        if (chunk[i] === 0) { isBinary = true; break; }
      }
      if (isBinary) return binaryResult(chunk, stat, filePath);
    }

    const { text, encoding } = decodeText(chunk);
    const truncated = bytesRead < available;
    const result = { content: text, size: stat.size };
    if (encoding !== 'utf8') result.encoding = encoding;
    if (offset > 0) result.offset = start;
    if (truncated) {
      result.truncated = true;
      result.content += `\n...[truncated — showing bytes ${start}–${start + bytesRead} of ${stat.size}. Call again with offset=${start + bytesRead} to continue.]...`;
    }
    return result;
  } catch (err) {
    return { error: err.message };
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** Decode a chunk honoring BOMs; strips the BOM from the returned text. */
function decodeText(buf) {
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return { text: buf.subarray(3).toString('utf8'), encoding: 'utf8' };
  }
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return { text: buf.subarray(2).toString('utf16le'), encoding: 'utf16le' };
  }
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    // UTF-16 BE: no native decode — swap byte pairs and decode LE.
    const swapped = Buffer.from(buf.subarray(2));
    swapped.swap16();
    return { text: swapped.toString('utf16le'), encoding: 'utf16be' };
  }
  return { text: buf.toString('utf8'), encoding: 'utf8' };
}

/** Human-safe representation of binary content: metadata + hex preview. */
function binaryResult(chunk, stat, filePath) {
  const preview = chunk.subarray(0, HEX_PREVIEW_BYTES);
  const lines = [];
  for (let i = 0; i < preview.length; i += 16) {
    const slice = preview.subarray(i, i + 16);
    const hex = Array.from(slice).map((b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47);
    const ascii = Array.from(slice).map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('');
    lines.push(`${i.toString(16).padStart(8, '0')}  ${hex}  ${ascii}`);
  }
  const magic = signatureName(preview);
  return {
    content: [
      `[binary file: ${filePath}]`,
      `size: ${stat.size} bytes${magic ? ` · type: ${magic}` : ''}`,
      ...lines,
      stat.size > HEX_PREVIEW_BYTES ? `...[hex preview limited to ${HEX_PREVIEW_BYTES} bytes. For deeper inspection use the bash tool with xxd, od, strings, or base64.]` : '',
    ].filter(Boolean).join('\n'),
    size: stat.size,
    binary: true,
    type: magic || 'binary',
  };
}

/** Identify common file signatures so the model knows what it's looking at. */
function signatureName(buf) {
  const hex = (len, off = 0) => buf.subarray(off, off + len).toString('hex');
  const ascii = (s, off = 0) => buf.subarray(off, off + s.length).toString('latin1') === s;
  if (hex(4) === '89504e47') return 'PNG image';
  if (hex(2) === 'ffd8') return 'JPEG image';
  if (ascii('GIF8')) return 'GIF image';
  if (ascii('RIFF') && ascii('WEBP', 8)) return 'WebP image';
  if (hex(2) === '424d') return 'BMP image';
  if (ascii('ID3') || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return 'MP3 audio';
  if (ascii('ftyp', 4)) return `MP4/MOV (${buf.subarray(8, 12).toString('latin1')})`;
  if (ascii('OggS')) return 'OGG media';
  if (ascii('Rar!')) return 'RAR archive';
  if (hex(2) === '504b') return 'ZIP archive (zip/jar/docx/xlsx/apk)';
  if (hex(2) === '1f8b') return 'GZIP archive';
  if (hex(6) === 'fd377a585a00') return 'XZ archive';
  if (ascii('BZh')) return 'BZIP2 archive';
  if (ascii('7z\xbc\xaf\x27\x1c')) return '7-Zip archive';
  if (hex(4) === '52504647') return 'RPKG/RIFF container';
  if (ascii('\x7fELF')) return 'ELF executable (Linux binary)';
  if (ascii('MZ')) return 'Windows executable (PE)';
  if (ascii('<!DOCTYPE html') || ascii('<html')) return 'HTML document (with binary artifacts)';
  if (ascii('SQLite format 3')) return 'SQLite database';
  if (ascii('%%EOF') || ascii('%PDF')) return 'PDF document';
  return null;
}

/** Absolute paths are honored; relative paths resolve against the workspace. */
function resolvePath(filePath, workdir) {
  return isAbsolute(filePath) ? filePath : join(workdir, filePath);
}
