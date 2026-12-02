/**
 * Enhanced agentic loop — the core "brain" of nammy-cli.
 *
 * Flow: prompt → model → tool calls → execute → results → repeat
 * Supports: parallel tool calls, streaming, subagents, max iterations,
 * tool call limits per turn, conversation history, project instructions,
 * and memory injection.
 */

import { getToolDefinitions, callTool } from '../tools/registry.js';
import { getTodos, clearTodos } from '../tools/todowrite.js';
import { MCPManager } from '../mcp/client.js';
import { MemoryStore } from '../memory/store.js';
import { c } from '../ui/index.js';
import { ChatDatabase } from '../database/index.js';

const SYSTEM_PROMPT_TEMPLATE = `You are nammy, a complete agentic terminal CLI assistant. You help users accomplish tasks by reasoning, calling tools, observing results, and iterating until the task is complete.

You have access to the following tools. When you want to use a tool, emit a tool call with the tool name and its arguments. After each tool result, continue reasoning or call more tools until done, then give your final answer.

{{TOOLS}}

Rules:
- Always use tools to inspect files before editing them.
- Prefer small, targeted edits over rewriting whole files.
- If a tool returns an error, analyze it and try a different approach.
- Use todowrite to track progress on multi-step tasks.
- Be concise in your final answers.
- Never output raw tool call JSON outside of the proper tool-calling format.
- You can call multiple tools in parallel when they are independent.
- For destructive operations (rm), you may need user confirmation.

{{PROJECT_INSTRUCTIONS}}

{{MEMORY}}
`;

export class AgentLoop {
  constructor({ provider, modelInfo, session, maxIterations, maxToolCallsPerTurn, stream, mcpManager, memory, confirmCallback }) {
    this.provider = provider;
    this.modelInfo = modelInfo;
    this.session = session;
    this.maxIterations = maxIterations || 50;
    this.maxToolCallsPerTurn = maxToolCallsPerTurn || 10;
    this.stream = stream || false;
    this.mcpManager = mcpManager;
    this.memory = memory;
    this.confirmCallback = confirmCallback;
    this.chatDb = new ChatDatabase();
    this.workdir = session.workdir || process.cwd();
  }

  async run(prompt) {
    const tools = [...getToolDefinitions()];
    // Add MCP tools if connected
    if (this.mcpManager) {
      for (const mcpInfo of this.mcpManager.list()) {
        if (mcpInfo.connected) {
          const client = this.mcpManager.get(mcpInfo.name);
          if (client) {
            for (const mcpTool of client.tools) {
              tools.push(mcpTool);
            }
          }
        }
      }
    }

    // Build system prompt with tool descriptions
    const toolDescriptions = tools
      .map((t) => `- ${t.name}: ${t.description}`)
      .join('\n');

    const projectInstructions = this.session.projectInstructions
      ? `\n## Project Instructions (NAMMY.md / CLAUDE.md):\n${this.session.projectInstructions}`
      : '';

    const memoryFacts = this.memory.list();
    const memoryText = memoryFacts.length > 0
      ? `\n## Persistent Memory:\n${memoryFacts.map((m) => `- ${m.key}: ${m.value}`).join('\n')}`
      : '';

    const systemPrompt = SYSTEM_PROMPT_TEMPLATE
      .replace('{{TOOLS}}', toolDescriptions)
      .replace('{{PROJECT_INSTRUCTIONS}}', projectInstructions)
      .replace('{{MEMORY}}', memoryText);

    const messages = [
      { role: 'system', content: systemPrompt },
      ...(this.session.history || []),
      { role: 'user', content: prompt },
    ];

    for (let iter = 0; iter < this.maxIterations; iter++) {
      const result = await this.provider.chat(messages, tools, {
        temperature: 0.7,
        maxTokens: 4096,
      });

    // If plain text response, we're done
    if (!result.toolCalls || result.toolCalls.length === 0) {
      const text = result.text || '(no response)';
      messages.push({ role: 'assistant', content: text });
      this.session.history = messages;

      // Record assistant response with FULL data in database
      try {
        this.chatDb.addAssistantMessage(text, {
          toolCalls: [],
          usage: result.usage,
          reasoningContent: result.reasoningContent || null,
          finishReason: result.finishReason,
          model: this.modelInfo.model,
        });
      } catch { /* don't fail if db write fails */ }

      return { text, done: true, iterations: iter + 1, usage: result.usage };
    }

      // Model wants to call tools — limit per turn
      const toolCalls = result.toolCalls.slice(0, this.maxToolCallsPerTurn);

      messages.push({
        role: 'assistant',
        content: result.text || '',
        toolCalls,
      });

      // Execute tools in parallel
      const toolResults = await Promise.all(
        toolCalls.map((tc) => this.executeTool(tc))
      );

      for (let i = 0; i < toolCalls.length; i++) {
        messages.push({
          role: 'tool',
          content: JSON.stringify(toolResults[i]),
          toolCallId: toolCalls[i].id,
        });
      }

      // Continue loop for next iteration
    }

    // Hit iteration limit
    this.session.history = messages;
    return {
      text: `[Agent stopped after ${this.maxIterations} iterations — task may not be complete.]`,
      done: false,
      iterations: this.maxIterations,
    };
  }

  async executeTool(toolCall) {
    const { name, input } = toolCall;
    const start = Date.now();

    let result;
    // Handle MCP tools
    if (name.startsWith('mcp__')) {
      try {
        result = await this.mcpManager.callMCPTool(name, input);
        result = { mcp: true, result };
      } catch (err) {
        result = { error: `MCP error: ${err.message}` };
      }
    } else {
      try {
        result = await callTool(name, input, this.workdir, this.confirmCallback);
      } catch (err) {
        result = { error: err.message };
      }
    }

    // Record tool call in database
    try {
      this.chatDb.addToolCall(name, input, result, Date.now() - start);
    } catch { /* don't fail the tool call if db write fails */ }

    return result;
  }

  static createSession(workdir, maxIterations, projectInstructions) {
    return {
      id: Date.now().toString(),
      workdir,
      maxIterations,
      history: [],
      projectInstructions,
      createdAt: new Date().toISOString(),
    };
  }
}
