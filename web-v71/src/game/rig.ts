// Esqueleto humanoide do Kael (e de todo humanoide do jogo) + biblioteca de
// clips de animação, no padrão de rig que a Universal Animation Library
// (Quaternius, CC0 — https://store.godotengine.org/asset/quaternius/universal-animation-library/)
// exige para retarget: hierarquia hips→spine→chest→neck→head,
// shoulder→upperArm→forearm→hand, thigh→shin→foot. Implementação própria
// (nenhum asset externo baixado): FK por matrizes, clips keyframados por
// função e blend locomotor idle↔walk↔run com overlay de ação — o mesmo
// desenho de AnimationTree/BlendSpace do Godot, adaptado ao motor WebGL.
import { clamp, compose, lerp, matMul, type Mat4, type Vec3 } from "./gl";

export type BoneName =
  | "hips" | "spine" | "chest" | "neck" | "head"
  | "shoulderL" | "upperArmL" | "forearmL" | "handL"
  | "shoulderR" | "upperArmR" | "forearmR" | "handR"
  | "thighL" | "shinL" | "footL"
  | "thighR" | "shinR" | "footR"
  | "cape" | "wings";

interface BoneDef { parent: BoneName | null; rest: Vec3 }

/** Posições de repouso (T-pose relaxada) casadas com os pivôs de models.ts. */
export const SKELETON: Record<BoneName, BoneDef> = {
  hips:      { parent: null,        rest: [0, 0.95, 0] },
  spine:     { parent: "hips",      rest: [0, 1.25, 0] },
  chest:     { parent: "spine",     rest: [0, 1.55, 0] },
  neck:      { parent: "chest",     rest: [0, 1.75, 0] },
  head:      { parent: "neck",      rest: [0, 1.82, 0] },
  shoulderL: { parent: "chest",     rest: [-0.38, 1.68, 0] },
  upperArmL: { parent: "shoulderL", rest: [-0.38, 1.68, 0] },
  forearmL:  { parent: "upperArmL", rest: [-0.38, 1.26, 0] },
  handL:     { parent: "forearmL",  rest: [-0.38, 0.84, 0] },
  shoulderR: { parent: "chest",     rest: [0.38, 1.68, 0] },
  upperArmR: { parent: "shoulderR", rest: [0.38, 1.68, 0] },
  forearmR:  { parent: "upperArmR", rest: [0.38, 1.26, 0] },
  handR:     { parent: "forearmR",  rest: [0.38, 0.84, 0] },
  thighL:    { parent: "hips",      rest: [-0.16, 0.95, 0] },
  shinL:     { parent: "thighL",    rest: [-0.16, 0.45, 0] },
  footL:     { parent: "shinL",     rest: [-0.16, 0.05, 0.06] },
  thighR:    { parent: "hips",      rest: [0.16, 0.95, 0] },
  shinR:     { parent: "thighR",    rest: [0.16, 0.45, 0] },
  footR:     { parent: "shinR",     rest: [0.16, 0.05, 0.06] },
  cape:      { parent: "chest",     rest: [0, 1.78, -0.18] },
  wings:     { parent: "chest",     rest: [0, 1.78, -0.22] },
};
const BONE_ORDER = Object.keys(SKELETON) as BoneName[];

/** Parte visual (models.ts) → osso que a comanda. */
export const PART_BONE: Record<string, BoneName> = {
  torso: "spine", head: "head", cape: "cape", wings: "wings",
  armUpperL: "upperArmL", armForeL: "forearmL",
  armUpperR: "upperArmR", armForeR: "forearmR",
  legThighL: "thighL", legShinL: "shinL",
  legThighR: "thighR", legShinR: "shinR",
};

export interface Joint { rx: number; ry: number; rz: number }
export type RigPose = Record<BoneName, Joint> & { hipsY: number };

const J = (rx = 0, ry = 0, rz = 0): Joint => ({ rx, ry, rz });
export function restPose(): RigPose {
  const p = { hipsY: 0 } as RigPose;
  for (const b of BONE_ORDER) p[b] = J();
  return p;
}
function blendInto(dst: RigPose, src: Partial<Record<BoneName, Joint>>, w: number) {
  if (w <= 0) return;
  for (const b of BONE_ORDER) {
    const s = src[b];
    if (!s) continue;
    dst[b].rx = lerp(dst[b].rx, s.rx, w);
    dst[b].ry = lerp(dst[b].ry, s.ry, w);
    dst[b].rz = lerp(dst[b].rz, s.rz, w);
  }
}

