import { useFullscreenProgram } from './gl-program.js';

const VERTEX = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

/** Looks up which glyph and style the cell under a pixel has, then blends its two colours. */
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
uniform usampler2D uCells;
uniform sampler2D uMask, uColors;
uniform ivec2 uSize, uCell;
out vec4 outColor;
void main() {
  ivec2 p = ivec2(int(gl_FragCoord.x), uSize.y - 1 - int(gl_FragCoord.y));
  ivec2 inside = p % uCell;
  ivec2 cell = ivec2(texelFetch(uCells, p / uCell, 0).rg);
  float ink = texelFetch(uMask, ivec2(cell.x * uCell.x + inside.x, inside.y), 0).a;
  outColor = mix(texelFetch(uColors, ivec2(cell.y, 1), 0), texelFetch(uColors, ivec2(cell.y, 0), 0), ink);
}`;

const STYLES = 256;
let shared;

/**
 * Draws a whole character grid in one step on the GPU, so the cost does not depend on how many
 * cells changed. With Canvas 2D, music over a dense portrait took 50 ms per frame.
 * One per page, like GlitchPass: grids take turns, and each result is used at once.
 */
export class GridPass {
  /** The shared pass, or null when WebGL2 is not available. */
  static get() {
    if (shared === undefined) {
      try {
        shared = new GridPass();
      } catch (error) {
        console.warn('[grid] WebGL2 is unavailable, drawing characters one by one:', error.message);
        shared = null;
      }
    }
    return shared;
  }

  constructor() {
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!this.gl) throw new Error('no context');
    this.canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => this.#init());
    this.#init();
  }

  /** False while the GPU context is lost, or if the glyphs do not fit in a texture. */
  accepts(mask) {
    return !this.gl.isContextLost() && mask.width <= this.limit;
  }

  #init() {
    const { gl } = this;
    this.limit = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const program = useFullscreenProgram(gl, VERTEX, FRAGMENT);
    ['uCells', 'uMask', 'uColors'].forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.size = gl.getUniformLocation(program, 'uSize');
    this.cell = gl.getUniformLocation(program, 'uCell');
    this.maskKey = this.colorsKey = null;
  }

  /**
   * @param {Uint8Array} cells glyph and style of each cell, interleaved
   * @param {object} maskKey, colorsKey identify the content; uploads are skipped while they stay the same
   * @param {() => number[][][]} colors [foreground, background] of each style
   */
  render({ width, height, cols, rows, cellW, cellH, cells, mask, maskKey, colors, colorsKey }) {
    const { gl, canvas } = this;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8UI, cols, rows, 0, gl.RG_INTEGER, gl.UNSIGNED_BYTE, cells);
    if (this.maskKey !== maskKey) {
      this.maskKey = maskKey;
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    }
    if (this.colorsKey !== colorsKey) {
      this.colorsKey = colorsKey;
      const table = new Uint8Array(STYLES * 2 * 4).fill(255);
      colors().forEach((pair, style) => pair.forEach((rgb, row) => {
        for (let c = 0; c < 3; c++) table[(row * STYLES + style) * 4 + c] = Math.round(rgb[c]);
      }));
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, STYLES, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, table);
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2i(this.size, width, height);
    gl.uniform2i(this.cell, cellW, cellH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  }
}
