/**
 * nammy-cli Theme System
 * Multiple color themes for the terminal UI.
 * Each theme defines ANSI color mappings used throughout the chat interface.
 */

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  italic: '\x1b[3m',
  underline: '\x1b[4m',
  strikethrough: '\x1b[9m',
  // Foreground
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  // Bright foreground
  brightBlack: '\x1b[90m',
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
  brightWhite: '\x1b[97m',
  // Background
  bgBlack: '\x1b[40m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
  bgBrightBlack: '\x1b[100m',
  bgBrightBlue: '\x1b[104m',
  bgBrightCyan: '\x1b[106m',
};

export const THEMES = {
  dark: {
    name: 'dark',
    description: 'Dark theme (default) — inspired by Claude Code',
    colors: {
      prompt: ANSI.bold + ANSI.brightCyan,
      promptSymbol: '❯',
      user: ANSI.bold + ANSI.brightWhite,
      userIcon: '👤',
      assistant: ANSI.white,
      assistantName: ANSI.bold + ANSI.brightGreen,
      assistantIcon: '🤖',
      system: ANSI.dim + ANSI.brightBlack,
      tool: ANSI.brightYellow,
      toolName: ANSI.bold + ANSI.yellow,
      toolResult: ANSI.brightBlack,
      error: ANSI.bold + ANSI.brightRed,
      success: ANSI.bold + ANSI.brightGreen,
      info: ANSI.brightBlue,
      accent: ANSI.bold + ANSI.brightMagenta,
      border: ANSI.dim + ANSI.brightBlack,
      dim: ANSI.dim,
      bold: ANSI.bold,
      code: ANSI.brightGreen,
      codeBg: ANSI.bgBlack,
      header: ANSI.bold + ANSI.brightCyan,
      link: ANSI.underline + ANSI.brightBlue,
      separator: ANSI.dim + '─',
      spinner: ANSI.brightCyan,
      badge: ANSI.bgBrightBlack + ANSI.brightWhite,
      highlight: ANSI.bold + ANSI.brightYellow,
    },
  },

  light: {
    name: 'light',
    description: 'Light theme — bright backgrounds, dark text',
    colors: {
      prompt: ANSI.bold + ANSI.blue,
      promptSymbol: '❯',
      user: ANSI.bold + ANSI.black,
      userIcon: '👤',
      assistant: ANSI.black,
      assistantName: ANSI.bold + ANSI.green,
      assistantIcon: '🤖',
      system: ANSI.dim + ANSI.black,
      tool: ANSI.brightBlue,
      toolName: ANSI.bold + ANSI.blue,
      toolResult: ANSI.dim + ANSI.black,
      error: ANSI.bold + ANSI.red,
      success: ANSI.bold + ANSI.green,
      info: ANSI.blue,
      accent: ANSI.bold + ANSI.magenta,
      border: ANSI.dim + ANSI.white,
      dim: ANSI.dim,
      bold: ANSI.bold,
      code: ANSI.blue,
      codeBg: ANSI.bgWhite,
      header: ANSI.bold + ANSI.blue,
      link: ANSI.underline + ANSI.blue,
      separator: ANSI.dim + '─',
      spinner: ANSI.blue,
      badge: ANSI.bgWhite + ANSI.black,
      highlight: ANSI.bold + ANSI.magenta,
    },
  },

  ocean: {
    name: 'ocean',
    description: 'Ocean theme — deep blues and teals',
    colors: {
      prompt: ANSI.bold + ANSI.brightCyan,
      promptSymbol: '🌊',
      user: ANSI.bold + ANSI.brightWhite,
      userIcon: '🔹',
      assistant: ANSI.brightCyan,
      assistantName: ANSI.bold + ANSI.cyan,
      assistantIcon: '🌊',
      system: ANSI.dim + ANSI.brightBlue,
      tool: ANSI.brightBlue,
      toolName: ANSI.bold + ANSI.cyan,
      toolResult: ANSI.dim + ANSI.brightBlue,
      error: ANSI.bold + ANSI.brightRed,
      success: ANSI.bold + ANSI.brightGreen,
      info: ANSI.brightCyan,
      accent: ANSI.bold + ANSI.brightMagenta,
      border: ANSI.dim + ANSI.blue,
      dim: ANSI.dim,
      bold: ANSI.bold,
      code: ANSI.brightCyan,
      codeBg: ANSI.bgBlack,
      header: ANSI.bold + ANSI.brightCyan,
      link: ANSI.underline + ANSI.brightCyan,
      separator: ANSI.dim + '═',
      spinner: ANSI.brightCyan,
      badge: ANSI.bgBrightBlue + ANSI.brightWhite,
      highlight: ANSI.bold + ANSI.brightCyan,
    },
  },

  forest: {
    name: 'forest',
    description: 'Forest theme — greens and earth tones',
    colors: {
      prompt: ANSI.bold + ANSI.brightGreen,
      promptSymbol: '🌲',
      user: ANSI.bold + ANSI.brightWhite,
      userIcon: '🍃',
      assistant: ANSI.brightGreen,
      assistantName: ANSI.bold + ANSI.green,
      assistantIcon: '🌲',
      system: ANSI.dim + ANSI.green,
      tool: ANSI.brightGreen,
      toolName: ANSI.bold + ANSI.green,
      toolResult: ANSI.dim + ANSI.green,
      error: ANSI.bold + ANSI.brightRed,
      success: ANSI.bold + ANSI.brightGreen,
      info: ANSI.brightGreen,
      accent: ANSI.bold + ANSI.brightYellow,
      border: ANSI.dim + ANSI.green,
      dim: ANSI.dim,
      bold: ANSI.bold,
      code: ANSI.brightGreen,
      codeBg: ANSI.bgBlack,
      header: ANSI.bold + ANSI.brightGreen,
      link: ANSI.underline + ANSI.brightGreen,
      separator: ANSI.dim + '─',
      spinner: ANSI.brightGreen,
      badge: ANSI.bgGreen + ANSI.black,
      highlight: ANSI.bold + ANSI.brightGreen,
    },
  },

  sunset: {
    name: 'sunset',
    description: 'Sunset theme — warm oranges and purples',
    colors: {
      prompt: ANSI.bold + ANSI.brightYellow,
      promptSymbol: '🌅',
      user: ANSI.bold + ANSI.brightWhite,
      userIcon: '🎨',
      assistant: ANSI.brightMagenta,
      assistantName: ANSI.bold + ANSI.magenta,
      assistantIcon: '🌅',
      system: ANSI.dim + ANSI.magenta,
      tool: ANSI.brightYellow,
      toolName: ANSI.bold + ANSI.yellow,
      toolResult: ANSI.dim + ANSI.magenta,
      error: ANSI.bold + ANSI.brightRed,
      success: ANSI.bold + ANSI.brightGreen,
      info: ANSI.brightMagenta,
      accent: ANSI.bold + ANSI.brightCyan,
      border: ANSI.dim + ANSI.magenta,
      dim: ANSI.dim,
      bold: ANSI.bold,
      code: ANSI.brightYellow,
      codeBg: ANSI.bgBlack,
      header: ANSI.bold + ANSI.brightYellow,
      link: ANSI.underline + ANSI.brightMagenta,
      separator: ANSI.dim + '─',
      spinner: ANSI.brightYellow,
      badge: ANSI.bgMagenta + ANSI.brightWhite,
      highlight: ANSI.bold + ANSI.brightYellow,
    },
  },

  mono: {
    name: 'mono',
    description: 'Monochrome theme — no colors, for accessibility or minimal terminals',
    colors: {
      prompt: '',
      promptSymbol: '>',
      user: '',
      userIcon: '[you]',
      assistant: '',
      assistantName: '',
      assistantIcon: '[nammy]',
      system: '',
      tool: '',
      toolName: '',
      toolResult: '',
      error: '',
      success: '',
      info: '',
      accent: '',
      border: '',
      dim: '',
      bold: '',
      code: '',
      codeBg: '',
      header: '',
      link: '',
      separator: '─',
      spinner: '',
      badge: '',
      highlight: '',
    },
  },
};

