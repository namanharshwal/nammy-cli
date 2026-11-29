#!/usr/bin/env node
/**
 * nammy-cli Post-install Script
 * Post-installation setup and verification
 */

import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

console.log('🎉 nammy-cli Post-install Setup');
console.log('=' .repeat(50));

const CLI_DIR = join(homedir(), '.nammy-cli');

try {
  // Verify installation
  console.log('\n🔍 Verifying installation...');
  
  // Check if nammy command is available
  try {
    const version = execFileSync('nammy', ['--version'], { encoding: 'utf8' }).trim();
    console.log(`✅ nammy CLI v${version} installed successfully`);
  } catch (err) {
    console.warn('⚠️  nammy command not found in PATH. You may need to restart your terminal.');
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

  writeFileSync(join(configDir, 'config.example.json'), JSON.stringify(config, null, 2), { mode: 0o644 });
  console.log('✅ Created example config');

  console.log('\n🎉 nammy-cli installed successfully!');
  console.log('\n📋 Next steps:');
  console.log('   1. Configure a model: nammy model set <name> <provider> <endpoint> <model> <apiKeyEnv>');
  console.log('   2. Set your API key: export NVIDIA_API_KEY=your-key-here');
  console.log('   3. Run a task: nammy "create a hello-world.txt file"');
  console.log('   4. Start chat: nammy chat --stream');
  console.log('\n📖 Documentation: https://github.com/namanharshwal/nammy-cli#readme');
  console.log('📄 License: Commercial - See LICENSE file');
  console.log('\n✅ Installation complete!');
} catch (err) {
  console.error('❌ Post-install failed:', err.message);
  process.exit(1);
}
