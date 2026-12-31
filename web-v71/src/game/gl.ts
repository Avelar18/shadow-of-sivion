// Motor WebGL2 próprio do Cinzas de Valdris — 3ª Pessoa.
// PBR procedural (ruído, normal perturbada, rugosidade), sombras suaves PCF,
// névoa com dispersão, céu de eclipse (ambiente tipo HDRI), água reflexiva,
// partículas suaves e grade de cor fílmica (ACES) — sem granulado, sem ofuscado.

export type Vec3 = [number, number, number];
export type Mat4 = Float32Array;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist2d = (ax: number, az: number, bx: number, bz: number) =>
  Math.hypot(ax - bx, az - bz);
export function angleLerp(a: number, b: number, t: number) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * clamp(t, 0, 1);
}
// RNG determinístico para o mundo ser igual em toda sessão.
export function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function matIdentity(): Mat4 {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}
export function matMul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += (a[k * 4 + r] ?? 0) * (b[c * 4 + k] ?? 0);
      o[c * 4 + r] = s;
    }
  return o;
}
export function matTranslate(x: number, y: number, z: number): Mat4 {
  const m = matIdentity();
  m[12] = x; m[13] = y; m[14] = z;
  return m;
}
export function matScale(x: number, y: number, z: number): Mat4 {
  const m = matIdentity();
  m[0] = x; m[5] = y; m[10] = z;
  return m;
}
export function matRotX(a: number): Mat4 {
  const m = matIdentity(), c = Math.cos(a), s = Math.sin(a);
  m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
  return m;
}
export function matRotY(a: number): Mat4 {
  const m = matIdentity(), c = Math.cos(a), s = Math.sin(a);
  m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
  return m;
}
export function matRotZ(a: number): Mat4 {
  const m = matIdentity(), c = Math.cos(a), s = Math.sin(a);
  m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
  return m;
}
/** compõe T * Ry * Rx * Rz * S */
export function compose(
  x: number, y: number, z: number,
  ry = 0, rx = 0, rz = 0,
  sx = 1, sy = sx, sz = sx,
): Mat4 {
  let m = matTranslate(x, y, z);
  if (ry) m = matMul(m, matRotY(ry));
  if (rx) m = matMul(m, matRotX(rx));
  if (rz) m = matMul(m, matRotZ(rz));
  if (sx !== 1 || sy !== 1 || sz !== 1) m = matMul(m, matScale(sx, sy, sz));
  return m;
}
export function matPerspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f;
  m[10] = (far + near) / (near - far); m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}
export function matOrtho(l: number, r: number, b: number, t: number, n: number, f: number): Mat4 {
  const m = matIdentity();
  m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
  m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n);
  return m;
}
export function matLookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  const zl = Math.hypot(zx, zy, zz) || 1;
  const z: Vec3 = [zx / zl, zy / zl, zz / zl];
  let x: Vec3 = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]];
  const xl = Math.hypot(x[0], x[1], x[2]) || 1;
  x = [x[0] / xl, x[1] / xl, x[2] / xl];
  const y: Vec3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const m = matIdentity();
  m[0] = x[0]; m[1] = y[0]; m[2] = z[0];
  m[4] = x[1]; m[5] = y[1]; m[6] = z[1];
  m[8] = x[2]; m[9] = y[2]; m[10] = z[2];
  m[12] = -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]);
  m[13] = -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]);
  m[14] = -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]);
  return m;
}
function xformPoint(m: Mat4, x: number, y: number, z: number): Vec3 {
  return [
    (m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[8] ?? 0) * z + (m[12] ?? 0),
    (m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[9] ?? 0) * z + (m[13] ?? 0),
    (m[2] ?? 0) * x + (m[6] ?? 0) * y + (m[10] ?? 0) * z + (m[14] ?? 0),
  ];
}
function xformDir(m: Mat4, x: number, y: number, z: number): Vec3 {
  const v: Vec3 = [
    (m[0] ?? 0) * x + (m[4] ?? 0) * y + (m[8] ?? 0) * z,
    (m[1] ?? 0) * x + (m[5] ?? 0) * y + (m[9] ?? 0) * z,
    (m[2] ?? 0) * x + (m[6] ?? 0) * y + (m[10] ?? 0) * z,
  ];
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

// ---------- materiais ----------
export interface Material {
  color: Vec3;
  rough: number;
  metal: number;
  emissive: Vec3;
  tex: number; // tipo de textura procedural
  alpha: number;
  cutout: boolean;
}
export const TEX = {
  flat: 0, stone: 1, wood: 2, ground: 3, roof: 4, leaf: 5, metal: 6,
  skin: 7, cobble: 8, water: 9, ash: 10, bark: 11, plaster: 12, ember: 13,
  cloth: 14, bone: 15,
} as const;
export function mat(
  color: Vec3, rough = 0.85, metal = 0, tex: number = TEX.flat,
  emissive: Vec3 = [0, 0, 0], alpha = 1, cutout = false,
): Material {
  return { color, rough, metal, tex, emissive, alpha, cutout };
}
export const hex = (h: number): Vec3 => [
  ((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255,
];

// ---------- construtor de geometria (merge estático / partes animadas) ----------
export class Geo {
  pos: number[] = [];
  norm: number[] = [];
  uv: number[] = [];
  tint: number[] = [];
  idx: number[] = [];
  private tintCur: Vec3 = [1, 1, 1];
  setTint(t: Vec3) { this.tintCur = t; return this; }
  private vert(p: Vec3, n: Vec3, u: number, v: number) {
    this.pos.push(p[0], p[1], p[2]);
    this.norm.push(n[0], n[1], n[2]);
    this.uv.push(u, v);
    this.tint.push(this.tintCur[0], this.tintCur[1], this.tintCur[2]);
    return this.pos.length / 3 - 1;
  }
  private quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, n: Vec3, us: number, vs: number) {
    const i0 = this.vert(a, n, 0, 0), i1 = this.vert(b, n, us, 0);
    const i2 = this.vert(c, n, us, vs), i3 = this.vert(d, n, 0, vs);
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }
  /** caixa chanfrada simples centrada, com UV em metros p/ textura consistente */
  box(w: number, h: number, d: number, m: Mat4) {
    const x = w / 2, y = h / 2, z = d / 2;
    const P = (px: number, py: number, pz: number) => xformPoint(m, px, py, pz);
    const N = (nx: number, ny: number, nz: number) => xformDir(m, nx, ny, nz);
    this.quad(P(-x, -y, z), P(x, -y, z), P(x, y, z), P(-x, y, z), N(0, 0, 1), w, h);
    this.quad(P(x, -y, -z), P(-x, -y, -z), P(-x, y, -z), P(x, y, -z), N(0, 0, -1), w, h);
    this.quad(P(x, -y, z), P(x, -y, -z), P(x, y, -z), P(x, y, z), N(1, 0, 0), d, h);
    this.quad(P(-x, -y, -z), P(-x, -y, z), P(-x, y, z), P(-x, y, -z), N(-1, 0, 0), d, h);
    this.quad(P(-x, y, z), P(x, y, z), P(x, y, -z), P(-x, y, -z), N(0, 1, 0), w, d);
    this.quad(P(-x, -y, -z), P(x, -y, -z), P(x, -y, z), P(-x, -y, z), N(0, -1, 0), w, d);
    return this;
  }
  /** cilindro afunilado (tronco, membro, torre) — eixo Y, base em -h/2 */
  cyl(rTop: number, rBot: number, h: number, seg: number, m: Mat4, capTop = true) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const slope = (rBot - rTop) / h;
      const n0 = xformDir(m, c0, slope, s0), n1 = xformDir(m, c1, slope, s1);
      const p00 = xformPoint(m, c0 * rBot, -h / 2, s0 * rBot);
      const p10 = xformPoint(m, c1 * rBot, -h / 2, s1 * rBot);
      const p11 = xformPoint(m, c1 * rTop, h / 2, s1 * rTop);
      const p01 = xformPoint(m, c0 * rTop, h / 2, s0 * rTop);
      const circ = Math.PI * (rBot + rTop);
      const i0 = this.vert(p00, n0, (i / seg) * circ, 0);
      const i1 = this.vert(p10, n1, ((i + 1) / seg) * circ, 0);
      const i2 = this.vert(p11, n1, ((i + 1) / seg) * circ, h);
      const i3 = this.vert(p01, n0, (i / seg) * circ, h);
      this.idx.push(i0, i1, i2, i0, i2, i3);
      if (capTop && rTop > 0.01) {
        const cIdx = this.vert(xformPoint(m, 0, h / 2, 0), xformDir(m, 0, 1, 0), 0.5, 0.5);
        const aIdx = this.vert(p01, xformDir(m, 0, 1, 0), c0 * rTop, s0 * rTop);
        const bIdx = this.vert(p11, xformDir(m, 0, 1, 0), c1 * rTop, s1 * rTop);
        this.idx.push(cIdx, bIdx, aIdx);
      }
    }
    return this;
  }
  cone(r: number, h: number, seg: number, m: Mat4) {
    return this.cyl(0.001, r, h, seg, m, false);
  }
  /** esfera facetada suave (cabeça, ombreira, copa) */
  sphere(r: number, seg: number, rings: number, m: Mat4) {
    for (let j = 0; j < rings; j++) {
      const v0 = j / rings, v1 = (j + 1) / rings;
      const p0 = v0 * Math.PI, p1 = v1 * Math.PI;
      for (let i = 0; i < seg; i++) {
        const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
        const pt = (phi: number, th: number): Vec3 => [
          r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th),
        ];
        const a = pt(p0, t0), b = pt(p0, t1), c = pt(p1, t1), d = pt(p1, t0);
        const idx = [a, b, c, d].map((p, k) =>
          this.vert(xformPoint(m, p[0], p[1], p[2]), xformDir(m, p[0], p[1], p[2]),
            (k === 1 || k === 2 ? 1 : 0) * r * 2, (k >= 2 ? 1 : 0) * r * 2));
        this.idx.push(idx[0] ?? 0, idx[3] ?? 0, idx[2] ?? 0, idx[0] ?? 0, idx[2] ?? 0, idx[1] ?? 0);
      }
    }
    return this;
  }
  /** prisma de telhado: cumeeira ao longo de Z */
  prism(w: number, h: number, d: number, m: Mat4) {
    const x = w / 2, z = d / 2;
    const P = (px: number, py: number, pz: number) => xformPoint(m, px, py, pz);
    const N = (nx: number, ny: number, nz: number) => xformDir(m, nx, ny, nz);
    const slope = Math.hypot(x, h);
    const nl = N(-h, x, 0), nr = N(h, x, 0);
    this.quad(P(-x, 0, z), P(0, h, z), P(0, h, -z), P(-x, 0, -z), nl, slope, d);
    this.quad(P(0, h, z), P(x, 0, z), P(x, 0, -z), P(0, h, -z), nr, slope, d);
    // empenas triangulares
    const tri = (a: Vec3, b: Vec3, c: Vec3, n: Vec3) => {
      const i0 = this.vert(a, n, 0, 0), i1 = this.vert(b, n, w, 0), i2 = this.vert(c, n, w / 2, h);
      this.idx.push(i0, i1, i2);
    };
    tri(P(-x, 0, z), P(x, 0, z), P(0, h, z), N(0, 0, 1));
    tri(P(x, 0, -z), P(-x, 0, -z), P(0, h, -z), N(0, 0, -1));
    return this;
  }
  /** plano XZ (chão, água, rua) centrado */
  plane(w: number, d: number, m: Mat4) {
    const x = w / 2, z = d / 2;
    const P = (px: number, py: number, pz: number) => xformPoint(m, px, py, pz);
    const n = xformDir(m, 0, 1, 0);
    this.quad(P(-x, 0, z), P(x, 0, z), P(x, 0, -z), P(-x, 0, -z), n, w, d);
    return this;
  }
  /** disco horizontal (sombra de contato, telegraph) */
  disc(r: number, seg: number, m: Mat4) {
    const c = this.vert(xformPoint(m, 0, 0, 0), xformDir(m, 0, 1, 0), 0.5, 0.5);
    let prev = -1, first = -1;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const id = this.vert(
        xformPoint(m, Math.cos(a) * r, 0, Math.sin(a) * r),
        xformDir(m, 0, 1, 0), Math.cos(a) * 0.5 + 0.5, Math.sin(a) * 0.5 + 0.5);
      if (first < 0) first = id;
      if (prev >= 0) this.idx.push(c, prev, id);
      prev = id;
    }
    void first;
    return this;
  }
  /** anel horizontal */
  ring(rIn: number, rOut: number, seg: number, m: Mat4) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
      const n = xformDir(m, 0, 1, 0);
      const p = (r: number, a: number) => xformPoint(m, Math.cos(a) * r, 0, Math.sin(a) * r);
      this.quad(p(rIn, a0), p(rOut, a0), p(rOut, a1), p(rIn, a1), n, 1, 1);
    }
    return this;
  }
  get empty() { return this.idx.length === 0; }
}

