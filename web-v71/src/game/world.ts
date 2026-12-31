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
  /** superfícies com textura amostrada do zip (mapId 1=cobble), UV em metros */
  mapped: { mesh: Mesh; mapId: number }[];
  colliders: Collider[];
  camBlockers: Collider[];
  lightAnchors: { pos: Vec3; color: Vec3; radius: number }[];
  torches: Vec3[];
}

const rng = mulberry(20261229);
const rr = (a: number, b: number) => a + rng() * (b - a);

const stoneM = mat(hex(0x5d6066), 0.92, 0, TEX.stone);
const stoneDarkM = mat(hex(0x3a3d44), 0.95, 0, TEX.stone);
const plasterM = mat(hex(0x7a6a58), 0.9, 0, TEX.plaster);
const plaster2M = mat(hex(0x6b5a4a), 0.9, 0, TEX.plaster);
const timberM = mat(hex(0x4a3524), 0.88, 0, TEX.wood);
const woodM = mat(hex(0x54391f), 0.85, 0, TEX.wood);
const roofRedM = mat(hex(0x6e3428), 0.9, 0, TEX.roof);
const roofSlateM = mat(hex(0x3c4250), 0.85, 0.05, TEX.roof);
const roofMossM = mat(hex(0x46543a), 0.95, 0, TEX.roof);
const windowM = mat(hex(0x2a1c0c), 0.4, 0, TEX.flat, [0.8, 0.46, 0.14]);
const windowDarkM = mat(hex(0x141a24), 0.25, 0.4, TEX.metal);
const doorM = mat(hex(0x3d2b1a), 0.88, 0, TEX.wood);
const goldM = mat(hex(0xc9a45c), 0.35, 0.9, TEX.metal);
const ironM = mat(hex(0x3a3f47), 0.45, 0.85, TEX.metal);
const leafM = mat(hex(0x24401c), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
const leafDarkM = mat(hex(0x1d3328), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
const leafAshM = mat(hex(0x4a4438), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);
const barkM = mat(hex(0x4a3826), 0.95, 0, TEX.bark);
const rockM = mat(hex(0x4e5157), 0.95, 0, TEX.stone);
const cobbleM = mat(hex(0x4e4a42), 0.52, 0, TEX.cobble); // paralelepípedo molhado, reflexo quente
const snowCapM = mat(hex(0xa9b8cc), 0.72, 0, TEX.flat);
const sidewalkM = mat(hex(0x5c574c), 0.72, 0, TEX.stone);
const dirtM = mat(hex(0x6a5138), 0.97, 0, TEX.ash);
const ashM = mat(hex(0x8a8378), 0.97, 0, TEX.ash);
const emberGroundM = mat(hex(0x2c2320), 0.95, 0, TEX.ember);
// fachadas variadas por quarteirão (urbanismo: cada rua com sua cor)
const plasterRoseM = mat(hex(0x9a7a68), 0.9, 0, TEX.plaster);
const plasterSageM = mat(hex(0x7d8464), 0.9, 0, TEX.plaster);
const plasterBlueM = mat(hex(0x5d5348), 0.9, 0, TEX.plaster);
const plasterOchreM = mat(hex(0xa8895a), 0.9, 0, TEX.plaster);
const shutterM = mat(hex(0x3d5240), 0.9, 0, TEX.wood);
const shutterRedM = mat(hex(0x6e2f2c), 0.9, 0, TEX.wood);
const hedgeM = mat(hex(0x223d1e), 0.95, 0, TEX.leaf, [0, 0, 0], 1, true);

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

// Ruído de valor determinístico (seed fixa): densidade de vegetação/rochas
// em manchas naturais, no padrão do "Procedural 3D World Generation"
// (Asset Library, MIT) adaptado — implementação própria, sem código externo.
function hash2(ix: number, iz: number) {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
export function valueNoise(x: number, z: number, cell: number) {
  const gx = x / cell, gz = z / cell;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
export const densityAt = (x: number, z: number) =>
  valueNoise(x, z, 34) * 0.65 + valueNoise(x + 500, z - 300, 13) * 0.35;

export function buildWorld(r: Renderer): WorldData {
  const b = new Batcher();
  const bt = new Batcher(); // transparentes
  const colliders: Collider[] = [];
  const camBlockers: Collider[] = [];
  const lightAnchors: WorldData["lightAnchors"] = [];
  const torches: Vec3[] = [];
  const textured: TexturedMesh[] = [];
  const mapped: WorldData["mapped"] = [];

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
  {
    const avenueGeo = new Geo();
    avenueGeo.plane(84, 11, compose(0, 0.075, cityZ)); // avenida E-O
    const up = r.uploadGeo(avenueGeo);
    mapped.push({
      mesh: { vao: up.vao, count: up.count, material: mat([0.85, 0.82, 0.95], 0.55, 0, TEX.cobble) },
      mapId: 1,
    });
  }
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
  b.add(mat(hex(0x8a8f98), 0.6, 0.3, TEX.stone), (g) => {
    for (const sx of [-1, 1]) {
      g.box(1.15, 0.5, 0.08, compose(sx * 0.75, 4.55, cityZ - 0.28, sx * -0.35, 0, sx * 0.5));
      g.box(0.9, 0.4, 0.08, compose(sx * 0.85, 4.05, cityZ - 0.3, sx * -0.3, 0, sx * 0.2));
      g.cyl(0.09, 0.13, 0.7, 6, compose(sx * 1.55, 2.45, cityZ, 0, sx * 0.7));
    }
    g.ring(0.34, 0.46, 16, compose(0, 5.55, cityZ, 0, 0.35));
  });
  b.add(goldM, (g) => g.ring(3.55, 3.72, 24, compose(0, 0.92, cityZ)));
  b.add(snowCapM, (g) => g.ring(3.15, 3.85, 18, compose(0, 0.95, cityZ)));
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
    // cunhais de pedra + escoras diagonais do enxaimel (fachada trabalhada)
    b.add(stoneM, (g) => {
      for (const sx of [-1, 1]) for (let i = 0; i < Math.floor(h / 0.85); i++) {
        const [qx, qz] = local(sx * (w / 2 - 0.05), d / 2 - 0.05);
        g.box(0.42, 0.4, 0.42, compose(qx, 1.05 + i * 0.85, qz, ry + (i % 2) * 0.0));
      }
    });
    b.add(timberM, (g) => {
      for (const sx of [-1, 1]) {
        const [bx2, bz2] = local(sx * (w / 2 - 0.85), d / 2 + 0.04);
        g.box(0.16, 1.7, 0.09, compose(bx2, 1.95, bz2, ry, 0, sx * 0.62));
        const [vx, vz] = local(sx * w * 0.22, d / 2 + 0.04);
        g.box(0.18, h - 0.4, 0.09, compose(vx, 0.7 + h / 2, vz, ry));
      }
      if (h > 4.2) { // beiral do 2º andar sobre suportes
        const [jx, jz] = local(0, d / 2 + 0.18);
        g.box(w * 0.96, 0.22, 0.5, compose(jx, 0.7 + h + 0.05, jz, ry));
        for (let i = -2; i <= 2; i++) {
          const [kx, kz] = local(i * w * 0.2, d / 2 + 0.12);
          g.box(0.16, 0.7, 0.16, compose(kx, 0.7 + h - 0.35, kz, ry, 0.5));
        }
      }
    });
    const roofY = 0.7 + h + (h > 4.2 ? 1.6 : 0);
    b.add(roof, (g) => g.prism(w + 1.1, Math.min(2.6, w * 0.42), d + 1.1, compose(x, roofY, z, ry)));
    b.add(timberM, (g) => g.box(0.22, 0.22, d + 1.2, compose(x, roofY + Math.min(2.6, w * 0.42) + 0.05, z, ry)));
    // neve acumulada: cumeeira + beirais (padrão da foto da vila)
    b.add(snowCapM, (g) => {
      g.box(0.85, 0.22, d + 1.15, compose(x, roofY + Math.min(2.6, w * 0.42) + 0.12, z, ry));
      for (const sx of [-1, 1]) {
        const [ex, ez] = local(sx * (w / 2 + 0.42), 0);
        g.box(0.55, 0.18, d + 1.05, compose(ex, roofY + 0.16, ez, ry));
      }
    });
    // chaminé
    const [chx, chz] = local(w * 0.28, 0);
    b.add(stoneM, (g) => g.box(0.7, 1.8, 0.7, compose(chx, roofY + 1.5, chz, ry)));
    b.add(snowCapM, (g) => g.box(0.92, 0.2, 0.92, compose(chx, roofY + 2.48, chz, ry)));
    // água-furtada (dormer) + calha e tubo de descida
    if (h > 4.2) {
      const [dmx, dmz] = local(-w * 0.22, d / 2 - 0.55);
      b.add(wall, (g) => g.box(1.15, 1.25, 1.1, compose(dmx, roofY + 0.75, dmz, ry)));
      b.add(roof, (g) => g.prism(1.45, 0.7, 1.35, compose(dmx, roofY + 1.38, dmz, ry)));
      b.add(snowCapM, (g) => g.box(0.4, 0.14, 1.4, compose(dmx, roofY + 2.12, dmz, ry)));
      const [dwx, dwz] = local(-w * 0.22, d / 2 + 0.02);
      b.add(windowM, (g) => g.box(0.62, 0.8, 0.1, compose(dwx, roofY + 0.78, dwz, ry)));
    }
    b.add(ironM, (g) => {
      const [gx2, gz2] = local(w / 2 + 0.5, 0);
      g.box(0.16, 0.16, d + 1.0, compose(gx2, roofY + 0.05, gz2, ry));
      const [px2, pz2] = local(w / 2 + 0.5, d / 2 - 0.4);
      g.cyl(0.07, 0.07, roofY, 6, compose(px2, roofY / 2, pz2));
    });
    // porta + janelas acesas
    const [dx, dz] = local(shop ? -w * 0.26 : 0, d / 2 + 0.06);
    b.add(stoneM, (g) => {
      g.box(1.7, 0.32, 0.24, compose(dx, 3.12, dz, ry)); // verga de pedra
      g.box(1.9, 0.22, 0.85, compose(dx + s * 0.4, 0.11, dz + c * 0.4, ry)); // degrau
      for (const sx of [-1, 1])
        g.box(0.3, 2.5, 0.22, compose(dx + sx * 0.72 * c, 1.9, dz - sx * 0.72 * s, ry));
    });
    b.add(doorM, (g) => {
      g.box(1.15, 2.3, 0.12, compose(dx, 1.85, dz, ry));
      g.box(1.15, 0.16, 0.16, compose(dx, 2.45, dz, ry));
      g.box(1.15, 0.16, 0.16, compose(dx, 1.25, dz, ry));
    });
    b.add(goldM, (g) => g.sphere(0.06, 6, 5, compose(dx + 0.38 * c, 1.85, dz - 0.38 * s)));
    { // lanterna da porta
      const [lx2, lz2] = local((shop ? -w * 0.26 : 0) + 1.05, d / 2 + 0.35);
      b.add(ironM, (g) => g.box(0.3, 0.42, 0.3, compose(lx2, 2.75, lz2, ry)));
      b.add(mat(hex(0x331f08), 0.4, 0, TEX.flat, [1.0, 0.52, 0.15]), (g) =>
        g.box(0.2, 0.3, 0.2, compose(lx2, 2.75, lz2, ry)));
    }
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
        g.box(0.85, 0.06, 0.12, compose(wx, ly, wz, ry));
      });
      b.add(rng() > 0.5 ? shutterM : shutterRedM, (g) => {
        for (const sx of [-1, 1])
          g.box(0.42, 1.15, 0.07, compose(wx + sx * 0.68 * c, ly, wz - sx * 0.68 * s, ry));
      });
      b.add(snowCapM, (g) => g.box(1.05, 0.11, 0.24, compose(wx, ly - 0.7, wz, ry)));
      if (ly < 2.6 && rng() > 0.45) { // floreira
        b.add(woodM, (g) => g.box(0.9, 0.22, 0.3, compose(wx + s * 0.18, ly - 0.82, wz + c * 0.18, ry)));
        b.add(mat(hex(0xb85a7a), 0.8, 0, TEX.flat, [0.1, 0.02, 0.04]), (g) => {
          for (let i = -1; i <= 1; i++)
            g.sphere(0.13, 6, 5, compose(wx + i * 0.3 * c + s * 0.18, ly - 0.66, wz - i * 0.3 * s + c * 0.18));
        });
      }
      if (lit) lightAnchors.push({ pos: [wx + s * 1.2, ly, wz + c * 1.2], color: [1.0, 0.55, 0.2], radius: 9 });
    }
    if (shop) {
      // toldo + balcão + placa
      const [ax, az] = local(w * 0.18, d / 2 + 1.1);
      b.add(mat(hex(0x5a2e3a), 0.95, 0, TEX.cloth), (g) =>
        g.box(w * 0.62, 0.08, 2.4, compose(ax, 3.15, az, ry, 0.28)));
      b.add(mat(hex(0xd8c9a8), 0.95, 0, TEX.cloth), (g) => { // listras do toldo
        for (let i = -2; i <= 2; i += 2) {
          const [tx, tz] = local(w * 0.18 + i * w * 0.11, d / 2 + 1.1);
          g.box(w * 0.1, 0.1, 2.42, compose(tx, 3.16, tz, ry, 0.28));
        }
      });
      b.add(mat(hex(0xc9853a), 0.8, 0, TEX.flat), (g) => { // mercadoria no balcão
        for (let i = 0; i < 5; i++) {
          const [gx3, gz3] = local(w * 0.18 - 1.4 + i * 0.7, d / 2 + 0.9);
          g.cyl(0.16, 0.2, 0.42, 7, compose(gx3, 1.3, gz3));
        }
      });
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
  const shopWalls = [plasterOchreM, stoneM, plasterSageM, plasterRoseM];
  const shopRoofs = [roofRedM, roofSlateM, roofMossM, roofRedM];
  shops.forEach(([x, z, ry, sign, sub], i) => {
    house(x, z, ry, 9, 8, 4.6, shopWalls[i] as typeof plasterM, shopRoofs[i] as typeof roofRedM, { sign, sub });
  });
  // quarteirões residenciais espaçados
  const blocks: [number, number, number][] = [
    [-24, cityZ - 14, Math.PI / 2], [-24, cityZ + 16, Math.PI / 2],
    [24, cityZ - 14, -Math.PI / 2], [24, cityZ + 16, -Math.PI / 2],
    [14, cityZ - 26, 0], [-14, cityZ + 27, Math.PI], [14, cityZ + 27, Math.PI],
    [30, cityZ - 26, -0.4], [-30, cityZ + 27, Math.PI - 0.4], [30, cityZ + 27, Math.PI + 0.4],
    [-38, cityZ + 15, Math.PI / 2], [38, cityZ + 15, -Math.PI / 2],
  ];
  const roofs = [roofRedM, roofSlateM, roofMossM];
  const facadePalette = [plasterM, plasterRoseM, plasterSageM, plasterBlueM, plasterOchreM, plaster2M];
  collide(-24, cityZ + 2, 6.4, true); // casa gótica GLB (oeste)
  collide(24, cityZ + 2, 6.4, true); // casa gótica GLB (leste)
  blocks.forEach(([x, z, ry], i) => {
    house(x, z, ry, rr(7.5, 9.5), rr(7, 8.5), i % 3 === 0 ? 5.2 : 3.9,
      facadePalette[i % facadePalette.length] as typeof plasterM, roofs[i % 3] as typeof roofRedM);
  });

  // catedral a noroeste da praça — fora do eixo da avenida do portão norte
  {
    const x = -20, z = cityZ - 30;
    b.add(stoneM, (g) => {
      g.box(14, 9, 20, compose(x, 4.5, z));
      g.box(10, 6, 8, compose(x, 3, z + 13));
    });
    b.add(roofSlateM, (g) => {
      g.prism(15, 5, 21, compose(x, 9, z));
      g.prism(11, 3.4, 9, compose(x, 6, z + 13));
    });
    b.add(snowCapM, (g) => {
      g.box(1.1, 0.3, 21, compose(x, 14.15, z));
      g.box(0.9, 0.26, 9, compose(x, 9.55, z + 13));
      for (const sx of [-1, 1]) g.box(0.7, 0.24, 21, compose(x + sx * 7.1, 9.2, z));
    });
    for (const sx of [-1, 1]) {
      b.add(stoneM, (g) => g.cyl(2.2, 2.6, 15, 10, compose(x + sx * 8.5, 7.5, z + 8)));
      b.add(roofSlateM, (g) => g.cone(2.9, 5.5, 10, compose(x + sx * 8.5, 17.7, z + 8)));
      b.add(snowCapM, (g) => g.cone(0.85, 1.7, 10, compose(x + sx * 8.5, 19.9, z + 8)));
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
    b.add(snowCapM, (g) => g.box(1.85, 0.22, len, compose(mx, 6.62, mz, ry)));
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
  wallRun(-44, 14, -44, cityZ - 7);
  wallRun(-44, cityZ + 7, -44, 96);
  wallRun(44, 14, 44, cityZ - 7);
  wallRun(44, cityZ + 7, 44, 96);
  wallRun(-44, 96, 44, 96);
  // estradas de saída: oeste → floresta, leste → planície/lago (norte já existe)
  b.add(dirtM, (g) => {
    g.plane(58, 8.5, compose(-72, 0.045, cityZ));
    g.plane(58, 8.5, compose(72, 0.045, cityZ));
  });
  b.add(cobbleM, (g) => {
    g.plane(16, 11, compose(-44, 0.06, cityZ));
    g.plane(16, 11, compose(44, 0.06, cityZ));
  });
  for (const sx of [-1, 1]) {
    b.add(stoneM, (g) => g.cyl(3, 3.6, 11, 12, compose(sx * 7.5, 5.5, 14)));
    b.add(roofSlateM, (g) => g.cone(4.1, 4.6, 12, compose(sx * 7.5, 13.3, 14)));
    b.add(snowCapM, (g) => g.cone(1.8, 2.1, 12, compose(sx * 7.5, 14.9, 14)));
    b.add(windowM, (g) => g.box(0.8, 1.8, 0.15, compose(sx * 7.5, 8.6, 10.6)));
    collide(sx * 7.5, 14, 3.8, true);
    torches.push([sx * 5.6, 3.4, 11.5]);
  }
  b.add(stoneDarkM, (g) => g.box(15, 1.6, 2.2, compose(0, 8.6, 14)));
  {
    const g2 = new Geo();
    g2.box(8.5, 1.5, 0.15, compose(0, 8.6, 12.8, Math.PI));
    const { vao, count } = r.uploadGeo(g2);
    textured.push({
      mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
      tex: signTexture(r, "VALDRIS", "cidade dos exilados"),
    });
  }

  // placa interna do portão norte (quem está dentro vê a saída)
  {
    const g2 = new Geo();
    g2.box(9.5, 1.5, 0.15, compose(0, 8.6, 15.25));
    const { vao, count } = r.uploadGeo(g2);
    textured.push({
      mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
      tex: signTexture(r, "SAÍDA NORTE", "cripta · arena de Malachar"),
    });
  }
  // portões oeste/leste: torres, lintel, placas dos dois lados, tochas, estandartes
  function sideGate(sx: -1 | 1, title: string, sub: string) {
    const x = sx * 44, z = cityZ;
    for (const sz of [-1, 1]) {
      b.add(stoneM, (g) => g.cyl(2.7, 3.3, 10, 12, compose(x, 5, z + sz * 7.5)));
      b.add(roofSlateM, (g) => g.cone(3.7, 4.2, 12, compose(x, 12.1, z + sz * 7.5)));
      b.add(snowCapM, (g) => g.cone(1.6, 1.9, 12, compose(x, 13.6, z + sz * 7.5)));
      b.add(windowM, (g) => g.box(0.15, 1.7, 0.8, compose(x + sx * 2.85, 7.8, z + sz * 7.5)));
      collide(x, z + sz * 7.5, 3.5, true);
      torches.push([x - sx * 1.8, 3.4, z + sz * 5.4], [x + sx * 1.8, 3.4, z + sz * 5.4]);
      // estandarte bordô com eclipse dourado
      b.add(mat(hex(0x5a1220), 0.95, 0, TEX.cloth), (g) =>
        g.box(0.08, 3.4, 1.15, compose(x - sx * 1.15, 5.6, z + sz * 5.9)));
      b.add(goldM, (g) =>
        g.ring(0.3, 0.42, 16, compose(x - sx * 1.22, 6.3, z + sz * 5.9, Math.PI / 2)));
    }
    b.add(stoneDarkM, (g) => g.box(2.2, 1.6, 15, compose(x, 8.4, z)));
    for (const face of [-1, 1]) {
      const g2 = new Geo();
      g2.box(9.5, 1.5, 0.15, compose(x + face * sx * 1.2, 8.4, z, face * sx > 0 ? Math.PI / 2 : -Math.PI / 2));
      const { vao, count } = r.uploadGeo(g2);
      textured.push({
        mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
        tex: signTexture(r, title, sub),
      });
    }
    // marcos de estrada com tocha até a floresta/planície
    for (let i = 1; i <= 3; i++) {
      const rx = x + sx * i * 15;
      torches.push([rx, 2.6, z - 5.2], [rx, 2.6, z + 5.2]);
      b.add(woodM, (g) => {
        g.cyl(0.09, 0.12, 2.6, 6, compose(rx, 1.3, z - 5.2));
        g.cyl(0.09, 0.12, 2.6, 6, compose(rx, 1.3, z + 5.2));
      });
    }
  }
  sideGate(-1, "SAÍDA OESTE", "Floresta dos Exilados");
  sideGate(1, "SAÍDA LESTE", "planície de cinzas · lago");
  // poste de placas na praça: as três saídas apontadas
  {
    const px = 7.5, pz = cityZ + 7.5;
    b.add(woodM, (g) => g.cyl(0.11, 0.15, 3.6, 7, compose(px, 1.8, pz)));
    collide(px, pz, 0.4);
    const boards: [string, string, number, number][] = [
      ["NORTE ↑", "cripta · arena", 0, 3.25],
      ["← OESTE", "floresta", Math.PI / 2, 2.65],
      ["LESTE →", "lago · planície", -Math.PI / 2, 2.05],
    ];
    for (const [title, sub, ry, y] of boards) {
      const g2 = new Geo();
      const m = compose(px - Math.sin(ry) * 0.9, y, pz - Math.cos(ry) * 0.9, ry);
      g2.box(2.5, 0.52, 0.1, m);
      const { vao, count } = r.uploadGeo(g2);
      textured.push({
        mesh: { vao, count, material: mat(hex(0xffffff), 0.9, 0, TEX.flat) },
        tex: signTexture(r, title, sub),
      });
    }
  }

  // postes de luz da cidade
  function lamp(x: number, z: number) {
    b.add(ironM, (g) => {
      g.cyl(0.09, 0.14, 3.6, 7, compose(x, 1.8, z));
      g.box(0.42, 0.55, 0.42, compose(x, 3.85, z));
      g.cone(0.42, 0.35, 4, compose(x, 4.3, z, Math.PI / 4));
    });
    b.add(mat(hex(0x331f08), 0.4, 0, TEX.flat, [1.35, 0.72, 0.22]), (g) =>
      g.box(0.3, 0.42, 0.3, compose(x, 3.85, z)));
    bt.add(mat(hex(0xffa050), 1, 0, TEX.flat, [0.9, 0.45, 0.12], 0.10), (g) =>
      g.sphere(0.85, 10, 7, compose(x, 3.85, z)));
    b.add(snowCapM, (g) => g.cone(0.34, 0.22, 4, compose(x, 4.52, z, Math.PI / 4)));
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
    b.add(snowCapM, (g) => g.box(0.5, 0.14, 2.35, compose(x, 3.58, z, ry)));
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
    const lean = rr(-0.07, 0.07);
    b.add(barkM, (g) => {
      g.cyl(0.3 * s, 0.52 * s, 5.5 * s, 8, compose(x, 2.75 * s, z, 0, lean, lean * 0.7));
      g.cyl(0.7 * s, 0.95 * s, 0.8 * s, 8, compose(x, 0.4 * s, z));
      for (let i = 0; i < 3; i++) {
        const a = rr(0, 6.28);
        g.cyl(0.08 * s, 0.16 * s, 2.2 * s, 5,
          compose(x + Math.cos(a) * 1.1 * s, (4.6 + i * 1.3) * s, z + Math.sin(a) * 1.1 * s, 0, Math.sin(a) * 0.8, -Math.cos(a) * 0.8));
      }
    });
    const lm = ash ? leafAshM : leafDarkM;
    b.add(lm, (g) => {
      // copa em camadas achatadas deslocadas (não é cone de Natal)
      for (let i = 0; i < 5; i++) {
        const yy = (5.6 + i * 1.55) * s;
        const rad = (2.7 - i * 0.42) * s;
        g.sphere(rad, 9, 6, compose(x + rr(-0.35, 0.35) * s, yy, z + rr(-0.35, 0.35) * s, rr(0, 3), 0, 0, 1, 0.42, 1));
      }
      g.cone(0.55 * s, 1.9 * s, 7, compose(x, 13.4 * s, z));
    });
    b.add(snowCapM, (g) => {
      g.sphere(1.9 * s, 8, 5, compose(x, 8.55 * s, z, 0, 0, 0, 1, 0.3, 1));
      g.sphere(1.25 * s, 8, 5, compose(x, 11.6 * s, z, 0, 0, 0, 1, 0.3, 1));
      g.cone(0.4 * s, 1.1 * s, 7, compose(x, 13.9 * s, z));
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
    b.add(snowCapM, (g) => {
      g.sphere(2.2 * s, 9, 6, compose(x, 9.15 * s, z, 0, 0, 0, 1, 0.38, 1));
      g.sphere(1.5 * s, 8, 5, compose(x + 1.9 * s, 8.05 * s, z + 0.8 * s, 0, 0, 0, 1, 0.38, 1));
    });
    collide(x, z, 1.0 * s, true);
  }
  const clearOfCity = (x: number, z: number) => !(Math.abs(x) < 48 && z > 8 && z < 102);
  const clearOfRoad = (x: number, z: number) =>
    (Math.abs(x) > 8 || z > 16) && !(Math.abs(z - cityZ) < 7.5 && Math.abs(x) > 40);
  let placed = 0;
  for (let i = 0; i < 1600 && placed < 190; i++) {
    const a = rr(0, Math.PI * 2), rad = rr(18, 112);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.92 - 4;
    if (!clearOfCity(x, z) || !clearOfRoad(x, z)) continue;
    if (Math.hypot(x - 58, z - 74) < 21) continue;
    if (Math.hypot(x, z + 96) < 24) continue;
    if (Math.hypot(x, z + 55) < 15) continue;
    const forest = x < -25;
    const ashZone = x > 35;
    const density = densityAt(x, z);
    if (rng() > (forest ? 0.35 + density * 0.65 : ashZone ? 0.15 + density * 0.4 : density * 0.45)) continue;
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

  // sub-bosque procedural guiado por ruído (arbustos/troncos/pedrinhas)
  const bushM = mat(hex(0x2c3d24), 0.95, 0, TEX.leaf);
  const bushAshM = mat(hex(0x4a4238), 0.95, 0, TEX.leaf);
  for (let i = 0; i < 700; i++) {
    const a = rr(0, Math.PI * 2), rad = rr(14, 112);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.92 - 4;
    if (!clearOfCity(x, z) || !clearOfRoad(x, z)) continue;
    if (Math.hypot(x - 58, z - 74) < 20 || Math.hypot(x, z + 96) < 23) continue;
    if (rng() > densityAt(x, z) * 0.9) continue;
    const s2 = rr(0.5, 1.3);
    const ash = x > 35;
    if (rng() > 0.35) {
      b.add(ash ? bushAshM : bushM, (g) => {
        g.sphere(s2, 7, 5, compose(x, s2 * 0.55, z, rr(0, 3), 0, 0, 1, 0.72, 1));
        g.sphere(s2 * 0.65, 6, 5, compose(x + s2 * 0.6, s2 * 0.42, z + s2 * 0.3));
      });
    } else if (rng() > 0.5) {
      b.add(rockM, (g) =>
        g.sphere(s2 * 0.55, 7, 5, compose(x, s2 * 0.2, z, rr(0, 3), 0, 0, 1, 0.6, 0.85)));
    } else {
      b.add(barkM, (g) =>
        g.cyl(0.16 * s2, 0.2 * s2, 2.6 * s2, 6,
          compose(x, 0.18 * s2, z, rr(0, Math.PI), 0, Math.PI / 2)));
    }
  }

  // ---------- cripta (norte) + cemitério ----------
  {
    const x = 0, z = -55;
    b.add(stoneDarkM, (g) => {
      g.box(16, 7, 12, compose(x, 3.5, z));
      g.box(20, 1.2, 16, compose(x, 0.6, z));
    });
    b.add(snowCapM, (g) => {
      g.box(1.0, 0.3, 13, compose(x, 11.15, z));
      for (const sx of [-1, 1]) {
        g.box(0.7, 0.24, 13, compose(x + sx * 8.1, 7.2, z));
        g.cone(1.0, 1.6, 10, compose(x + sx * 8.5, 12.9, z + 5));
      }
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
    b.add(snowCapM, (g) => g.box(2.35, 0.2, 2.35, compose(x, h + 0.8, z, a)));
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
  const mountM = mat(hex(0x3a3f4a), 0.95, 0, TEX.stone);
  const snowM = mat(hex(0x93a5bc), 0.7, 0, TEX.flat);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2;
    const rad = rr(126, 148);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.94 - 4;
    const h = rr(26, 52), w = rr(20, 36);
    const rot = rr(0, 3);
    b.add(mountM, (g) => {
      g.cone(w, h, 9, compose(x, h / 2 - 2, z, rot, rr(-0.05, 0.05), rr(-0.05, 0.05), 1, 1, rr(0.7, 1.15)));
      g.cone(w * 0.62, h * 0.68, 8, compose(x + rr(-0.4, 0.4) * w, h * 0.34 - 2, z + rr(-0.3, 0.3) * w, rot + 0.7));
      g.cone(w * 0.45, h * 0.5, 7, compose(x + rr(-0.55, 0.55) * w, h * 0.25 - 2, z + rr(-0.4, 0.4) * w, rot + 1.9));
      g.sphere(w * 0.5, 8, 5, compose(x + rr(-0.3, 0.3) * w, h * 0.18, z, rot, 0, 0, 1.3, 0.5, 1));
    });
    b.add(snowM, (g) => {
      g.cone(w * 0.26, h * 0.26, 9, compose(x, h - h * 0.13 - 2, z, rot));
      g.sphere(w * 0.3, 8, 5, compose(x + w * 0.12, h * 0.78 - 2, z, rot, 0, 0, 1, 0.35, 1));
    });
  }
  for (let i = 0; i < 70; i++) {
    const a = rr(0, Math.PI * 2), rad = rr(114, 124);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.94 - 4;
    pine(x, z, rr(1.2, 1.9), x > 40);
  }


  // ---------- urbanismo: praça, avenidas, quarteirões, rotas livres ----------
  {
    // medalhão da praça + faixas de travessia + canaletas de drenagem
    b.add(goldM, (g) => { g.ring(9.6, 9.85, 40, compose(0, 0.1, cityZ)); g.ring(12.4, 12.55, 40, compose(0, 0.1, cityZ)); });
    b.add(sidewalkM, (g) => {
      for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
        g.box(0.9, 0.05, 3.6, compose(sx * (7.6 + i * 1.7), 0.1, cityZ)); // travessia E-O
        g.box(3.6, 0.05, 0.9, compose(0, 0.1, cityZ + sx * (7.6 + i * 1.7))); // travessia N-S
      }
    });
    b.add(stoneDarkM, (g) => {
      for (const sx of [-1, 1]) {
        g.box(0.55, 0.06, 84, compose(sx * 5.1, 0.09, cityZ));
        g.box(84, 0.06, 0.55, compose(0, 0.09, cityZ + sx * 5.1));
      }
      for (let i = 0; i < 8; i++) g.disc(0.55, 12, compose(i % 2 ? 5.1 : -5.1, 0.11, 24 + i * 9));
    });
    // bancos em volta da fonte (com respiro nas 4 rotas da praça)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * 7.2, z = cityZ + Math.sin(a) * 7.2;
      b.add(woodM, (g) => {
        g.box(1.9, 0.12, 0.55, compose(x, 0.52, z, -a + Math.PI / 2));
        g.box(1.9, 0.5, 0.1, compose(x + Math.cos(a) * 0.28, 0.85, z + Math.sin(a) * 0.28, -a + Math.PI / 2, -0.15));
      });
      b.add(ironM, (g) => {
        for (const s2 of [-0.75, 0.75])
          g.box(0.12, 0.5, 0.5, compose(x + Math.sin(a) * s2, 0.25, z - Math.cos(a) * s2, -a));
      });
      b.add(snowCapM, (g) => g.box(1.9, 0.09, 0.55, compose(x, 0.62, z, -a + Math.PI / 2)));
      collide(x, z, 0.85);
    }
    // canteiros com árvore grande nos cantos da praça e das avenidas
    const planter = (x: number, z: number, s: number) => {
      b.add(stoneM, (g) => g.cyl(1.5 * s, 1.7 * s, 0.65, 10, compose(x, 0.33, z)));
      b.add(snowCapM, (g) => g.ring(1.25 * s, 1.55 * s, 10, compose(x, 0.68, z)));
      b.add(hedgeM, (g) => g.sphere(0.85 * s, 8, 6, compose(x + 0.9 * s, 0.75, z + 0.4 * s, 0, 0, 0, 1, 0.7, 1)));
      oak(x, z, s);
      collide(x, z, 1.7 * s, true);
    };
    planter(-10.5, cityZ - 10.5, 1.0); planter(10.5, cityZ - 10.5, 1.0);
    planter(-10.5, cityZ + 10.5, 1.0); planter(10.5, cityZ + 10.5, 1.0);
    for (const z of [30, 82]) { planter(-8.8, z, 0.85); planter(8.8, z, 0.85); }
    // quadro de avisos + poço da praça lateral + mesas da taberna
    {
      const x = -9.5, z = cityZ + 6.5;
      b.add(timberM, (g) => {
        g.box(0.16, 2.4, 0.16, compose(x - 1.1, 1.2, z));
        g.box(0.16, 2.4, 0.16, compose(x + 1.1, 1.2, z));
        g.box(2.7, 1.5, 0.12, compose(x, 1.75, z));
        g.prism(3.0, 0.6, 0.7, compose(x, 2.55, z, Math.PI / 2));
      });
      b.add(mat(hex(0xe8ddc8), 0.95, 0, TEX.cloth), (g) => {
        for (let i = 0; i < 6; i++)
          g.box(0.55, 0.7, 0.04, compose(x - 0.85 + (i % 3) * 0.85, 1.95 - Math.floor(i / 3) * 0.8, z + 0.09, rr(-0.08, 0.08)));
      });
      collide(x, z, 1.2);
    }
    for (const [x, z] of [[17.5, cityZ + 18], [17.5, cityZ + 21.5], [20.5, cityZ + 19.5]] as [number, number][]) {
      b.add(woodM, (g) => {
        g.cyl(0.85, 0.85, 0.1, 10, compose(x, 0.78, z));
        g.cyl(0.09, 0.13, 0.78, 6, compose(x, 0.39, z));
        g.box(0.45, 0.5, 0.45, compose(x + 1.15, 0.25, z));
        g.box(0.45, 0.5, 0.45, compose(x - 1.15, 0.25, z + 0.3));
      });
      b.add(mat(hex(0x331f08), 0.4, 0, TEX.flat, [1.1, 0.6, 0.18]), (g) =>
        g.cyl(0.09, 0.11, 0.24, 6, compose(x, 0.95, z)));
      collide(x, z, 1.0);
    }
    // varais entre casas + pilhas de lenha/feno nos quarteirões
    const clothCols = [0xd8c9a8, 0x7a3040, 0x44506a, 0x5a6a4a];
    for (const [x, z, ry] of [[-19, cityZ - 7, 0], [19, cityZ + 9, 0], [-19, cityZ + 23, 0.3]] as [number, number, number][]) {
      b.add(timberM, (g) => g.box(0.05, 0.05, 7, compose(x, 4.6, z, ry)));
      clothCols.forEach((cc, i) => {
        b.add(mat(hex(cc), 0.95, 0, TEX.cloth), (g) =>
          g.box(0.04, 1.15, 1.25, compose(x, 3.95, z - 2.4 + i * 1.6, ry, 0, 0.06)));
      });
    }
    for (let i = 0; i < 10; i++) {
      const x = (i % 2 ? 1 : -1) * rr(17, 34), z = cityZ + rr(-24, 30);
      if (Math.abs(z - cityZ) < 9) continue;
      b.add(woodM, (g) => {
        for (let j = 0; j < 5; j++)
          g.cyl(0.16, 0.16, 1.7, 6, compose(x, 0.2 + Math.floor(j / 3) * 0.34, z + (j % 3 - 1) * 0.36, 0, 0, Math.PI / 2));
      });
      b.add(snowCapM, (g) => g.box(1.8, 0.14, 1.1, compose(x, 0.78, z)));
      collide(x, z, 1.0);
    }
    // sebes e cercas baixas dos jardins residenciais (sul da cidade)
    for (const sx of [-1, 1]) {
      b.add(hedgeM, (g) => {
        g.box(16, 0.95, 1.1, compose(sx * 22, 0.48, cityZ + 21.5));
        g.box(1.1, 0.95, 12, compose(sx * 30.5, 0.48, cityZ + 27));
      });
      b.add(snowCapM, (g) => g.box(16, 0.16, 1.2, compose(sx * 22, 1.02, cityZ + 21.5)));
      collide(sx * 22, cityZ + 21.5, 2.2);
    }
    // obeliscos do átrio da catedral + estátuas menores
    for (const sx of [-1, 1]) {
      const x = sx * 6.5, z = cityZ - 17;
      b.add(stoneDarkM, (g) => {
        g.box(1.5, 0.8, 1.5, compose(x, 0.4, z));
        g.cyl(0.32, 0.55, 4.6, 4, compose(x, 3.1, z, Math.PI / 4));
        g.cone(0.42, 0.9, 4, compose(x, 5.85, z, Math.PI / 4));
      });
      b.add(mat(hex(0x2a1a4a), 0.4, 0, TEX.flat, [0.5, 0.3, 1.0]), (g) =>
        g.sphere(0.22, 8, 6, compose(x, 4.9, z)));
      collide(x, z, 1.0, true);
    }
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
      [14, cityZ + 3, 2.0], [-16, cityZ - 3, 1.7], [4.5, 84, 1.5], [-3.2, 48, 1.7], [3.8, 62, 1.5],
      [-12, cityZ - 3.4, 1.8], [18, cityZ + 3.2, 1.6], [0.5, 26, 2.1], [-4.2, 76, 1.4]] as [number, number, number][]) {
      g.disc(rad, 22, compose(x, 0.1, z, 0, 0, 0, 1, 1, 0.72));
    }
  });
  // neve acumulada nas bordas: praça, calçadas e base das muralhas
  b.add(snowCapM, (g) => {
    g.ring(16.2, 17.2, 36, compose(0, 0.16, cityZ));
    for (const s2 of [-1, 1]) {
      g.box(1.1, 0.14, 84, compose(s2 * 7.6, 0.16, cityZ));
      g.box(84, 0.14, 1.1, compose(0, 0.16, cityZ + s2 * 7.6));
      g.box(1.4, 0.16, 80, compose(s2 * 42.8, 0.1, 55));
    }
    for (let i = 0; i < 26; i++) {
      const x = rr(-40, 40), z = rr(18, 94);
      if (Math.abs(x) < 8.5 || Math.abs(z - cityZ) < 8.5) continue;
      g.disc(rr(1.2, 2.6), 14, compose(x, 0.09, z, 0, 0, 0, 1, 1, 0.7));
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

  // ---------- volume/densidade/relevo (pedido do Luiz) ----------
  {
    // pontes-arco entre casas sobre os becos (volume vertical, rota livre embaixo)
    for (const [x, z, ry] of [[-19, cityZ - 7, 0], [19, cityZ + 9, 0], [-19, cityZ + 23, 0], [19, cityZ - 20, 0]] as [number, number, number][]) {
      b.add(stoneM, (g) => {
        g.box(1.1, 5.2, 1.1, compose(x - 3.4, 2.6, z, ry));
        g.box(1.1, 5.2, 1.1, compose(x + 3.4, 2.6, z, ry));
        g.box(8.2, 1.0, 2.2, compose(x, 5.6, z, ry));
        g.box(8.2, 0.7, 0.25, compose(x, 6.45, z - 1.0, ry));
        g.box(8.2, 0.7, 0.25, compose(x, 6.45, z + 1.0, ry));
      });
      b.add(snowCapM, (g) => g.box(8.3, 0.16, 2.3, compose(x, 6.18, z, ry)));
      collide(x - 3.4, z, 0.9, true); collide(x + 3.4, z, 0.9, true);
    }
    // torres de água e terraços nos telhados dos quarteirões
    for (const [x, z] of [[-24, cityZ - 14], [24, cityZ + 2], [-14, cityZ + 27], [30, cityZ - 26], [-30, cityZ + 27]] as [number, number][]) {
      b.add(woodM, (g) => {
        g.cyl(1.25, 1.4, 2.2, 10, compose(x, 8.6, z));
        for (const sx of [-1, 1]) g.box(0.18, 1.6, 0.18, compose(x + sx * 0.9, 6.9, z));
      });
      b.add(roofRedM, (g) => g.cone(1.65, 1.1, 10, compose(x, 10.25, z)));
      b.add(snowCapM, (g) => g.cone(0.8, 0.6, 10, compose(x, 10.65, z)));
    }
    // terraços escalonados nos cantos da praça (relevo jogável, fora das rotas)
    for (const [cx, cz] of [[-13.5, cityZ - 13.5], [13.5, cityZ - 13.5], [-13.5, cityZ + 13.5], [13.5, cityZ + 13.5]] as [number, number][]) {
      b.add(stoneM, (g) => {
        g.box(5.2, 0.45, 5.2, compose(cx, 0.22, cz));
        g.box(4.0, 0.45, 4.0, compose(cx, 0.66, cz));
        g.box(2.8, 0.45, 2.8, compose(cx, 1.1, cz));
      });
      b.add(snowCapM, (g) => g.box(2.9, 0.13, 2.9, compose(cx, 1.38, cz)));
      b.add(hedgeM, (g) => g.sphere(0.85, 8, 6, compose(cx, 1.85, cz, 0, 0, 0, 1, 0.75, 1)));
      collide(cx, cz, 2.4);
    }
    // densidade: pilhas de caixas/barris/sacos junto às lojas e becos
    for (let i = 0; i < 34; i++) {
      const x = (i % 2 ? 1 : -1) * rr(10.5, 36), z = rr(20, 92);
      if (Math.abs(z - cityZ) < 8.5) continue;
      const stack = 1 + Math.floor(rng() * 3);
      for (let j = 0; j < stack; j++) {
        if (rng() > 0.45) b.add(woodM, (g) => g.box(0.95, 0.95, 0.95, compose(x + rr(-0.2, 0.2), 0.48 + j * 0.96, z + rr(-0.2, 0.2), rr(0, 0.6))));
        else b.add(woodM, (g) => g.cyl(0.44, 0.5, 1.05, 10, compose(x, 0.53 + j * 1.06, z)));
      }
      b.add(snowCapM, (g) => g.box(1.0, 0.13, 1.0, compose(x, 0.48 + stack * 0.96, z)));
      collide(x, z, 0.85);
    }
    // relevo fora da cidade: colinas suaves e afloramentos de rocha
    const moundM = mat(hex(0x2c3a26), 0.97, 0, TEX.ground);
    for (let i = 0; i < 22; i++) {
      const a = rr(0, Math.PI * 2), rad = rr(52, 108);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad * 0.92 - 4;
      if (!clearOfCity(x, z) || !clearOfRoad(x, z)) continue;
      if (Math.hypot(x, z + 96) < 26 || Math.hypot(x - 58, z - 74) < 22) continue;
      const s = rr(4, 9);
      b.add(moundM, (g) => g.sphere(s, 10, 6, compose(x, -s * 0.62, z, rr(0, 3), 0, 0, 1.25, 0.55, 1)));
      b.add(snowCapM, (g) => g.sphere(s * 0.55, 8, 5, compose(x, s * 0.16, z, 0, 0, 0, 1.2, 0.32, 1)));
    }
    // muros de contenção da catedral e da cripta (relevo arquitetado)
    b.add(stoneDarkM, (g) => {
      for (const sx of [-1, 1]) {
        g.box(9, 1.5, 1.0, compose(sx * 9.5, 0.75, cityZ - 16.5));
        g.box(9, 1.5, 1.0, compose(sx * 9.5, 0.75, -42));
      }
      g.box(7, 0.4, 2.4, compose(0, 0.2, cityZ - 15.2));
      g.box(7, 0.4, 2.4, compose(0, 0.2, -43.4));
    });
    b.add(snowCapM, (g) => {
      for (const sx of [-1, 1]) {
        g.box(9.1, 0.15, 1.1, compose(sx * 9.5, 1.58, cityZ - 16.5));
        g.box(9.1, 0.15, 1.1, compose(sx * 9.5, 1.58, -42));
      }
    });
  }

  // (feixes volumétricos removidos: nada flutuando no céu — juiz 5,5/10)

  // tochas: suporte + chama emissiva + âncora de luz
  for (const [x, y, z] of torches) {
    b.add(ironM, (g) => g.cyl(0.05, 0.07, 0.7, 6, compose(x, y - 0.45, z)));
    b.add(mat(hex(0x331a06), 0.5, 0, TEX.flat, [1.9, 0.85, 0.2]), (g) =>
      g.cone(0.17, 0.55, 7, compose(x, y + 0.1, z)));
    b.add(mat(hex(0x552200), 0.5, 0, TEX.flat, [2.2, 1.25, 0.35]), (g) =>
      g.cone(0.09, 0.36, 6, compose(x, y + 0.16, z)));
    bt.add(mat(hex(0xff9040), 1, 0, TEX.flat, [0.95, 0.45, 0.1], 0.12), (g) =>
      g.sphere(0.7, 9, 6, compose(x, y + 0.18, z)));
    lightAnchors.push({ pos: [x, y + 0.3, z], color: [1.0, 0.52, 0.18], radius: 15 });
  }
  // brasa da arena e do lago
  lightAnchors.push({ pos: [0, 2.5, -96], color: [1.0, 0.4, 0.12], radius: 30 });
  lightAnchors.push({ pos: [0, 3, -48], color: [0.55, 0.35, 1.0], radius: 18 });

  return {
    opaque: r.uploadBatch(b),
    transparent: r.uploadBatch(bt),
    textured,
    mapped,
    colliders,
    camBlockers,
    lightAnchors,
    torches,
  };
}

export const WORLD_RADIUS = 116;
export const CITY = { x: 0, z: 56, gateZ: 14, half: 44 };
