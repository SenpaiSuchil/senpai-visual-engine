const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const BLOCKS = '░▒▓█▀▄▌▐─│┌┐└┘├┤┼═║';
// Half-width katakana: one cell each, so Japanese text can share the grid with Latin.
const KANA = Array.from({ length: 58 }, (_, i) => String.fromCharCode(0xff66 + i)).join('');

export const GLYPHS = [...(ASCII + BLOCKS + KANA)];

const INDEX = new Map(GLYPHS.map((ch, i) => [ch, i]));

/** Index of a character in the atlas. Unknown characters become '?'. */
export const glyphIndex = (ch) => INDEX.get(ch) ?? INDEX.get('?');

export const glyphIndices = (text) => Uint8Array.from([...text], glyphIndex);

/** Without the two trailing voicing marks, which mean nothing on their own. */
export const KANA_INDICES = glyphIndices(KANA).slice(0, 56);