// ---------- clips (biblioteca estilo UAL: idle/walk/run/attack/dash/…) ----------
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeIn = (t: number) => Math.pow(clamp(t, 0, 1), 3);
export const swingCurve = (p: number) =>
  p < 0.28 ? -easeOut(p / 0.28) * 0.35
  : p < 0.62 ? -0.35 + easeIn((p - 0.28) / 0.34) * 1.35
  : 1 - easeOut((p - 0.62) / 0.38) * 0.22;

type Clip = Partial<Record<BoneName, Joint>>;

function clipIdle(t: number): Clip {
  const breathe = Math.sin(t * 1.9) * 0.5 + 0.5;
  return {
    chest: J(breathe * 0.035, 0, 0),
    head: J(Math.sin(t * 1.3) * 0.05, Math.sin(t * 0.55) * 0.28, 0),
    upperArmL: J(breathe * 0.05, 0, 0.12 + breathe * 0.03),
    upperArmR: J(-breathe * 0.05, 0, -0.12 - breathe * 0.03),
    forearmL: J(-0.18 - breathe * 0.05, 0, 0.04),
    forearmR: J(-0.22 + breathe * 0.04, 0, -0.04),
    thighL: J(0.02, 0, 0.04), thighR: J(-0.02, 0, -0.04),
    shinL: J(0.05, 0, 0), shinR: J(0.05, 0, 0),
  };
}
function clipLocomotion(phase: number, run: number): Clip {
  // run 0 = walk, 1 = run: amplitude e joelho/cotovelo crescem juntos
  const amp = lerp(0.55, 0.95, run);
  const s = Math.sin(phase), c = Math.cos(phase);
  const kneeL = Math.max(0, -c) * lerp(0.5, 1.15, run) + 0.06;
  const kneeR = Math.max(0, c) * lerp(0.5, 1.15, run) + 0.06;
  return {
    hips: J(lerp(0.04, 0.14, run), s * 0.09, c * 0.045),
    spine: J(lerp(0.03, 0.1, run), -s * 0.07, 0),
    chest: J(0, -s * 0.11, 0),
    head: J(-lerp(0.02, 0.08, run), s * 0.05, 0),
    upperArmL: J(s * amp, 0, 0.14),
    upperArmR: J(-s * amp, 0, -0.14),
    forearmL: J(-lerp(0.35, 0.95, run) - Math.max(0, s) * 0.25, 0, 0.05),
    forearmR: J(-lerp(0.35, 0.95, run) - Math.max(0, -s) * 0.25, 0, -0.05),
    thighL: J(-s * amp * 1.02, 0, 0.04),
    thighR: J(s * amp * 1.02, 0, -0.04),
    shinL: J(kneeL, 0, 0), shinR: J(kneeR, 0, 0),
    footL: J(-kneeL * 0.45 + s * 0.2, 0, 0),
    footR: J(-kneeR * 0.45 - s * 0.2, 0, 0),
  };
}

