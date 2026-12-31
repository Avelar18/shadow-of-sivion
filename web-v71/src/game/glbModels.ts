// Pacote Blender do Luiz (sivion_blender_assets, 2026-12-31) substituindo
// TODOS os GLBs anteriores (Broken Vow/knight-breastplate saíram):
// - Kael: the_cartoon_knight.glb (rig de 71 ossos, PBR, 11k triângulos).
//   Braços abaixados da pose de repouso, espelhado (espada na mão direita
//   do jogo), ossos colapsados nos 17 do rig.ts, atlas difuso corpo+espada
//   (kael.jpg). A animação do arquivo é só a pose (0s): quem anima é o rig.
// - Demais 17 GLBs (NPCs, mobs, mini-boss, boss, cenário) em sivion_pack.bin:
//   hierarquia assada, virados p/ +Z, cor do material corrigida p/ sRGB e
//   UV de projeção p/ as texturas PNG do zip (cobble/pedra/ardósia).
// Formatos próprios compactos (.bin): ver conversor na entrega v71.
import { compose, mat, matIdentity, matMul, TEX, type Mat4, type Mesh, type Renderer, type Vec3 } from "./gl";
import { fkMatrices, type BoneName, type RigPose } from "./rig";

export interface GlbModel {
  mesh: Mesh;
  tex: WebGLTexture;
  rests: Partial<Record<BoneName, Vec3>>;
  capeRest: Vec3;
  flailRest: Vec3 | null;
  tris: number;
}

/** ordem dos ossos no .bin (índice -> osso do rig; 17=capa, 18=mangual) */
const BONE_ORDER: (BoneName | "cape" | "flail")[] = [
  "hips", "spine", "chest", "neck", "head",
  "upperArmL", "forearmL", "handL",
  "upperArmR", "forearmR", "handR",
  "thighL", "shinL", "footL",
  "thighR", "shinR", "footR",
  "cape", "flail",
];

export const KAEL_RESTS: Partial<Record<BoneName, Vec3>> = {
  hips: [0, 0.493, -0.102], spine: [0, 0.764, -0.069], chest: [0, 0.903, -0.067],
  neck: [0, 1.131, -0.073], head: [0, 1.256, -0.071],
  shoulderL: [-0.274, 1.069, -0.1], upperArmL: [-0.274, 1.069, -0.1],
  forearmL: [-0.302, 0.834, -0.139], handL: [-0.35, 0.581, 0.001],
  shoulderR: [0.274, 1.069, -0.1], upperArmR: [0.274, 1.069, -0.1],
  forearmR: [0.302, 0.834, -0.139], handR: [0.35, 0.581, 0.001],
  thighL: [-0.154, 0.534, -0.073], shinL: [-0.154, 0.327, -0.018], footL: [-0.154, 0.1, -0.063],
  thighR: [0.154, 0.534, -0.073], shinR: [0.154, 0.327, -0.018], footR: [0.154, 0.1, -0.063],
  cape: [0, 1.05, -0.24],
};


async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`textura ${url}`));
    img.src = url;
  });
}

export async function loadGlbModel(
  r: Renderer, binUrl: string, jpgUrl: string,
  rests: Partial<Record<BoneName, Vec3>>, hasFlail: boolean,
): Promise<GlbModel> {
  const [buf, img] = await Promise.all([
    fetch(binUrl).then((res) => {
      if (!res.ok) throw new Error(`modelo ${res.status}`);
      return res.arrayBuffer();
    }),
    loadImage(jpgUrl),
  ]);
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== "KGLB") throw new Error("modelo inválido");
  const nv = dv.getUint32(8, true);
  const ni = dv.getUint32(12, true);
  // fatias copiadas: offsets ímpares quebrariam as views tipadas
  let off = 16;
  const pos16 = new Int16Array(buf.slice(off, off + nv * 6)); off += nv * 6;
  const norm8 = new Int8Array(buf.slice(off, off + nv * 3)); off += nv * 3;
  const uv16 = new Uint16Array(buf.slice(off, off + nv * 4)); off += nv * 4;
  const bone8 = new Uint8Array(buf.slice(off, off + nv * 4)); off += nv * 4;
  const weight8 = new Uint8Array(buf.slice(off, off + nv * 4)); off += nv * 4;
  const idx = new Uint32Array(buf.slice(off, off + ni * 4));
  const pos = new Float32Array(nv * 3);
  const norm = new Float32Array(nv * 3);
  const uv = new Float32Array(nv * 2);
  const bones = new Float32Array(nv * 4);
  const weights = new Float32Array(nv * 4);
  for (let i = 0; i < nv * 3; i++) {
    pos[i] = (pos16[i] ?? 0) / 1000;
    norm[i] = (norm8[i] ?? 0) / 127;
  }
  for (let i = 0; i < nv * 2; i++) uv[i] = (uv16[i] ?? 0) / 65535;
  for (let i = 0; i < nv * 4; i++) {
    bones[i] = bone8[i] ?? 0;
    weights[i] = (weight8[i] ?? 0) / 255;
  }
  const up = r.uploadSkinned({ pos, norm, uv, bones, weights, idx });
  return {
    mesh: { vao: up.vao, count: up.count, material: mat([1, 1, 1], 0.6, 0.4) },
    tex: r.makeTextureImage(img),
    rests,
    capeRest: rests.cape ?? [0, 1.52, -0.2],
    flailRest: hasFlail ? (rests.handR ?? [0.37, 0.86, 0]) : null,
    tris: ni / 3,
  };
}