export const THEME_NAMES = Object.keys(THEMES);

let currentTheme = THEMES.dark;
let colorsEnabled = true;

export function setTheme(name) {
  if (THEMES[name]) {
    currentTheme = THEMES[name];
    return true;
  }
  return false;
}

export function getTheme() {
  return currentTheme;
}

export function getThemeName() {
  return currentTheme.name;
}

export function setColorEnabled(enabled) {
  colorsEnabled = enabled;
}

export function areColorsEnabled() {
  return colorsEnabled && process.stdout.isTTY && !process.env.NO_COLOR;
}

/**
 * Colorize text using the current theme
 */
export function t(text, colorKey) {
  if (!areColorsEnabled()) return text;
  const color = currentTheme.colors[colorKey] || '';
  return `${color}${text}${ANSI.reset}`;
}

/**
 * Get a raw color code from the current theme
 */
export function tc(colorKey) {
  if (!areColorsEnabled()) return '';
  return currentTheme.colors[colorKey] || '';
}

/**
 * Render a separator line.
 * Accepts separator() / separator(80) / separator('─', 80) — a numeric first
 * argument is always treated as the width, never the character.
 */
export function separator(char = '─', width = 60) {
  if (typeof char === 'number') { width = char; char = '─'; }
  if (typeof char !== 'string' || char.length === 0) char = '─';
  width = Number.isFinite(width) && width > 0 ? Math.floor(width) : 60;
  if (!areColorsEnabled()) return char.repeat(width);
  return currentTheme.colors.border + char.repeat(width) + ANSI.reset;
}

/**
 * Simple markdown-lite renderer for terminal output.
 * Converts markdown syntax to ANSI-colored terminal text.
 */
export function renderMarkdown(text) {
  if (!areColorsEnabled()) return text;
  const T = currentTheme.colors;
  const R = ANSI.reset;

  let output = text;

  // Code blocks: ```lang\n...\n``` → colored code
  output = output.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
    return `\n${T.codeBg}${T.code}${code.trim()}${R}\n`;
  });

  // Inline code: `text` → colored
  output = output.replace(/`([^`\n]+)`/g, `${T.code}$1${R}`);

  // Bold: **text** → bold
  output = output.replace(/\*\*([^*\n]+)\*\*/g, `${T.bold}$1${R}`);

  // Italic: *text* → italic (but not inside code)
  output = output.replace(/(^|[^*\n])\*([^*\n]+)\*/g, `$1${ANSI.italic}$2${R}`);

  // Headers: ## text → bold+accent
  output = output.replace(/^#{1,6}\s+(.+)$/gm, `${T.header}$1${R}`);

  // Bullet points: - text → colored bullet
  output = output.replace(/^(\s*)[-*]\s+/gm, `$1${T.accent}•${R} `);

  // Links: [text](url) → text (url)
  output = output.replace(/\[([^\]]+)\]\(([^)]+)\)/g, `${T.link}$1${R} ${ANSI.dim}($2)${R}`);

  // Horizontal rules: --- → separator
  output = output.replace(/^---+$/gm, T.border + '─'.repeat(60) + R);

  return output;
}

export { ANSI };
