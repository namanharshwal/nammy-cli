/**
 * nammy-cli logo exports.
 * NAMMY_ART is generated truecolor dot-matrix terminal art of the emblem,
 * auto-converted from logo-crystal.png by scripts/logo2ascii.js (wordmark
 * cropped out; the name is typeset as crisp text below — never downsampled).
 * Regenerate:
 *   node scripts/logo2ascii.js logo-crystal.png 32 src/ui/logo-art.js --module --crop-bottom 81
 */
import { NAMMY_ART } from './logo-art.js';

// Typeset wordmark — real text, always perfectly legible at any terminal size.
const WORDMARK = `${'\u001b[1m\u001b[38;5;255m'}     ✦ N a m m y - C L I ✦${'\u001b[0m'}`;

export const NAMMY_DIAMOND = NAMMY_ART + '\n' + WORDMARK + '\n';

/** Strip ANSI sequences (for NO_COLOR / non-TTY output). */
export const plainArt = NAMMY_DIAMOND.replace(/\x1b\[[0-9;]*m/g, '');

export const NAMMY_DIAMOND_LARGE = NAMMY_DIAMOND;

export const NAMMY_BANNER = `
${'\u001b[38;5;45m'}╔══════════════════════════════════════════════════╗${'\u001b[0m'}
${'\u001b[38;5;45m'}║${'\u001b[0m'}  ${'\u001b[1m\u001b[38;5;45m'} N A M M Y - C L I${'\u001b[0m'}  ${'\u001b[38;5;45m'}║${'\u001b[0m'}
${'\u001b[38;5;45m'}║${'\u001b[0m'}  ${'\u001b[38;5;183m'}⚡ Agentic Terminal CLI${'\u001b[0m'}  ${'\u001b[38;5;45m'}║${'\u001b[0m'}
${'\u001b[38;5;45m'}╚══════════════════════════════════════════════════╝${'\u001b[0m'}
`;

export default NAMMY_DIAMOND;
