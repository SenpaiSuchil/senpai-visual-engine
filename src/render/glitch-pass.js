import { FRAGMENT, VERTEX } from './glitch-shader.js';

let shared;

/**
 * WebGL2 stage of the glitch effects. There is one per page: browsers cap the number of live
 * contexts, and scenes are recreated for every new seed.
 */
export class GlitchPass {
  /** Returns the shared pass, or null when WebGL2 is not available. */
  static get() {
    if (shared === undefined) {
      try {
        shared = new GlitchPass();
      } catch (error) {
        console.warn('[glitch] WebGL2 is unavailable, using the reduced 2D version:', error.message);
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

  get available() {
    return !this.gl.isContextLost();
  }

  #init() {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

    this.locations = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i).name.replace('[0]', '');
      this.locations[name] = gl.getUniformLocation(program, name);
    }
    this.textures = [gl.LINEAR, gl.NEAREST].map((filter, unit) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      return texture;
    });
    gl.uniform1i(this.locations.uSource, 0);
    gl.uniform1i(this.locations.uSort, 1);
    this.uploaded = [null, null];
  }

  /** @param {number} unit 0 source, 1 sorted spans. Skipped when owner and version are unchanged. */
  upload(unit, picture, owner, version) {
    const last = this.uploaded[unit];
    if (last && last.owner === owner && last.version === version) return;
    this.uploaded[unit] = { owner, version };
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  }

  /** Draws with the given uniforms (numbers or arrays) and returns the canvas. */
  render(width, height, uniforms) {
    const { gl, canvas, locations } = this;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(locations.uSize, width, height);
    for (const name in uniforms) {
      const value = uniforms[name];
      const location = locations[name];
      if (typeof value === 'number') gl.uniform1f(location, value);
      else if (value.length === 3) gl.uniform3f(location, value[0] / 255, value[1] / 255, value[2] / 255);
      else gl.uniform4fv(location, value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  }
}
