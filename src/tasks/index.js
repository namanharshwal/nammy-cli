/**
 * Scheduled tasks (cron-like) — run commands on a schedule.
 * Tasks are stored in ~/.nammy-cli/tasks.json
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const TASKS_DIR = join(homedir(), '.nammy-cli');
const TASKS_FILE = join(TASKS_DIR, 'tasks.json');

export function tasksLoad() {
  if (!existsSync(TASKS_DIR)) mkdirSync(TASKS_DIR, { recursive: true });
  if (!existsSync(TASKS_FILE)) return [];
  try {
    return JSON.parse(readFileSync(TASKS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

export function tasksSave(tasks) {
  if (!existsSync(TASKS_DIR)) mkdirSync(TASKS_DIR, { recursive: true });
  writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2), { mode: 0o600 });
}

export function taskAdd(name, cron, command, workdir) {
  const tasks = tasksLoad();
  tasks.push({
    id: Date.now().toString(),
    name,
    cron,
    command,
    workdir: workdir || process.cwd(),
    enabled: true,
    createdAt: new Date().toISOString(),
    lastRun: null,
    runCount: 0,
  });
  tasksSave(tasks);
  return { content: `Task '${name}' scheduled with cron: ${cron}` };
}

export function taskRemove(id) {
  const tasks = tasksLoad();
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return { error: `Task '${id}' not found.` };
  tasks.splice(idx, 1);
  tasksSave(tasks);
  return { content: `Task '${id}' removed.` };
}

export function taskList() {
  const tasks = tasksLoad();
  return tasks.map(t => ({
    id: t.id,
    name: t.name,
    cron: t.cron,
    command: t.command,
    enabled: t.enabled,
    lastRun: t.lastRun,
    runCount: t.runCount,
  }));
}

export function taskEnable(id, enabled) {
  const tasks = tasksLoad();
  const task = tasks.find(t => t.id === id);
  if (!task) return { error: `Task '${id}' not found.` };
  task.enabled = enabled;
  tasksSave(tasks);
  return { content: `Task '${id}' ${enabled ? 'enabled' : 'disabled'}.` };
}

export async function taskRun(id) {
  const tasks = tasksLoad();
  const task = tasks.find(t => t.id === id);
  if (!task) return { error: `Task '${id}' not found.` };
  if (!task.enabled) return { error: `Task '${id}' is disabled.` };

  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);

  try {
    const shell = process.platform === 'win32' ? 'cmd.exe' : '/bin/sh';
    const shellArgs = process.platform === 'win32' ? ['/c', task.command] : ['-c', task.command];
    const { stdout, stderr } = await execFileAsync(shell, shellArgs, {
      cwd: task.workdir,
      timeout: 60000,
      maxBuffer: 10_000_000,
      encoding: 'utf8',
    });

    task.lastRun = new Date().toISOString();
    task.runCount += 1;
    tasksSave(tasks);

    return {
      content: `Task '${task.name}' executed.\n${[stdout, stderr].filter(Boolean).join('\n') || '(no output)'}`,
    };
  } catch (err) {
    return { error: err.message };
  }
}