// Corrida "Sword And Shield Run" (Mixamo, FBX enviado pelo Luiz em
// 2026-12-31): curvas dos ossos extraídas do FBX e retargetadas p/ este rig
// (16 quadros/ciclo; colunas: hipsY, hipsRx, hipsRy, chestRx, chestRy,
// headRx, uaL, faL, uaR, faR, thL, shL, ftL, thR, shR, ftR). Espelhado p/
// arma no braço R e escudo no L, como o GLB do Kael.
const MIXAMO_RUN: number[][] = [
  [-0.022, 0.496, 0.205, 0.284, -0.370, 0.113, 0.794, -1.001, 0.217, -1.352, -0.659, 2.015, -0.719, 0.008, 0.804, -1.517],
  [-0.005, 0.467, 0.221, 0.271, -0.464, 0.178, 1.118, -1.034, 0.015, -1.132, -0.886, 1.969, -0.560, 0.399, 0.301, -1.149],
  [0.009, 0.453, 0.197, 0.243, -0.475, 0.244, 1.334, -1.093, -0.158, -0.879, -1.051, 1.782, -0.485, 0.650, 0.021, -0.716],
  [0.018, 0.444, 0.156, 0.231, -0.444, 0.273, 1.388, -1.152, -0.216, -0.754, -1.017, 1.198, -0.667, 0.601, 0.390, -0.692],
  [0.009, 0.425, 0.113, 0.250, -0.368, 0.258, 1.218, -1.169, -0.145, -0.830, -0.678, 0.427, -0.818, 0.487, 0.953, -0.632],
  [-0.003, 0.421, 0.063, 0.278, -0.231, 0.223, 0.878, -1.082, -0.050, -0.949, -0.592, 0.598, -0.930, 0.330, 1.537, -0.502],
  [-0.017, 0.423, 0.004, 0.294, -0.037, 0.178, 0.397, -0.895, 0.023, -1.034, -0.552, 0.894, -1.190, 0.058, 2.053, -0.650],
  [-0.015, 0.446, -0.073, 0.277, 0.198, 0.144, -0.029, -0.785, 0.099, -1.081, -0.347, 0.912, -1.414, -0.354, 2.276, -0.829],
  [0.006, 0.476, -0.139, 0.234, 0.430, 0.138, -0.289, -0.844, 0.176, -1.107, -0.024, 0.658, -1.405, -0.747, 2.121, -0.943],
  [0.018, 0.499, -0.160, 0.183, 0.607, 0.163, -0.461, -0.974, 0.251, -1.125, 0.260, 0.366, -0.983, -0.904, 1.725, -0.974],
  [0.020, 0.501, -0.126, 0.158, 0.668, 0.191, -0.566, -1.045, 0.346, -1.177, 0.402, 0.460, -0.833, -0.894, 1.302, -0.947],
  [0.022, 0.468, -0.073, 0.179, 0.618, 0.196, -0.560, -0.997, 0.401, -1.226, 0.491, 0.748, -0.819, -0.798, 0.839, -0.871],
  [0.024, 0.421, -0.031, 0.216, 0.511, 0.184, -0.448, -0.859, 0.356, -1.203, 0.447, 1.278, -0.758, -0.595, 0.323, -0.765],
  [-0.001, 0.391, -0.012, 0.244, 0.367, 0.160, -0.227, -0.758, 0.262, -1.169, 0.312, 1.828, -0.535, -0.611, 0.654, -0.896],
  [-0.028, 0.406, 0.020, 0.263, 0.174, 0.136, 0.080, -0.789, 0.222, -1.214, 0.042, 2.187, -0.532, -0.538, 1.019, -1.333],
  [-0.036, 0.445, 0.096, 0.276, -0.077, 0.121, 0.425, -0.896, 0.215, -1.285, -0.333, 2.249, -0.632, -0.286, 1.011, -1.577]
];
function clipMixamoRun(phase: number): Clip & { hipsY: number } {
  const n = MIXAMO_RUN.length;
  const u = ((phase / (Math.PI * 2)) % 1 + 1) % 1;
  const f = u * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const t = f - Math.floor(f);
  const a = MIXAMO_RUN[i0] ?? [];
  const b = MIXAMO_RUN[i1] ?? [];
  const g = (k: number) => lerp(a[k] ?? 0, b[k] ?? 0, t);
  const lean = 0.55; // o clip original corre muito curvado; metade basta
  return {
    hipsY: g(0),
    hips: J(g(1) * lean, g(2), 0),
    spine: J(g(3) * 0.4, 0, 0),
    chest: J(g(3) * 0.6, g(4) * 0.7, 0),
    head: J(g(5) * 0.6 - 0.18, 0, 0),
    upperArmL: J(g(6), 0, 0.10),
    forearmL: J(g(7), 0, 0),
    upperArmR: J(g(8), 0, -0.10),
    forearmR: J(g(9), 0, 0),
    thighL: J(g(10), 0, 0.03),
    shinL: J(g(11) * 0.82, 0, 0),
    footL: J(clamp(g(12), -0.9, 0.9), 0, 0),
    thighR: J(g(13), 0, -0.03),
    shinR: J(g(14) * 0.82, 0, 0),
    footR: J(clamp(g(15), -0.9, 0.9), 0, 0),
  };
}

function clipAttack(combo: number, p: number): Clip {
  const sw = swingCurve(p);
  const k = (sw + 0.35) / 1.35;
  const armR = combo === 0 ? J(lerp(1.2, -1.9, k), 0, lerp(-0.7, 0.55, k))
    : combo === 1 ? J(-1.45, 0, lerp(1.25, -1.3, k))
    : J(lerp(1.7, -2.25, k), 0, -0.15);
  return {
    hips: J(0.08, (combo === 1 ? -1 : 1) * (sw * 0.3 - 0.06), 0),
    chest: J(0.06, (combo === 1 ? -1 : 1) * (sw * 0.42 - 0.08), 0),
    head: J(sw * 0.22, (combo === 1 ? -1 : 1) * sw * 0.18, 0),
    upperArmR: armR,
    forearmR: J(lerp(-1.15, -0.12, k), 0, -0.1),
    upperArmL: J(0.65 - sw * 0.3, 0, 0.55),
    forearmL: J(-0.55, 0, 0.15),
    thighL: J(-0.34, 0, 0.05), thighR: J(0.27, 0, -0.05),
    shinL: J(0.42, 0, 0), shinR: J(0.3, 0, 0),
  };
}