/**
 * Matrizes de skinning (20 ossos) a partir da pose do rig: FK com os pivôs
 * do modelo GLB, capa amortecida (não vira lança na corrida) e mangual com
 * atraso de gravidade (contra-rotação parcial do braço).
 */
export function glbBoneMatrices(model: GlbModel, pose: RigPose): Float32Array {
  const p: RigPose = { ...pose, cape: { ...pose.cape } };
  const lean = pose.hips.rx + pose.spine.rx + pose.chest.rx;
  p.cape.rx = 0.04 + (pose.cape.rx - 0.06) * 0.30 - lean * 0.32;
  p.cape.rz = pose.cape.rz * 0.5;
  const fk = fkMatrices(p, 1, 1, model.rests);
  const out = new Float32Array(20 * 16);
  const identity = matIdentity();
  for (let i = 0; i < 20; i++) out.set(identity, i * 16);
  BONE_ORDER.forEach((name, i) => {
    let m: Mat4 | undefined;
    if (name === "flail") {
      if (!model.flailRest) return;
      const hand = fk.get("handR");
      if (!hand) return;
      const counter = -(pose.upperArmR.rx + pose.forearmR.rx) * 0.62;
      m = matMul(hand, compose(0, 0, 0, 0, counter, 0));
      const rest = model.flailRest;
      out.set(matMul(m, compose(-rest[0], -rest[1], -rest[2])), i * 16);
      return;
    }
    m = fk.get(name);
    if (!m) return;
    const rest = name === "cape" ? model.capeRest : model.rests[name];
    if (!rest) return;
    out.set(matMul(m, compose(-rest[0], -rest[1], -rest[2])), i * 16);
  });
  return out;
}

// ---------- pack estático do zip (NPCs/mobs/boss/cenário) ----------
export interface StaticGroup { mesh: Mesh; mapId: number }
export interface StaticModel { groups: StaticGroup[]; height: number }

/** mapId: 0 sem mapa · 1 cobble · 2 pedra · 3 ardósia (texturas PNG do zip) */
export async function loadStaticPack(r: Renderer, url: string): Promise<Map<string, StaticModel>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`pack ${res.status}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== "SIVP") throw new Error("pack inválido");
  let off = 8;
  const modelCount = dv.getUint32(off, true); off += 4;
  const models = new Map<string, StaticModel>();
  for (let mi = 0; mi < modelCount; mi++) {
    const nameLen = dv.getUint8(off); off += 1;
    const name = new TextDecoder().decode(new Uint8Array(buf, off, nameLen)); off += nameLen;
    const height = dv.getFloat32(off, true); off += 4;
    const scale = dv.getFloat32(off, true); off += 4;
    const groupCount = dv.getUint32(off, true); off += 4;
    const groups: StaticGroup[] = [];
    for (let gi = 0; gi < groupCount; gi++) {
      const color: Vec3 = [dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true)]; off += 12;
      const emissive: Vec3 = [dv.getFloat32(off, true), dv.getFloat32(off + 4, true), dv.getFloat32(off + 8, true)]; off += 12;
      const rough = dv.getFloat32(off, true); off += 4;
      const metal = dv.getFloat32(off, true); off += 4;
      const tex = dv.getUint8(off); off += 1;
      const mapId = dv.getUint8(off); off += 1;
      const nv = dv.getUint32(off, true); off += 4;
      const ni = dv.getUint32(off, true); off += 4;
      const pos16 = new Int16Array(buf.slice(off, off + nv * 6)); off += nv * 6;
      const norm8 = new Int8Array(buf.slice(off, off + nv * 3)); off += nv * 3;
      const uvF = new Float32Array(buf.slice(off, off + nv * 8)); off += nv * 8;
      const idx = new Uint32Array(buf.slice(off, off + ni * 4)); off += ni * 4;
      const pos = new Float32Array(nv * 3);
      const norm = new Float32Array(nv * 3);
      const tint = new Float32Array(nv * 3).fill(1);
      for (let i = 0; i < nv * 3; i++) {
        pos[i] = (pos16[i] ?? 0) * scale;
        norm[i] = (norm8[i] ?? 0) / 127;
      }
      const up = r.uploadRaw({ pos, norm, uv: uvF, tint, idx });
      groups.push({
        mesh: { vao: up.vao, count: up.count, material: mat(color, rough, metal, tex || TEX.flat, emissive) },
        mapId,
      });
    }
    models.set(name, { groups, height });
  }
  return models;
}
