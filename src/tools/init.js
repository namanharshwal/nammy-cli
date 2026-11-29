/**
 * Init tool — initialize a new nammy-cli project.
 * Creates NAMMY.md, .env, .nammyrc, and basic project structure.
 */

import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export async function init({ force = false, type = 'app' }, workdir) {
  try {
    const nammyMd = join(workdir, 'NAMMY.md');
    const envFile = join(workdir, '.env');
    const nammyrc = join(workdir, '.nammyrc');

    if (!force && (existsSync(nammyMd) || existsSync(envFile))) {
      return { error: 'Project already initialized. Use --force to overwrite.' };
    }

    const nammyMdContent = `# Project Instructions for nammy-cli

This project uses nammy-cli as its agentic CLI assistant.

## Project Type: ${type}

## Guidelines
- Always inspect files before editing them.
- Use todowrite for multi-step tasks.
- Run tests before committing changes.
- Follow the project's coding conventions.
`;

    const envContent = `# Environment variables for nammy-cli
# NVIDIA_API_KEY=your-key-here
# ANTHROPIC_API_KEY=your-key-here
# GEMINI_API_KEY=your-key-here
# GITHUB_TOKEN=your-token-here
`;

    const nammyrcContent = JSON.stringify({
      version: 2,
      defaultModel: null,
      workdir: '.',
      maxIterations: 50,
    }, null, 2);

    writeFileSync(nammyMd, nammyMdContent);
    writeFileSync(envFile, envContent);
    writeFileSync(nammyrc, nammyrcContent);

    return { content: `Initialized ${type} project in ${workdir}\n  Created: NAMMY.md, .env, .nammyrc` };
  } catch (err) {
    return { error: err.message };
  }
}
