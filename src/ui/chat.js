/**
 * Interactive chat REPL for nammy-cli.
 * Reads user input line by line, runs the agent loop, prints results.
 * Supports streaming, commands (/help, /clear, /model, /session, /memory), and subagents.
 */

import { createInterface } from 'node:readline';
import { Spinner, c, confirm, printTable } from './index.js';
import { AgentLoop } from '../agent/loop.js';
import { SubagentManager } from '../agent/subagent.js';
import { saveSession, loadSession, listSessions, clearSessions } from '../session/store.js';
import { loadProjectInstructions } from '../config.js';
import { ChatDatabase } from '../database/index.js';

export async function startChat({
  provider,
  modelInfo,
  session,
  saveSessionFn,
  mcpManager,
  memory,
  confirmCallback,
  stream = false,
  chatDb = null,
}) {
  if (!chatDb) chatDb = new ChatDatabase();
  if (!chatDb.currentConv) {
    chatDb.startConversation({
      model: modelInfo.model,
      provider: modelInfo.provider,
      endpoint: modelInfo.endpoint,
      workdir: session.workdir,
    });
  }

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'nammy> ',
  });

  const subagentManager = new SubagentManager({
    provider,
    modelInfo,
    session,
    mcpManager,
    memory,
    confirmCallback,
  });

  console.log(`${c('nammy chat', 'bold')} — model: ${c(modelInfo.name, 'cyan')} (${modelInfo.endpoint})`);
  console.log(`Type your task and press Enter. Commands: /help, /clear, /model, /session, /memory, /exit\n`);

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();
    if (!input) { rl.prompt(); return; }

    // Commands
    if (input === '/exit' || input === '/quit' || input === '.exit') {
      rl.close();
      return;
    }
    if (input === '/help' || input === '/h') {
      printHelp();
      rl.prompt();
      return;
    }
    if (input === '/clear') {
      session.history = [];
      saveSessionFn(session);
      console.log(`${c('Session cleared.', 'green')}\n`);
      rl.prompt();
      return;
    }
    if (input.startsWith('/model ')) {
      const newModel = input.slice(7).trim();
      console.log(`${c('Model switching:', 'cyan')} Use: nammy model use <name>\n`);
      rl.prompt();
      return;
    }
    if (input.startsWith('/session ')) {
      const sub = input.slice(9).trim().split(' ');
      if (sub[0] === 'list') {
        const sessions = listSessions();
        printTable(['ID', 'Messages', 'Created'], sessions.map(s => [s.id, s.messageCount, s.createdAt]));
      } else if (sub[0] === 'clear') {
        clearSessions();
        console.log(`${c('All sessions cleared.', 'green')}\n`);
      } else if (sub[0] === 'switch' && sub[1]) {
        const loaded = loadSession(sub[1]);
        if (loaded) {
          Object.assign(session, loaded);
          console.log(`${c(`Switched to session ${sub[1]}`, 'green')}\n`);
        } else {
          console.log(`${c(`Session ${sub[1]} not found.`, 'red')}\n`);
        }
      }
      rl.prompt();
      return;
    }
    if (input.startsWith('/memory ')) {
      const sub = input.slice(8).trim().split(' ');
      if (sub[0] === 'list') {
        const facts = memory.list();
        printTable(['Key', 'Value'], facts.map(f => [f.key, String(f.value).slice(0, 60)]));
      } else if (sub[0] === 'get' && sub[1]) {
        const v = memory.get(sub[1]);
        console.log(v ? `${c(`${sub[1]}:`, 'cyan')} ${v.value}` : `Memory key '${sub[1]}' not found.\n`);
      } else if (sub[0] === 'set' && sub[1] && sub[2]) {
        memory.set(sub[1], sub[2]);
        console.log(`${c(`Memory set: ${sub[1]} = ${sub[2]}`, 'green')}\n`);
      } else if (sub[0] === 'clear') {
        memory.clear();
        console.log(`${c('Memory cleared.', 'green')}\n`);
      }
      rl.prompt();
      return;
    }
    if (input.startsWith('/subagent ')) {
      const parts = input.slice(10).trim().split(' ');
      const name = parts[0];
      const prompt = parts.slice(1).join(' ');
      if (!name || !prompt) {
        console.log(`${c('Usage: /subagent <name> <prompt>', 'red')}\n`);
        rl.prompt();
        return;
      }
      const spinner = new Spinner(`subagent ${name} working...`);
      spinner.start();
      try {
        const result = await subagentManager.spawn(name, prompt);
        spinner.stop();
        console.log(`${c(`Subagent ${name} result:`, 'green')}\n${result.text}\n`);
      } catch (err) {
        spinner.stop();
        console.error(`${c(`Subagent error: ${err.message}`, 'red')}\n`);
      }
      rl.prompt();
      return;
    }

    // Regular task — run agent loop
    chatDb.addUserMessage(input);
    const spinner = new Spinner('thinking...');
    spinner.start();

    try {
      const { text, done, iterations } = await new AgentLoop({
        provider,
        modelInfo,
        session,
        maxIterations: session.maxIterations,
        stream,
        mcpManager,
        memory,
        confirmCallback,
      }).run(input);
      spinner.stop();
      console.log(`\n${text}\n`);
      if (!done) console.log(`(stopped after ${iterations} iterations)\n`);
      chatDb.addAssistantMessage(text);
      saveSessionFn(session);
    } catch (err) {
      spinner.stop();
      chatDb.addErrorMessage(err.message);
      console.error(`\n${c('Error: ' + err.message, 'red')}\n`);
    }

    rl.prompt();
  });

  rl.on('close', () => {
    console.log(`\n${c('Goodbye!', 'bold')}`);
    process.exit(0);
  });
}

function printHelp() {
  console.log(`
${c('nammy chat commands:', 'bold')}
  exit / quit          — Leave the chat
  /clear               — Clear conversation history
  /model <name>        — Show model info (use nammy model use to change)
  /session list        — List saved sessions
  /session clear       — Clear all sessions
  /session switch <id> — Switch to a session
  /memory list         — List persistent memory facts
  /memory get <key>    — Get a memory fact
  /memory set <k> <v>  — Set a memory fact
  /memory clear        — Clear all memory
  /subagent <name> <prompt> — Spawn a subagent for a task
  /help                — Show this help
Just type any task in plain English and nammy will plan, use tools, and iterate to complete it.
`);
}