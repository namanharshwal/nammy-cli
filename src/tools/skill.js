/**
 * Skill tool — lets the agent load packaged workflows on demand.
 * action: list | run <name> (loads the skill's full instructions into context)
 */

import { listSkills, loadSkill } from '../skills/index.js';

export async function skill({ action = 'list', name = '' }, workdir) {
  try {
    if (action === 'list') {
      const skills = listSkills(workdir);
      if (skills.length === 0) return { content: 'No skills installed. Add .nammy/skills/<name>/SKILL.md to create one.' };
      return {
        content: ['Available skills:', ...skills.map((s) => `  • ${s.name} — ${s.description} (${s.source})`)].join('\n'),
        skills,
      };
    }
    if (action === 'run' || action === 'load') {
      if (!name) return { error: 'skill run requires "name"' };
      const loaded = loadSkill(workdir, name);
      if (!loaded) return { error: `Skill '${name}' not found. Use action "list" to see installed skills.` };
      if (loaded.error) return loaded;
      return { content: `Skill '${loaded.name}' loaded. Follow these instructions:\n\n${loaded.body}`, skill: loaded.name, instructions: loaded.body };
    }
    return { error: `Unknown skill action: ${action}. Use list | run.` };
  } catch (err) {
    return { error: err.message };
  }
}
