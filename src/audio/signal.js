export const BANDS = ['sub', 'bass', 'mid', 'highMid', 'high'];
export const SOURCES = [...BANDS, 'kick'];
export const SOURCE_LABELS = { sub: 'SUB', bass: 'BASS', mid: 'MID', highMid: 'HMID', high: 'HIGH', kick: 'KICK' };

/**
 * What every scene receives, all 0..1. `kick` is a decaying envelope for continuous use;
 * `beat` is the hit strength on the single frame where a beat lands, otherwise 0.
 */
export function createSignal() {
  return { sub: 0, bass: 0, mid: 0, highMid: 0, high: 0, kick: 0, beat: 0, level: 0 };
}
