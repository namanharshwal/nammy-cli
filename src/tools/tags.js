/**
 * Tags tool — manage tags/labels for resources.
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const TAGS_DIR = join(homedir(), '.nammy-cli');
const TAGS_FILE = join(TAGS_DIR, 'tags.json');

export function tagsLoad() {
  if (!existsSync(TAGS_DIR)) mkdirSync(TAGS_DIR, { recursive: true });
  if (!existsSync(TAGS_FILE)) return {};
  try {
    return JSON.parse(readFileSync(TAGS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

export function tagsSave(tags) {
  if (!existsSync(TAGS_DIR)) mkdirSync(TAGS_DIR, { recursive: true });
  writeFileSync(TAGS_FILE, JSON.stringify(tags, null, 2), { mode: 0o600 });
}

export function tagAdd({ resource, tags }) {
  const allTags = tagsLoad();
  if (!allTags[resource]) allTags[resource] = [];
  for (const t of tags) {
    if (!allTags[resource].includes(t)) allTags[resource].push(t);
  }
  tagsSave(allTags);
  return { content: `Tags added to ${resource}: ${tags.join(', ')}` };
}

export function tagRemove({ resource, tags }) {
  const allTags = tagsLoad();
  if (!allTags[resource]) return { error: `Resource '${resource}' has no tags.` };
  allTags[resource] = allTags[resource].filter(t => !tags.includes(t));
  tagsSave(allTags);
  return { content: `Tags removed from ${resource}: ${tags.join(', ')}` };
}

export function tagList({ resource }) {
  const allTags = tagsLoad();
  if (resource) {
    return { resource, tags: allTags[resource] || [] };
  }
  return Object.entries(allTags).map(([r, t]) => ({ resource: r, tags: t.join(', ') }));
}
