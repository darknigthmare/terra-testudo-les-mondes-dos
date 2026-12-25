// Monde en 3D : caméra, quartiers chargés à la demande, lumière et chaîne de rendu WebGL 2.
// Peinture seule : l'état de la partie est lu, jamais modifié.
import { MAT, Mesh, STRIDE, hash } from './mesh.js';
import { airshipModel, birdModel, boatModel, buildingModel, crownModel, personModel, propModel, raiderModel, rankModel, suburbModel, wreckModel } from './buildings.js';
import { FALLS, FRONT, RIM, SEA, flipperMesh, foothillTrees, headMesh, shellMesh, tailMesh, villageMesh, waterfallMesh } from './turtle.js';
import { FLOATS } from './fx.js';
import { PROGRAMS } from './shaders.js';

const MIDDLE = 22;
const CELLS = 45;
const CHUNK = 6;
const TERRAINS = ['grass', 'fertile', 'forest', 'rock', 'spring', 'ridge'];
// La tortue regarde vers la droite de l'écran, un peu vers le spectateur.
const HEADING = FRONT - Math.PI / 4;
// Pose de la tortue au repos ; `Stage.stance` la change pendant un raid.
const CALM = { alert: 0, look: 0, tuck: 0, slam: 0, flinch: 0, droop: 0, greet: 0 };
const RIGHT = [Math.SQRT1_2, -Math.SQRT1_2];
const NEAR = [Math.SQRT1_2, Math.SQRT1_2];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => a.map((value, k) => lerp(value, b[k], t));

const QUALITY = [
  { scale: 0.62, clouds: 0.3, steps: 18, waves: 11, shadow: 1024, ao: 0 },
  { scale: 0.85, clouds: 0.4, steps: 28, waves: 15, shadow: 2048, ao: 1 },
  { scale: 1, clouds: 0.5, steps: 44, waves: 19, shadow: 2048, ao: 1 },
];

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}

function invert(m) {
  const a = Array.from({ length: 4 }, (_, r) => [m[r], m[4 + r], m[8 + r], m[12 + r], r === 0, r === 1, r === 2, r === 3].map(Number));
  for (let c = 0; c < 4; c += 1) {
    let p = c;
    for (let r = c + 1; r < 4; r += 1) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    const d = a[c][c];
    a[c] = a[c].map((value) => value / d);
    for (let r = 0; r < 4; r += 1) if (r !== c) { const k = a[r][c]; a[r] = a[r].map((value, i) => value - k * a[c][i]); }
  }
  return Float32Array.from({ length: 16 }, (_, i) => a[i % 4][4 + (i >> 2)]);
}