export interface RigState {
  time: number;
  walkPhase: number;
  moveAmt: number;          // 0 parado … 1 corrida cheia
  attackP: number; combo: number;
  windup: boolean; castPose: boolean; gesture: number;
  specialP: number; dashing: boolean; jumping: boolean;
  recoil: number; deathP: number; bank: number; capeSwing: number;
}

/** Amostra a biblioteca de clips e mistura (locomoção + overlay de ação). */
export function sampleRig(st: RigState): RigPose {
  const pose = restPose();
  const move = clamp(st.moveAmt, 0, 1);
  blendInto(pose, clipIdle(st.time), 1 - move);
  if (move > 0.01) {
    const run = clamp((move - 0.45) / 0.55, 0, 1);
    blendInto(pose, clipLocomotion(st.walkPhase, run), Math.min(1, move * 1.6));
    pose.hipsY = Math.abs(Math.sin(st.walkPhase)) * 0.085 * move
      - Math.abs(Math.cos(st.walkPhase)) * 0.03 * move;
    if (run > 0.01) {
      // corrida cheia = clip do Mixamo (FBX do Luiz) por cima da locomoção
      const mix = clipMixamoRun(st.walkPhase);
      blendInto(pose, mix, run);
      pose.hipsY = lerp(pose.hipsY, mix.hipsY, run);
    }
  } else {
    pose.hipsY = (Math.sin(st.time * 1.9) * 0.5 + 0.5) * 0.022;
  }
  if (st.gesture > 0) {
    const g = Math.sin(st.time * 1.7) * st.gesture;
    blendInto(pose, {
      upperArmR: J(-0.55 + g * 0.5, 0, -0.2), forearmR: J(-0.7 + g * 0.4, 0, 0),
      upperArmL: J(-0.3 - g * 0.35, 0, 0.25), forearmL: J(-0.5, 0, 0),
      head: J(0.06, Math.sin(st.time * 0.9) * 0.2, 0),
    }, Math.min(1, st.gesture));
  }
  if (st.castPose) {
    const charge = 0.5 + Math.sin(st.time * 9) * 0.08;
    blendInto(pose, {
      upperArmR: J(-1.5 - charge * 0.25, 0, -0.35), forearmR: J(-0.3, 0, 0),
      upperArmL: J(-0.85, 0, 0.4), forearmL: J(-0.9, 0, 0),
      chest: J(-0.12, 0.25, 0), head: J(-0.2, 0, 0),
    }, 1);
  }
  if (st.windup) {
    blendInto(pose, {
      upperArmR: J(1.25, 0, -0.45), forearmR: J(-0.9, 0, 0),
      upperArmL: J(0.75, 0, 0.4), forearmL: J(-0.6, 0, 0),
      chest: J(0.05, -0.35, 0), head: J(-0.18, -0.15, 0),
      thighL: J(-0.3, 0, 0.05), thighR: J(0.25, 0, -0.05),
      shinL: J(0.4, 0, 0), shinR: J(0.3, 0, 0),
    }, 1);
  }
  if (st.attackP >= 0) blendInto(pose, clipAttack(st.combo, st.attackP), 1);
  if (st.specialP >= 0) {
    const sp = Math.sin(clamp(st.specialP, 0, 1) * Math.PI);
    blendInto(pose, {
      upperArmR: J(-1.55, 0, -0.55 - sp * 0.45), forearmR: J(-0.15, 0, 0),
      upperArmL: J(-1.25, 0, 0.55 + sp * 0.45), forearmL: J(-0.2, 0, 0),
      chest: J(0.1, 0, 0), head: J(0.15, 0, 0),
    }, 1);
  }
  if (st.dashing) {
    blendInto(pose, {
      hips: J(0.38, 0, 0), chest: J(0.18, 0.2, 0), head: J(-0.3, 0, 0),
      upperArmL: J(1.0, 0, 0.3), forearmL: J(-0.4, 0, 0),
      upperArmR: J(0.85, 0, -0.3), forearmR: J(-0.9, 0, 0),
      thighL: J(-0.85, 0, 0.04), shinL: J(1.1, 0, 0),
      thighR: J(0.55, 0, -0.04), shinR: J(0.25, 0, 0),
    }, 1);
  }
  if (st.jumping) {
    blendInto(pose, {
      hips: J(0.12, 0, 0), chest: J(-0.08, 0, 0), head: J(-0.12, 0, 0),
      upperArmL: J(-0.7, 0, 0.65), forearmL: J(-0.5, 0, 0),
      upperArmR: J(-0.9, 0, -0.6), forearmR: J(-0.7, 0, 0),
      thighL: J(-0.55, 0, 0.06), shinL: J(0.95, 0, 0),
      thighR: J(0.3, 0, -0.06), shinR: J(0.55, 0, 0),
    }, 1);
  }
  if (st.recoil > 0.02) {
    blendInto(pose, {
      chest: J(-st.recoil * 0.5, 0.15, 0), head: J(-st.recoil * 0.6, 0, 0),
      upperArmL: J(-st.recoil * 0.7, 0, 0.4), upperArmR: J(-st.recoil * 0.9, 0, -0.4),
      forearmL: J(-0.8, 0, 0), forearmR: J(-0.8, 0, 0),
    }, Math.min(1, st.recoil * 1.4));
  }
  if (st.deathP > 0) {
    const d = easeOut(Math.min(1, st.deathP * 1.6));
    blendInto(pose, {
      hips: J(-0.4 * d, 0, 0.2 * d), chest: J(-0.3 * d, 0, 0),
      head: J(-0.5 * d, 0.3 * d, 0),
      upperArmL: J(0.4 * d, 0, 0.9 * d), upperArmR: J(-0.3 * d, 0, -1.0 * d),
      forearmL: J(-0.3 * d, 0, 0), forearmR: J(-0.5 * d, 0, 0),
      thighL: J(-0.25 * d, 0, 0.12 * d), thighR: J(0.15 * d, 0, -0.1 * d),
      shinL: J(0.35 * d, 0, 0), shinR: J(0.2 * d, 0, 0),
    }, 1);
  }
  // capa/asa: física própria somada ao osso (herda o tronco via FK)
  pose.cape.rx = 0.06 + st.capeSwing
    + Math.sin(st.time * 3.1 + st.walkPhase * 0.7) * 0.055;
  pose.cape.rz = st.bank * 1.4 + Math.sin(st.time * 2.3) * 0.04;
  pose.wings.rx = Math.sin(st.time * (st.windup || st.attackP >= 0 ? 5.5 : 2.2)) * 0.16
    - move * 0.2;
  pose.head.rz += st.bank * 0.5;
  return pose;
}

