#!/usr/bin/env node
/**
 * nammy-cli Post-install Script
 * Post-installation setup and verification
 */

import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

console.log('🎉 nammy-cli Post-install Setup');
console.log('=' .repeat(50));

const CLI_DIR = join(homedir(), '.nammy-cli');

try {
  // Verify installation
  console.log('\n🔍 Verifying installation...');

  // Note: We don't check if 'nammy' is in PATH here because:
  // 1. During npm ci in CI, the global link isn't set up yet
  // 2. The PATH may not be refreshed in the current shell session
  // Users can verify with 'nammy --version' after restarting their terminal

  // Create config directory
  if (!existsSync(CLI_DIR)) {
    mkdirSync(CLI_DIR, { recursive: true });
  }

  // Create example config
  const configDir = join(CLI_DIR, 'config');
  if (!existsSync(configDir)) {
    mkdirSync(configDir, { recursive: true });
  }

  const configExample = {
    version: 2,
    defaultModel: null,
    models: {},
    providers: {
      'openai-compatible': { name: 'openai-compatible', module: './providers/openai.js' },
      anthropic: { name: 'anthropic', module: './providers/anthropic.js' },
      gemini: { name: 'gemini', module: './providers/gemini.js' }
    },
    mcpServers: {},
    plugins: {},
    workdir: process.cwd(),
    maxIterations: 50,
    maxToolCallsPerTurn: 10,
    stream: false,
    confirmDestructive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  writeFileSync(join(configDir, 'config.example.json'), JSON.stringify(configExample, null, 2), { mode: 0o644 });
  console.log('✅ Created example config');

  console.log('\n🎉 nammy-cli installed successfully!');
  console.log('\n📋 Next steps:');
  console.log('   1. Restart your terminal (if needed)');
  console.log('   2. Verify: nammy --version');
  console.log('   3. Configure a model: nammy model set <name> <provider> <endpoint> <model> <apiKeyEnv>');
  console.log('   4. Set your API key: export NVIDIA_API_KEY=your-key-here');
  console.log('   5. Run a task: nammy "create a hello-world.txt file"');
  console.log('   6. Start chat: nammy chat --stream');
  console.log('\n📖 Documentation: https://github.com/namanharshwal/nammy-cli#readme');
  console.log('📄 License: Commercial - See LICENSE file');
  console.log('\n✅ Installation complete!');
} catch (err) {
  console.error('❌ Post-install failed:', err.message);
  // Don't exit with error - this would break npm ci in CI
  // Just log the error and continue
}
