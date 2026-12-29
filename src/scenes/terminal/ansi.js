import { glyphIndex } from '../../render/charset.js';

/** Cell roles. The renderer turns a role into palette colours, so output follows the palette. */
export const Role = { NORMAL: 0, DIM: 1, BRIGHT: 2, ACCENT: 3, ALERT: 4, INVERSE: 5, CYCLE: 6 };

const SGR_TO_ROLE = { 0: Role.NORMAL, 1: Role.BRIGHT, 2: Role.DIM, 7: Role.INVERSE, 31: Role.ALERT, 32: Role.BRIGHT, 33: Role.ACCENT, 35: Role.CYCLE };

const wrap = (code) => (text) => `\x1b[${code}m${text}\x1b[0m`;
export const bold = wrap(1);
export const dim = wrap(2);
export const inverse = wrap(7);
export const alert = wrap(31);
export const accent = wrap(33);
export const cycle = wrap(35);

/** Calls emit(glyph, role) for every printable character in text with ANSI SGR colour codes. */
export function parseAnsi(text, emit) {
  let role = Role.NORMAL;
  const pattern = /\x1b\[(\d+)m|([\s\S])/gu;
  for (const [, code, ch] of text.matchAll(pattern)) {
    if (code !== undefined) role = SGR_TO_ROLE[code] ?? role;
    else emit(glyphIndex(ch), role);
  }
}

export const visibleLength = (text) => [...text.replace(/\x1b\[\d+m/g, '')].length;

/** padEnd that ignores colour codes. */
export const pad = (text, width) => text + ' '.repeat(Math.max(0, width - visibleLength(text)));
