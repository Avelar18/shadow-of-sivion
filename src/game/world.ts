// Mundo aberto de Valdris: cidade arquitetada (ruas, calçadas, lojas com placa),
// floresta gigante, planície de cinzas, lago, cripta, arena do chefão e
// montanhas fechando o limite do mapa (nada de faixa preta).
import {
  Batcher, Geo, Renderer, TEX, compose, hex, mat, mulberry,
  type Mesh, type Vec3,
} from "./gl";

export interface Collider { x: number; z: number; r: number }
export interface TexturedMesh { mesh: Mesh; tex: WebGLTexture }
export interface WorldData {
  opaque: Mesh[];
  transparent: Mesh[];
  textured: TexturedMesh[];
  colliders: Collider[];
  camBlockers: Collider[];
  lightAnchors: { pos: Vec3; color: Vec3; radius: number }[];
  torches: Vec3[];
}

const rng = mulberry(20261229);
const rr = (a: number, b: number) => a + rng() * (b - a);

const stoneM = mat(hex(0x5d6066), 0.92, 0, TEX.stone);
const stoneDarkM = mat(hex(0x3a3d44), 0.95, 0, TEX.stone);
const plasterM = mat(hex(0x8f7f66), 0.9, 0, TEX.plaster);
const plaster2M = mat(hex(0x77664f), 0.9, 0, TEX.plaster);
const timberM = mat(hex(0x4a3524), 0.88, 0, TEX.wood);
const woodM = mat(hex(0x54391f), 0.85, 0, TEX.wood);
const roofRedM = mat(hex(0x6e3428), 0.9, 0, TEX.roof);
const roofSlateM = mat(hex(0x3c4250), 0.85, 0.05, TEX.roof);
const roofMossM = mat(hex(0x46543a), 0.95, 0, TEX.roof);
const windowM = mat(hex(0x2a1c0c), 0.4, 0, TEX.flat, [0.85, 0.44, 0.12]);
const windowDarkM = mat(hex(0x141a24), 0.25, 0.4, TEX.metal);
const doorM = mat(hex(0x3d2b1a), 0.88, 0, TEX.wood);
const goldM = mat(hex(0xc9a45c), 0.35, 0.9, TEX.metal);
const ironM = mat(hex(0x3a3f47), 0.45, 0.85, TEX.metal);
const leafM = mat(hex(0x24401c), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
const leafDarkM = mat(hex(0x17301a), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
const leafAshM = mat(hex(0x4a4438), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
const barkM = mat(hex(0x4a3826), 0.95, 0, TEX.bark);
const rockM = mat(hex(0x4e5157), 0.95, 0, TEX.stone);
const cobbleM = mat(hex(0x666156), 0.8, 0, TEX.cobble);
const sidewalkM = mat(hex(0x76705f), 0.85, 0, TEX.stone);
const dirtM = mat(hex(0x6a5138), 0.97, 0, TEX.ash);
const ashM = mat(hex(0x8a8378), 0.97, 0, TEX.ash);
const emberGroundM = mat(hex(0x2c2320), 0.95, 0, TEX.ember);

function signTexture(r: Renderer, text: string, sub: string): WebGLTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 160;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  const grad = ctx.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, "#4a3520");
  grad.addColorStop(1, "#2e2013");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = "#c9a45c";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = "#e8ddc8";
  ctx.textAlign = "center";
  ctx.font = "700 54px Georgia, serif";
  ctx.fillText(text, 256, 78);
  ctx.fillStyle = "#c9a45c";
  ctx.font = "italic 30px Georgia, serif";
  ctx.fillText(sub, 256, 124);
  return r.makeTexture(c);
}

export function buildWorld(r: Renderer): WorldData {
  const b = new Batcher();
  const bt = new Batcher(); // transparentes
  const colliders: Collider[] = [];
  const camBlockers: Collider[] = [];
  const lightAnchors: WorldData["lightAnchors"] = [];
  const torches: Vec3[] = [];
  const textured: TexturedMesh[] = [];

  const collide = (x: number, z: number, rad: number, cam = false) => {
    colliders.push({ x, z, r: rad });
    if (cam) camBlockers.push({ x, z, r: rad });
  };

  // ---------- chão e regiões ----------
  b.add(mat(hex(0xffffff), 0.97, 0, TEX.ground), (g) =>
    g.plane(280, 280, compose(0, 0, 0)));
  // planície de cinzas (leste) e caminho de terra
  b.add(ashM, (g) => {
    g.disc(52, 36, compose(68, 0.03, -2));
    g.disc(34, 28, compose(48, 0.035, 34));
  });
  b.add(dirtM, (g) => {
    g.plane(7, 130, compose(0, 0.04, -38)); // estrada norte
    g.plane(90, 6, compose(-38, 0.04, 30, 0.5));
    g.plane(80, 6, compose(40, 0.04, 44, -0.35));
    g.plane(6, 70, compose(-52, 0.04, 48, 0.25));
  });
  // lago (água reflexiva)
  bt.add(mat(hex(0x1a3038), 0.1, 0, TEX.water, [0, 0, 0], 0.93), (g) =>
    g.disc(17, 40, compose(58, 0.12, 74)));
  b.add(dirtM, (g) => g.ring(16.4, 19.5, 40, compose(58, 0.05, 74)));
  // arena do Malachar
  b.add(stoneDarkM, (g) => g.disc(19, 40, compose(0, 0.06, -96)));
  b.add(emberGroundM, (g) => g.ring(15.5, 18.6, 40, compose(0, 0.09, -96)));
  b.add(goldM, (g) => g.ring(6.8, 7.1, 40, compose(0, 0.1, -96)));

  // ---------- cidade: ruas, calçadas, praça ----------
  const cityZ = 56;
  b.add(cobbleM, (g) => {
    g.plane(11, 86, compose(0, 0.06, cityZ)); // avenida N-S
    g.plane(84, 11, compose(0, 0.06, cityZ)); // avenida E-O
    g.disc(15, 36, compose(0, 0.07, cityZ)); // praça
    g.plane(11, 40, compose(0, 0.06, 8)); // até o portão
  });
  b.add(sidewalkM, (g) => {
    for (const s of [-1, 1]) {
      g.box(2.6, 0.14, 86, compose(s * 6.8, 0.07, cityZ));
      g.box(84, 0.14, 2.6, compose(0, 0.07, cityZ + s * 6.8));
      g.box(2.6, 0.14, 40, compose(s * 6.8, 0.07, 8));
    }
    g.ring(15, 17.4, 36, compose(0, 0.08, cityZ));
  });

  // fonte da praça com estátua
  b.add(stoneM, (g) => {
    g.cyl(3.4, 3.8, 0.9, 18, compose(0, 0.45, cityZ));
    g.cyl(0.5, 0.8, 2.2, 10, compose(0, 1.6, cityZ));
    g.cyl(1.7, 1.2, 0.4, 16, compose(0, 2.8, cityZ));
  });
  bt.add(mat(hex(0x1a3038), 0.1, 0, TEX.water, [0, 0, 0], 0.92), (g) =>
    g.disc(3.1, 24, compose(0, 0.82, cityZ)));
  b.add(mat(hex(0x8a8f98), 0.6, 0.3, TEX.stone), (g) => {
    g.box(0.55, 1.5, 0.4, compose(0, 3.9, cityZ));
    g.sphere(0.26, 9, 7, compose(0, 4.95, cityZ, 0, 0, 0, 0.88, 1.12, 0.95));
    g.box(0.16, 1.5, 0.16, compose(0.55, 4.6, cityZ, 0, 0, -0.7));
    g.box(0.07, 1.9, 0.03, compose(1.05, 5.4, cityZ, 0, 0, -0.25));
  });
  collide(0, cityZ, 4.1, true);

  // ---------- casas e lojas ----------
  function house(
    x: number, z: number, ry: number, w: number, d: number, h: number,
    wall: typeof plasterM, roof: typeof roofRedM, shop?: { sign: string; sub: string },
  ) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const local = (lx: number, lz: number): [number, number] =>
      [x + lx * c + lz * s, z - lx * s + lz * c];
    b.add(stoneDarkM, (g) => g.box(w + 0.5, 0.7, d + 0.5, compose(x, 0.35, z, ry)));
    b.add(wall, (g) => {
      g.box(w, h, d, compose(x, 0.7 + h / 2, z, ry));
      if (h > 4.2) g.box(w * 0.92, 1.6, d * 0.92, compose(x, 0.7 + h + 0.8, z, ry));
    });
    // vigas de enxaimel
    b.add(timberM, (g) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const [px, pz] = local(sx * (w / 2 - 0.12), sz * (d / 2 - 0.12));
        g.box(0.26, h, 0.26, compose(px, 0.7 + h / 2, pz, ry));
      }
      for (const yy of [1.1, 0.7 + h - 0.2]) {
        const [fx, fz] = local(0, d / 2 + 0.03);
        g.box(w, 0.24, 0.1, compose(fx, yy, fz, ry));
        const [bx, bz] = local(0, -d / 2 - 0.03);
        g.box(w, 0.24, 0.1, compose(bx, yy, bz, ry));
      }
    });
    const roofY = 0.7 + h + (h > 4.2 ? 1.6 : 0);
    b.add(roof, (g) => g.prism(w + 1.1, Math.min(2.6, w * 0.42), d + 1.1, compose(x, roofY, z, ry)));
    b.add(timberM, (g) => g.box(0.22, 0.22, d + 1.2, compose(x, roofY + Math.min(2.6, w * 0.42) + 0.05, z, ry)));
    // chaminé
    const [chx, chz] = local(w * 0.28, 0);
    b.add(stoneM, (g) => g.box(0.7, 1.8, 0.7, compose(chx, roofY + 1.5, chz, ry)));
    // porta + janelas acesas
    const [dx, dz] = local(shop ? -w * 0.26 : 0, d / 2 + 0.06);
    b.add(doorM, (g) => g.box(1.15, 2.3, 0.12, compose(dx, 1.85, dz, ry)));
    b.add(goldM, (g) => g.sphere(0.06, 6, 5, compose(dx + 0.38 * c, 1.85, dz - 0.38 * s)));
    const wins: [number, number][] = shop
      ? [[w * 0.24, 1.9], [-w * 0.3, 0.7 + h - 0.9], [w * 0.3, 0.7 + h - 0.9]]
      : [[-w * 0.3, 2.1], [w * 0.3, 2.1], [0, 0.7 + h - 0.9]];
    for (const [lx, ly] of wins) {
      const [wx, wz] = local(lx, d / 2 + 0.05);
      const lit = rng() > 0.25;
      b.add(lit ? windowM : windowDarkM, (g) => g.box(0.85, 1.15, 0.1, compose(wx, ly, wz, ry)));
      b.add(timberM, (g) => {
        g.box(0.95, 0.1, 0.14, compose(wx, ly + 0.62, wz, ry));
        g.box(0.95, 0.1, 0.14, compose(wx, ly - 0.62, wz, ry));
        g.box(0.07, 1.15, 0.12, compose(wx, ly, wz, ry));
      });
      if (lit) lightAnchors.push({ pos: [wx + s * 1.2, ly, wz + c * 1.2], color: [1.0, 0.55, 0.2], radius: 9 });
    }
    if (shop) {
      // toldo + balcão + placa
      const [ax, az] = local(w * 0.18, d / 2 + 1.1);
      b.add(mat(hex(0x5a2e3a), 0.95, 0, TEX.cloth), (g) =>
        g.box(w * 0.62, 0.08, 2.4, compose(ax, 3.15, az, ry, 0.28)));
      const [cx2, cz2] = local(w * 0.18, d / 2 + 0.9);
      b.add(woodM, (g) => g.box(w * 0.55, 1.05, 0.8, compose(cx2, 0.55, cz2, ry)));
      const [sx2, sz2] = local(0, d / 2 + 0.32);
      const signGeo = new Geo();
      signGeo.plane(3.4, 1.06, compose(0, 0, 0, 0, Math.PI / 2));
      // plano vertical: gira X 90 — refeito abaixo com caixa fina texturizada via quad próprio
      const g2 = new Geo();
      const m = compose(sx2, 0.7 + h - 0.35, sz2, ry);
      g2.box(3.4, 1.06, 0.08, m);
      const { vao, count } = r.uploadGeo(g2);
      textured.push({
        mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
        tex: signTexture(r, shop.sign, shop.sub),
      });
      void signGeo;
    }
    collide(x, z, Math.max(w, d) * 0.62, true);
  }

  const shops: [number, number, number, string, string][] = [
    [-13, cityZ - 13, Math.PI / 2, "MERCADOR", "Ivar · compra e vende"],
    [13, cityZ - 13, -Math.PI / 2, "FERREIRO", "aço de Valdris"],
    [-13, cityZ + 13, Math.PI / 2, "POÇÕES", "ervas e elixires"],
    [13, cityZ + 13, -Math.PI / 2, "TABERNA", "o Eclipse Cheio"],
  ];
  for (const [x, z, ry, sign, sub] of shops) {
    house(x, z, ry, 9, 8, 4.6, plasterM, roofSlateM, { sign, sub });
  }
  // quarteirões residenciais espaçados
  const blocks: [number, number, number][] = [
    [-24, cityZ - 14, Math.PI / 2], [-24, cityZ + 2, Math.PI / 2], [-24, cityZ + 16, Math.PI / 2],
    [24, cityZ - 14, -Math.PI / 2], [24, cityZ + 2, -Math.PI / 2], [24, cityZ + 16, -Math.PI / 2],
    [-14, cityZ - 26, 0], [14, cityZ - 26, 0], [-14, cityZ + 27, Math.PI], [14, cityZ + 27, Math.PI],
    [-30, cityZ - 26, 0.4], [30, cityZ - 26, -0.4], [-30, cityZ + 27, Math.PI - 0.4], [30, cityZ + 27, Math.PI + 0.4],
    [-38, cityZ + 4, Math.PI / 2], [38, cityZ + 4, -Math.PI / 2],
  ];
  const roofs = [roofRedM, roofSlateM, roofMossM];
  blocks.forEach(([x, z, ry], i) => {
    house(x, z, ry, rr(7.5, 9.5), rr(7, 8.5), i % 3 === 0 ? 5.2 : 3.9,
      i % 2 ? plaster2M : plasterM, roofs[i % 3] as typeof roofRedM);
  });

  // catedral ao norte da praça (portal ogival, rosácea, torres)
  {
    const x = 0, z = cityZ - 30;
    b.add(stoneM, (g) => {
      g.box(14, 9, 20, compose(x, 4.5, z));
      g.box(10, 6, 8, compose(x, 3, z + 13));
    });
    b.add(roofSlateM, (g) => {
      g.prism(15, 5, 21, compose(x, 9, z));
      g.prism(11, 3.4, 9, compose(x, 6, z + 13));
    });
    for (const sx of [-1, 1]) {
      b.add(stoneM, (g) => g.cyl(2.2, 2.6, 15, 10, compose(x + sx * 8.5, 7.5, z + 8)));
      b.add(roofSlateM, (g) => g.cone(2.9, 5.5, 10, compose(x + sx * 8.5, 17.7, z + 8)));
      b.add(windowM, (g) => g.box(0.9, 2.6, 0.15, compose(x + sx * 8.5, 11.5, z + 10.4)));
      collide(x + sx * 8.5, z + 8, 2.9, true);
    }
    // rosácea emissiva + portal
    b.add(mat(hex(0x2a1a4a), 0.4, 0, TEX.flat, [0.45, 0.25, 0.9]), (g) =>
      g.cyl(1.9, 1.9, 0.25, 18, compose(x, 7.6, z + 17.1, 0, Math.PI / 2)));
    b.add(goldM, (g) => g.ring(1.9, 2.15, 18, compose(x, 7.6, z + 17.25, 0, Math.PI / 2)));
    b.add(doorM, (g) => g.box(3.2, 5.2, 0.3, compose(x, 2.6, z + 17.1)));
    b.add(stoneDarkM, (g) => {
      g.box(4.6, 0.8, 0.6, compose(x, 5.6, z + 17.1));
      for (const sx of [-1, 1]) g.cyl(0.45, 0.55, 5.6, 8, compose(x + sx * 2.3, 2.8, z + 17.2));
    });
    lightAnchors.push({ pos: [x, 4, z + 19], color: [0.6, 0.4, 1.0], radius: 16 });
    collide(x, z, 11, true);
    collide(x, z + 13, 6.5, true);
  }

  // muralha da cidade + portão norte
  function wallRun(x0: number, z0: number, x1: number, z1: number) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ry = Math.atan2(x1 - x0, z1 - z0);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    b.add(stoneM, (g) => {
      g.box(1.6, 6.5, len, compose(mx, 3.25, mz, ry));
      const n = Math.floor(len / 2.2);
      for (let i = 0; i <= n; i++) {
        const t = n === 0 ? 0.5 : i / n;
        g.box(1.9, 1.1, 1.1, compose(x0 + (x1 - x0) * t, 7.0, z0 + (z1 - z0) * t, ry));
      }
    });
    const steps = Math.max(1, Math.floor(len / 3));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      collide(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, 1.7, true);
    }
  }
  wallRun(-44, 14, -7, 14);
  wallRun(7, 14, 44, 14);
  wallRun(-44, 14, -44, 96);
  wallRun(44, 14, 44, 96);
  wallRun(-44, 96, 44, 96);
  for (const sx of [-1, 1]) {
    b.add(stoneM, (g) => g.cyl(3, 3.6, 11, 12, compose(sx * 7.5, 5.5, 14)));
    b.add(roofSlateM, (g) => g.cone(4.1, 4.6, 12, compose(sx * 7.5, 13.3, 14)));
    b.add(windowM, (g) => g.box(0.8, 1.8, 0.15, compose(sx * 7.5, 8.6, 10.6)));
    collide(sx * 7.5, 14, 3.8, true);
    torches.push([sx * 5.6, 3.4, 11.5]);
  }
  b.add(stoneDarkM, (g) => g.box(15, 1.6, 2.2, compose(0, 8.6, 14)));
  {
    const g2 = new Geo();
    g2.box(8.5, 1.5, 0.15, compose(0, 8.6, 12.8));
    const { vao, count } = r.uploadGeo(g2);
    textured.push({
      mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
      tex: signTexture(r, "VALDRIS", "cidade dos exilados"),
    });
  }

  // postes de luz da cidade
  function lamp(x: number, z: number) {
    b.add(ironM, (g) => {
      g.cyl(0.09, 0.14, 3.6, 7, compose(x, 1.8, z));
      g.box(0.42, 0.55, 0.42, compose(x, 3.85, z));
      g.cone(0.42, 0.35, 4, compose(x, 4.3, z, Math.PI / 4));
    });
    b.add(mat(hex(0x331f08), 0.4, 0, TEX.flat, [1.05, 0.55, 0.16]), (g) =>
      g.box(0.3, 0.42, 0.3, compose(x, 3.85, z)));
    lightAnchors.push({ pos: [x, 3.9, z], color: [1.0, 0.58, 0.22], radius: 13 });
    collide(x, z, 0.35);
  }
  for (const z of [22, 36, 70, 84]) { lamp(-6.2, z); lamp(6.2, z); }
  for (const x of [-32, -20, 20, 32]) { lamp(x, cityZ - 6.2); lamp(x, cityZ + 6.2); }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    lamp(Math.cos(a) * 16.2, cityZ + Math.sin(a) * 16.2);
  }

  // barracas de mercado + caixas/barris
  for (const [x, z, ry] of [[-11, cityZ - 6, 0.4], [11, cityZ + 6, -2.7], [-11, cityZ + 7, 2.8]] as [number, number, number][]) {
    b.add(woodM, (g) => {
      g.box(3.4, 1.0, 1.6, compose(x, 0.5, z, ry));
      for (const sx of [-1, 1]) for (const sz of [-1, 1])
        g.cyl(0.06, 0.06, 2.6, 5, compose(x + sx * 1.6, 1.3, z + sz * 0.8, ry));
    });
    b.add(mat(hex(0x7a3040), 0.95, 0, TEX.cloth), (g) =>
      g.prism(3.9, 0.9, 2.3, compose(x, 2.6, z, ry)));
    b.add(mat(hex(0xc9853a), 0.8, 0, TEX.flat), (g) => {
      for (let i = 0; i < 6; i++) g.sphere(0.17, 7, 5, compose(x - 1.2 + i * 0.48, 1.15, z));
    });
    collide(x, z, 1.9);
  }
  for (let i = 0; i < 26; i++) {
    const x = rr(-40, 40), z = rr(20, 92);
    if (Math.abs(x) < 9 || Math.abs(z - cityZ) < 9) continue;
    if (rng() > 0.5) {
      b.add(woodM, (g) => g.box(0.9, 0.9, 0.9, compose(x, 0.45, z, rr(0, 3))));
    } else {
      b.add(woodM, (g) => g.cyl(0.42, 0.48, 1.05, 10, compose(x, 0.53, z)));
      b.add(ironM, (g) => g.cyl(0.5, 0.5, 0.09, 10, compose(x, 0.85, z)));
    }
    collide(x, z, 0.7);
  }

  // ---------- árvores gigantes e vegetação ----------
  function pine(x: number, z: number, s: number, ash = false) {
    b.add(barkM, (g) => {
      g.cyl(0.32 * s, 0.55 * s, 5.5 * s, 8, compose(x, 2.75 * s, z));
      g.cyl(0.7 * s, 0.95 * s, 0.8 * s, 8, compose(x, 0.4 * s, z));
    });
    const lm = ash ? leafAshM : leafDarkM;
    b.add(lm, (g) => {
      g.cone(2.6 * s, 5.2 * s, 9, compose(x, 7.2 * s, z));
      g.cone(2.0 * s, 4.4 * s, 9, compose(x, 9.6 * s, z));
      g.cone(1.35 * s, 3.6 * s, 8, compose(x, 11.8 * s, z));
    });
    collide(x, z, 0.85 * s, true);
  }
  function oak(x: number, z: number, s: number, ash = false) {
    b.add(barkM, (g) => {
      g.cyl(0.45 * s, 0.8 * s, 4.6 * s, 9, compose(x, 2.3 * s, z));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rr(0, 1);
        g.cyl(0.12 * s, 0.24 * s, 2.6 * s, 6,
          compose(x + Math.cos(a) * 1.1 * s, 5.2 * s, z + Math.sin(a) * 1.1 * s, 0, Math.sin(a) * 0.7, -Math.cos(a) * 0.7));
      }
    });
    const lm = ash ? leafAshM : leafM;
    b.add(lm, (g) => {
      g.sphere(2.9 * s, 10, 7, compose(x, 7.6 * s, z, 0, 0, 0, 1, 0.82, 1));
      g.sphere(2.1 * s, 9, 6, compose(x + 1.9 * s, 6.6 * s, z + 0.8 * s));
      g.sphere(1.9 * s, 9, 6, compose(x - 1.8 * s, 6.9 * s, z - 0.7 * s));
      g.sphere(1.6 * s, 8, 6, compose(x + 0.4 * s, 9.2 * s, z - 1.2 * s));
    });
    collide(x, z, 1.0 * s, true);
  }
  const clearOfCity = (x: number, z: number) => !(Math.abs(x) < 48 && z > 8 && z < 102);
  const clearOfRoad = (x: number, z: number) => Math.abs(x) > 8 || z > 16;
  let placed = 0;
  for (let i = 0; i < 900 && placed < 165; i++) {
    const a = rr(0, Math.PI * 2), rad = rr(18, 112);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.92 - 4;
    if (!clearOfCity(x, z) || !clearOfRoad(x, z)) continue;
    if (Math.hypot(x - 58, z - 74) < 21) continue;
    if (Math.hypot(x, z + 96) < 24) continue;
    if (Math.hypot(x, z + 55) < 15) continue;
    const forest = x < -25;
    const ashZone = x > 35;
    if (!forest && !ashZone && rng() > 0.35) continue;
    const s = rr(0.85, 1.5);
    if (rng() > 0.45) pine(x, z, s, ashZone); else oak(x, z, s, ashZone);
    placed++;
  }
  // árvores da cidade (praça e avenidas, copa alta)
  for (const [x, z] of [[-18, cityZ - 18], [18, cityZ - 18], [-18, cityZ + 18], [18, cityZ + 18],
    [-34, cityZ - 10], [34, cityZ + 10], [-10, 30], [10, 30]] as [number, number][]) {
    oak(x, z, 1.05);
  }
  // grama e flores
  const grassM = mat(hex(0x39512a), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
  b.add(grassM, (g) => {
    for (let i = 0; i < 620; i++) {
      const a = rr(0, Math.PI * 2), rad = rr(6, 114);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.92 - 4;
      if (!clearOfCity(x, z) && rng() > 0.15) continue;
      const s = rr(0.5, 1.1);
      g.cone(0.32 * s, 0.85 * s, 5, compose(x, 0.4 * s, z, rr(0, 3)));
    }
  });
  b.add(mat(hex(0xb85a7a), 0.8, 0, TEX.flat, [0.12, 0.02, 0.05]), (g) => {
    for (let i = 0; i < 160; i++) {
      const x = rr(-95, 30), z = rr(-70, 95);
      if (!clearOfCity(x, z)) continue;
      g.sphere(0.09, 6, 5, compose(x, 0.32, z));
    }
  });
  // rochas
  for (let i = 0; i < 90; i++) {
    const a = rr(0, Math.PI * 2), rad = rr(20, 112);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.92 - 4;
    if (!clearOfCity(x, z) || !clearOfRoad(x, z)) continue;
    const s = rr(0.5, 2.2);
    b.add(rockM, (g) =>
      g.sphere(s, 8, 6, compose(x, s * 0.35, z, rr(0, 3), 0, 0, 1, rr(0.55, 0.85), rr(0.7, 1.1))));
    if (s > 0.9) collide(x, z, s * 0.95, true);
  }

  // ---------- cripta (norte) + cemitério ----------
  {
    const x = 0, z = -55;
    b.add(stoneDarkM, (g) => {
      g.box(16, 7, 12, compose(x, 3.5, z));
      g.box(20, 1.2, 16, compose(x, 0.6, z));
    });
    b.add(stoneM, (g) => {
      g.prism(17, 4, 13, compose(x, 7, z));
      for (const sx of [-1, 1]) {
        g.cyl(1.5, 1.9, 10, 10, compose(x + sx * 8.5, 5, z + 5));
        g.cone(2.2, 3.4, 10, compose(x + sx * 8.5, 11.7, z + 5));
        g.cyl(0.5, 0.65, 6.5, 8, compose(x + sx * 3.4, 3.25, z + 7.2));
      }
      g.box(8.6, 1.1, 1.4, compose(x, 6.8, z + 7.2));
    });
    b.add(mat(hex(0x07070c), 0.9, 0, TEX.flat), (g) =>
      g.box(3.6, 5.4, 0.4, compose(x, 2.7, z + 6.1)));
    b.add(mat(hex(0x2a1a4a), 0.4, 0, TEX.flat, [0.5, 0.3, 1.0]), (g) =>
      g.cyl(1.3, 1.3, 0.25, 16, compose(x, 8.6, z + 6.2, 0, Math.PI / 2)));
    torches.push([-4.6, 3.2, z + 7.6], [4.6, 3.2, z + 7.6]);
    collide(x, z, 9.5, true);
    collide(x - 8.5, z + 5, 2.2, true);
    collide(x + 8.5, z + 5, 2.2, true);
    const g2 = new Geo();
    g2.box(6.4, 1.2, 0.15, compose(0, 6.8, z + 8.0));
    const { vao, count } = r.uploadGeo(g2);
    textured.push({
      mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
      tex: signTexture(r, "CRIPTA", "do Arquiteto"),
    });
    // lápides
    for (let i = 0; i < 34; i++) {
      const gx = rr(-26, 26), gz = z + rr(12, 30);
      if (Math.abs(gx) < 5) continue;
      b.add(stoneM, (g) => {
        g.box(0.75, rr(0.9, 1.5), 0.18, compose(gx, 0.6, gz, rr(-0.4, 0.4), rr(-0.12, 0.12)));
        g.box(0.95, 0.3, 0.5, compose(gx, 0.15, gz));
      });
    }
    // cerca do cemitério
    b.add(ironM, (g) => {
      for (let x2 = -28; x2 <= 28; x2 += 1.4) {
        if (Math.abs(x2) < 4.5) continue;
        g.cyl(0.035, 0.035, 1.7, 4, compose(x2, 0.85, z + 32));
        g.cone(0.09, 0.3, 4, compose(x2, 1.85, z + 32));
      }
      g.box(24, 0.07, 0.07, compose(-16.2, 1.35, z + 32));
      g.box(24, 0.07, 0.07, compose(16.2, 1.35, z + 32));
    });
  }

  // ruínas NE + santuário
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const x = 56 + Math.cos(a) * 11, z = -52 + Math.sin(a) * 11;
    const h = rr(2.5, 6.5);
    b.add(stoneM, (g) => {
      g.cyl(0.65, 0.8, h, 9, compose(x, h / 2, z));
      g.box(1.7, 0.5, 1.7, compose(x, h + 0.25, z, a));
      g.box(1.8, 0.6, 1.8, compose(x, 0.3, z, a));
    });
    collide(x, z, 1.1, true);
  }
  b.add(stoneDarkM, (g) => g.disc(12.5, 28, compose(56, 0.05, -52)));

  // arena: pilares quebrados + estátuas do eclipse
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0) continue;
    const x = Math.cos(a) * 17.5, z = -96 + Math.sin(a) * 17.5;
    const h = rr(4, 8);
    b.add(stoneDarkM, (g) => {
      g.cyl(0.85, 1.1, h, 9, compose(x, h / 2, z));
      g.box(2.2, 0.7, 2.2, compose(x, h + 0.35, z, a));
    });
    torches.push([x, h + 1.1, z]);
    collide(x, z, 1.4, true);
  }
  // portão da arena (abre com a Chave de Cinzas)
  b.add(stoneDarkM, (g) => {
    for (const sx of [-1, 1]) g.box(2.2, 9, 2.2, compose(sx * 4.4, 4.5, -76));
    g.box(11, 1.8, 2.4, compose(0, 9.6, -76));
  });
  b.add(mat(hex(0x2a1a4a), 0.4, 0, TEX.flat, [0.55, 0.3, 1.1]), (g) =>
    g.cyl(1.5, 1.5, 0.3, 18, compose(0, 9.6, -74.7, 0, Math.PI / 2)));
  collide(-4.4, -76, 1.8, true);
  collide(4.4, -76, 1.8, true);
  torches.push([-4.4, 6.4, -74.6], [4.4, 6.4, -74.6]);

  // aldeia SW (casas simples)
  for (const [x, z, ry] of [[-56, 66, 0.6], [-64, 58, 1.2], [-48, 58, -0.4], [-58, 76, 2.6]] as [number, number, number][]) {
    house(x, z, ry, 7, 6.5, 3.6, plaster2M, roofMossM);
  }
  // moinho
  {
    const x = -70, z = 40;
    b.add(stoneM, (g) => g.cyl(3.2, 4.2, 11, 12, compose(x, 5.5, z)));
    b.add(roofRedM, (g) => g.cone(4.4, 3.6, 12, compose(x, 12.8, z)));
    b.add(woodM, (g) => {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.6;
        g.box(0.5, 6.4, 0.12, compose(x + Math.cos(a) * 3.1, 9.6 + Math.sin(a) * 3.1, z + 3.4, 0, 0, a + Math.PI / 2));
      }
    });
    collide(x, z, 4.6, true);
  }

  // montanhas fechando o mundo + pinheiros distantes
  const mountM = mat(hex(0x303644), 0.95, 0, TEX.stone);
  const snowM = mat(hex(0x93a5bc), 0.7, 0, TEX.flat);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    const rad = rr(126, 148);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.94 - 4;
    const h = rr(26, 52), w = rr(20, 36);
    b.add(mountM, (g) => g.cone(w, h, 7, compose(x, h / 2 - 2, z, rr(0, 3))));
    b.add(snowM, (g) => g.cone(w * 0.34, h * 0.34, 7, compose(x, h - h * 0.17 - 2, z, rr(0, 3))));
  }
  for (let i = 0; i < 70; i++) {
    const a = rr(0, Math.PI * 2), rad = rr(114, 124);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.94 - 4;
    pine(x, z, rr(1.2, 1.9), x > 40);
  }


  // ---------- props de detalhe (AAA): estandartes, cercas, poças, troncos ----------
  const bannerM = mat(hex(0x4a1e2e), 0.95, 0, TEX.cloth);
  const banner2M = mat(hex(0x2e2a55), 0.95, 0, TEX.cloth);
  for (const [x, y, z, ry, m] of [
    [-3.4, 6.4, cityZ - 12.6, 0, bannerM], [3.4, 6.4, cityZ - 12.6, 0, banner2M],
    [-5.8, 5.6, 12.6, 0, banner2M], [5.8, 5.6, 12.6, 0, bannerM],
    [-6.4, 5.2, cityZ - 6.4, Math.PI / 2, bannerM], [6.4, 5.2, cityZ + 6.4, Math.PI / 2, banner2M],
  ] as [number, number, number, number, typeof bannerM][]) {
    b.add(ironM, (g) => g.box(1.5, 0.09, 0.09, compose(x, y + 1.15, z, ry)));
    b.add(m, (g) => {
      g.box(1.3, 2.3, 0.05, compose(x, y, z, ry));
      g.cone(0.42, 0.7, 4, compose(x, y - 1.45, z, ry + Math.PI / 4, Math.PI));
    });
    b.add(goldM, (g) => g.cyl(0.3, 0.3, 0.06, 12, compose(x, y + 0.45, z, ry, Math.PI / 2)));
  }
  // cercas ao longo da estrada norte e da aldeia
  for (let z = 8; z > -68; z -= 3.1) {
    for (const sx of [-1, 1]) {
      if (rng() < 0.18) continue;
      const x = sx * rr(5.6, 6.6);
      b.add(timberM, (g) => {
        g.box(0.16, 1.15, 0.16, compose(x, 0.58, z, rr(-0.06, 0.06)));
        g.box(0.1, 0.14, 3.1, compose(x, 0.92, z - 1.55));
        g.box(0.1, 0.14, 3.1, compose(x, 0.52, z - 1.55));
      });
    }
  }
  // poças reflexivas na cidade/estrada
  bt.add(mat(hex(0x1a3038), 0.08, 0, TEX.water, [0, 0, 0], 0.9), (g) => {
    for (const [x, z, rad] of [[3.4, 40, 1.9], [-3.8, 66, 1.6], [2.2, -18, 2.2], [-2.6, -38, 1.8],
      [14, cityZ + 3, 2.0], [-16, cityZ - 3, 1.7], [4.5, 84, 1.5]] as [number, number, number][]) {
      g.disc(rad, 22, compose(x, 0.1, z, 0, 0, 0, 1, 1, 0.72));
    }
  });
  // troncos caídos + cogumelos luminosos na floresta, cristais nas ruínas
  for (let i = 0; i < 16; i++) {
    const x = rr(-92, -30), z = rr(-58, 62);
    if (!clearOfCity(x, z)) continue;
    b.add(barkM, (g) => g.cyl(0.32, 0.42, rr(3.4, 5.6), 8, compose(x, 0.38, z, rr(0, 3), 0, Math.PI / 2)));
    collide(x, z, 1.1);
  }
  b.add(mat(hex(0x2a4a5a), 0.6, 0, TEX.flat, [0.15, 0.75, 0.85]), (g) => {
    for (let i = 0; i < 90; i++) {
      const x = rr(-96, -26), z = rr(-62, 70);
      if (!clearOfCity(x, z)) continue;
      const sc = rr(0.7, 1.5);
      g.cyl(0.05 * sc, 0.07 * sc, 0.3 * sc, 5, compose(x, 0.15 * sc, z));
      g.cone(0.17 * sc, 0.16 * sc, 7, compose(x, 0.36 * sc, z));
    }
  });
  b.add(mat(hex(0x3a2a6a), 0.25, 0.2, TEX.flat, [0.4, 0.22, 0.95]), (g) => {
    for (const [cx, cz] of [[56, -52], [0, -96], [-84, -46], [80, -30]] as [number, number][]) {
      for (let i = 0; i < 7; i++) {
        const a = rr(0, 6.28), rad = rr(3, 10);
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        const h = rr(0.7, 1.9);
        g.cone(0.24, h, 5, compose(x, h / 2, z, rr(0, 3), rr(-0.25, 0.25), rr(-0.25, 0.25)));
      }
    }
  });
  // lanternas de pedra na estrada norte + velas no cemitério
  for (const z of [-8, -26, -44, -62]) {
    for (const sx of [-1, 1]) {
      const x = sx * 4.9;
      b.add(stoneDarkM, (g) => {
        g.box(0.55, 1.5, 0.55, compose(x, 0.75, z));
        g.box(0.85, 0.18, 0.85, compose(x, 1.95, z));
        g.cone(0.62, 0.5, 4, compose(x, 2.28, z, Math.PI / 4));
      });
      b.add(mat(hex(0x331f08), 0.4, 0, TEX.flat, [1.05, 0.55, 0.16]), (g) =>
        g.box(0.4, 0.42, 0.4, compose(x, 1.68, z)));
      lightAnchors.push({ pos: [x, 1.8, z], color: [1.0, 0.58, 0.22], radius: 12 });
      collide(x, z, 0.5);
    }
  }
  b.add(mat(hex(0xe8ddc8), 0.7, 0, TEX.flat, [0.5, 0.3, 0.08]), (g) => {
    for (let i = 0; i < 26; i++) {
      const x = rr(-24, 24), z = -55 + rr(13, 29);
      if (Math.abs(x) < 5) continue;
      g.cyl(0.05, 0.06, rr(0.18, 0.4), 5, compose(x, 0.2, z));
    }
  });
  // carroça quebrada na estrada
  {
    const x = 7.5, z = -30, ry = 0.5;
    b.add(woodM, (g) => {
      g.box(2.2, 0.18, 3.4, compose(x, 1.0, z, ry, 0, 0.06));
      g.box(2.2, 0.7, 0.14, compose(x, 1.4, z - 1.6, ry));
      g.box(0.14, 0.7, 3.4, compose(x - 1.05, 1.4, z, ry));
      g.box(0.14, 0.7, 3.4, compose(x + 1.05, 1.4, z, ry));
    });
    b.add(timberM, (g) => {
      g.cyl(0.72, 0.72, 0.14, 12, compose(x - 1.25, 0.72, z + 1.1, 0, 0, Math.PI / 2));
      g.cyl(0.72, 0.72, 0.14, 12, compose(x + 1.25, 0.72, z + 1.1, 0, 0, Math.PI / 2));
      g.cyl(0.6, 0.6, 0.14, 12, compose(x + 2.1, 0.14, z - 1.8, 0, Math.PI / 2));
    });
    collide(x, z, 2.0, true);
  }

  // feixes de luz volumétrica (shafts) na floresta e na catedral
  const shaftM = mat(hex(0xffc088), 1, 0, TEX.flat, [0.85, 0.45, 0.14], 0.045);
  bt.add(shaftM, (g) => {
    const spots: [number, number][] = [[-52, -6], [-66, 18], [-44, -30], [0, cityZ - 12], [56, -52], [-58, 66]];
    for (const [x, z] of spots) {
      g.cyl(1.2, 4.2, 26, 10, compose(x, 12, z, 0, 0.32, 0.5));
    }
  });

  // tochas: suporte + chama emissiva + âncora de luz
  for (const [x, y, z] of torches) {
    b.add(ironM, (g) => g.cyl(0.05, 0.07, 0.7, 6, compose(x, y - 0.45, z)));
    b.add(mat(hex(0x331a06), 0.5, 0, TEX.flat, [1.7, 0.75, 0.18]), (g) =>
      g.cone(0.17, 0.55, 7, compose(x, y + 0.1, z)));
    lightAnchors.push({ pos: [x, y + 0.3, z], color: [1.0, 0.52, 0.18], radius: 15 });
  }
  // brasa da arena e do lago
  lightAnchors.push({ pos: [0, 2.5, -96], color: [1.0, 0.4, 0.12], radius: 30 });
  lightAnchors.push({ pos: [0, 3, -48], color: [0.55, 0.35, 1.0], radius: 18 });

  return {
    opaque: r.uploadBatch(b),
    transparent: r.uploadBatch(bt),
    textured,
    colliders,
    camBlockers,
    lightAnchors,
    torches,
  };
}

export const WORLD_RADIUS = 116;
export const CITY = { x: 0, z: 56, gateZ: 14, half: 44 };
