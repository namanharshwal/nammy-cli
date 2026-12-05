/**
 * Skills — packaged, shareable workflows (the Claude Code / Codex model).
 *
 * Layout: .nammy/skills/<name>/SKILL.md
 *   ---
 *   name: review-pr
 *   description: Review the current PR diff for bugs and style issues
 *   ---
 *   Full instructions the agent loads when the skill is invoked...
 *
 * The system prompt carries only names + descriptions (on-demand loading);
 * the full body is loaded when the agent (or user) invokes the skill via
 * the `skill` tool or /skills run <name>. Skills are searched in the
 * workspace (.nammy/skills) then user scope (~/.nammy-cli/skills).
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

export function skillDirs(workdir) {
  return [
    join(workdir, '.nammy', 'skills'),
    join(process.env.NAMMY_HOME || '', 'skills'),
    join(homedir(), '.nammy-cli', 'skills'),
  ].filter((d) => d && !d.startsWith('.') );
}

function parseFrontmatter(raw) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^(\w[\w-]*):\s*(.+)$/.exec(line.trim());
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return { meta, body: m[2] };
}

/** Discover all skills: [{ name, description, path, source }] */
export function listSkills(workdir) {
  const skills = [];
  const seen = new Set();
  for (const dir of skillDirs(workdir)) {
    if (!existsSync(dir)) continue;
    let entries = [];
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const file = join(dir, entry.name, 'SKILL.md');
      if (!existsSync(file) || seen.has(entry.name)) continue;
      seen.add(entry.name);
      try {
        const { meta } = parseFrontmatter(readFileSync(file, 'utf8'));
        skills.push({
          name: meta.name || entry.name,
          description: meta.description || '',
          path: file,
          source: dir.includes(homedir()) && !dir.includes(workdir) ? 'user' : 'project',
        });
      } catch { /* skip unreadable */ }
    }
  }
  return skills;
}

/** Load a skill's full body for invocation. */
export function loadSkill(workdir, name) {
  const skill = listSkills(workdir).find((s) => s.name === name || s.name === String(name).trim());
  if (!skill) return null;
  try {
    const { meta, body } = parseFrontmatter(readFileSync(skill.path, 'utf8'));
    return { ...skill, body: body.trim(), meta };
  } catch (err) {
    return { error: `Failed to load skill '${name}': ${err.message}` };
  }
}

/** Prompt snippet: names + descriptions only (on-demand loading). */
export function skillsPromptSnippet(workdir) {
  const skills = listSkills(workdir);
  if (skills.length === 0) return '';
  const lines = skills.map((s) => `- ${s.name}: ${s.description} (invoke with the skill tool to load full instructions)`).join('\n');
  return `\n\n## Available Skills (load with the skill tool when relevant)\n${lines}`;
}