/** agrupa geometria por material para poucos draw calls */
export class Batcher {
  private map = new Map<string, { geo: Geo; material: Material }>();
  add(material: Material, build: (g: Geo) => void) {
    const key = [
      material.color.join(","), material.rough, material.metal, material.tex,
      material.emissive.join(","), material.alpha, material.cutout ? 1 : 0,
    ].join("|");
    let e = this.map.get(key);
    if (!e) { e = { geo: new Geo(), material }; this.map.set(key, e); }
    build(e.geo);
  }
  entries() { return [...this.map.values()].filter((e) => !e.geo.empty); }
}

// ---------- shaders ----------
const VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aTint;
uniform mat4 uModel, uView, uProj, uLightVP;
out vec3 vWorld, vNorm, vTint;
out vec2 vUv;
out vec4 vLightPos;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNorm = normalize(mat3(uModel) * aNorm);
  vUv = aUv; vTint = aTint;
  vLightPos = uLightVP * w;
  gl_Position = uProj * uView * w;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vWorld, vNorm, vTint;
in vec2 vUv;
in vec4 vLightPos;
uniform vec3 uColor, uEmissive, uCam, uSunDir, uSunColor, uSkyCol, uGroundCol, uFogColor;
uniform float uRough, uMetal, uAlpha, uTime, uFogDensity, uShadowOn, uCutout, uFlash, uDetail;
uniform int uTex;
uniform sampler2D uShadow;
uniform sampler2D uMap;  // textura amostrada do zip (cobble/pedra/ardósia)
uniform sampler2D uBump; // relevo amostrado (cobble_bump ou o próprio albedo)
uniform float uUseMap, uMapScale, uBumpAmt;
uniform vec4 uPoints[6]; // xyz pos, w raio
uniform vec3 uPointCol[6];
out vec4 outColor;

