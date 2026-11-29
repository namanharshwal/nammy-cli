/**
 * TodoWrite tool — track todo list state for multi-step tasks.
 */

let currentTodos = [];

export async function todowrite({ todos }) {
  currentTodos = todos || [];
  const summary = currentTodos
    .map((t) => `[${t.status}] ${t.content}` + (t.priority ? ` (${t.priority})` : ''))
    .join('\n');
  return {
    content: `Todo list updated:\n${summary}`,
    todos: currentTodos,
  };
}

export function getTodos() {
  return currentTodos;
}

export function clearTodos() {
  currentTodos = [];
}
