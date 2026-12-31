// Personagens angulares detalhados (nada de boneco redondo): peças chanfradas,
// armadura em placas, capa, elmo/capuz, armas próprias por tipo.
import {
  Batcher, Geo, Renderer, TEX, compose, hex, mat, matMul,
  type Mat4, type Mesh, type Vec3,
} from "./gl";

export interface Part {
  meshes: Mesh[];
  pivot: Vec3;
}
export interface CharacterModel {
  parts: Record<string, Part>;
  height: number;
  /** p/ o esqueleto (rig.ts): largura dos pivôs e escala do modelo */
  bulk?: number;
  scale?: number;
}

export interface HumanoidOpts {
  skin?: number; cloth?: number; cloth2?: number; armor?: number;
  trim?: number; hair?: number;
  hood?: boolean; helmet?: boolean; horns?: boolean; crown?: boolean;
  cape?: number | null; robe?: boolean; skirt?: boolean;
  weapon?: "sword" | "axe" | "staff" | "dagger" | "bow" | "mace" | "claws" | "none";
  shield?: boolean; wings?: boolean; pauldrons?: boolean;
  scale?: number; bulky?: number; glowEyes?: Vec3 | null;
  stone?: boolean; bone?: boolean; ghost?: boolean;
  ponytail?: boolean; beard?: boolean; circlet?: boolean;
  longHair?: boolean; scarf?: number; layeredArmor?: boolean;
}

function part(r: Renderer, pivot: Vec3, build: (b: Batcher) => void): Part {
  const b = new Batcher();
  build(b);
  return { meshes: r.uploadBatch(b), pivot };
}

function weaponGeo(b: Batcher, kind: NonNullable<HumanoidOpts["weapon"]>, trim: Vec3) {
  const steel = mat(hex(0xc4ced8), 0.20, 0.97, TEX.metal);
  const darkSteel = mat(hex(0x4a5058), 0.4, 0.9, TEX.metal);
  const grip = mat(hex(0x3a2a1c), 0.85, 0, TEX.wood);
  const gold = mat(trim, 0.35, 0.9, TEX.metal);
  // mão na origem, arma apontando -Y (segurada para baixo) e gira no golpe
  if (kind === "sword") {
    b.add(grip, (g) => g.cyl(0.028, 0.032, 0.2, 6, compose(0, -0.02, 0)));
    b.add(gold, (g) => {
      g.box(0.24, 0.035, 0.06, compose(0, -0.14, 0));
      g.box(0.07, 0.03, 0.05, compose(-0.14, -0.11, 0, 0, 0, 0.5));
      g.box(0.07, 0.03, 0.05, compose(0.14, -0.11, 0, 0, 0, -0.5));
      g.cyl(0.045, 0.045, 0.035, 8, compose(0, 0.09, 0));
    });
    b.add(steel, (g) => {
      g.box(0.085, 0.95, 0.022, compose(0, -0.64, 0));
      g.cone(0.045, 0.22, 4, compose(0, -1.22, 0, Math.PI / 4, Math.PI));
    });
    b.add(darkSteel, (g) => g.box(0.018, 0.82, 0.026, compose(0, -0.62, 0))); // fuller
    b.add(mat(hex(0xe8f0f8), 0.12, 0.98, TEX.metal), (g) => {
      g.box(0.012, 0.9, 0.024, compose(-0.042, -0.64, 0));
      g.box(0.012, 0.9, 0.024, compose(0.042, -0.64, 0));
    });
    b.add(mat(hex(0x7b5cff), 0.3, 0.2, TEX.flat, [0.5, 0.28, 1.1]), (g) => {
      for (let i = 0; i < 4; i++) g.box(0.02, 0.045, 0.028, compose(0, -0.34 - i * 0.18, 0, Math.PI / 4));
    });
    b.add(mat(hex(0x7b5cff), 0.3, 0.2, TEX.flat, [0.35, 0.2, 0.9]), (g) =>
      g.sphere(0.035, 6, 5, compose(0, 0.1, 0)));
  } else if (kind === "axe") {
    b.add(grip, (g) => g.cyl(0.03, 0.035, 0.85, 6, compose(0, -0.3, 0)));
    b.add(darkSteel, (g) => {
      g.box(0.05, 0.34, 0.3, compose(0, -0.62, 0.14, 0, 0.25));
      g.box(0.05, 0.2, 0.16, compose(0, -0.62, -0.12, 0, -0.3));
    });
  } else if (kind === "staff") {
    b.add(grip, (g) => g.cyl(0.026, 0.032, 1.5, 6, compose(0, -0.35, 0)));
    b.add(gold, (g) => g.cyl(0.05, 0.02, 0.16, 6, compose(0, 0.45, 0)));
    b.add(mat(hex(0x8a5cff), 0.2, 0.1, TEX.flat, [0.55, 0.3, 1.2]), (g) =>
      g.sphere(0.085, 8, 6, compose(0, 0.62, 0)));
  } else if (kind === "dagger") {
    b.add(grip, (g) => g.cyl(0.024, 0.028, 0.16, 6, compose(0, -0.02, 0)));
    b.add(steel, (g) => {
      g.box(0.05, 0.42, 0.016, compose(0, -0.32, 0));
      g.cone(0.028, 0.14, 4, compose(0, -0.6, 0, Math.PI / 4, Math.PI));
    });
  } else if (kind === "mace") {
    b.add(grip, (g) => g.cyl(0.03, 0.034, 0.6, 6, compose(0, -0.2, 0)));
    b.add(darkSteel, (g) => {
      g.sphere(0.11, 8, 6, compose(0, -0.58, 0));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.cone(0.03, 0.12, 4, compose(Math.cos(a) * 0.12, -0.58, Math.sin(a) * 0.12, 0, 0, -a + Math.PI / 2));
      }
    });
  } else if (kind === "bow") {
    b.add(grip, (g) => {
      g.cyl(0.02, 0.02, 0.62, 5, compose(0, 0.3, 0.1, 0, 0.5));
      g.cyl(0.02, 0.02, 0.62, 5, compose(0, -0.3, 0.1, 0, -0.5));
    });
  } else if (kind === "claws") {
    b.add(mat(hex(0xd8d2c2), 0.5, 0, TEX.bone), (g) => {
      for (let i = -1; i <= 1; i++)
        g.cone(0.022, 0.34, 4, compose(i * 0.06, -0.22, 0.02, 0, Math.PI + 0.25, i * 0.18));
    });
  }
}