// hash sem seno (David Hoskins, MIT — via gokayfem/glsl-studies):
// preciso e rápido no mobile, sem banding nas texturas procedurais
float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
             mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){
  if(uDetail < 0.5) return noise(p)*0.85+0.08;
  float v = 0.0, a = 0.55;
  for(int i=0;i<3;i++){ v += a*noise(p); p = p*2.03 + 17.3; a *= 0.5; }
  return v;
}
vec3 skyGrad(vec3 d){
  float h = clamp(d.y, -0.05, 1.0);
  vec3 zen = vec3(0.05,0.07,0.17);
  vec3 mid = vec3(0.20,0.14,0.30);
  vec3 hor = vec3(0.72,0.32,0.13);
  vec3 c = mix(hor, mid, smoothstep(0.0,0.28,h));
  c = mix(c, zen, smoothstep(0.22,0.75,h));
  float sunAmt = pow(max(dot(normalize(vec3(d.x,0.0,d.z)), normalize(vec3(uSunDir.x,0.0,uSunDir.z))),0.0), 3.0);
  c += vec3(0.55,0.22,0.05) * sunAmt * (1.0-smoothstep(0.0,0.45,h));
  return c;
}
float shadowFactor(vec3 n, vec3 l){
  if(uShadowOn < 0.5) return 1.0;
  vec3 p = vLightPos.xyz / vLightPos.w;
  p = p*0.5+0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float bias = max(0.0012*(1.0-dot(n,l)), 0.00035);
  float s = 0.0;
  vec2 texel = 1.0/vec2(textureSize(uShadow,0));
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    float d = texture(uShadow, p.xy + vec2(float(x),float(y))*texel*3.1).r;
    s += (p.z - bias > d) ? 0.0 : 1.0;
  }
  return 0.13+0.87*(s/9.0); // sombra suave, nunca preto chapado
}
void main(){
  vec3 base = uColor;
  float rough = uRough;
  vec3 n = normalize(vNorm);
  vec2 uv = vUv;
  vec2 wuv = vWorld.xz;
  float bump = 0.0;
  // ---- texturas procedurais (ruído + relevo + rugosidade) ----
  if(uTex==1){ // pedra / tijolo
    vec2 g = vec2(uv.x*2.1, uv.y*3.1);
    float row = floor(g.y);
    g.x += mod(row,2.0)*0.5;
    vec2 cell = fract(g);
    float mortar = smoothstep(0.0,0.06,cell.x)*smoothstep(1.0,0.94,cell.x)
                 * smoothstep(0.0,0.10,cell.y)*smoothstep(1.0,0.90,cell.y);
    float grain = fbm(uv*4.0);
    float brickTint = hash(floor(g)+row*13.7);
    base *= mix(0.50, 0.80+0.28*grain+0.18*brickTint, mortar);
    base = mix(base, base*vec3(1.12,0.92,0.78), brickTint*0.55*mortar);
    float crack = smoothstep(0.035,0.0,abs(fbm(uv*3.1+4.0)-0.5));
    base *= 1.0-crack*0.38;
    float grime = (1.0-smoothstep(0.0,1.5,vWorld.y))*smoothstep(0.35,0.75,fbm(uv*2.4+8.0));
    base = mix(base, vec3(0.10,0.13,0.07), grime*0.55);
    bump = (grain-0.5)*0.85 + (mortar-0.5)*0.75 - crack*0.35;
    rough = clamp(rough + (grain-0.5)*0.25, 0.05, 1.0);
  } else if(uTex==2){ // madeira
    float rings = sin(uv.x*26.0 + fbm(uv*3.0)*7.0)*0.5+0.5;
    float plank = smoothstep(0.0,0.05,fract(uv.x*1.6))*smoothstep(1.0,0.95,fract(uv.x*1.6));
    float knot = smoothstep(0.16,0.02,length(fract(uv*vec2(0.9,0.55))-0.5));
    base *= (0.66+0.48*rings) * mix(0.52,1.0,plank) * (1.0-knot*0.45);
    base *= 0.88+0.24*noise(vec2(uv.x*3.0,uv.y*42.0));
    bump = (rings-0.5)*0.6 - knot*0.4;
  } else if(uTex==3){ // chão: grama/terra macro sem tiling óbvio
    float macro = fbm(wuv*0.045);
    float detail = fbm(wuv*1.7);
    float micro = noise(wuv*9.0);
    vec3 grass = vec3(0.16,0.24,0.10);
    vec3 dirt  = vec3(0.30,0.22,0.14);
    vec3 dry   = vec3(0.38,0.32,0.18);
    vec3 c = mix(grass, dirt, smoothstep(0.35,0.72,macro));
    c = mix(c, dry, smoothstep(0.62,0.9,fbm(wuv*0.11+40.0))*0.7);
    float gpatch = fbm(wuv*0.6+80.0);
    c = mix(c, vec3(0.10,0.14,0.07), smoothstep(0.55,0.85,gpatch)*0.55);
    base = c * (0.74+0.48*detail) * (0.90+0.20*micro);
    bump = (detail-0.5)*0.55;
    rough = 0.96;
  } else if(uTex==4){ // telha
    vec2 g = vec2(uv.x*4.4, uv.y*3.6);
    float row = floor(g.y);
    g.x += mod(row,2.0)*0.5;
    vec2 cell = fract(g);
    float shade = 0.55+0.5*sin(cell.x*3.14159);
    float lip = smoothstep(0.0,0.16,cell.y);
    float tileTint = hash(floor(g)*1.37+row*7.1);
    base *= shade * mix(0.55,1.05,lip) * (0.82+0.32*tileTint);
    base = mix(base, base*vec3(1.15,0.88,0.76), tileTint*0.5);
    rough = mix(rough, 0.32, smoothstep(0.55,0.85,fbm(uv*1.4+21.0))*0.65);
    bump = (shade-0.7)*1.0 + (tileTint-0.5)*0.25;
  } else if(uTex==5){ // folhagem com recorte
    float nse = fbm(uv*6.0 + vWorld.xz*0.7);
    if(uCutout>0.5 && nse < 0.34) discard;
    base *= 0.55+0.85*nse;
    bump = (nse-0.5)*0.9;
  } else if(uTex==6){ // metal escovado
    float brush = noise(vec2(uv.x*90.0, uv.y*4.0));
    float scratch = smoothstep(0.92,1.0,noise(vec2(uv.x*160.0,uv.y*7.0)));
    float rust = smoothstep(0.62,0.9,fbm(uv*5.0+31.0));
    base *= 0.86+0.28*brush+scratch*0.35;
    base = mix(base, vec3(0.32,0.18,0.10), rust*0.35);
    rough = clamp(rough+rust*0.35-scratch*0.2,0.05,1.0);
    rough = clamp(rough + (brush-0.5)*0.18, 0.05, 1.0);
    bump = (brush-0.5)*0.15;
  } else if(uTex==7){ // pele
    base *= 0.92+0.16*fbm(uv*9.0);
    rough = 0.55;
  } else if(uTex==8){ // paralelepípedo
    vec2 g = wuv*1.6;
    float row = floor(g.y);
    g.x += mod(row,2.0)*0.5;
    vec2 cell = fract(g);
    vec2 d = abs(cell-0.5);
    float stone = smoothstep(0.5,0.38,max(d.x,d.y));
    float grain = fbm(wuv*3.0);
    float stoneTint = hash(floor(g)+row*17.3);
    float bevel = smoothstep(0.50,0.40,max(d.x,d.y))*smoothstep(0.30,0.42,max(d.x,d.y));
    base *= mix(0.48, 0.84+0.12*grain+0.12*stoneTint, stone);
    base = mix(base, base*vec3(1.06,0.98,0.90), stoneTint*0.3*stone);
    base = mix(base, base*vec3(0.82,0.90,1.12), (1.0-stoneTint)*0.45*stone);
    base *= 1.0+bevel*0.28;
    bump = (stone-0.5)*0.85 + (grain-0.5)*0.35 + bevel*0.25;
    rough = clamp(0.62+0.25*(1.0-stone),0.55,0.85);
  } else if(uTex==10){ // cinza/areia
    float d1 = fbm(wuv*0.35);
    float rip = sin((wuv.x+wuv.y)*2.4 + fbm(wuv*0.8)*6.0)*0.5+0.5;
    base *= (0.7+0.55*d1)*(0.92+0.14*rip);
    bump = (d1-0.5)*0.6;
    rough = 0.97;
  } else if(uTex==11){ // casca
    float fiss = fbm(vec2(uv.x*7.0, uv.y*1.1));
    base *= 0.5+0.75*fiss;
    bump = (fiss-0.5)*1.1;
  } else if(uTex==12){ // reboco
    float g = fbm(uv*4.5);
    float stain = smoothstep(0.55,0.9,fbm(vec2(uv.x*3.2,uv.y*0.55)+12.0));
    float crack2 = smoothstep(0.03,0.0,abs(fbm(uv*2.6+9.0)-0.5));
    base *= (0.76+0.42*g)*(1.0-stain*0.30)*(1.0-crack2*0.32);
    float splash = (1.0-smoothstep(0.0,1.1,vWorld.y));
    base = mix(base, vec3(0.24,0.19,0.13), splash*0.5);
    bump = (g-0.5)*0.5-crack2*0.3;
  } else if(uTex==13){ // brasa / lava rachada
    float crack = fbm(wuv*0.9);
    float hot = smoothstep(0.58,0.78,crack);
    base = mix(base*0.5, vec3(1.0,0.36,0.06), hot);
    bump = (crack-0.5)*0.7;
  } else if(uTex==14){ // tecido
    float weave = sin(uv.x*70.0)*sin(uv.y*70.0);
    float wear = fbm(uv*6.5+3.0);
    base *= 0.84+0.20*weave + 0.30*(wear-0.5);
    rough = clamp(rough+(wear-0.5)*0.2,0.05,1.0);
    bump = weave*0.2+(wear-0.5)*0.25;
  } else if(uTex==15){ // osso
    base *= 0.85+0.3*fbm(uv*8.0);
    rough = 0.7;
  }
  // textura amostrada (PNGs do pacote Blender do Luiz): albedo sRGB -> linear,
  // UV em metros (uMapScale casa o tile), relevo do bump entra no bump normal
  if(uUseMap > 0.5){
    vec2 muv = uv * uMapScale;
    base = pow(texture(uMap, muv).rgb, vec3(2.2)) * uColor;
    bump += (texture(uBump, muv).r - 0.5) * uBumpAmt;
  }
  // perturbação de normal (mapa de normais procedural)
  float camDist = length(uCam - vWorld);
  if(abs(bump) > 0.001 && camDist < 64.0 && (uDetail > 0.5 || camDist < 22.0)){
    vec3 tang = normalize(cross(n, vec3(0.0,1.0,0.0)) + vec3(0.001));
    vec3 bitan = cross(n, tang);
    vec2 bp = wuv*2.2 + vUv*1.7;
    float b0 = noise(bp)+0.55*noise(bp*3.1);
    float bx = (noise(bp+vec2(0.8,0.0))+0.55*noise((bp+vec2(0.8,0.0))*3.1)) - b0;
    float bz = (noise(bp+vec2(0.0,0.8))+0.55*noise((bp+vec2(0.0,0.8))*3.1)) - b0;
    float nStrength = ((uTex==8||uTex==1||uTex==4) ? 4.6 : 3.8) * (uUseMap > 0.5 ? 0.4 : 1.0);
    n = normalize(n + (tang*bx + bitan*bz) * bump * nStrength);
  }
  // mapa de rugosidade procedural: brilho varia por ruído (nunca liso uniforme)
  rough = clamp(rough + (noise(wuv*1.35+7.0)-0.5)*0.36, 0.05, 1.0);
  float snowAmt = 0.0;
  if(uTex==3){ // 1. ruído procedural: o papel branco vira neve acumulada
    snowAmt = smoothstep(0.58,0.8,noise(wuv*0.16+120.0));
    snowAmt *= 0.55+0.45*smoothstep(0.4,0.75,noise(wuv*0.9+31.0));
    base = mix(base, vec3(0.66,0.70,0.78), snowAmt*0.7);
    rough = mix(rough, 0.58, snowAmt);
    bump += snowAmt*0.25;
  }
  if(uTex==8){ // neve presa nas juntas frias do paralelepípedo
    float joint = smoothstep(0.55,0.85,noise(wuv*0.3+77.0));
    snowAmt = joint*0.26;
    base = mix(base, vec3(0.62,0.66,0.74), snowAmt*0.7);
  }
  if(uTex==4){ // neve assentada no telhado (face para cima)
    snowAmt = smoothstep(0.45,0.9,n.y)*smoothstep(0.45,0.75,fbm(vWorld.xz*0.5+9.0));
    base = mix(base, vec3(0.64,0.68,0.76), snowAmt*0.7);
    rough = mix(rough, 0.6, snowAmt);
  }
  float wetAmt = 0.0;
  if(uTex==8){ // 7. reflexo planar: poças espelham o céu do eclipse
    wetAmt = smoothstep(0.60,0.84,noise(wuv*0.22+55.0));
    rough = mix(rough, 0.15, wetAmt*0.85);
    base *= mix(1.0, 0.58, wetAmt);
  }
  base *= vTint;
  vec3 viewDir = normalize(uCam - vWorld);
  float dist = length(uCam - vWorld);

  if(uTex==9){ // água: reflexo do céu + brilho do sol (reflexo planar aproximado)
    vec2 p = wuv*0.55;
    float w1 = fbm(p + vec2(uTime*0.14, uTime*0.09));
    float w2 = fbm(p*2.3 - vec2(uTime*0.11, uTime*0.16));
    vec3 wn = normalize(vec3((w1-0.5)*0.55, 1.0, (w2-0.5)*0.55));
    float fres = pow(1.0-max(dot(viewDir, wn),0.0), 3.0);
    vec3 refl = skyGrad(reflect(-viewDir, wn));
    vec3 deep = vec3(0.03,0.09,0.11);
    vec3 col = mix(deep, refl, 0.35+0.6*fres);
    vec3 hv = normalize(viewDir + uSunDir);
    col += uSunColor * pow(max(dot(wn,hv),0.0), 220.0) * 1.9;
    float sparkle = smoothstep(0.86,0.98,noise(wuv*7.0+vec2(uTime*1.4,-uTime*1.1)));
    col += vec3(1.0,0.62,0.3)*sparkle*0.35;
    float fogF = 1.0-exp(-uFogDensity*uFogDensity*dist*dist);
    col = mix(col, uFogColor, clamp(fogF,0.0,1.0));
    col = col/(col+0.55)*1.35;
    outColor = vec4(pow(col, vec3(0.4545)), uAlpha);
    return;
  }

  // ---- iluminação PBR simplificada (GGX) ----
  vec3 F0 = mix(vec3(0.04), base, uMetal);
  vec3 col = vec3(0.0);
  // ambiente hemisférico + reflexo do céu (HDRI procedural)
  vec3 amb = mix(uGroundCol, uSkyCol, n.y*0.5+0.5);
  vec3 reflDir = reflect(-viewDir, n);
  vec3 env = skyGrad(reflDir);
  float fres = pow(1.0-max(dot(viewDir,n),0.0), 5.0);
  vec3 kd = (1.0-uMetal) * base;
  float aoCavity = clamp(1.0 + bump*1.15, 0.20, 1.06);
  float aoGround = mix(0.40, 1.0, smoothstep(0.0, 2.8, vWorld.y));
  float ao = aoCavity * (uTex==3 || uTex==8 || uTex==10 ? 1.0 : aoGround);
  col += kd * amb * 0.62 * ao;
  col += env * mix(F0, vec3(1.0), fres) * (1.0-rough*0.72) * (0.38+uMetal*0.72+wetAmt*1.05) * ao;
  if(wetAmt>0.01){ // faixa do sol refletida no chão molhado (planar fake)
    vec3 rdir = reflect(-viewDir, n);
    float streak = pow(max(dot(rdir,uSunDir),0.0),90.0);
    col += uSunColor * streak * wetAmt * 0.55;
    col += vec3(1.0,0.55,0.22)*pow(max(dot(rdir,uSunDir),0.0),14.0)*wetAmt*0.12;
  }
  float snowGlint = smoothstep(0.90,0.99,noise(vWorld.xz*14.0+vec2(uTime*0.7,-uTime*0.5)));
  col += vec3(0.9,0.93,1.0) * snowAmt * (pow(max(dot(reflect(-uSunDir,n),viewDir),0.0),60.0)*0.8 + snowGlint*0.35*uDetail); // cristais de neve
  // rim cinematográfico (contorno contra o eclipse)
  col += vec3(0.62,0.55,0.95) * pow(1.0-max(dot(viewDir,n),0.0),3.0) * 0.34;
  col += uSunColor * pow(1.0-max(dot(viewDir,n),0.0),4.0) * max(dot(n,uSunDir)*0.5+0.5,0.0) * 0.18; // rim quente do eclipse
  // sol
  {
    vec3 l = uSunDir;
    float ndl = max(dot(n,l),0.0);
    vec3 hv = normalize(viewDir+l);
    float a = rough*rough;
    float ndh = max(dot(n,hv),0.0);
    float denom = ndh*ndh*(a*a-1.0)+1.0;
    float D = a*a/(3.14159*denom*denom);
    vec3 F = F0 + (1.0-F0)*pow(1.0-max(dot(hv,viewDir),0.0),5.0);
    float sh = shadowFactor(n,l);
    col += (kd/3.14159 + D*F*0.25) * uSunColor * ndl * sh * 1.85;
    // dispersão de luz (translucidez de folha/pele contra o sol)
    float back = pow(max(dot(viewDir,-l),0.0),3.0);
    float sssAmt = (uTex==5 || uTex==7) ? 1.45 : (uTex==14 ? 0.95 : 0.5);
    float wrap = clamp((dot(n,l)+0.55)/1.55, 0.0, 1.0);
    col += base * uSunColor * (back*sssAmt + wrap*0.16) * sh;
  }
  // luzes pontuais (tochas, brasa, magia)
  for(int i=0;i<6;i++){
    if(uDetail < 0.5 && i > 1) break;
    vec3 lp = uPoints[i].xyz;
    float radius = uPoints[i].w;
    if(radius <= 0.01) continue;
    vec3 toL = lp - vWorld;
    float d = length(toL);
    if(d > radius) continue;
    vec3 l = toL/max(d,0.001);
    float att = pow(clamp(1.0-d/radius,0.0,1.0), 1.6);
    float ndl = clamp((dot(n,l)+0.35)/1.35, 0.0, 1.0); // wrap: tocha abraça a forma
    vec3 hv = normalize(viewDir+l);
    float spec = pow(max(dot(n,hv),0.0), mix(90.0,8.0,rough)) * (0.25+uMetal+wetAmt*1.6);
    col += (kd/3.14159*3.0 + spec*F0*2.4) * uPointCol[i] * ndl * att * 1.3;
  }
  col += uEmissive;
  if(uTex==13){
    float crack = fbm(wuv*0.9);
    col += vec3(1.0,0.30,0.04) * smoothstep(0.58,0.85,crack) * (1.1+0.35*sin(uTime*2.2+wuv.x));
  }
  col = mix(col, vec3(1.0,0.92,0.85), uFlash*0.75);
  // névoa volumétrica: exponencial + camada baixa (altura) + dispersão ao sol
  float fogF = 1.0-exp(-uFogDensity*uFogDensity*dist*dist);
  float heightFog = exp(-max(vWorld.y,0.0)*0.16) * (1.0-exp(-dist*0.011)) * 0.18;
  vec3 fogCol = uFogColor + uSunColor * pow(max(dot(-viewDir,uSunDir),0.0),6.0)*0.38;
  col = mix(col, fogCol, clamp(fogF+heightFog,0.0,0.92));
  // grade de cor fílmica (ACES) + vibrance — sem granulado/ofuscado
  float lum = dot(col, vec3(0.299,0.587,0.114));
  col = mix(vec3(lum), col, 1.12);
  col *= 0.82;
  col = clamp((col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14), 0.0, 1.0);
  col = pow(col, vec3(0.4545));
  outColor = vec4(col, uAlpha);
}`;

const DEPTH_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uModel, uLightVP;
void main(){ gl_Position = uLightVP * uModel * vec4(aPos,1.0); }`;
const DEPTH_FRAG = `#version 300 es
precision highp float;
out vec4 o;
void main(){ o = vec4(gl_FragCoord.z,0.0,0.0,1.0); }`;


