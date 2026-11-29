/**
 * Links tool — manage symbolic links and project links.
 */

import { symlinkSync, existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

export async function links({ action = 'list', name, target }, workdir) {
  try {
    if (action === 'list') {
      return { content: 'No project links configured.' };
    }
    if (action === 'add' && name && target) {
      const linkPath = join(workdir, name);
      if (existsSync(linkPath)) return { error: `Link '${name}' already exists.` };
      symlinkSync(target, linkPath);
      return { content: `Linked '${name}' -> '${target}'` };
    }
    if (action === 'remove' && name) {
      const linkPath = join(workdir, name);
      if (!existsSync(linkPath)) return { error: `Link '${name}' not found.` };
      unlinkSync(linkPath);
      return { content: `Removed link '${name}'` };
    }
    return { error: `Unknown links action: ${action}. Supported: list, add, remove` };
  } catch (err) {
    return { error: err.message };
  }
}
