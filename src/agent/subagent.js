/**
 * Subagent support — spawns sub-agents for parallel or delegated work.
 * Each subagent has its own session and tool budget.
 */

import { AgentLoop } from './loop.js';

export class SubagentManager {
  constructor({ provider, modelInfo, session, mcpManager, memory, confirmCallback }) {
    this.provider = provider;
    this.modelInfo = modelInfo;
    this.session = session;
    this.mcpManager = mcpManager;
    this.memory = memory;
    this.confirmCallback = confirmCallback;
    this.subagents = new Map();
  }

  async spawn(name, prompt, maxIterations = 10) {
    const subSession = {
      id: `sub-${Date.now()}`,
      workdir: this.session.workdir,
      maxIterations,
      history: [],
      parentId: this.session.id,
      name,
      createdAt: new Date().toISOString(),
    };

    const loop = new AgentLoop({
      provider: this.provider,
      modelInfo: this.modelInfo,
      session: subSession,
      maxIterations,
      mcpManager: this.mcpManager,
      memory: this.memory,
      confirmCallback: this.confirmCallback,
    });

    this.subagents.set(name, { loop, session: subSession });

    const result = await loop.run(prompt);
    this.subagents.delete(name);
    return result;
  }

  list() {
    return Array.from(this.subagents.entries()).map(([name, { session }]) => ({
      name,
      id: session.id,
      parentId: session.parentId,
    }));
  }
}