// ---------- malha skinada texturizada (GLB do Kael / Cavaleiro) ----------
const SKIN_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
layout(location=4) in vec4 aBones;
layout(location=5) in vec4 aWeights;
uniform mat4 uModel, uView, uProj, uLightVP;
uniform mat4 uBones[20];
out vec3 vWorld, vNorm;
out vec2 vUv;
out vec4 vLightPos;
void main(){
  mat4 skin = aWeights.x*uBones[int(aBones.x+0.5)]
            + aWeights.y*uBones[int(aBones.y+0.5)]
            + aWeights.z*uBones[int(aBones.z+0.5)]
            + aWeights.w*uBones[int(aBones.w+0.5)];
  vec4 w = uModel * skin * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNorm = normalize(mat3(uModel) * mat3(skin) * aNorm);
  vUv = aUv;
  vLightPos = uLightVP * w;
  gl_Position = uProj * uView * w;
}`;
const SKIN_FRAG = `#version 300 es
precision highp float;
in vec3 vWorld, vNorm;
in vec2 vUv;
in vec4 vLightPos;
uniform sampler2D uAlbedo;
uniform sampler2D uShadow;
uniform vec3 uCam, uSunDir, uSunColor, uSkyCol, uGroundCol, uFogColor;
uniform float uFogDensity, uShadowOn, uFlash, uTime, uDetail;
uniform vec4 uPoints[6];
uniform vec3 uPointCol[6];
out vec4 outColor;
float shadowFactor(vec3 n, vec3 l){
  if(uShadowOn < 0.5) return 1.0;
  vec3 p = vLightPos.xyz / vLightPos.w;
  p = p*0.5+0.5;
  if(p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;
  float bias = max(0.0016*(1.0-dot(n,l)), 0.0004);
  float s = 0.0;
  vec2 texel = 1.0/vec2(textureSize(uShadow,0));
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){
    float d = texture(uShadow, p.xy + vec2(float(x),float(y))*texel*2.6).r;
    s += (p.z - bias > d) ? 0.0 : 1.0;
  }
  return 0.16+0.84*(s/9.0);
}
void main(){
  vec3 albedo = pow(texture(uAlbedo, vUv).rgb, vec3(2.2));
  vec3 n = normalize(vNorm);
  if(!gl_FrontFacing) n = -n;
  vec3 v = normalize(uCam - vWorld);
  vec3 l = normalize(uSunDir);
  float ndl = max(dot(n,l), 0.0);
  float sh = shadowFactor(n,l);
  vec3 hemi = mix(uGroundCol, uSkyCol, n.y*0.5+0.5) * 1.55;
  if(uDetail < 0.5){
    // renderizador software / qualidade leve: luz simples, sem sombra nem pontos
    vec3 cheap = albedo * (hemi + uSunColor * ndl * 1.2);
    cheap += vec3(0.85,0.16,0.10) * uFlash;
    float d0 = length(uCam-vWorld);
    float f0 = 1.0-exp(-uFogDensity*uFogDensity*d0*d0);
    cheap = mix(cheap, uFogColor, clamp(f0,0.0,1.0));
    cheap = clamp((cheap*(2.51*cheap+0.03))/(cheap*(2.43*cheap+0.59)+0.14), 0.0, 1.0);
    outColor = vec4(pow(cheap, vec3(0.4545)), 1.0);
    return;
  }
  vec3 col = albedo * (hemi + uSunColor * ndl * sh * 1.35);
  // brilho metálico do aço + rim frio do eclipse
  vec3 h = normalize(l+v);
  col += uSunColor * pow(max(dot(n,h),0.0), 42.0) * 0.38 * sh;
  float rim = pow(1.0-max(dot(n,v),0.0), 3.0);
  col += vec3(0.36,0.30,0.62) * rim * 0.30;
  for(int i=0;i<6;i++){
    vec3 d = uPoints[i].xyz - vWorld;
    float dist = length(d);
    float att = clamp(1.0-dist/max(uPoints[i].w,0.001), 0.0, 1.0);
    col += albedo * uPointCol[i] * max(dot(n,d/max(dist,0.001)),0.0) * att*att * 2.4;
  }
  col += vec3(0.85,0.16,0.10) * uFlash;
  float dist = length(uCam-vWorld);
  float fogF = 1.0-exp(-uFogDensity*uFogDensity*dist*dist);
  col = mix(col, uFogColor, clamp(fogF,0.0,1.0));
  col = clamp((col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14), 0.0, 1.0);
  col = pow(col, vec3(0.4545));
  outColor = vec4(col, 1.0);
}`;
const SKIN_DEPTH_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=4) in vec4 aBones;
layout(location=5) in vec4 aWeights;
uniform mat4 uModel, uLightVP;
uniform mat4 uBones[20];
void main(){
  mat4 skin = aWeights.x*uBones[int(aBones.x+0.5)]
            + aWeights.y*uBones[int(aBones.y+0.5)]
            + aWeights.z*uBones[int(aBones.z+0.5)]
            + aWeights.w*uBones[int(aBones.w+0.5)];
  gl_Position = uLightVP * uModel * skin * vec4(aPos,1.0);
}`;

