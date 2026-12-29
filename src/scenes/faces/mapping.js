/** Share of each parameter's range that a full-scale band adds. */
export const MAPPING = {
  warp: { sub: 0.38, highMid: 0.05 },
  y: { sub: 0.03 },
  pulse: { bass: 0.5, kick: 0.3 },
  scatter: { bass: 0.16 },
  ink: { mid: 0.2 },
  contrast: { mid: 0.12 },
  edges: { highMid: 0.3 },
  corrupt: { highMid: 0.55 },
  flicker: { high: 0.55 },
  glint: { high: 0.75, kick: 0.2 },
};
