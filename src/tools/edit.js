/**
 * Edit tool — exact string replacement in any text file.
 * CRLF-aware: a match written with \n also matches files saved with \r\n,
 * and the file's original line endings are preserved.
 * By default replaces the FIRST occurrence; pass replaceAll: true for all.
 */

import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

export async function edit({ path: filePath, oldString, newString = '', replaceAll = false }, workdir) {
  const fullPath = isAbsolute(filePath) ? filePath : join(workdir, filePath);
  if (!oldString) return { error: 'edit requires a non-empty oldString' };
  try {
    const raw = readFileSync(fullPath, 'utf8');

    // CRLF tolerance: if the file uses \r\n and the needle doesn't, convert both.
    let needle = oldString;
    let replacement = newString;
    if (!needle.includes('\r\n') && raw.includes('\r\n')) {
      const needleCRLF = needle.replace(/(?<!\r)\n/g, '\r\n');
      const replCRLF = replacement.replace(/(?<!\r)\n/g, '\r\n');
      if (raw.includes(needleCRLF)) {
        needle = needleCRLF;
        replacement = replCRLF;
      }
    }

    const occurrences = raw.split(needle).length - 1;
    if (occurrences === 0) {
      return { error: `String not found in ${filePath}. Read the file first and copy the exact text (watch whitespace).` };
    }

    const content = replaceAll
      ? raw.split(needle).join(replacement)
      : raw.replace(needle, () => replacement);

    writeFileSync(fullPath, content, 'utf8');
    const stat = statSync(fullPath);
    return {
      content: `Replaced ${replaceAll ? occurrences : 1} occurrence(s) in ${filePath}`,
      size: stat.size,
      occurrences: replaceAll ? occurrences : 1,
    };
  } catch (err) {
    return { error: err.message };
  }
}