/**
 * FK: matriz local (relativa à raiz do personagem) de cada osso.
 * `bulk`/`scale` acompanham o modelo: pivôs laterais escalam junto.
 */
export function fkMatrices(
  pose: RigPose, bulk = 1, scale = 1,
  restOverride?: Partial<Record<BoneName, Vec3>>,
): Map<BoneName, Mat4> {
  const restOf = (name: BoneName): Vec3 => {
    const o = restOverride?.[name];
    if (o) return o;
    const r = SKELETON[name].rest;
    return [r[0] * bulk * scale, r[1] * scale, r[2] * scale];
  };
  const out = new Map<BoneName, Mat4>();
  for (const name of BONE_ORDER) {
    const def = SKELETON[name];
    const j = pose[name];
    const rest = restOf(name);
    const parent = def.parent ? out.get(def.parent) : undefined;
    const off: Vec3 = def.parent
      ? [rest[0] - restOf(def.parent)[0],
         rest[1] - restOf(def.parent)[1],
         rest[2] - restOf(def.parent)[2]]
      : [rest[0], rest[1] + pose.hipsY * scale, rest[2]];
    const local = compose(off[0], off[1], off[2], j.ry, j.rx, j.rz);
    out.set(name, parent ? matMul(parent, local) : local);
  }
  return out;
}

/** Matriz de uma parte visual: raiz × FK(osso) × (pivô − repouso do osso). */
export function rigPartMatrix(
  root: Mat4, fk: Map<BoneName, Mat4>, partName: string,
  pivot: Vec3, bulk = 1, scale = 1,
): Mat4 | null {
  const bone = PART_BONE[partName];
  if (!bone) return null;
  const boneM = fk.get(bone);
  if (!boneM) return null;
  const rest = SKELETON[bone].rest;
  const dx = pivot[0] - rest[0] * bulk * scale;
  const dy = pivot[1] - rest[1] * scale;
  const dz = pivot[2] - rest[2] * scale;
  return matMul(root, matMul(boneM, compose(dx, dy, dz)));
}