function lookAt(eye, to) {
  const f = to.map((value, k) => value - eye[k]);
  const fl = Math.hypot(...f);
  const z = f.map((value) => -value / fl);
  const xl = Math.hypot(z[2], z[0]) || 1;
  const x = [z[2] / xl, 0, -z[0] / xl];
  const y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  const d = (v) => -(v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
}

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const REST = [{ x: 0, y: 0, z: 0, turn: 0 }];

// Déplacement, rotations (roulis x, tangage z, lacet y) et échelle.
export function transform(x, y, z, scale, yaw = 0, pitch = 0, roll = 0) {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const Y = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, x, y, z, 1]);
  const Z = new Float32Array([cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const X = new Float32Array([scale, 0, 0, 0, 0, cr * scale, sr * scale, 0, 0, -sr * scale, cr * scale, 0, 0, 0, 0, 1]);
  return multiply(Y, multiply(Z, X));
}

// Lumière du moment : soleil le jour, lune la nuit, teintes de l'aube et du crépuscule.
export function daylight(dayProgress, cover, overhead = false) {
  const a = (dayProgress - 0.25) * Math.PI * 2;
  const height = Math.sin(a);
  const day = smooth(-0.05, 0.17, height);
  const night = smooth(0.24, -0.12, height);
  const dusk = clamp(1 - Math.abs(height - 0.06) / 0.34, 0, 1);
  const s = height > -0.05 ? 1 : -1;
  const side = Math.cos(a) * 0.85 * s + 0.42 * Math.abs(height);
  const up = Math.max(0.24, Math.abs(height) * 0.78);
  // Légèrement à contre-jour : les ombres tombent vers le joueur et la mer scintille.
  // Vu de haut, ce reflet brûlerait la carte : la lumière passe derrière le regard.
  const front = overhead ? 0.45 : -0.3;
  let dir = [RIGHT[0] * side + NEAR[0] * front, up, RIGHT[1] * side + NEAR[1] * front];
  const length = Math.hypot(...dir);
  dir = dir.map((value) => value / length);
  const veil = 1 - cover * 0.62;
  const sun = mix3([1, 0.42, 0.15], [1, 0.93, 0.8], smooth(0, 0.55, height)).map((value) => value * 3.7 * day * veil);
  const moon = [0.42, 0.58, 0.95].map((value) => value * 0.62 * smooth(-0.04, -0.24, height) * veil);
  const grey = lerp(0.17, 0.03, night);
  const tint = (dayColor, duskColor, nightColor) => mix3(mix3(mix3(nightColor, dayColor, day), duskColor, dusk * 0.85), [grey * 0.92, grey, grey * 1.08], cover * 0.62);
  return {
    dir, night, height,
    sun: s > 0 ? sun : moon,
    zenith: tint([0.055, 0.19, 0.5], [0.1, 0.13, 0.32], [0.006, 0.012, 0.036]),
    horizon: tint([0.42, 0.63, 0.82], [0.92, 0.44, 0.22], [0.022, 0.042, 0.085]),
    ambient: tint([0.36, 0.44, 0.55], [0.5, 0.38, 0.4], [0.085, 0.115, 0.2]),
  };
}

export class World3D {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL 2 indisponible');
    this.gl = gl;
    this.hdr = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_float_linear');
    this.programs = {};
    const pending = Object.entries(PROGRAMS).map(([name, sources]) => [name, this.compile(sources)]);
    for (const [name, program] of pending) this.programs[name] = this.link(name, program);
    this.empty = gl.createVertexArray();
    this.level = 2;
    this.width = 0;
    this.height = 0;
    this.meshes = new Map();
    this.chunks = new Map();
    this.camera = { x: 0, z: 0, zoom: 1, pull: 0 };
    this.sky = null;
    this.light = null;
    this.tiles = this.dataTexture(gl.NEAREST);
    this.glow = this.dataTexture(gl.LINEAR);
    this.makeNoise();
    this.makePuffs();
    this.frameCount = 0;
    this.radius = 5;
    this.sea = SEA * 5;
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  compile([vertex, fragment]) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return program;
  }

  link(name, program) {
    const { gl } = this;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader)).join('\n');
      throw new Error(`Programme ${name} : ${gl.getProgramInfoLog(program)}\n${logs}`);
    }
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i += 1) {
      const info = gl.getActiveUniform(program, i);
      uniforms[info.name.replace('[0]', '')] = { at: gl.getUniformLocation(program, info.name), type: info.type };
    }
    return { program, uniforms };
  }

  use(name, values) {
    const { gl } = this;
    this.current = this.programs[name];
    gl.useProgram(this.current.program);
    this.unit = 0;
    this.set(values);
  }

  set(values) {
    const { gl } = this;
    for (const [name, value] of Object.entries(values)) {
      const slot = this.current.uniforms[name];
      if (!slot) continue;
      const { at, type } = slot;
      if (type === gl.FLOAT) gl.uniform1f(at, value);
      else if (type === gl.INT) gl.uniform1i(at, value);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, value);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, value);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, value);
      else if (type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(at, false, value);
      else {
        gl.activeTexture(gl.TEXTURE0 + this.unit);
        gl.bindTexture(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, value);
        gl.uniform1i(at, this.unit);
        this.unit += 1;
      }
    }
  }

  dataTexture(filter) {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, CELLS, CELLS);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    return texture;
  }

  target(width, height, { depth = false, color = true } = {}) {
    const { gl } = this;
    const out = { width, height, frame: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.frame);
    const texture = (format, filter, attachment) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, width, height);
      for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, t, 0);
      return t;
    };
    if (color) out.color = texture(this.hdr ? gl.RGBA16F : gl.RGBA8, gl.LINEAR, gl.COLOR_ATTACHMENT0);
    if (depth) out.depth = texture(gl.DEPTH_COMPONENT24, color ? gl.NEAREST : gl.LINEAR, gl.DEPTH_ATTACHMENT);
    if (!color) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.drawBuffers([gl.NONE]);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Surface de rendu refusée');
    return out;
  }

  release(target) {
    if (!target) return;
    const { gl } = this;
    gl.deleteFramebuffer(target.frame);
    if (target.color) gl.deleteTexture(target.color);
    if (target.depth) gl.deleteTexture(target.depth);
  }

  makeNoise() {
    const { gl } = this;
    const size = 64;
    this.noise = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, size, size, size);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, axis, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.viewport(0, 0, size, size);
    this.use('noise', {});
    gl.bindVertexArray(this.empty);
    for (let slice = 0; slice < size; slice += 1) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.noise, 0, slice);
      this.set({ uSlice: (slice + 0.5) / size });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.deleteFramebuffer(frame);
    gl.bindTexture(gl.TEXTURE_3D, this.noise);
    gl.generateMipmap(gl.TEXTURE_3D);
  }

  // Quatre vecteurs par particule, relus une fois par carré.
  makePuffs() {
    const { gl } = this;
    this.puffs = { vao: gl.createVertexArray(), buffer: gl.createBuffer() };
    gl.bindVertexArray(this.puffs.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.puffs.buffer);
    for (let slot = 0; slot < 4; slot += 1) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, FLOATS * 4, slot * 16);
      gl.vertexAttribDivisor(slot, 1);
    }
    gl.bindVertexArray(null);
  }

  // Particules et dôme, mêlés à l'image déjà composée : la mer et les nuages sont dessous.
  drawEffects(effects, shared) {
    const { gl } = this;
    const count = effects.pack(this.eye, this.radius);
    if (!count && effects.shield < 0.01) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.composed.frame);
    gl.viewport(0, 0, this.composed.width, this.composed.height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const values = { ...shared, uView: this.view, uInverse: this.inverse, uDepth: this.scene.depth };
    if (effects.shield >= 0.01) {
      this.use('dome', { ...values, uShield: effects.shield });
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 48 * 14 * 6);
    }
    if (count) {
      this.use('puff', values);
      gl.bindVertexArray(this.puffs.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.puffs.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, effects.data.subarray(0, count * FLOATS), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }

  // Pieds des chutes de la tortue portée, en coordonnées du monde.
  falls() {
    const [c, s] = [Math.cos(HEADING), Math.sin(HEADING)];
    return FALLS.map(({ p, out, w }) => ({
      x: (c * p[0] + s * p[2]) * this.radius, y: p[1] * this.radius, z: (c * p[2] - s * p[0]) * this.radius, w, dx: Math.cos(out - HEADING), dz: Math.sin(out - HEADING),
    }));
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    this.ratio = ratio;
    const q = QUALITY[this.level];
    const w = Math.max(16, Math.round(width * ratio * q.scale));
    const h = Math.max(16, Math.round(height * ratio * q.scale));
    if (this.scene && w === this.scene.width && h === this.scene.height && this.builtLevel === this.level) return;
    this.builtLevel = this.level;
    this.canvas.width = w;
    this.canvas.height = h;
    for (const name of ['scene', 'composed', 'clouds', 'settled', 'before', 'bloomA', 'bloomB']) this.release(this[name]);
    this.scene = this.target(w, h, { depth: true });
    this.composed = this.target(w, h);
    this.clouds = this.target(Math.ceil(w * q.clouds), Math.ceil(h * q.clouds));
    this.settled = this.target(this.clouds.width, this.clouds.height);
    this.before = this.target(this.clouds.width, this.clouds.height);
    this.beforeView = null;
    this.bloomA = this.target(Math.ceil(w / 5), Math.ceil(h / 5));
    this.bloomB = this.target(Math.ceil(w / 5), Math.ceil(h / 5));
    if (this.shadow?.width !== q.shadow) {
      this.release(this.shadow);
      this.shadow = this.target(q.shadow, q.shadow, { color: false, depth: true });
      this.shadowKey = '';
    }
  }

  // Retourne faux quand on est déjà au plus léger.
  lighter() {
    if (this.level === 0) return false;
    this.level -= 1;
    this.resize(this.width, this.height, this.ratio);
    return true;
  }

  // ——— Caméra ———
  frame(radius, zoom = this.camera.zoom) {
    this.radius = radius;
    const aspect = this.width / this.height;
    const wide = aspect > 1;
    const tanY = wide ? 0.37 : Math.min(0.72, 0.37 / aspect);
    const reach = Math.max((wide ? 1.46 : 1.2) / (tanY * aspect), 1.02 / tanY) * (1 + this.camera.pull * (wide ? 0.85 : 1.1)) * radius;
    this.unit0 = this.height / 2 / (tanY * reach);
    const distance = reach / zoom;
    const close = smooth(16, 72, this.unit0 * zoom);
    const pitch = lerp(lerp(0.36, 0.5, smooth(0.68, 1.05, zoom)), 0.86, close);
    // De loin, la vue glisse vers la tête pour montrer la tortue entière.
    this.aim(distance, pitch, tanY, this.camera.x + (1 - smooth(0.55, 0.95, zoom)) * 0.42 * radius, this.camera.z);
  }

  aim(distance, pitch, tanY, x, z) {
    const aspect = this.width / this.height;
    const flat = Math.cos(pitch) * distance;
    this.eye = [x + NEAR[0] * flat, Math.sin(pitch) * distance, z + NEAR[1] * flat];
    this.distance = distance;
    this.pitch = pitch;
    const near = distance * 0.05;
    const far = distance * 3 + this.radius * 40;
    // Pendant un raid, la tortue remonte au-dessus de la barre des pouvoirs.
    const shift = 0.05 - this.camera.pull * 0.14;
    const f = 1 / tanY;
    const projection = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, shift, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
    this.view = multiply(projection, lookAt(this.eye, [x, 0, z]));
    this.inverse = invert(this.view);
    this.scale = this.height / 2 / (tanY * distance);
  }

  project(x, y, z) {
    const m = this.view;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return {
      x: ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * this.width,
      y: (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * this.height,
      scale: this.scale * this.distance / w,
      w,
    };
  }

  // Point du plan horizontal `level` sous un pixel, ou null au-dessus de l'horizon.
  pick(px, py, level = 0) {
    const nx = px / this.width * 2 - 1;
    const ny = 1 - py / this.height * 2;
    const m = this.inverse;
    const p = [0, 1, 2, 3].map((r) => m[r] * nx + m[4 + r] * ny + m[8 + r] + m[12 + r]);
    const dir = [0, 1, 2].map((k) => p[k] / p[3] - this.eye[k]);
    if (dir[1] >= -1e-6) return null;
    const t = (level - this.eye[1]) / dir[1];
    return { x: this.eye[0] + dir[0] * t, z: this.eye[2] + dir[2] * t };
  }

  moveTo(x, z) {
    const limit = this.radius * 1.35;
    const length = Math.hypot(x, z);
    const k = length > limit ? limit / length : 1;
    this.camera.x = x * k;
    this.camera.z = z * k;
    this.frame(this.radius);
  }

  // Garde le point du sol `ground` sous le pixel donné.
  hold(ground, px, py) {
    const now = this.pick(px, py);
    if (ground && now) this.moveTo(this.camera.x + ground.x - now.x, this.camera.z + ground.z - now.z);
  }

  visible(x, y, z, size) {
    const p = this.project(x, y, z);
    if (p.w < -size) return false;
    const margin = size * this.scale * this.distance / Math.max(p.w, this.distance * 0.05);
    return p.x > -margin && p.x < this.width + margin && p.y > -margin && p.y < this.height + margin;
  }

  // ——— Modèles ———
  upload(mesh, old) {
    const { gl } = this;
    if (old) this.free(old);
    if (!mesh.count) return null;
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.bytes(), gl.STATIC_DRAW);
    for (const [slot, size, type, normal, offset] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 4, gl.UNSIGNED_BYTE, true, 20]]) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, type, normal, STRIDE, offset);
    }
    gl.bindVertexArray(null);
    return { vao, buffer, count: mesh.count };
  }

  free(item) {
    if (!item) return;
    this.gl.deleteVertexArray(item.vao);
    this.gl.deleteBuffer(item.buffer);
  }

  mesh(key, make) {
    if (!this.meshes.has(key)) this.meshes.set(key, this.upload(make()));
    return this.meshes.get(key);
  }

  draw(item, instances = REST, scale = 1) {
    if (!item || !instances.length) return;
    const { gl } = this;
    gl.bindVertexArray(item.vao);
    for (let from = 0; from < instances.length; from += 50) {
      const batch = instances.slice(from, from + 50);
      this.set({ uInst: Float32Array.from(batch.flatMap(({ x, y, z, turn = 0 }) => [x, y, z, turn])), uInstScale: scale });
      gl.drawArraysInstanced(gl.TRIANGLES, 0, item.count, batch.length);
    }
  }

  // ——— Quartiers : deux finesses, chargées par petites tranches, les plus proches d'abord ———
  survey(city, rising) {
    const key = `${city.version}|${rising}`;
    let damage = '';
    for (const { tile } of city.cells) if (tile.building && tile.building.hp < 60) damage += `${tile.x},${tile.y};`;
    if (this.city === city && this.cityKey === key && this.damage === damage) return;
    if (this.city !== city) {
      for (const chunk of this.chunks.values()) for (const part of ['far', 'near', 'farHomes', 'nearHomes']) this.free(chunk[part]);
      this.chunks.clear();
    }
    this.city = city;
    this.cityKey = key;
    this.damage = damage;
    const groups = new Map();
    for (const cell of city.cells) {
      const cx = Math.floor(cell.tile.x / CHUNK);
      const cz = Math.floor(cell.tile.y / CHUNK);
      const id = `${cx},${cz}`;
      if (!groups.has(id)) groups.set(id, { cx, cz, cells: [], key: '' });
      const group = groups.get(id);
      group.cells.push(cell);
      group.key += `${cell.kind}${cell.fresh ? '*' : ''}${cell.suburb ? `${cell.suburb.style}${cell.suburb.variant}` : ''}${cell.tile.building?.hp < 60 ? '!' : ''};`;
    }
    for (const [id, group] of groups) {
      const chunk = this.chunks.get(id) || { x: (group.cx + 0.5) * CHUNK - 0.5 - MIDDLE, z: (group.cz + 0.5) * CHUNK - 0.5 - MIDDLE, seen: 0 };
      this.chunks.set(id, Object.assign(chunk, group));
    }
  }

  build(chunk, simple) {
    const base = new Mesh(simple);
    const homes = new Mesh(simple);
    const skipped = new Set();
    for (const { tile, kind, suburb, fresh } of chunk.cells) {
      const x = tile.x - MIDDLE;
      const z = tile.y - MIDDLE;
      const seed = hash(tile.x, tile.y, 5);
      if (kind) {
        if (fresh) { skipped.add(tile); continue; }
        const [id, level] = kind.split(':');
        const from = base.count;
        base.stamp(buildingModel(id, simple), x, 0, z, id === 'worldGate' ? Math.PI / 4 : 0, 1, seed);
        if (level > 1) base.stamp(rankModel(Number(level)), x, 0, z);
        if (tile.building.hp < 60) {
          for (let i = from; i < base.count; i += 1) for (let k = 16; k < 19; k += 1) base.u[i * STRIDE + k] *= 0.42;
          base.stamp(wreckModel(), x, 0, z, Math.floor(seed * 4) * Math.PI / 2);
        }
      } else if (suburb) homes.stamp(suburbModel(suburb.style, suburb.variant, simple), x, 0, z, Math.floor(seed * 4) * Math.PI / 2, 1, seed);
      else base.stamp(propModel(tile.terrain, Math.floor(seed * 5), simple), x, 0, z, seed * 6.28, 1, 0);
    }
    const name = simple ? 'far' : 'near';
    chunk[name] = this.upload(base, chunk[name]);
    chunk[`${name}Homes`] = this.upload(homes, chunk[`${name}Homes`]);
    chunk[`${name}Key`] = chunk.key;
    chunk[`${name}Skipped`] = skipped;
    this.version = (this.version || 0) + 1;
  }

  stream(time, everything) {
    const fine = this.scale >= 24;
    const list = [...this.chunks.values()];
    for (const chunk of list) {
      chunk.shown = this.visible(chunk.x, 0.5, chunk.z, CHUNK * 0.95);
      chunk.away = Math.hypot(chunk.x - this.camera.x, chunk.z - this.camera.z);
      if (chunk.shown && fine) chunk.seen = time;
      else if (chunk.nearKey && time - chunk.seen > 8) {
        this.free(chunk.near);
        this.free(chunk.nearHomes);
        chunk.near = chunk.nearHomes = null;
        chunk.nearKey = undefined;
      }
    }
    list.sort((a, b) => b.shown - a.shown || a.away - b.away);
    const limit = performance.now() + (everything ? 4000 : 6);
    for (const chunk of list) {
      if (chunk.farKey !== chunk.key) this.build(chunk, true);
      if (performance.now() > limit) break;
    }
    if (fine) for (const chunk of list) {
      if (performance.now() > limit) break;
      if (chunk.shown && chunk.nearKey !== chunk.key) this.build(chunk, false);
    }
    this.fine = fine;
  }

  // Terrain, rues, repères de chantier et lueurs, une donnée par case.
  paintTiles(city, marks) {
    const key = `${city.version}|${marks?.key || ''}`;
    if (this.tileKey === key && this.tileCity === city) return;
    this.tileKey = key;
    this.tileCity = city;
    const { gl } = this;
    const data = new Uint8Array(CELLS * CELLS * 4).fill(0);
    const glow = new Float32Array(CELLS * CELLS * 3);
    for (let i = 0; i < data.length; i += 4) data[i] = 255;
    for (const { tile, suburb } of city.cells) {
      const at = (tile.y * CELLS + tile.x) * 4;
      data[at] = TERRAINS.indexOf(tile.terrain);
      data[at + 2] = marks?.of(tile) || 0;
      data[at + 3] = tile.building ? 255 : suburb ? 130 : 0;
      if (tile.building || suburb) for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
        const x = tile.x + dx; const y = tile.y + dy;
        if (x < 0 || y < 0 || x >= CELLS || y >= CELLS) continue;
        const k = Math.exp(-(dx * dx + dy * dy) * 0.75) * (tile.building ? 0.3 : 0.1);
        [1, 0.55, 0.22].forEach((value, c) => { glow[(y * CELLS + x) * 3 + c] += value * k; });
      }
    }
    // Un bit par direction, dans l'ordre lu par le sol.
    const bits = { '1,0': 1, '-1,0': 2, '0,1': 4, '0,-1': 8, '1,1': 16, '-1,-1': 32, '1,-1': 64, '-1,1': 128 };
    for (const [a, b] of [...city.links, ...city.streets]) {
      data[(a.y * CELLS + a.x) * 4 + 1] |= bits[`${b.x - a.x},${b.y - a.y}`];
      data[(b.y * CELLS + b.x) * 4 + 1] |= bits[`${a.x - b.x},${a.y - b.y}`];
    }
    const light = new Uint8Array(CELLS * CELLS * 4);
    for (let i = 0; i < CELLS * CELLS; i += 1) for (let c = 0; c < 3; c += 1) light[i * 4 + c] = 255 * (1 - Math.exp(-glow[i * 3 + c] * 1.1));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    for (const [texture, bytes] of [[this.tiles, data], [this.glow, light]]) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CELLS, CELLS, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    }
  }

  // ——— Une image ———
  // `air` : ce que la région du Grand Tour ajoute au ciel et à la mer.
  weather(look, delta, air = {}) {
    const goal = {
      cover: clamp(0.14 + Math.min(look.wind, 1.6) * 0.13 + look.dim * 2.5 + (air.cover || 0), 0, 1), rain: look.rain / 130, wet: look.rain ? 1 : 0,
      mist: look.mist + (air.mist || 0), chop: Math.max(0.1, look.chop + (air.chop || 0)), wind: look.wind + (air.wind || 0),
    };
    if (!this.sky || !delta) this.sky = this.sky || goal;
    else for (const [key, value] of Object.entries(goal)) this.sky[key] = lerp(this.sky[key], value, 1 - Math.exp(-delta / (key === 'wet' ? 9 : 2.6)));
    return this.sky;
  }

  common(scene, sky, light) {
    return {
      uNoise: this.noise, uSunDir: light.dir, uSunColor: light.sun, uZenith: light.zenith, uHorizon: light.horizon, uAmbient: light.ambient, uEye: this.eye,
      uTime: scene.time, uR: this.radius, uSea: this.sea, uCover: sky.cover, uNight: light.night, uWet: sky.wet, uMist: sky.mist, uFlash: scene.flash,
      uWind: [0.7 * sky.wind, 0.5 * sky.wind],
    };
  }

  drawCity(scene, homes) {
    for (const chunk of this.chunks.values()) {
      if (!scene.all && !chunk.shown) continue;
      const near = this.fine && chunk.nearKey !== undefined && !scene.all;
      this.draw(near ? chunk.near : chunk.far);
      if (homes) this.draw(near ? chunk.nearHomes : chunk.farHomes);
    }
  }

  // `R` : rayon de la cité portée ; la même tortue sert à la carte du monde.
  drawTurtle({ x = 0, y = 0, z = 0, R, tier, time, coarse = false, yaw = HEADING, wild = false, pose = CALM }) {
    this.set({ uModel: transform(x, y, z, R, yaw), uBase: y });
    this.draw(this.mesh(`shell${tier}${coarse}`, () => shellMesh(tier, coarse)));
    if (!coarse) {
      this.draw(this.mesh('falls', waterfallMesh));
      this.draw(this.mesh(`trees${tier}`, () => foothillTrees(R)));
    }
    if (wild) this.draw(this.mesh('village', villageMesh));
    const part = (px, py, pz, size, dyaw, pitch, roll) => {
      const wx = x + (Math.cos(yaw) * px + Math.sin(yaw) * pz) * R;
      const wz = z + (Math.cos(yaw) * pz - Math.sin(yaw) * px) * R;
      this.set({ uModel: transform(wx, y + py * R, wz, size * R, yaw + dyaw, pitch, roll) });
    };
    // Repli : tête et nageoires rentrent. Ressac : les nageoires se lèvent puis frappent l'eau.
    const { tuck, slam, flinch, droop, greet } = pose;
    const look = (Math.sin(time * 0.17) * 0.16 * (1 - Math.max(pose.alert, greet)) + pose.look) * (1 - tuck) + Math.sin(flinch * 26) * flinch * 0.12;
    part(RIM * 1.05 - tuck * 0.5, SEA + 0.09 - tuck * 0.06 + pose.alert * 0.03 + greet * 0.07 - droop * 0.07 + Math.sin(time * 0.6) * 0.012, 0, 0.66, look, (0.36 - droop * 0.3) * (1 - tuck) + greet * 0.14 + slam * 0.16 - flinch * 0.12 + Math.sin(time * 0.43) * 0.05, look * 0.4);
    this.draw(this.mesh(`head${tier}`, () => headMesh(tier)));
    for (const side of [1, -1]) {
      const beat = pose.beat ?? time * 0.75;
      part(0.92 - tuck * 0.1, SEA - 0.035 + Math.max(0, slam) * 0.05, side * (1.12 - tuck * 0.42), 0.62, -side * (0.1 + Math.sin(beat) * 0.2 * (1 - tuck)), 0, -side * (0.06 + Math.sin(beat + 1.2) * 0.2 * (1 - tuck) + slam * 0.75));
      this.draw(this.mesh(`front${side}${tier}`, () => flipperMesh(tier, side, false)));
      part(-1.12 + tuck * 0.2, SEA - 0.04, side * (0.86 - tuck * 0.3), 0.62, side * Math.sin(beat + 2) * 0.16, 0, -side * Math.sin(beat + 3) * 0.12);
      this.draw(this.mesh(`rear${side}${tier}`, () => flipperMesh(tier, side, true)));
    }
    part(-RIM * 1.08, SEA + 0.02, 0, 0.5, Math.sin(time * 0.5) * 0.2, 0, 0);
    this.draw(this.mesh(`tail${tier}`, () => tailMesh(tier)));
    this.set({ uModel: IDENTITY, uBase: 0 });
  }

  castShadows(scene, light) {
    const { gl } = this;
    // La carte d'ombres suit la vue par paliers et n'est refaite que si quelque chose a bougé.
    const sizes = [6, 9, 13, 19, 27, 36];
    const wanted = Math.min(this.radius * 1.5, this.distance * 0.95 + 2);
    const size = sizes.find((value) => value >= wanted) || 36;
    const step = size * 0.2;
    const cx = Math.round(this.camera.x / step) * step;
    const cz = Math.round(this.camera.z / step) * step;
    const key = [size, cx, cz, this.version, scene.tier, scene.homes, ...light.dir.map((value) => Math.round(value * 90))].join();
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    const depth = this.radius * 1.2 + size * 1.3;
    const eye = [cx + light.dir[0] * depth, light.dir[1] * depth, cz + light.dir[2] * depth];
    const ortho = new Float32Array([1 / size, 0, 0, 0, 0, 1 / size, 0, 0, 0, 0, -1 / depth, 0, 0, 0, -1, 1]);
    this.lightView = multiply(ortho, lookAt(eye, [cx, 0, cz]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.frame);
    gl.viewport(0, 0, this.shadow.width, this.shadow.width);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.2, 1);
    this.use('depth', { uView: this.lightView, uModel: transform(0, 0, 0, this.radius, HEADING), uWind: [0, 0], uTime: 0, uGrow: 1 });
    this.draw(this.mesh(`shell${scene.tier}false`, () => shellMesh(scene.tier)));
    this.set({ uModel: IDENTITY });
    this.drawCity({ all: size > 13 }, scene.homes);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  pass(name, target, values) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.frame || null);
    gl.viewport(0, 0, target?.width || this.canvas.width, target?.height || this.canvas.height);
    this.use(name, values);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // `scene.paint(world)` ajoute les objets animés : flotte, passants, assaillants…
  render(scene, delta) {
    const { gl } = this;
    const q = QUALITY[this.level];
    const sky = this.weather(scene.look, delta, scene.air);
    const light = daylight(scene.dayProgress, sky.cover, scene.map);
    this.sea = scene.map ? -4 : (SEA + Math.sin(scene.time * 0.7) * 0.006 * sky.chop) * this.radius;
    const shared = this.common(scene, sky, light);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    if (!scene.map) this.castShadows(scene, light);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.frame);
    gl.viewport(0, 0, this.scene.width, this.scene.height);
    gl.clearColor(0.01, 0.06, 0.08, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.use('object', {
      ...shared, uView: this.view, uModel: IDENTITY, uGrow: 1, uTiles: this.tiles, uGlow: this.glow, uShadow: this.shadow.depth, uLight: this.lightView || IDENTITY,
      uHover: scene.hover || [0, 0, 0, 0], uSelect: scene.select || [0, 0, 0, 0], uGhost: [0, 0, 0], uBuild: scene.build || 0, uHit: 0, uCut: 0, uBase: 0, uScars: scene.scars || [0, 0],
      uShadowTexel: scene.map ? 0 : 1 / this.shadow.width, uDetail: smooth(9, 30, this.scale), uDisc: (scene.disc || this.radius) * 1.008,
    });
    scene.paint(this);

    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    this.pass('clouds', this.clouds, { ...shared, uInverse: this.inverse, uDepth: this.scene.depth, uSteps: q.steps, uClear: scene.clear ?? 1.75, uShift: (this.frameCount * 0.618034) % 1 });
    this.frameCount = (this.frameCount + 1) % 1024;
    [this.settled, this.before] = [this.before, this.settled];
    this.pass('settle', this.settled, { uNew: this.clouds.color, uOld: this.before.color, uInverse: this.inverse, uBefore: this.beforeView || this.view, uEye: this.eye, uR: this.radius, uFresh: this.beforeView ? 0 : 1 });
    this.beforeView = this.view;
    const [one, two] = this.falls();
    const { effects } = scene;
    this.pass('compose', this.composed, {
      ...shared, uInverse: this.inverse, uScene: this.scene.color, uDepth: this.scene.depth, uClouds: this.settled.color, uSurge: effects ? effects.surge : [0, 0], uTint: scene.tint || [1, 1, 1], uFalls: [one.x, one.z, two.x, two.z].map((value) => value / this.radius), uPixel: [1 / this.scene.width, 1 / this.scene.height],
      uHeading: [Math.cos(HEADING), -Math.sin(HEADING)], uChop: sky.chop, uRain: sky.rain, uWake: scene.map ? 0 : 1, uAo: q.ao * this.scale / this.width * this.distance * 1.0, uShell: scene.map ? -9 : RIM, uWaves: q.waves,
    });
    if (effects) this.drawEffects(effects, shared);
    this.pass('bright', this.bloomA, { uImage: this.composed.color, uPixel: [2 / this.composed.width, 2 / this.composed.height] });
    for (const spread of [1, 2.6]) {
      this.pass('blur', this.bloomB, { uImage: this.bloomA.color, uPixel: [spread / this.bloomA.width, 0] });
      this.pass('blur', this.bloomA, { uImage: this.bloomB.color, uPixel: [0, spread / this.bloomA.height] });
    }
    this.pass('final', null, {
      uImage: this.composed.color, uBloom: this.bloomA.color, uPixel: [1 / this.composed.width, 1 / this.composed.height], uTime: scene.time, uRain: sky.rain, uNight: light.night,
      uExposure: lerp(0.8, 1.3, light.night), uAspect: this.width / this.height, uWind: [0.7 * sky.wind, 0.5 * sky.wind],
    });
  }

  ground() {
    return this.mesh('ground', () => {
      const mesh = new Mesh();
      mesh.quad([-24, 0, 24], [24, 0, 24], [24, 0, -24], [-24, 0, -24], '#ffffff', MAT.ground);
      return mesh;
    });
  }
}

export { HEADING, IDENTITY, MIDDLE, NEAR, RIGHT };
export const MODELS = {
  boat: (w) => w.mesh('boat', boatModel), airship: (w) => w.mesh('airship', airshipModel), bird: (w) => w.mesh('bird', birdModel),
  person: (w) => w.mesh('person', personModel), crown: (w) => w.mesh('crown', crownModel),
  raider: (w, id) => w.mesh(`raider${id}`, () => raiderModel(id)), building: (w, id) => w.mesh(`building${id}`, () => buildingModel(id)),
};
