/**
 * Portraits are drawn as luminance. Accent areas are drawn as (v, 0, v): the ASCII stage reads
 * the missing green as "use the palette's accent colour".
 */
export const grey = (v) => `rgb(${v | 0},${v | 0},${v | 0})`;
export const accent = (v) => `rgb(${v | 0},0,${v | 0})`;

/** Hair and clothes come as { v, hot }; shade() lightens or darkens them. */
export const shade = (tone, amount = 0) => (tone.hot ? accent : grey)(Math.max(0, Math.min(255, tone.v + amount)));
