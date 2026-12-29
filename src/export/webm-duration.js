/*
 * Browsers write WebM as a live stream: no length, so players cannot show or seek it well.
 * This makes room for the length in the first piece of the file, to be filled in at the end.
 */
const EBML = 0x1a45dfa3;
const SEGMENT = 0x18538067;
const INFO = 0x1549a966;
const SEEK_HEAD = 0x114d9b74;
const DURATION = 0x4489;
const FIELD = [0x44, 0x89, 0x88, 0, 0, 0, 0, 0, 0, 0, 0]; // id, size 8, value

function element(bytes, at) {
  const idLength = Math.clz32(bytes[at]) - 23;
  let id = 0;
  for (let i = 0; i < idLength; i++) id = id * 256 + bytes[at + i];
  const sizeAt = at + idLength;
  const sizeLength = Math.clz32(bytes[sizeAt]) - 23;
  let size = bytes[sizeAt] & (0xff >> sizeLength);
  let unknown = size === 0xff >> sizeLength;
  for (let i = 1; i < sizeLength; i++) {
    size = size * 256 + bytes[sizeAt + i];
    unknown &&= bytes[sizeAt + i] === 0xff;
  }
  return { id, size, unknown, sizeAt, sizeLength, body: sizeAt + sizeLength };
}

/** @returns {{ bytes: Uint8Array, position: number|null }} position of the 8-byte length, if any */
export function reserveDuration(bytes) {
  const unchanged = { bytes, position: null };
  let at = 0;
  while (at + 12 < bytes.length) {
    const el = element(bytes, at);
    if (el.sizeLength > 8 || el.sizeAt - at > 4) return unchanged;
    if (el.id === SEGMENT) {
      if (!el.unknown) return unchanged;
      at = el.body;
      continue;
    }
    // An index of positions would point to the wrong places after making room.
    if (el.id === SEEK_HEAD || el.unknown) return unchanged;
    if (el.id === INFO) return addField(bytes, el) ?? unchanged;
    if (el.id !== EBML && el.size > 4096) return unchanged;
    at = el.body + el.size;
  }
  return unchanged;
}

function addField(bytes, info) {
  const end = info.body + info.size;
  for (let at = info.body; at < end; ) {
    const el = element(bytes, at);
    if (el.id === DURATION) return el.size === 8 ? { bytes, position: el.body } : null;
    at = el.body + el.size;
  }
  let size = info.size + FIELD.length;
  if (size >= 2 ** (7 * info.sizeLength) - 1) return null;
  const out = new Uint8Array(bytes.length + FIELD.length);
  out.set(bytes.subarray(0, end));
  out.set(FIELD, end);
  out.set(bytes.subarray(end), end + FIELD.length);
  for (let i = info.sizeLength - 1; i >= 0; i--) {
    out[info.sizeAt + i] = size % 256;
    size = Math.floor(size / 256);
  }
  out[info.sizeAt] |= 0x80 >> (info.sizeLength - 1);
  return { bytes: out, position: end + 3 };
}

export function durationBytes(milliseconds) {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, milliseconds);
  return bytes;
}