export function buildHumanoid(r: Renderer, o: HumanoidOpts = {}): CharacterModel {
  const s = o.scale ?? 1;
  const bulk = o.bulky ?? 1;
  const skinM = o.bone
    ? mat(hex(0xd9d2bd), 0.7, 0, TEX.bone)
    : o.stone
      ? mat(hex(0x6a6f76), 0.9, 0.05, TEX.stone)
      : mat(hex(o.skin ?? 0xc9976f), 0.55, 0, TEX.skin);
  const clothM = mat(hex(o.cloth ?? 0x3a3f4a), 0.92, 0, o.stone ? TEX.stone : TEX.cloth,
    [0, 0, 0], o.ghost ? 0.55 : 1);
  const cloth2M = mat(hex(o.cloth2 ?? 0x24262e), 0.92, 0, TEX.cloth, [0, 0, 0], o.ghost ? 0.5 : 1);
  const armorM = mat(hex(o.armor ?? 0x59626e), 0.30, 0.92, TEX.metal);
  const trimM = mat(hex(o.trim ?? 0xc9a45c), 0.26, 0.95, TEX.metal);
  const hairM = mat(hex(o.hair ?? 0x2a1d14), 0.9, 0, TEX.cloth);
  const leatherM = mat(hex(0x4a3524), 0.85, 0, TEX.wood);

  const torso = part(r, [0, 0, 0], (b) => {
    // quadril + cintura + peitoral em placas (silhueta angular)
    b.add(cloth2M, (g) => g.box(0.4 * bulk, 0.26, 0.26, compose(0, 0.98, 0)));
    b.add(leatherM, (g) => g.box(0.44 * bulk, 0.1, 0.3, compose(0, 1.12, 0)));
    b.add(trimM, (g) => g.box(0.12, 0.09, 0.03, compose(0, 1.12, 0.16)));
    b.add(o.robe ? clothM : armorM, (g) => {
      g.box(0.46 * bulk, 0.34, 0.3, compose(0, 1.32, 0));
      g.box(0.54 * bulk, 0.3, 0.34, compose(0, 1.58, 0));
    });
    if (!o.robe) {
      b.add(armorM, (g) => {
        g.box(0.4 * bulk, 0.26, 0.06, compose(0, 1.6, 0.19, 0, -0.08));
        g.box(0.34 * bulk, 0.2, 0.05, compose(0, 1.36, 0.17, 0, 0.1));
      });
      b.add(trimM, (g) => {
        g.box(0.06, 0.3, 0.03, compose(0, 1.58, 0.23));
        g.box(0.56 * bulk, 0.05, 0.36, compose(0, 1.74, 0));
      });
    } else {
      b.add(trimM, (g) => g.box(0.1, 0.5, 0.03, compose(0, 1.45, 0.18)));
    }
    if (o.skirt || o.robe) {
      b.add(clothM, (g) => g.cyl(0.26 * bulk, 0.44 * bulk, 0.62, 8, compose(0, 0.72, 0)));
    }
    if (o.pauldrons !== false && !o.robe) {
      for (const side of [-1, 1]) {
        b.add(armorM, (g) => {
          g.sphere(0.17 * bulk, 8, 5, compose(side * 0.36 * bulk, 1.72, 0, 0, 0, 0, 1.15, 0.8, 1.15));
          g.box(0.3 * bulk, 0.07, 0.34, compose(side * 0.38 * bulk, 1.6, 0, 0, 0, side * 0.18));
        });
        b.add(trimM, (g) => g.box(0.32 * bulk, 0.035, 0.36, compose(side * 0.38 * bulk, 1.55, 0, 0, 0, side * 0.18)));
      }
    }
    if (o.cape != null) {
      b.add(trimM, (g) => {
        g.sphere(0.045, 6, 5, compose(-0.24 * bulk, 1.74, 0.14));
        g.sphere(0.045, 6, 5, compose(0.24 * bulk, 1.74, 0.14));
        g.box(0.5 * bulk, 0.07, 0.05, compose(0, 1.76, -0.18));
      });
    }
    if (o.scarf != null) {
      // cachecol bordô rasgado: volta no pescoço + ponta no peito (silhueta Kael)
      const scarfM = mat(hex(o.scarf), 0.95, 0, TEX.cloth);
      b.add(scarfM, (g) => {
        g.cyl(0.21 * bulk, 0.24 * bulk, 0.16, 9, compose(0, 1.8, 0.01));
        g.box(0.2, 0.44, 0.05, compose(0.13 * bulk, 1.5, 0.2, 0, -0.06, -0.1));
        g.box(0.09, 0.2, 0.04, compose(0.18 * bulk, 1.22, 0.21, 0, 0, -0.16));
        g.box(0.07, 0.14, 0.04, compose(0.07 * bulk, 1.26, 0.21, 0, 0, 0.1));
      });
    }
    if (o.layeredArmor && !o.robe) {
      // armadura aço escuro em camadas: placas sobrepostas + bronze envelhecido
      b.add(armorM, (g) => {
        for (let i = 0; i < 3; i++)
          g.box((0.5 - i * 0.04) * bulk, 0.11, 0.05, compose(0, 1.66 - i * 0.16, 0.2 - i * 0.012, 0, -0.1 + i * 0.06));
        for (const side of [-1, 1]) {
          g.box(0.06, 0.34, 0.3, compose(side * 0.3 * bulk, 1.48, 0, 0, 0, side * 0.08));
          g.box(0.3 * bulk, 0.16, 0.05, compose(side * 0.16 * bulk, 1.02, 0.16, 0, 0.12, side * -0.06));
        }
      });
      b.add(trimM, (g) => {
        g.box(0.14, 0.14, 0.035, compose(0, 1.62, 0.245, Math.PI / 4));
        for (const side of [-1, 1])
          g.cyl(0.035, 0.035, 0.04, 8, compose(side * 0.2 * bulk, 1.74, 0.18, 0, Math.PI / 2));
      });
    }
    if (!o.robe) {
      // cota de malha sob o peitoral + rebites + tiras de couro cruzadas
      const mailM = mat(hex(0x3c4149), 0.5, 0.85, TEX.metal);
      b.add(mailM, (g) => {
        g.cyl(0.27 * bulk, 0.33 * bulk, 0.3, 10, compose(0, 1.02, 0));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.box(0.09, 0.16, 0.03, compose(Math.sin(a) * 0.31 * bulk, 0.88, Math.cos(a) * 0.31, a, 0.12));
        }
      });
      b.add(trimM, (g) => {
        for (const sx of [-1, 1]) for (let i = 0; i < 3; i++)
          g.sphere(0.022, 6, 5, compose(sx * 0.2 * bulk, 1.72 - i * 0.18, 0.22));
      });
      b.add(leatherM, (g) => {
        g.box(0.09, 0.62, 0.03, compose(0, 1.52, 0.24, 0, 0, 0.62));
        g.cyl(0.055, 0.07, 0.2, 7, compose(-0.3 * bulk, 1.08, 0.14)); // cantil
      });
    }
    // detalhes de silhueta: bainha, bolsa, joelheiras
    if (!o.robe) {
      b.add(leatherM, (g) => {
        g.box(0.09, 0.62, 0.13, compose(-0.3 * bulk, 0.78, -0.1, 0, 0.18, 0.22));
        g.box(0.17, 0.2, 0.1, compose(0.3 * bulk, 1.02, 0.1));
      });
      b.add(trimM, (g) => g.box(0.1, 0.07, 0.14, compose(-0.36 * bulk, 0.5, -0.16, 0, 0.18, 0.22)));
    }
  });

  const head = part(r, [0, 1.82, 0], (b) => {
    b.add(skinM, (g) => {
      g.cyl(0.07, 0.085, 0.16, 7, compose(0, -0.05, 0));
      g.sphere(0.155, 9, 7, compose(0, 0.14, 0, 0, 0, 0, 0.88, 1.12, 0.95));
      g.box(0.17, 0.12, 0.15, compose(0, -0.02, 0.045)); // mandíbula angular
      g.box(0.045, 0.09, 0.05, compose(0, 0.08, 0.155)); // nariz
    });
    if (o.glowEyes) {
      const eyeM = mat(hex(0x111111), 0.4, 0, TEX.flat, o.glowEyes);
      b.add(eyeM, (g) => {
        g.box(0.045, 0.028, 0.02, compose(-0.06, 0.15, 0.145));
        g.box(0.045, 0.028, 0.02, compose(0.06, 0.15, 0.145));
      });
    }
    if (!o.glowEyes && !o.helmet && !o.bone && !o.stone) {
      // rosto legível de perto: olhos, sobrancelhas, orelhas, boca
      const eyeM = mat(hex(0x17100c), 0.35, 0, TEX.flat);
      b.add(eyeM, (g) => {
        g.box(0.042, 0.026, 0.018, compose(-0.06, 0.15, 0.145));
        g.box(0.042, 0.026, 0.018, compose(0.06, 0.15, 0.145));
        g.box(0.07, 0.018, 0.02, compose(-0.062, 0.205, 0.145, 0, 0, 0.16));
        g.box(0.07, 0.018, 0.02, compose(0.062, 0.205, 0.145, 0, 0, -0.16));
        g.box(0.07, 0.014, 0.016, compose(0, -0.035, 0.135));
      });
      b.add(skinM, (g) => {
        g.box(0.035, 0.09, 0.06, compose(-0.145, 0.12, 0));
        g.box(0.035, 0.09, 0.06, compose(0.145, 0.12, 0));
        g.box(0.16, 0.05, 0.05, compose(0, 0.19, 0.135)); // arco da testa
      });
    }
    if (o.bone) {
      const darkM = mat(hex(0x0c0c10), 0.9, 0, TEX.flat);
      b.add(darkM, (g) => {
        g.box(0.05, 0.06, 0.02, compose(0, 0.06, 0.15)); // cavidade nasal
        for (let i = -2; i <= 2; i++) g.box(0.016, 0.07, 0.018, compose(i * 0.035, -0.09, 0.13));
      });
    }
    if (o.helmet) {
      b.add(armorM, (g) => {
        g.sphere(0.185, 9, 6, compose(0, 0.19, -0.01, 0, 0, 0, 0.95, 1.05, 1.0));
        g.box(0.3, 0.2, 0.05, compose(0, 0.05, 0.15));
        g.box(0.34, 0.05, 0.34, compose(0, -0.04, 0));
      });
      b.add(trimM, (g) => g.box(0.045, 0.34, 0.3, compose(0, 0.42, -0.02)));
      const slitM = mat(hex(0x0a0a0c), 0.6, 0, TEX.flat, o.glowEyes ?? [0, 0, 0]);
      b.add(slitM, (g) => g.box(0.2, 0.035, 0.02, compose(0, 0.14, 0.185)));
    } else if (o.hood) {
      b.add(clothM, (g) => {
        g.cone(0.24, 0.5, 8, compose(0, 0.3, -0.05, 0, -0.22));
        g.cyl(0.19, 0.3, 0.3, 8, compose(0, 0.02, -0.06));
      });
    } else if (!o.bone && !o.stone) {
      b.add(hairM, (g) => {
        g.sphere(0.17, 9, 6, compose(0, 0.2, -0.03, 0, 0, 0, 0.92, 0.95, 0.98));
        g.box(0.26, 0.34, 0.08, compose(0, 0.0, -0.15));
        for (let i = -2; i <= 2; i++)
          g.box(0.045, 0.2 - Math.abs(i) * 0.03, 0.04, compose(i * 0.055, 0.16, 0.13, 0, -0.18, i * 0.1));
      });
    }
    if (o.ponytail && !o.helmet && !o.hood) {
      b.add(hairM, (g) => {
        g.cyl(0.055, 0.09, 0.55, 6, compose(0, 0.02, -0.24, 0, 0.35));
        g.sphere(0.075, 6, 5, compose(0, 0.3, -0.16));
      });
      b.add(trimM, (g) => g.cyl(0.065, 0.065, 0.05, 6, compose(0, 0.26, -0.18, 0, 0.35)));
    }
    if (o.beard && !o.helmet) {
      // barba curta e marcada (brief Kael), não barba de mago
      b.add(hairM, (g) => {
        g.box(0.23, 0.17, 0.09, compose(0, -0.1, 0.1, 0, 0.1));
        g.box(0.16, 0.1, 0.07, compose(0, -0.2, 0.09, 0, 0.15));
        g.box(0.05, 0.2, 0.08, compose(-0.12, -0.05, 0.06));
        g.box(0.05, 0.2, 0.08, compose(0.12, -0.05, 0.06));
      });
    }
    if (o.longHair && !o.helmet && !o.hood) {
      // cabelo escuro comprido: mechas laterais + massa nas costas até os ombros
      b.add(hairM, (g) => {
        for (const side of [-1, 1]) {
          g.box(0.07, 0.52, 0.1, compose(side * 0.16, -0.12, -0.02, 0, 0.06, side * 0.05));
          g.box(0.06, 0.4, 0.08, compose(side * 0.14, -0.06, 0.09, 0, -0.05, side * 0.08));
          g.cone(0.045, 0.18, 5, compose(side * 0.17, -0.46, -0.03, 0, Math.PI));
        }
        g.box(0.28, 0.58, 0.09, compose(0, -0.14, -0.17, 0, 0.08));
        g.box(0.1, 0.3, 0.07, compose(-0.09, -0.52, -0.2, 0, 0.12, 0.06));
        g.box(0.1, 0.36, 0.07, compose(0.08, -0.55, -0.21, 0, 0.12, -0.05));
      });
    }
    if (o.circlet) {
      b.add(trimM, (g) => {
        g.cyl(0.175, 0.185, 0.05, 9, compose(0, 0.26, 0));
        g.sphere(0.04, 6, 5, compose(0, 0.24, 0.18));
      });
    }
    if (o.horns) {
      const hornM = mat(hex(0xd8cfb8), 0.55, 0, TEX.bone);
      for (const side of [-1, 1]) {
        b.add(hornM, (g) => {
          g.cone(0.055, 0.42, 6, compose(side * 0.2, 0.34, -0.02, 0, -0.35, side * -0.75));
          g.cone(0.04, 0.3, 6, compose(side * 0.34, 0.48, -0.08, 0, -0.7, side * -0.35));
        });
      }
    }
    if (o.crown) {
      b.add(trimM, (g) => {
        g.cyl(0.17, 0.18, 0.09, 9, compose(0, 0.32, 0));
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          g.cone(0.032, 0.16, 4, compose(Math.cos(a) * 0.155, 0.44, Math.sin(a) * 0.155));
        }
      });
    }
  });

  // braço em dois segmentos p/ o esqueleto (rig.ts): upperArm ombro→cotovelo,
  // forearm cotovelo→mão (+ arma/escudo), pivôs nos ossos correspondentes.
  const makeArmUpper = (side: -1 | 1) =>
    part(r, [side * 0.38 * bulk, 1.68, 0], (b) => {
      b.add(o.robe ? clothM : skinM, (g) =>
        g.cyl(0.075 * bulk, 0.06 * bulk, 0.42, 7, compose(0, -0.2, 0)));
      b.add(trimM, (g) => g.cyl(0.09 * bulk, 0.09 * bulk, 0.07, 7, compose(0, -0.42, 0)));
      if (!o.robe) b.add(armorM, (g) => g.sphere(0.085 * bulk, 7, 5, compose(0, -0.42, -0.05)));
    });
  const makeArmFore = (side: -1 | 1, withWeapon: boolean) =>
    part(r, [side * 0.38 * bulk, 1.26, 0], (b) => {
      b.add(o.robe ? clothM : armorM, (g) =>
        g.cyl(0.085 * bulk, 0.065 * bulk, 0.4, 7, compose(0, -0.16, 0)));
      b.add(skinM, (g) => {
        g.box(0.1, 0.14, 0.11, compose(0, -0.42, 0));
        for (let i = -1; i <= 1; i++) g.box(0.028, 0.09, 0.035, compose(i * 0.032, -0.52, 0.02, 0, 0.35));
        g.box(0.03, 0.08, 0.035, compose(side * -0.06, -0.46, 0.05, 0, 0.3, side * 0.5));
      });
      if (withWeapon && o.weapon && o.weapon !== "none") {
        const wb = new Batcher();
        weaponGeo(wb, o.weapon, hex(o.trim ?? 0xc9a45c));
        for (const e of wb.entries()) {
          b.add(e.material, (g) => {
            const src = e.geo;
            const off = g.pos.length / 3;
            const m = compose(0, -0.46, 0.02, 0, Math.PI * 0.92);
            for (let i = 0; i < src.pos.length; i += 3) {
              const p = [src.pos[i] ?? 0, src.pos[i + 1] ?? 0, src.pos[i + 2] ?? 0];
              const n = [src.norm[i] ?? 0, src.norm[i + 1] ?? 0, src.norm[i + 2] ?? 0];
              g.pos.push(
                (m[0] ?? 0) * p[0]! + (m[4] ?? 0) * p[1]! + (m[8] ?? 0) * p[2]! + (m[12] ?? 0),
                (m[1] ?? 0) * p[0]! + (m[5] ?? 0) * p[1]! + (m[9] ?? 0) * p[2]! + (m[13] ?? 0),
                (m[2] ?? 0) * p[0]! + (m[6] ?? 0) * p[1]! + (m[10] ?? 0) * p[2]! + (m[14] ?? 0),
              );
              g.norm.push(n[0]!, -n[1]!, -n[2]!);
              g.uv.push(src.uv[(i / 3) * 2] ?? 0, src.uv[(i / 3) * 2 + 1] ?? 0);
              g.tint.push(1, 1, 1);
            }
            for (const id of src.idx) g.idx.push(id + off);
          });
        }
      }
      if (!withWeapon && o.shield) {
        b.add(armorM, (g) => {
          g.box(0.07, 0.72, 0.52, compose(side * 0.16, -0.13, 0.05));
          g.box(0.07, 0.3, 0.36, compose(side * 0.16, -0.6, 0.05, 0, 0, 0));
        });
        b.add(trimM, (g) => {
          g.box(0.03, 0.66, 0.08, compose(side * 0.21, -0.13, 0.05));
          g.sphere(0.07, 7, 5, compose(side * 0.22, -0.13, 0.05));
        });
      }
    });

  // perna em dois segmentos p/ o esqueleto: thigh quadril→joelho, shin joelho→pé.
  const makeLegThigh = (side: -1 | 1) =>
    part(r, [side * 0.16 * bulk, 0.95, 0], (b) => {
      b.add(cloth2M, (g) => g.cyl(0.105 * bulk, 0.085 * bulk, 0.48, 7, compose(0, -0.24, 0)));
      if (!o.robe) b.add(armorM, (g) => g.sphere(0.1 * bulk, 7, 5, compose(0, -0.5, 0.07, 0, 0, 0, 1, 0.9, 0.7)));
    });
  const makeLegShin = (side: -1 | 1) =>
    part(r, [side * 0.16 * bulk, 0.45, 0], (b) => {
      b.add(o.robe ? cloth2M : armorM, (g) =>
        g.cyl(0.09 * bulk, 0.07 * bulk, 0.44, 7, compose(0, -0.18, 0)));
      b.add(leatherM, (g) => {
        g.box(0.15, 0.1, 0.3, compose(0, -0.42, 0.06));
        g.box(0.14, 0.16, 0.16, compose(0, -0.35, -0.02));
        g.box(0.17, 0.05, 0.2, compose(0, -0.24, 0.01));
        g.box(0.17, 0.05, 0.2, compose(0, -0.12, 0.01));
      });
      if (!o.robe) b.add(armorM, (g) => g.box(0.14, 0.07, 0.12, compose(0, -0.43, 0.19, 0, -0.15)));
    });

  const cape = part(r, [0, 1.78, -0.18], (b) => {
    if (o.cape == null) return;
    const capeM = mat(hex(o.cape), 0.95, 0, TEX.cloth);
    const capeInM = mat(hex(o.trim ?? 0xc9a45c), 0.9, 0, TEX.cloth);
    b.add(capeM, (g) => {
      g.box(0.48 * bulk, 0.52, 0.045, compose(0, -0.26, -0.04, 0, 0.05));
      g.box(0.54 * bulk, 0.55, 0.04, compose(0, -0.76, -0.1, 0, 0.13));
      g.box(0.6 * bulk, 0.52, 0.035, compose(0, -1.24, -0.19, 0, 0.22));
      g.box(0.2 * bulk, 0.3, 0.03, compose(-0.2 * bulk, -1.58, -0.26, 0, 0.3, 0.1));
      g.box(0.2 * bulk, 0.36, 0.03, compose(0.18 * bulk, -1.6, -0.27, 0, 0.3, -0.08));
      g.box(0.09 * bulk, 0.42, 0.025, compose(-0.02 * bulk, -1.66, -0.28, 0, 0.32, 0.03));
      g.box(0.07 * bulk, 0.3, 0.025, compose(0.3 * bulk, -1.5, -0.25, 0, 0.28, -0.14));
    });
    b.add(capeInM, (g) => g.box(0.6 * bulk, 0.045, 0.04, compose(0, -1.48, -0.24, 0, 0.22)));
    // dobras verticais da capa (luz/sombra alternadas)
    const foldDark = mat(hex(0x1c0a12), 0.97, 0, TEX.cloth);
    b.add(foldDark, (g) => {
      for (const fx of [-0.18, 0, 0.18])
        g.box(0.07 * bulk, 1.35, 0.02, compose(fx * bulk, -0.82, -0.185 - Math.abs(fx) * 0.12, 0, 0.17, fx * 0.35));
    });
    // emblema do eclipse bordado nas costas (assinatura do Kael, vista o tempo todo)
    const emblemM = mat(hex(o.trim ?? 0xc9a45c), 0.5, 0.6, TEX.cloth, [0.22, 0.14, 0.03]);
    b.add(emblemM, (g) => {
      g.ring(0.13, 0.17, 20, compose(0, -0.52, -0.115, 0, 0.1));
      g.cyl(0.085, 0.085, 0.03, 16, compose(0, -0.52, -0.11, 0, Math.PI / 2 + 0.1));
      g.box(0.035, 0.34, 0.025, compose(0, -0.52, -0.12, 0, 0.1));
    });
  });
  const wings = part(r, [0, 1.78, -0.22], (b) => {
    if (!o.wings) return;
    const wingM = mat(hex(0x1c1626), 0.9, 0, TEX.cloth);
    for (const side of [-1, 1]) {
      b.add(wingM, (g) => {
        g.box(1.2, 0.52, 0.05, compose(side * 0.88, 0.22, -0.1, side * -0.5, 0, side * 0.55));
        g.box(1.0, 0.44, 0.045, compose(side * 1.08, -0.26, -0.18, side * -0.4, 0, side * 0.25));
        g.box(0.74, 0.36, 0.04, compose(side * 0.98, -0.68, -0.22, side * -0.3, 0, side * -0.05));
      });
      b.add(mat(hex(0x4a3570), 0.8, 0.1, TEX.cloth), (g) =>
        g.cyl(0.035, 0.06, 1.55, 5, compose(side * 0.64, 0.2, -0.08, 0, 0, side * 1.05)));
    }
  });
  const parts: Record<string, Part> = {
    torso, head, cape, wings,
    armUpperL: makeArmUpper(-1), armForeL: makeArmFore(-1, false),
    armUpperR: makeArmUpper(1), armForeR: makeArmFore(1, true),
    legThighL: makeLegThigh(-1), legShinL: makeLegShin(-1),
    legThighR: makeLegThigh(1), legShinR: makeLegShin(1),
  };
  if (s !== 1) {
    for (const p of Object.values(parts)) {
      p.pivot = [p.pivot[0] * s, p.pivot[1] * s, p.pivot[2] * s];
    }
  }
  return { parts, height: 2.05 * s, bulk, scale: s };
}

