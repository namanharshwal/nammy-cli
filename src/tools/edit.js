/**
 * Edit tool — exact string replacement in a file.
 */

import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export async function edit({ path: filePath, oldString, newString }, workdir) {
  const fullPath = join(workdir, filePath);
  try {
    let content = readFileSync(fullPath, 'utf8');
    if (!content.includes(oldString)) {
      return { error: `String not found in ${filePath}` };
    }
    const count = content.split(oldString).length - 1;
    content = content.split(oldString).join(newString);
    writeFileSync(fullPath, content, 'utf8');
    const stat = statSync(fullPath);
    return { content: `Replaced ${count} occurrence(s) in ${filePath}`, size: stat.size };
  } catch (err) {
    return { error: err.message };
  }
}
