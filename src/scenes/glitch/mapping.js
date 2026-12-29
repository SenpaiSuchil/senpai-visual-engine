/** Share of each parameter's range that a full-scale band adds. */
export const MAPPING = {
  warp: { sub: 0.6 },
  tear: { sub: 0.15, kick: 0.5 },
  displace: { bass: 0.5 },
  blocks: { bass: 0.25, kick: 0.15 },
  rgb: { mid: 0.45 },
  fragment: { mid: 0.35 },
  noise: { highMid: 0.4 },
  sort: { highMid: 0.55 },
  typo: { highMid: 0.2 },
  dust: { high: 0.7 },
  flicker: { high: 0.35 },
};