/** aplica escala global no modelo via matriz raiz (pivot já escalado) */
export function rootMatrix(x: number, y: number, z: number, ry: number, s = 1): Mat4 {
  return compose(x, y, z, ry, 0, 0, s, s, s);
}
export function partMatrix(root: Mat4, p: Part, rx = 0, rz = 0, ry = 0): Mat4 {
  let m = matMul(root, compose(p.pivot[0], p.pivot[1], p.pivot[2]));
  if (ry) m = matMul(m, compose(0, 0, 0, ry));
  if (rx) m = matMul(m, compose(0, 0, 0, 0, rx));
  if (rz) m = matMul(m, compose(0, 0, 0, 0, 0, rz));
  return m;
}

// ---------- criaturas ----------
export function buildWolf(r: Renderer, fur = 0x3d3a42, ember = true): CharacterModel {
  const furM = mat(hex(fur), 0.95, 0, TEX.cloth);
  const darkM = mat(hex(0x232128), 0.95, 0, TEX.cloth);
  const body = part(r, [0, 0, 0], (b) => {
    b.add(furM, (g) => {
      g.box(0.52, 0.58, 1.25, compose(0, 0.78, 0));
      g.box(0.58, 0.62, 0.5, compose(0, 0.84, 0.42));
      g.box(0.44, 0.46, 0.42, compose(0, 0.76, -0.55));
    });
    if (ember) {
      b.add(mat(hex(0x1a0d08), 0.9, 0, TEX.ember, [0.25, 0.06, 0.01]), (g) =>
        g.box(0.4, 0.16, 0.9, compose(0, 1.08, -0.05)));
    }
    b.add(darkM, (g) => {
      g.cone(0.13, 0.7, 6, compose(0, 0.92, -0.95, 0, 1.15));
      for (let i = 0; i < 6; i++) // juba espetada
        g.cone(0.11, 0.42, 5, compose(0, 1.18 - i * 0.05, 0.55 - i * 0.17, 0, -0.55));
      for (const sx of [-1, 1]) g.box(0.08, 0.5, 0.9, compose(sx * 0.3, 0.72, 0.05, 0, 0, sx * 0.12));
    });
  });
  const head = part(r, [0, 1.02, 0.72], (b) => {
    b.add(furM, (g) => {
      g.box(0.4, 0.42, 0.44, compose(0, 0.05, 0.08));
      g.box(0.26, 0.24, 0.42, compose(0, -0.04, 0.44));
      g.cone(0.09, 0.3, 4, compose(-0.15, 0.42, 0));
      g.cone(0.09, 0.3, 4, compose(0.15, 0.42, 0));
    });
    b.add(mat(hex(0x0c0c0e), 0.5, 0, TEX.flat), (g) => g.box(0.16, 0.12, 0.1, compose(0, 0.02, 0.68)));
    b.add(mat(hex(0x111111), 0.4, 0, TEX.flat, [1.4, 0.35, 0.05]), (g) => {
      g.box(0.06, 0.045, 0.03, compose(-0.13, 0.16, 0.31));
      g.box(0.06, 0.045, 0.03, compose(0.13, 0.16, 0.31));
    });
    b.add(mat(hex(0xe8e2d2), 0.5, 0, TEX.bone), (g) => {
      g.cone(0.03, 0.16, 4, compose(-0.09, -0.2, 0.55, 0, Math.PI));
      g.cone(0.03, 0.16, 4, compose(0.09, -0.2, 0.55, 0, Math.PI));
      for (let i = -2; i <= 2; i++) g.cone(0.018, 0.09, 4, compose(i * 0.045, -0.18, 0.62, 0, Math.PI));
    });
  });
  const legPair = (z: number) => part(r, [0, 0.62, z], (b) => {
    for (const side of [-1, 1]) {
      b.add(furM, (g) => {
        g.cyl(0.1, 0.07, 0.55, 6, compose(side * 0.2, -0.26, 0));
        g.box(0.15, 0.1, 0.26, compose(side * 0.2, -0.58, 0.05));
        for (let i = -1; i <= 1; i++)
          g.cone(0.022, 0.12, 4, compose(side * 0.2 + i * 0.05, -0.6, 0.2, 0, Math.PI / 2 + 0.4));
      });
    }
  });
  return {
    parts: { torso: body, head, legL: legPair(0.45), legR: legPair(-0.5), armL: legPair(0.45), armR: legPair(-0.5) },
    height: 1.35,
  };
}

