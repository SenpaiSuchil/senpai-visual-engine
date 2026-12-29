export const VERTEX = `#version 300 es
in vec2 a;
out vec2 uv;
void main() {
  uv = vec2(a.x, 1.0 - a.y) * vec2(0.5) + vec2(0.5, 0.0);
  gl_Position = vec4(a, 0.0, 1.0);
}`;

/** uv runs from the top left. Every random value comes from an integer hash of cell and tick. */
export const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 outColor;
uniform sampler2D uSource, uSort;
uniform vec2 uSize;
uniform float uTime, uTick, uFine, uTint;
uniform float uWarp, uDisplace, uBlocks, uFragment, uSortOn, uRgb, uAberration, uNoise, uDust, uScan, uFlicker;
uniform vec4 uTears[6]; // top, height, shift x, shift y
uniform vec3 uBg, uBase, uBright, uAccent;

float hash(vec2 cell, float seed) {
  uvec3 v = uvec3(ivec3(vec3(floor(cell), floor(seed)))) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return float(v.x >> 8u) / 16777216.0;
}

vec3 pick(vec2 p) {
  vec3 color = texture(uSource, p).rgb;
  if (uSortOn < 0.5) return color;
  vec4 sorted = texture(uSort, p);
  return sorted.a > 0.5 ? sorted.rgb : color;
}

void main() {
  vec2 p = uv;
  float unit = uSize.y / 1080.0;
  vec2 px = floor(uv * uSize / unit);

  p.x += uWarp * 0.16 * sin(p.y * 4.0 + uTime * 1.3) * sin(p.y * 1.7 - uTime * 0.7);
  p.y += uWarp * 0.09 * sin(p.x * 3.0 - uTime * 1.1);

  for (int i = 0; i < 6; i++) {
    vec4 t = uTears[i];
    if (uv.y >= t.x && uv.y < t.x + t.y) p += t.zw;
  }

  float band = floor(p.y * 26.0);
  if (hash(vec2(band, 1.0), uTick) < uDisplace * 0.55) p.x += (hash(vec2(band, 2.0), uTick) - 0.5) * uDisplace * 0.55;
  float thin = floor(px.y / 5.0);
  if (hash(vec2(thin, 3.0), uTick) < uDisplace * 0.14) p.x += (hash(vec2(thin, 4.0), uFine) - 0.5) * 0.12;

  bool inverted = false;
  vec2 cell = floor(p * vec2(16.0, 9.0));
  if (hash(cell, uTick + 17.0) < uBlocks * 0.45) {
    float kind = hash(cell, uTick + 29.0);
    p += (vec2(hash(cell, uTick + 5.0), hash(cell, uTick + 7.0)) - 0.5) * vec2(0.5, 0.3) * (0.3 + uBlocks);
    if (kind < 0.35) p = (floor(p * vec2(128.0, 72.0)) + 0.5) / vec2(128.0, 72.0);
    inverted = kind > 0.9;
  }

  bool gap = false;
  if (uFragment > 0.004) {
    vec2 grid = vec2(uSize.x / uSize.y, 1.0) * 26.0;
    vec2 shard = floor(p * grid);
    float roll = hash(shard, 41.0);
    if (roll < uFragment * 1.2) {
      float loose = uFragment * (0.4 + 0.6 * hash(shard, 43.0));
      vec2 inside = abs(fract(p * grid) - 0.5);
      gap = max(inside.x, inside.y) > 0.5 - loose * 0.4;
      p += (vec2(hash(shard, uTick + 47.0), hash(shard, uTick + 53.0)) - 0.5) * loose * 0.3;
    }
  }

  vec2 split = vec2(uRgb * 0.035 * (0.6 + 0.8 * hash(vec2(floor(uv.y * 14.0), 6.0), uTick)), 0.0);
  vec2 lens = (uv - 0.5) * dot(uv - 0.5, uv - 0.5) * uAberration * 0.14;
  vec3 color = vec3(pick(p + split + lens).r, pick(p).g, pick(p - split - lens).b);

  float luma = dot(color, vec3(0.213, 0.715, 0.072));
  vec3 duotone = luma < 0.5 ? mix(uBg, uBase, luma * 2.0) : mix(uBase, uBright, luma * 2.0 - 1.0);
  color = mix(color, duotone, uTint);
  if (inverted) color = uBright - color * 0.8;
  if (gap) color = uBg;

  float region = hash(floor(vec2(uv.x * 9.0, uv.y * 24.0)), uTick + 61.0);
  if (region < uNoise * 0.75) {
    float grain = hash(floor(px / vec2(8.0, 4.0)), uFine + 67.0);
    if (grain < uNoise * 0.8) {
      float tone = hash(floor(px / vec2(8.0, 4.0)), uFine + 71.0);
      color = tone < 0.4 ? uBg : tone < 0.75 ? uBright : tone < 0.92 ? uBase : uAccent;
    }
  }
  float speck = hash(floor(px / 2.0), uFine + 73.0);
  if (speck < uDust * uDust * 0.35) color = mix(color, speck < uDust * uDust * 0.17 ? uBright : uBg, 0.75);

  color *= 1.0 - uScan * 0.55 * step(2.0, mod(px.y, 4.0));
  color *= 1.0 - uFlicker * 0.6 * hash(vec2(floor(uv.y * 5.0), 8.0), uFine + 79.0);
  outColor = vec4(color, 1.0);
}`;