const SKY_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uView, uProj;
out vec3 vDir;
void main(){
  vDir = aPos;
  vec4 p = uProj * mat4(mat3(uView)) * vec4(aPos,1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = `#version 300 es
precision highp float;
in vec3 vDir;
uniform vec3 uSunDir;
uniform float uTime;
out vec4 outColor;
// hash sem seno (David Hoskins, MIT — via gokayfem/glsl-studies):
// preciso e rápido no mobile, sem banding nas texturas procedurais
float hash(vec2 p){
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
}
float fbm(vec2 p){ float v=0.0,a=0.55; for(int i=0;i<3;i++){ v+=a*noise(p); p=p*2.03+13.7; a*=0.5;} return v; }
void main(){
  vec3 d = normalize(vDir);
  float h = clamp(d.y, -0.08, 1.0);
  vec3 zen = vec3(0.07,0.055,0.14);
  vec3 mid = vec3(0.16,0.10,0.24);
  vec3 hor = vec3(0.86,0.38,0.14);
  vec3 c = mix(hor, mid, smoothstep(-0.02,0.30,h));
  c = mix(c, zen, smoothstep(0.24,0.78,h));
  float az = pow(max(dot(normalize(vec3(d.x,0.0,d.z)), normalize(vec3(uSunDir.x,0.0,uSunDir.z))),0.0),3.0);
  c += vec3(0.68,0.27,0.06)*az*(1.0-smoothstep(0.0,0.5,h));
  // nuvens do eclipse
  vec2 cuv = d.xz/(abs(d.y)+0.28);
  float cl = noise(cuv*1.6 + vec2(uTime*0.006,0.0))*0.55 + noise(cuv*3.4+7.0)*0.30 + noise(cuv*7.5-uTime*0.004)*0.15;
  float cloudAmt = smoothstep(0.46,0.80,cl) * smoothstep(0.0,0.22,h) * 0.82;
  float cloudRim = smoothstep(0.46,0.56,cl)*(1.0-smoothstep(0.56,0.80,cl));
  vec3 cloudCol = mix(vec3(0.13,0.10,0.18), vec3(0.95,0.45,0.22), az*0.8);
  c = mix(c, cloudCol, cloudAmt);
  c += vec3(1.0,0.50,0.20)*cloudRim*az*0.55*smoothstep(0.0,0.35,h);
  c = mix(c, vec3(0.72,0.34,0.16), (1.0-smoothstep(0.0,0.14,h))*0.35); // bruma do horizonte
  // eclipse: disco negro + coroa
  float sd = dot(d, uSunDir);
  float disc = smoothstep(0.9918,0.9932,sd);
  float ang = atan(d.y-uSunDir.y, length(d.xz-uSunDir.xz)+0.001);
  float rays = 0.65+0.35*sin(ang*14.0+noise(vec2(ang*3.0,sd*8.0))*4.0);
  float corona = (pow(max(sd,0.0), 240.0)*1.9 + pow(max(sd,0.0),36.0)*0.5)*rays;
  c += vec3(1.0,0.52,0.22)*corona;
  c += vec3(0.55,0.30,0.75)*pow(max(sd,0.0),90.0)*0.35; // halo violeta do eclipse
  c = mix(c, vec3(0.012,0.010,0.028), disc);
  c += vec3(0.79,0.65,1.0)*smoothstep(0.9932,0.9942,sd)*(1.0-smoothstep(0.9942,0.9960,sd))*2.2;
  c += vec3(1.0,0.85,0.65)*smoothstep(0.9932,0.9938,sd)*(1.0-smoothstep(0.9938,0.9948,sd))*1.6;
  // estrelas no zênite
  vec2 sp = vec2(atan(d.z,d.x)*14.0, d.y*34.0);
  float star = step(0.986, hash(floor(sp))) * smoothstep(0.22,0.75,h);
  c += vec3(0.9,0.92,1.0)*star*0.5;
  c = clamp((c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14),0.0,1.0);
  outColor = vec4(pow(c, vec3(0.4545)),1.0);
}`;

const POINT_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aCol; // rgb + tamanho
uniform mat4 uView, uProj;
uniform float uScale;
out vec4 vCol;
void main(){
  vec4 mv = uView * vec4(aPos,1.0);
  gl_Position = uProj * mv;
  gl_PointSize = clamp(aCol.w * uScale / max(-mv.z,0.1), 1.0, 38.0);
  vCol = aCol;
}`;
const POINT_FRAG = `#version 300 es
precision highp float;
in vec4 vCol;
uniform float uAlpha;
out vec4 outColor;
void main(){
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p)*2.0;
  float a = smoothstep(1.0,0.0,d);
  a *= a;
  outColor = vec4(vCol.rgb, a*uAlpha);
}`;

const TEX_VERT = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
uniform mat4 uModel, uView, uProj;
out vec2 vUv;
out vec3 vWorld;
void main(){
  vec4 w = uModel*vec4(aPos,1.0);
  vWorld = w.xyz; vUv = aUv;
  gl_Position = uProj*uView*w;
}`;
const TEX_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
in vec3 vWorld;
uniform sampler2D uTex;
uniform vec3 uCam, uFogColor;
uniform float uFogDensity, uAlpha;
out vec4 outColor;
void main(){
  vec4 c = texture(uTex, vUv);
  float dist = length(uCam-vWorld);
  float fogF = 1.0-exp(-uFogDensity*uFogDensity*dist*dist);
  c.rgb = mix(c.rgb, uFogColor, clamp(fogF,0.0,1.0));
  outColor = vec4(c.rgb, c.a*uAlpha);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("shader");
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) ?? "shader compile");
  }
  return sh;
}
function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram();
  if (!p) throw new Error("program");
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) ?? "link");
  }
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  return {
    p,
    u(name: string) {
      if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(p, name));
      return uniforms.get(name) ?? null;
    },
  };
}
type Prog = ReturnType<typeof program>;

export interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
  material: Material;
}

export interface DrawItem {
  mesh: Mesh; model: Mat4; flash?: number; noShadow?: boolean;
  /** malha GLB skinada: matrizes dos ossos (20×16) + textura albedo */
  skin?: { bones: Float32Array; tex: WebGLTexture };
  /** textura amostrada (PNG do zip) + relevo, com escala de UV em metros */
  map?: { tex: WebGLTexture; bump: WebGLTexture; scale: number; bumpAmt: number };
}

export class Renderer {
  gl: WebGL2RenderingContext;
  private prog: Prog;
  private depthProg: Prog;
  private skyProg: Prog;
  private pointProg: Prog;
  private texProg: Prog;
  private skinProg: Prog;
  private skinDepthProg: Prog;
  private skyVao: WebGLVertexArrayObject;
  private shadowTex: WebGLTexture;
  private shadowFbo: WebGLFramebuffer;
  shadowSize = 2048;
  shadowsOn = true;
  sunDir: Vec3 = [-0.48, 0.34, -0.78];
  sunColor: Vec3 = [0.95, 0.48, 0.24];
  skyCol: Vec3 = [0.15, 0.17, 0.29];
  groundCol: Vec3 = [0.07, 0.055, 0.045];
  fogColor: Vec3 = [0.165, 0.13, 0.22];
  fogDensity = 0.0032;
  pointLights: { pos: Vec3; color: Vec3; radius: number }[] = [];
  detail = 1;
  isSoftware = false;
  private pointVao: WebGLVertexArrayObject;
  private pointBuf: WebGLBuffer;
  private pointColBuf: WebGLBuffer;
  width = 1; height = 1;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      antialias: true, alpha: false, powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 indisponível neste aparelho");
    this.gl = gl;
    try {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
      this.isSoftware = /swiftshader|llvmpipe|software|angle \(google/i.test(name);
    } catch { this.isSoftware = false; }
    const l = Math.hypot(...this.sunDir);
    this.sunDir = [this.sunDir[0] / l, this.sunDir[1] / l, this.sunDir[2] / l];
    this.prog = program(gl, VERT, FRAG);
    this.depthProg = program(gl, DEPTH_VERT, DEPTH_FRAG);
    this.skyProg = program(gl, SKY_VERT, SKY_FRAG);
    this.pointProg = program(gl, POINT_VERT, POINT_FRAG);
    this.texProg = program(gl, TEX_VERT, TEX_FRAG);
    this.skinProg = program(gl, SKIN_VERT, SKIN_FRAG);
    this.skinDepthProg = program(gl, SKIN_DEPTH_VERT, DEPTH_FRAG);
    // céu: esfera invertida
    const skyGeo = new Geo();
    skyGeo.sphere(1, 24, 14, matIdentity());
    this.skyVao = this.uploadGeo(skyGeo).vao;
    // shadow map
    this.shadowTex = gl.createTexture() as WebGLTexture;
    this.shadowFbo = gl.createFramebuffer() as WebGLFramebuffer;
    this.allocShadow(this.shadowSize);
    // partículas dinâmicas
    this.pointVao = gl.createVertexArray() as WebGLVertexArrayObject;
    this.pointBuf = gl.createBuffer() as WebGLBuffer;
    this.pointColBuf = gl.createBuffer() as WebGLBuffer;
    gl.bindVertexArray(this.pointVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pointBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pointColBuf);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  }