export function buildSpider(r: Renderer): CharacterModel {
  const shellM = mat(hex(0x2c2135), 0.55, 0.25, TEX.flat);
  const markM = mat(hex(0x7b1e3a), 0.6, 0, TEX.flat, [0.3, 0.02, 0.08]);
  const body = part(r, [0, 0, 0], (b) => {
    b.add(shellM, (g) => {
      g.sphere(0.55, 10, 7, compose(0, 0.72, -0.35, 0, 0, 0, 0.95, 0.82, 1.25));
      g.sphere(0.34, 9, 7, compose(0, 0.66, 0.38));
    });
    b.add(markM, (g) => {
      g.sphere(0.3, 8, 6, compose(0, 0.98, -0.4, 0, 0, 0, 0.8, 0.45, 1.0));
      for (let i = 0; i < 3; i++)
        g.cyl(0.42 - i * 0.05, 0.42 - i * 0.05, 0.07, 10, compose(0, 0.74, -0.62 + i * 0.24, 0, Math.PI / 2));
    });
    b.add(mat(hex(0x111111), 0.3, 0, TEX.flat, [1.2, 0.1, 0.25]), (g) => {
      for (let i = -1; i <= 1; i++) g.sphere(0.045, 6, 5, compose(i * 0.13, 0.78, 0.68));
    });
    b.add(mat(hex(0xd8d2c2), 0.5, 0, TEX.bone), (g) => {
      g.cone(0.045, 0.3, 4, compose(-0.14, 0.42, 0.62, 0, Math.PI - 0.4));
      g.cone(0.045, 0.3, 4, compose(0.14, 0.42, 0.62, 0, Math.PI - 0.4));
    });
  });
  const legsSide = (side: -1 | 1) => part(r, [0, 0.7, 0], (b) => {
    for (let i = 0; i < 4; i++) {
      const z = 0.45 - i * 0.34;
      const spread = (i - 1.5) * 0.5;
      b.add(shellM, (g) => {
        g.cyl(0.05, 0.04, 0.95, 5, compose(side * 0.62, 0.28, z, spread * side * 0.4, 0, side * 1.05));
        g.cyl(0.04, 0.02, 1.05, 5, compose(side * 1.18, -0.28, z + spread * 0.35, spread * side * 0.4, 0, side * -0.5));
        g.sphere(0.075, 6, 5, compose(side * 1.02, 0.52, z + spread * 0.2)); // junta
        g.cone(0.025, 0.22, 4, compose(side * 1.42, -0.62, z + spread * 0.45, 0, Math.PI - 0.5, side * -0.4));
      });
    }
  });
  return {
    parts: { torso: body, head: body, legL: legsSide(-1), legR: legsSide(1), armL: legsSide(-1), armR: legsSide(1) },
    height: 1.25,
  };
}

