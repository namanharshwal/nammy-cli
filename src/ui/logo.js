/**
 * nammy-cli logo exports.
 * NAMMY_ART is generated truecolor dot-matrix terminal art, auto-converted
 * from the official logo-crystal.png by scripts/logo2ascii.js.
 * Regenerate: node scripts/logo2ascii.js logo-crystal.png 72 src/ui/logo-art.js --module
 */
import { NAMMY_ART } from './logo-art.js';

/** Strip ANSI sequences (for NO_COLOR / non-TTY output). */
export const plainArt = NAMMY_ART.replace(/\x1b\[[0-9;]*m/g, '');

export const NAMMY_DIAMOND = NAMMY_ART;
export const NAMMY_DIAMOND_LARGE = NAMMY_ART;

export const NAMMY_BANNER = `
${'\u001b[38;5;45m'}╔══════════════════════════════════════════════════╗${'\u001b[0m'}
${'\u001b[38;5;45m'}║${'\u001b[0m'}  ${'\u001b[1m\u001b[38;5;45m'} N A M M Y - C L I${'\u001b[0m'}  ${'\u001b[38;5;45m'}║${'\u001b[0m'}
${'\u001b[38;5;45m'}║${'\u001b[0m'}  ${'\u001b[38;5;183m'}⚡ Agentic Terminal CLI${'\u001b[0m'}  ${'\u001b[38;5;45m'}║${'\u001b[0m'}
${'\u001b[38;5;45m'}╚══════════════════════════════════════════════════╝${'\u001b[0m'}
`;

export default NAMMY_ART;