  private allocShadow(size: number) {
    const gl = this.gl;
    this.shadowSize = size;
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadowTex, 0);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, size, size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  setShadowSize(size: number) {
    if (size !== this.shadowSize) this.allocShadow(size);
  }

  resize(pixelRatio: number) {
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * pixelRatio));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * pixelRatio));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.width = w; this.height = h;
  }

  uploadGeo(geo: Geo): { vao: WebGLVertexArrayObject; count: number } {
    const gl = this.gl;
    const vao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(vao);
    const buf = (loc: number, data: number[], size: number) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    buf(0, geo.pos, 3);
    buf(1, geo.norm, 3);
    buf(2, geo.uv, 2);
    buf(3, geo.tint, 3);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: geo.idx.length };
  }
  /** sobe malha crua do pack GLB (pos/norm/uv/tint/índices já em Float32) */
  uploadRaw(data: {
    pos: Float32Array; norm: Float32Array; uv: Float32Array;
    tint: Float32Array; idx: Uint32Array;
  }): { vao: WebGLVertexArrayObject; count: number } {
    const gl = this.gl;
    const vao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(vao);
    const buf = (loc: number, arr: Float32Array, size: number) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    buf(0, data.pos, 3);
    buf(1, data.norm, 3);
    buf(2, data.uv, 2);
    buf(3, data.tint, 3);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: data.idx.length };
  }
  uploadBatch(batcher: Batcher): Mesh[] {
    return batcher.entries().map((e) => {
      const { vao, count } = this.uploadGeo(e.geo);
      return { vao, count, material: e.material };
    });
  }
  makeTexture(canvas: HTMLCanvasElement): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /** sobe malha GLB pré-skinada (pos/norm/uv/ossos/pesos/índices) */
  uploadSkinned(data: {
    pos: Float32Array; norm: Float32Array; uv: Float32Array;
    bones: Float32Array; weights: Float32Array; idx: Uint32Array;
  }): { vao: WebGLVertexArrayObject; count: number } {
    const gl = this.gl;
    const vao = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(vao);
    const buf = (loc: number, arr: Float32Array, size: number) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    buf(0, data.pos, 3);
    buf(1, data.norm, 3);
    buf(2, data.uv, 2);
    buf(4, data.bones, 4);
    buf(5, data.weights, 4);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, count: data.idx.length };
  }
  makeTextureImage(img: HTMLImageElement): WebGLTexture {
    const gl = this.gl;
    const tex = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // UV do glTF nasce no topo-esquerda: sem flip, (0,0) é a 1ª linha da imagem
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (aniso) {
      const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
      gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return tex;
  }

  private lightVP(rawCenter: Vec3): Mat4 {
    const snap = 124 / this.shadowSize * 2;
    const center: Vec3 = [
      Math.round(rawCenter[0] / snap) * snap, 0,
      Math.round(rawCenter[2] / snap) * snap,
    ];
    const eye: Vec3 = [
      center[0] + this.sunDir[0] * 90,
      center[1] + this.sunDir[1] * 90,
      center[2] + this.sunDir[2] * 90,
    ];
    const view = matLookAt(eye, center);
    const extent = 62;
    const proj = matOrtho(-extent, extent, -extent, extent, 10, 200);
    return matMul(proj, view);
  }

  render(opts: {
    camPos: Vec3;
    view: Mat4;
    proj: Mat4;
    time: number;
    opaque: DrawItem[];
    transparent: DrawItem[];
    textured: { mesh: Mesh; model: Mat4; tex: WebGLTexture; alpha: number }[];
    particles: { pos: Float32Array; col: Float32Array; count: number; alpha: number };
    focus: Vec3;
  }) {
    const gl = this.gl;
    const lvp = this.lightVP(opts.focus);
    // ---- passe de sombra ----
    if (this.shadowsOn) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.depthProg.p);
      gl.uniformMatrix4fv(this.depthProg.u("uLightVP"), false, lvp);
      gl.cullFace(gl.FRONT);
      for (const item of opts.opaque) {
        if (item.noShadow || item.mesh.material.cutout || item.mesh.material.alpha < 1) continue;
        if (item.skin) {
          if (this.isSoftware) continue; // sombra do GLB só em GPU real
          gl.useProgram(this.skinDepthProg.p);
          gl.uniformMatrix4fv(this.skinDepthProg.u("uLightVP"), false, lvp);
          gl.uniformMatrix4fv(this.skinDepthProg.u("uModel"), false, item.model);
          gl.uniformMatrix4fv(this.skinDepthProg.u("uBones[0]"), false, item.skin.bones);
          gl.bindVertexArray(item.mesh.vao);
          gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0);
          gl.useProgram(this.depthProg.p);
          gl.uniformMatrix4fv(this.depthProg.u("uLightVP"), false, lvp);
          continue;
        }
        gl.uniformMatrix4fv(this.depthProg.u("uModel"), false, item.model);
        gl.bindVertexArray(item.mesh.vao);
        gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0);
      }
      gl.cullFace(gl.BACK);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    // ---- passe principal ----
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // céu
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.skyProg.p);
    gl.uniformMatrix4fv(this.skyProg.u("uView"), false, opts.view);
    gl.uniformMatrix4fv(this.skyProg.u("uProj"), false, opts.proj);
    gl.uniform3fv(this.skyProg.u("uSunDir"), this.sunDir);
    gl.uniform1f(this.skyProg.u("uTime"), opts.time);
    gl.bindVertexArray(this.skyVao);
    gl.drawElements(gl.TRIANGLES, 24 * 14 * 6, gl.UNSIGNED_INT, 0);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);

    const drawMesh = (item: DrawItem) => {
      const m = item.mesh.material;
      gl.uniformMatrix4fv(this.prog.u("uModel"), false, item.model);
      gl.uniform3fv(this.prog.u("uColor"), m.color);
      gl.uniform3fv(this.prog.u("uEmissive"), m.emissive);
      gl.uniform1f(this.prog.u("uRough"), m.rough);
      gl.uniform1f(this.prog.u("uMetal"), m.metal);
      gl.uniform1f(this.prog.u("uAlpha"), m.alpha);
      gl.uniform1i(this.prog.u("uTex"), m.tex);
      gl.uniform1f(this.prog.u("uCutout"), m.cutout ? 1 : 0);
      gl.uniform1f(this.prog.u("uFlash"), item.flash ?? 0);
      if (item.map) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, item.map.tex);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, item.map.bump);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1i(this.prog.u("uMap"), 1);
        gl.uniform1i(this.prog.u("uBump"), 2);
        gl.uniform1f(this.prog.u("uUseMap"), 1);
        gl.uniform1f(this.prog.u("uMapScale"), item.map.scale);
        gl.uniform1f(this.prog.u("uBumpAmt"), item.map.bumpAmt);
      } else {
        gl.uniform1f(this.prog.u("uUseMap"), 0);
      }
      gl.bindVertexArray(item.mesh.vao);
      gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0);
    };
    gl.useProgram(this.prog.p);
    gl.uniformMatrix4fv(this.prog.u("uView"), false, opts.view);
    gl.uniformMatrix4fv(this.prog.u("uProj"), false, opts.proj);
    gl.uniformMatrix4fv(this.prog.u("uLightVP"), false, lvp);
    gl.uniform3fv(this.prog.u("uCam"), opts.camPos);
    gl.uniform3fv(this.prog.u("uSunDir"), this.sunDir);
    gl.uniform3fv(this.prog.u("uSunColor"), this.sunColor);
    gl.uniform3fv(this.prog.u("uSkyCol"), this.skyCol);
    gl.uniform3fv(this.prog.u("uGroundCol"), this.groundCol);
    gl.uniform3fv(this.prog.u("uFogColor"), this.fogColor);
    gl.uniform1f(this.prog.u("uFogDensity"), this.fogDensity);
    gl.uniform1f(this.prog.u("uTime"), opts.time);
    gl.uniform1f(this.prog.u("uShadowOn"), this.shadowsOn ? 1 : 0);
    gl.uniform1f(this.prog.u("uDetail"), this.detail);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(this.prog.u("uShadow"), 0);
    const pts = new Float32Array(6 * 4);
    const cols = new Float32Array(6 * 3);
    this.pointLights.slice(0, 6).forEach((pl, i) => {
      pts.set([pl.pos[0], pl.pos[1], pl.pos[2], pl.radius], i * 4);
      cols.set(pl.color, i * 3);
    });
    gl.uniform4fv(this.prog.u("uPoints[0]"), pts);
    gl.uniform3fv(this.prog.u("uPointCol[0]"), cols);
    for (const item of opts.opaque) if (!item.skin) drawMesh(item);
    // personagens GLB skinados (Kael / Cavaleiro) com a luz do eclipse
    const skinned = opts.opaque.filter((i) => i.skin);
    if (skinned.length) {
      gl.disable(gl.CULL_FACE); // capa/escudo finos dos dois lados
      gl.useProgram(this.skinProg.p);
      gl.uniformMatrix4fv(this.skinProg.u("uView"), false, opts.view);
      gl.uniformMatrix4fv(this.skinProg.u("uProj"), false, opts.proj);
      gl.uniformMatrix4fv(this.skinProg.u("uLightVP"), false, lvp);
      gl.uniform3fv(this.skinProg.u("uCam"), opts.camPos);
      gl.uniform3fv(this.skinProg.u("uSunDir"), this.sunDir);
      gl.uniform3fv(this.skinProg.u("uSunColor"), this.sunColor);
      gl.uniform3fv(this.skinProg.u("uSkyCol"), this.skyCol);
      gl.uniform3fv(this.skinProg.u("uGroundCol"), this.groundCol);
      gl.uniform3fv(this.skinProg.u("uFogColor"), this.fogColor);
      gl.uniform1f(this.skinProg.u("uFogDensity"), this.fogDensity);
      gl.uniform1f(this.skinProg.u("uShadowOn"), this.shadowsOn ? 1 : 0);
      gl.uniform1f(this.skinProg.u("uTime"), opts.time);
      gl.uniform1f(this.skinProg.u("uDetail"), this.detail);
      gl.uniform4fv(this.skinProg.u("uPoints[0]"), pts);
      gl.uniform3fv(this.skinProg.u("uPointCol[0]"), cols);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.uniform1i(this.skinProg.u("uShadow"), 0);
      gl.uniform1i(this.skinProg.u("uAlbedo"), 1);
      for (const item of skinned) {
        if (!item.skin) continue;
        gl.uniformMatrix4fv(this.skinProg.u("uModel"), false, item.model);
        gl.uniformMatrix4fv(this.skinProg.u("uBones[0]"), false, item.skin.bones);
        gl.uniform1f(this.skinProg.u("uFlash"), item.flash ?? 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, item.skin.tex);
        gl.bindVertexArray(item.mesh.vao);
        gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.CULL_FACE);
    }

    // placas com texto (canvas)
    if (opts.textured.length) {
      gl.useProgram(this.texProg.p);
      gl.uniformMatrix4fv(this.texProg.u("uView"), false, opts.view);
      gl.uniformMatrix4fv(this.texProg.u("uProj"), false, opts.proj);
      gl.uniform3fv(this.texProg.u("uCam"), opts.camPos);
      gl.uniform3fv(this.texProg.u("uFogColor"), this.fogColor);
      gl.uniform1f(this.texProg.u("uFogDensity"), this.fogDensity);
      gl.activeTexture(gl.TEXTURE0);
      for (const t of opts.textured) {
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.uniform1i(this.texProg.u("uTex"), 0);
        gl.uniform1f(this.texProg.u("uAlpha"), t.alpha);
        gl.uniformMatrix4fv(this.texProg.u("uModel"), false, t.model);
        gl.bindVertexArray(t.mesh.vao);
        gl.drawElements(gl.TRIANGLES, t.mesh.count, gl.UNSIGNED_INT, 0);
      }
    }
    // transparentes (água, shafts, telegraphs, fantasmas)
    if (opts.transparent.length) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.prog.p);
      for (const item of opts.transparent) drawMesh(item);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    // partículas aditivas suaves
    if (opts.particles.count > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(this.pointProg.p);
      gl.uniformMatrix4fv(this.pointProg.u("uView"), false, opts.view);
      gl.uniformMatrix4fv(this.pointProg.u("uProj"), false, opts.proj);
      gl.uniform1f(this.pointProg.u("uScale"), this.height * 0.045);
      gl.uniform1f(this.pointProg.u("uAlpha"), opts.particles.alpha);
      gl.bindVertexArray(this.pointVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pointBuf);
      gl.bufferData(gl.ARRAY_BUFFER, opts.particles.pos, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.pointColBuf);
      gl.bufferData(gl.ARRAY_BUFFER, opts.particles.col, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.POINTS, 0, opts.particles.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
}