export function buildBat(r: Renderer): CharacterModel {
  const furM = mat(hex(0x352b40), 0.95, 0, TEX.cloth);
  const body = part(r, [0, 0, 0], (b) => {
    b.add(furM, (g) => {
      g.sphere(0.3, 9, 7, compose(0, 0, 0, 0, 0, 0, 0.9, 1.0, 1.2));
      g.sphere(0.2, 8, 6, compose(0, 0.14, 0.34));
      g.cone(0.07, 0.26, 4, compose(-0.13, 0.42, 0.3));
      g.cone(0.07, 0.26, 4, compose(0.13, 0.42, 0.3));
    });
    b.add(mat(hex(0x111111), 0.4, 0, TEX.flat, [1.3, 0.15, 0.3]), (g) => {
      g.sphere(0.04, 6, 5, compose(-0.09, 0.2, 0.52));
      g.sphere(0.04, 6, 5, compose(0.09, 0.2, 0.52));
    });
  });
  const wing = (side: -1 | 1) => part(r, [side * 0.22, 0.12, 0], (b) => {
    const wingM = mat(hex(0x241c30), 0.9, 0, TEX.cloth, [0, 0, 0], 0.92);
    b.add(wingM, (g) => {
      g.box(1.05, 0.03, 0.55, compose(side * 0.55, 0, -0.05, side * 0.25));
      g.box(0.85, 0.03, 0.42, compose(side * 1.25, 0, -0.28, side * 0.55));
      g.box(0.6, 0.025, 0.3, compose(side * 1.05, 0, -0.52, side * 0.85));
    });
    b.add(furM, (g) => {
      g.cyl(0.035, 0.05, 1.15, 5, compose(side * 0.58, 0.02, 0.18, 0, 0, side * Math.PI / 2));
      for (let i = 0; i < 3; i++) // dedos da asa
        g.cyl(0.016, 0.024, 0.95 - i * 0.14, 4,
          compose(side * (0.62 + i * 0.1), 0.03, 0.02 - i * 0.2, side * (0.25 + i * 0.3), 0, side * Math.PI / 2));
    });
  });
  return {
    parts: { torso: body, head: body, armL: wing(-1), armR: wing(1), legL: body, legR: body },
    height: 0.8,
  };
}

export function buildSpecter(r: Renderer): CharacterModel {
  const m = buildHumanoid(r, {
    robe: true, hood: true, ghost: true, cloth: 0x4a5a7a, cloth2: 0x2c3850,
    skin: 0x9fb4cc, weapon: "claws", glowEyes: [0.4, 0.8, 1.6], pauldrons: false,
  });
  return m;
}

export { Geo };
