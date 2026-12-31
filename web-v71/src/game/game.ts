// Lógica do Cinzas de Valdris — 3ª Pessoa: câmera no ombro livre, combate
// hack-and-slash, 8 tipos de mob + Malachar, história, loot, inventário, save.
import {
  Geo, Renderer, TEX, angleLerp, clamp, compose, dist2d, hex, lerp, mat,
  matLookAt, matMul, matPerspective, mulberry,
  type DrawItem, type Mat4, type Mesh, type Vec3,
} from "./gl";
import {
  buildBat, buildHumanoid, buildSpecter, buildSpider, buildWolf, partMatrix,
  type CharacterModel,
} from "./models";
import { CITY, WORLD_RADIUS, buildWorld, type WorldData } from "./world";
import { fkMatrices, rigPartMatrix, sampleRig } from "./rig";
import { pollGamepad, type GamepadState, type InputDevice } from "./controls";
import {
  KAEL_RESTS, glbBoneMatrices, loadGlbModel, loadStaticPack,
  type GlbModel, type StaticModel,
} from "./glbModels";
// Pacote Blender do Luiz (sivion_blender_assets): substitui todos os GLBs
import kaelBin from "../assets/models/kael.bin";
import kaelJpg from "../assets/models/kael.jpg";
import sivionPack from "../assets/models/sivion_pack.bin";
import cobbleAlbedo from "../assets/textures/cobble_albedo.png";
import cobbleBump from "../assets/textures/cobble_bump.png";
import stoneWall from "../assets/textures/stone_wall_albedo.png";
import roofSlate from "../assets/textures/roof_slate_albedo.png";

export type Rarity = "comum" | "incomum" | "raro" | "épico" | "lendário";
export interface Item {
  id: number; name: string; slot: "arma" | "armadura" | "elmo";
  rarity: Rarity; power: number;
}
export interface DialogueLine { speaker: string; text: string }
export interface HudState {
  hp: number; maxHp: number; mana: number; maxMana: number;
  level: number; xp: number; xpNext: number; gold: number; potions: number;
  questTitle: string; questText: string; questDist: number; questAngle: number;
  region: string;
  target: { name: string; level: number; hp: number; maxHp: number; elite: string | null } | null;
  lootCard: { name: string; rarity: Rarity; delta: number } | null;
  interact: string | null;
  specialCd: number; dashCd: number; potionCd: number;
  playerX: number; playerZ: number; camYaw: number;
  minimap: { x: number; z: number; kind: string }[];
  boss: { name: string; hp: number; maxHp: number } | null;
  fps: number; quality: string;
  inventory: Item[]; equipped: Record<string, number | null>;
  weaponPower: number; armorPower: number;
  started: boolean; dead: boolean;
  device: InputDevice; locked: boolean;
}
export interface SaveData {
  v: number; x: number; z: number; level: number; xp: number; gold: number;
  potions: number; hp: number; maxHp: number; maxMana: number; quest: number;
  kills: number; inventory: Item[]; equipped: Record<string, number | null>;
  chests: number[]; ending: string | null;
}
interface Callbacks {
  onHud: (h: HudState) => void;
  onToast: (text: string, kind: string) => void;
  onDialogue: (lines: DialogueLine[], npcRole: string | null) => void;
  onEnding: () => void;
  onSave: (s: SaveData) => void;
}

const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeIn = (t: number) => Math.pow(clamp(t, 0, 1), 3);
const easeInOut = (t: number) => { const x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
/** curva de golpe: antecipação lenta -> arco rápido -> follow-through que assenta */
const swingCurve = (p: number) =>
  p < 0.28 ? -easeOut(p / 0.28) * 0.35
  : p < 0.62 ? -0.35 + easeIn((p - 0.28) / 0.34) * 1.35
  : 1 - easeOut((p - 0.62) / 0.38) * 0.22;


export interface PhotoSpot { id: string; title: string; sub: string; cam: Vec3; look: Vec3 }
/** Fotos das estruturas no enquadramento/luz da foto da vila (menu). */
export const PHOTO_SPOTS: PhotoSpot[] = [
  { id: "kael", title: "Kael e Companheiros", sub: "Kael cavaleiro GLB do pacote Blender, nômade, lobo sombrio e acólito na praça de paralelepípedo", cam: [3.6, 2.7, 73.2], look: [0, 1.35, 64.4] },
  { id: "casas", title: "Casas da Vila", sub: "telhados com neve sobre o paralelepípedo molhado", cam: [11, 5.6, 82], look: [-18, 4, 54] },
  { id: "lojas", title: "Lojas e Mercado", sub: "ferreiro, placas e toldos na avenida", cam: [-8, 4.8, 62], look: [13, 3.5, 43] },
  { id: "praca", title: "Praça e Fonte", sub: "a estátua do eclipse no centro de Valdris", cam: [16, 5.6, 75], look: [0, 3.2, 54] },
  { id: "catedral", title: "Catedral e Torres", sub: "rosácea violeta e torres com neve", cam: [2, 5.4, 66], look: [-19, 9, 27] },
  { id: "portao", title: "Saída Norte", sub: "avenida livre até o portão: cripta e arena", cam: [0, 5.0, 42], look: [0, 7.2, 13] },
  { id: "saidas", title: "Saída Oeste e Praça", sub: "poste de placas, guardas e a estrada da floresta", cam: [-26, 5.2, 68], look: [-46, 6.5, 55] },
  { id: "cripta", title: "Cripta do Arquiteto", sub: "pedra escura, tochas e cemitério", cam: [13, 5.6, -32], look: [0, 5.2, -54] },
  { id: "arena", title: "Arena de Malachar", sub: "pilares quebrados sob o eclipse", cam: [15, 6.0, -80], look: [-2, 3, -98] },
];

type EnemyKind = "cultista" | "esqueleto" | "lobo" | "aranha" | "golem" | "espectro" | "cavaleiro" | "morcego" | "malachar";
interface Enemy {
  id: number; kind: EnemyKind; name: string; level: number;
  x: number; z: number; y: number; homeX: number; homeZ: number; ry: number;
  hp: number; maxHp: number; dmg: number; xp: number; gold: number;
  speed: number; range: number; ranged: boolean; scale: number;
  state: "idle" | "chase" | "windup" | "attack" | "dead" | "dormant";
  t: number; attackCd: number; flash: number; walkPhase: number;
  elite: string | null; respawnT: number; guardian: boolean; boss: boolean;
  phase: number; vx: number; vz: number; hitT: number; deathT: number;
}
interface Npc {
  name: string; role: string; x: number; z: number; ry: number;
  homeX: number; homeZ: number; tx: number; tz: number; t: number;
  model: string; guard: boolean; walkPhase: number; moving: boolean;
  lines: DialogueLine[];
}
interface Projectile { x: number; y: number; z: number; vx: number; vy: number; vz: number; dmg: number; friendly: boolean; color: Vec3; life: number }
interface LootDrop { x: number; z: number; item: Item | null; gold: number; potion: boolean; t: number }
interface Particle {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  life: number; maxLife: number; size: number; color: Vec3; grav: number; drag: number;
}

const ENEMY_DEFS: Record<EnemyKind, {
  name: string; hp: number; dmg: number; speed: number; range: number;
  ranged: boolean; scale: number; xp: number;
}> = {
  cultista: { name: "Cultista do Eclipse", hp: 70, dmg: 9, speed: 3.1, range: 11, ranged: true, scale: 1, xp: 26 },
  esqueleto: { name: "Esqueleto de Valdris", hp: 95, dmg: 12, speed: 3.4, range: 1.9, ranged: false, scale: 1, xp: 30 },
  lobo: { name: "Lobo das Cinzas", hp: 60, dmg: 10, speed: 5.6, range: 1.7, ranged: false, scale: 1, xp: 24 },
  aranha: { name: "Aranha da Cripta", hp: 55, dmg: 8, speed: 4.6, range: 1.8, ranged: false, scale: 1, xp: 24 },
  golem: { name: "Golem de Pedra Negra", hp: 340, dmg: 26, speed: 2.0, range: 3.0, ranged: false, scale: 1.55, xp: 90 },
  espectro: { name: "Espectro Faminto", hp: 85, dmg: 11, speed: 3.8, range: 2.1, ranged: false, scale: 1, xp: 38 },
  cavaleiro: { name: "Cavaleiro Caído", hp: 260, dmg: 20, speed: 3.6, range: 2.2, ranged: false, scale: 1.12, xp: 80 },
  morcego: { name: "Morcego do Eclipse", hp: 42, dmg: 7, speed: 6.2, range: 1.6, ranged: false, scale: 1, xp: 18 },
  malachar: { name: "Malachar, o Devorador", hp: 2400, dmg: 30, speed: 3.3, range: 3.4, ranged: false, scale: 1.85, xp: 600 },
};
const RARITY_COLOR: Record<Rarity, string> = {
  comum: "#c8c8c8", incomum: "#5fd35f", raro: "#4aa8ff", "épico": "#b46bff", "lendário": "#ffb02e",
};
const WEAPON_NAMES = ["Lâmina do Exílio", "Espada de Cinzas", "Foice do Eclipse", "Machado de Guerra", "Lâmina da Vigília", "Espada do Juramento Quebrado"];
const ARMOR_NAMES = ["Armadura de Couro", "Cota de Malha Negra", "Peitoral do Eclipse", "Armadura da Guarda", "Manto de Batalha"];
const HELM_NAMES = ["Elmo de Ferro", "Capuz do Exilado", "Elmo Cornudo", "Tiara de Cinzas"];

/** personagem do jogo -> modelo do pack do zip + escala p/ altura do jogo */
const STATIC_CHARACTERS: Record<string, { model: string; scale: number }> = {
  ferreiro: { model: "npc_ferreiro", scale: 0.78 },
  alquimista: { model: "npc_alquimista", scale: 0.66 },
  ivar: { model: "npc_nomade", scale: 0.66 },
  guarda: { model: "npc_capitao_aldric", scale: 0.52 },
  cultista: { model: "mob_acolito_eclipse", scale: 0.56 },
  esqueleto: { model: "mob_guarda_caido", scale: 0.72 },
  cavaleiro: { model: "mob_guarda_caido", scale: 0.8 },
  guardiao: { model: "miniboss_guardiao_ruinas", scale: 0.42 },
  lobo: { model: "mob_lobo_sombrio", scale: 0.78 },
  golem: { model: "mob_bruto_blindado", scale: 0.48 },
  malachar: { model: "boss_arauto_eclipse", scale: 0.34 },
};

/** cenário GLB do zip instanciado no mundo (casas, capela, poço, lampiões,
 *  pinheiros e o chão de paralelepípedo da praça/avenida) */
interface SceneryInst {
  model: string; x: number; y?: number; z: number; ry: number; scale: number;
  collide?: number;
}
const SCENERY: SceneryInst[] = [
  { model: "cenario_casa_gotica", x: -24, z: 58, ry: Math.PI / 2, scale: 0.62 },
  { model: "cenario_casa_gotica", x: 24, z: 58, ry: -Math.PI / 2, scale: 0.62 },
  { model: "cenario_capela", x: 27, z: -50, ry: -0.5, scale: 0.5, collide: 8 },
  { model: "cenario_poco_praca", x: 10.5, z: 46.5, ry: 0.4, scale: 0.72, collide: 2.4 },
  ...[29, 53, 77].flatMap((z) => [-6.2, 6.2].map((x) => ({
    model: "cenario_lampiao", x, z, ry: 0, scale: 0.92,
  }))),
  ...[[-11, 45], [11, 45], [-11, 67], [11, 67]].map(([x, z]) => ({
    model: "cenario_lampiao", x: x ?? 0, z: z ?? 0, ry: 0, scale: 0.92,
  })),
  ...[[-52, 18, 1.1], [-60, -14, 1.25], [-70, 26, 0.95], [-84, -6, 1.2],
      [-46, 42, 0.85], [-92, 18, 1.05], [52, 18, 1.0], [66, -24, 1.15],
      [84, 34, 0.9], [44, -34, 1.1], [-34, 86, 0.95], [36, 88, 1.05],
  ].map(([x, z, scale]) => ({
    model: "cenario_arvore_pinheiro", x: x ?? 0, z: z ?? 0,
    ry: ((x ?? 0) * 7 + (z ?? 0) * 13) % 3, scale: scale ?? 1, collide: 0.9,
  })),
  // chão de paralelepípedo: praça (2x2) + avenida N-S
  ...[[-5, 51], [5, 51], [-5, 61], [5, 61],
      [0, 26], [0, 36], [0, 46], [0, 66], [0, 76], [0, 86],
  ].map(([x, z]) => ({
    model: "cenario_chao_paralelepipedo", x: x ?? 0, y: 0.04, z: z ?? 0,
    ry: 0, scale: 0.96,
  })),
];

export class Game {
  private r: Renderer;
  private world: WorldData;
  private models = new Map<string, CharacterModel>();
  private cb: Callbacks;
  private canvas: HTMLCanvasElement;
  private floaterLayer: HTMLDivElement;
  private raf = 0;
  private lastT = 0;
  private time = 0;
  private hudT = 0;
  private saveT = 0;
  started = false;
  paused = false;
  private dead = false;
  private deadT = 0;

  // jogador
  private px = 0; private pz = 68; private pry = Math.PI;
  private hp = 130; private maxHp = 130;
  private mana = 100; private maxMana = 100;
  private level = 1; private xp = 0; private gold = 36; private potions = 3;
  private quest = 0; private questKills = 0;
  private inventory: Item[] = [];
  private equipped: Record<string, number | null> = { arma: null, armadura: null, elmo: null };
  private nextItemId = 1;
  private ending: string | null = null;
  private openedChests = new Set<number>();

  // entrada / câmera 3ª pessoa
  moveX = 0; moveY = 0;
  private keys = new Set<string>();
  camYaw = 0; private camPitch = 0.34; private camDist = 8.2;
  photoIndex: number | null = null;
  private lastDragT = -10;
  private walkPhase = 0; private moving = false; private moveSpeedNow = 0;
  private attackT = -1; private combo = 0; private comboWindow = 0;
  private dashT = -1; private dashCd = 0; private dashDirX = 0; private dashDirZ = -1;
  private specialT = -1; private specialCd = 0;
  private potionCd = 0; private iframes = 0; private hurtFlash = 0;
  private hitstop = 0; private shake = 0; private fovKick = 0;
  private velX = 0; private velZ = 0; private bank = 0; private prevPry = Math.PI;
  private capeSwing = 0; private capeVel = 0;
  private attackDur = 0.4; private attackBuffered = false;
  private lastDt = 1 / 60; private smoothCam: Vec3 | null = null; private smoothDist = 8.2;
  private slowT = 0;
  // pulo / trava de alvo / gamepad (padrão third-person controller)
  private py = 0; private vy = 0; private grounded = true;
  private lockOn = false;
  private pad: GamepadState | null = null;
  private padPrev: GamepadState | null = null;
  private device: InputDevice = "toque";

  private enemies: Enemy[] = [];
  private npcs: Npc[] = [];
  private projectiles: Projectile[] = [];
  private loots: LootDrop[] = [];
  private particles: Particle[] = [];
  private chests: { id: number; x: number; z: number; ry: number }[] = [];
  private target: Enemy | null = null;
  private lootCard: HudState["lootCard"] = null;
  private lootCardT = 0;
  private interactNpc: Npc | null = null;
  private interactKind: string | null = null;
  private gateOpen = false;
  private bossRef: Enemy | null = null;
  private rng = mulberry(987654);
  private floaters: { el: HTMLDivElement; x: number; y: number; z: number; t: number; vy: number }[] = [];
  private floaterPool: HTMLDivElement[] = [];
  private lastFloaterText = "";
  private lastFloaterT = 0;

  // qualidade adaptativa
  private qualityTier = 1; // 0 baixo 1 médio 2 alto
  private fpsEma = 60;
  private qualityT = 0;
  private audio: AudioContext | null = null;
  private ambientStarted = false;
  private discMesh: Mesh;
  private ringMesh: Mesh;
  private beamMesh: Mesh;
  private chestMeshes: Mesh[];
  private errorShown = false;
  private glbModels = new Map<string, GlbModel>();
  private staticModels = new Map<string, StaticModel>();
  private mapTextures = new Map<number, { tex: WebGLTexture; bump: WebGLTexture; bumpAmt: number }>();
  private softwareDrawAcc = 0;

  constructor(canvas: HTMLCanvasElement, floaterLayer: HTMLDivElement, cb: Callbacks) {
    this.canvas = canvas;
    this.floaterLayer = floaterLayer;
    this.cb = cb;
    this.r = new Renderer(canvas);
    if (this.r.isSoftware) this.qualityTier = 0;
    this.world = buildWorld(this.r);
    this.buildModels();
    this.loadGlbCharacters();
    this.spawnWorld();
    const discGeo = new Geo();
    discGeo.disc(1, 28, compose(0, 0, 0));
    const d = this.r.uploadGeo(discGeo);
    this.discMesh = { vao: d.vao, count: d.count, material: mat(hex(0xff3020), 1, 0, TEX.flat, [0.4, 0.05, 0.02], 0.4) };
    const ringGeo = new Geo();
    ringGeo.ring(0.86, 1, 32, compose(0, 0, 0));
    const rg = this.r.uploadGeo(ringGeo);
    this.ringMesh = { vao: rg.vao, count: rg.count, material: mat(hex(0xffb02e), 1, 0, TEX.flat, [0.5, 0.3, 0.05], 0.85) };
    const beamGeo = new Geo();
    beamGeo.cyl(0.16, 0.3, 3.2, 10, compose(0, 1.6, 0), false);
    const bg = this.r.uploadGeo(beamGeo);
    this.beamMesh = { vao: bg.vao, count: bg.count, material: mat(hex(0xffd27a), 1, 0, TEX.flat, [0.8, 0.55, 0.15], 0.35) };
    this.chestMeshes = this.buildChest();
    this.bindInput();
    this.applyQuality();
    this.lastT = performance.now();
    const loop = (t: number) => {
      this.raf = requestAnimationFrame(loop);
      try {
        const dt = clamp((t - this.lastT) / 1000, 0, 0.05);
        this.lastT = t;
        this.frame(dt);
      } catch (e) {
        if (!this.errorShown) {
          this.errorShown = true;
          this.cb.onToast(`Erro no jogo: ${e instanceof Error ? e.message : String(e)}`, "erro");
        }
      }
    };
    this.raf = requestAnimationFrame(loop);
  }
  destroy() { cancelAnimationFrame(this.raf); }

  /**
   * Pacote Blender do Luiz: Kael skinado (the_cartoon_knight) + pack estático
   * com NPCs/mobs/boss/cenário + as 4 texturas PNG. Até carregar (ou se
   * falhar), vale o procedural — o jogo nunca fica sem personagem.
   */
  private loadGlbCharacters() {
    loadGlbModel(this.r, kaelBin as string, kaelJpg as string, KAEL_RESTS, false)
      .then((m) => { this.glbModels.set("kael", m); })
      .catch(() => { /* mantém o Kael procedural */ });
    loadStaticPack(this.r, sivionPack as string)
      .then((models) => {
        this.staticModels = models;
        // colisores do cenário GLB instanciado
        for (const inst of SCENERY) {
          if (inst.collide) this.world.colliders.push({ x: inst.x, z: inst.z, r: inst.collide });
          if (inst.collide) this.world.camBlockers.push({ x: inst.x, z: inst.z, r: inst.collide });
        }
      })
      .catch(() => { /* mantém o procedural */ });
    const loadTex = (url: string) => new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    Promise.all([
      loadTex(cobbleAlbedo as string), loadTex(cobbleBump as string),
      loadTex(stoneWall as string), loadTex(roofSlate as string),
    ]).then(([cobble, bump, stone, roof]) => {
      const cobbleTex = this.r.makeTextureImage(cobble);
      const stoneTex = this.r.makeTextureImage(stone);
      const roofTex = this.r.makeTextureImage(roof);
      this.mapTextures.set(1, { tex: cobbleTex, bump: this.r.makeTextureImage(bump), bumpAmt: 0.35 });
      this.mapTextures.set(2, { tex: stoneTex, bump: stoneTex, bumpAmt: 0.5 });
      this.mapTextures.set(3, { tex: roofTex, bump: roofTex, bumpAmt: 0.5 });
    }).catch(() => { /* sem mapa amostrado, segue o procedural */ });
  }

  /** item de desenho de um grupo estático, com o mapa do zip quando houver */
  private staticItem(
    group: { mesh: Mesh; mapId: number }, model: Mat4, flash = 0,
  ): DrawItem {
    const mt = group.mapId ? this.mapTextures.get(group.mapId) : undefined;
    return {
      mesh: group.mesh, model, flash,
      map: mt ? { tex: mt.tex, bump: mt.bump, scale: 1, bumpAmt: mt.bumpAmt } : undefined,
    };
  }

  private buildChest(): Mesh[] {
    const parts: Mesh[] = [];
    const wood = new Geo();
    wood.box(1.05, 0.55, 0.7, compose(0, 0.28, 0));
    const w = this.r.uploadGeo(wood);
    parts.push({ vao: w.vao, count: w.count, material: mat(hex(0x5a4028), 0.85, 0, TEX.wood) });
    const lid = new Geo();
    lid.cyl(0.36, 0.36, 1.05, 10, compose(0, 0.55, 0, 0, 0, Math.PI / 2));
    const l = this.r.uploadGeo(lid);
    parts.push({ vao: l.vao, count: l.count, material: mat(hex(0x6b4c30), 0.85, 0, TEX.wood) });
    const trim = new Geo();
    trim.box(0.16, 0.62, 0.74, compose(0, 0.4, 0));
    trim.box(0.2, 0.24, 0.1, compose(0, 0.42, 0.38));
    const t = this.r.uploadGeo(trim);
    parts.push({ vao: t.vao, count: t.count, material: mat(hex(0xc9a45c), 0.35, 0.9, TEX.metal) });
    return parts;
  }

  private buildModels() {
    const r = this.r;
    const M = (k: string, m: CharacterModel) => this.models.set(k, m);
    // Kael final (brief aprovado 30/12 no handoff Godot): rosto visível sem
    // capacete, cabelo comprido + barba curta, aço escuro em camadas, couro e
    // tecido carvão, bronze envelhecido, capa/cachecol bordô rasgado, espada longa.
    M("kael", buildHumanoid(r, {
      cloth: 0x23252c, cloth2: 0x17181e, armor: 0x2b2f36, trim: 0x8a6a3b,
      cape: 0x5a1220, scarf: 0x57182a, weapon: "sword", shield: false,
      hair: 0x171009, skin: 0xb98a62, beard: true, longHair: true,
      layeredArmor: true, bulky: 1.16,
    }));
    M("marta", buildHumanoid(r, {
      cloth: 0x4a5a3a, cloth2: 0x33402a, robe: true, skirt: true, hair: 0x6a4a2a,
      skin: 0xd8a87e, weapon: "none", pauldrons: false, trim: 0x9ab86a, ponytail: true, circlet: true,
    }));
    M("ivar", buildHumanoid(r, {
      cloth: 0x5a4632, cloth2: 0x3d2f22, armor: 0x7a6a4a, hair: 0x8a8078,
      skin: 0xb98a62, weapon: "dagger", bulky: 1.15, beard: true,
    }));
    M("ferreiro", buildHumanoid(r, {
      cloth: 0x3a3a40, cloth2: 0x26262c, armor: 0x4c5058, hair: 0x14100c,
      skin: 0xa87850, weapon: "mace", bulky: 1.3, beard: true,
    }));
    M("alquimista", buildHumanoid(r, {
      cloth: 0x3a2e5a, cloth2: 0x281f42, robe: true, hood: true, skin: 0xd8b090,
      weapon: "staff", pauldrons: false, trim: 0x8a5cff,
    }));
    M("taberneiro", buildHumanoid(r, {
      cloth: 0x6a3a2e, cloth2: 0x46302a, hair: 0x4a3420, skin: 0xc9976f, beard: true,
      weapon: "none", bulky: 1.2, pauldrons: false,
    }));
    M("guarda", buildHumanoid(r, {
      cloth: 0x35405a, cloth2: 0x242c40, armor: 0x707a8a, helmet: true,
      weapon: "sword", shield: true, cape: 0x2e3a5a, trim: 0xd8b86a,
    }));
    const residentPalettes: [number, number, number][] = [
      [0x5a4a3a, 0x3d3228, 0x2a1d14], [0x44506a, 0x2e3648, 0x14100c],
      [0x5a3a44, 0x3d2830, 0x6a4a2a], [0x3f5240, 0x2c3a2d, 0x8a8078],
      [0x6a5a38, 0x463c26, 0x3a2a1c], [0x4a3a5e, 0x332848, 0x1c1410],
    ];
    residentPalettes.forEach(([c1, c2, hair], i) => {
      M(`morador${i}`, buildHumanoid(r, {
        cloth: c1, cloth2: c2, hair, skin: [0xc9976f, 0xa87850, 0xd8a87e][i % 3],
        weapon: "none", pauldrons: false, skirt: i % 2 === 0, robe: i % 3 === 0,
      }));
    });
    M("cultista", buildHumanoid(r, {
      cloth: 0x33244a, cloth2: 0x201634, robe: true, hood: true, skin: 0xbfae96,
      weapon: "staff", pauldrons: false, trim: 0x8a5cff, glowEyes: [0.6, 0.3, 1.4],
    }));
    M("esqueleto", buildHumanoid(r, {
      bone: true, cloth: 0x3d3a34, cloth2: 0x2c2a26, armor: 0x55504a,
      weapon: "sword", shield: true, glowEyes: [0.3, 0.9, 1.2],
    }));
    M("lobo", buildWolf(r));
    M("aranha", buildSpider(r));
    M("golem", buildHumanoid(r, {
      stone: true, cloth: 0x555a60, cloth2: 0x40454c, armor: 0x6a7078,
      weapon: "none", bulky: 1.7, glowEyes: [1.4, 0.5, 0.1], trim: 0xff7a2f,
    }));
    M("espectro", buildSpecter(r));
    M("cavaleiro", buildHumanoid(r, {
      cloth: 0x1e1c26, cloth2: 0x14121c, armor: 0x3d414e, helmet: true, horns: true,
      cape: 0x1c1626, weapon: "sword", shield: true, trim: 0x8a5cff,
      glowEyes: [0.7, 0.3, 1.5], bulky: 1.15,
    }));
    M("morcego", buildBat(r));
    M("malachar", buildHumanoid(r, {
      cloth: 0x1a1426, cloth2: 0x100c1a, armor: 0x2e2a3e, helmet: true, horns: true,
      crown: true, wings: true, cape: 0x120e1e, weapon: "sword", trim: 0xff7a2f,
      glowEyes: [1.6, 0.45, 0.08], bulky: 1.35,
    }));
  }

  private addEnemy(kind: EnemyKind, x: number, z: number, level: number, opts: Partial<Enemy> = {}) {
    const def = ENEMY_DEFS[kind];
    const hpMul = 1 + (level - 1) * 0.22;
    const e: Enemy = {
      id: this.enemies.length + 1, kind, name: def.name, level,
      x, z, y: kind === "morcego" ? 2.6 : kind === "espectro" ? 0.35 : 0,
      homeX: x, homeZ: z, ry: this.rng() * Math.PI * 2,
      hp: Math.round(def.hp * hpMul), maxHp: Math.round(def.hp * hpMul),
      dmg: Math.round(def.dmg * (1 + (level - 1) * 0.14)),
      xp: Math.round(def.xp * (1 + (level - 1) * 0.18)),
      gold: 6 + level * 3, speed: def.speed, range: def.range, ranged: def.ranged,
      scale: def.scale, state: "idle", t: this.rng() * 3, attackCd: 0, flash: 0,
      walkPhase: 0, elite: null, respawnT: 0, guardian: false, boss: false,
      phase: 0, vx: 0, vz: 0, hitT: 0, deathT: 0, ...opts,
    };
    if (e.elite) { e.maxHp = Math.round(e.maxHp * 2.6); e.hp = e.maxHp; e.dmg = Math.round(e.dmg * 1.35); e.xp *= 3; e.gold *= 4; e.scale *= 1.18; }
    this.enemies.push(e);
    return e;
  }

  private spawnWorld() {
    // mobs em lugares estratégicos (grupos de 1–3, sem enxame)
    const spots: [EnemyKind, number, number, number][] = [
      // estrada norte / cemitério
      ["cultista", -9, -6, 2], ["cultista", 9, -14, 2], ["esqueleto", -14, -24, 3],
      ["esqueleto", 12, -30, 3], ["morcego", -6, -36, 3], ["morcego", 8, -40, 3],
      ["aranha", -16, -40, 4], ["cultista", 15, -44, 4], ["esqueleto", -11, -46, 4],
      // floresta oeste
      ["lobo", -38, 8, 2], ["lobo", -46, -4, 3], ["cultista", -52, -18, 3],
      ["aranha", -62, -28, 4], ["espectro", -70, -12, 5], ["lobo", -58, 22, 3],
      ["morcego", -44, 34, 3], ["golem", -78, -34, 6], ["espectro", -84, 8, 6],
      ["cultista", -66, 40, 4], ["aranha", -76, 30, 5],
      // planície de cinzas leste
      ["esqueleto", 40, 6, 3], ["lobo", 52, -8, 4], ["cultista", 62, 8, 4],
      ["golem", 74, -16, 6], ["espectro", 68, 26, 5], ["morcego", 46, 30, 4],
      ["aranha", 80, 14, 5], ["cavaleiro", 84, -34, 7],
      // ruínas NE
      ["cultista", 48, -44, 5], ["espectro", 64, -58, 6], ["esqueleto", 56, -40, 5],
      // lago e sul
      ["lobo", 42, 62, 3], ["aranha", 72, 60, 4], ["morcego", 58, 56, 3],
      ["cultista", -38, 84, 3], ["esqueleto", -70, 84, 4], ["lobo", -82, 58, 4],
      // caminho da arena
      ["cavaleiro", -10, -66, 6], ["cultista", 11, -70, 6], ["espectro", 0, -70, 6],
    ];
    for (const [k, x, z, lv] of spots) this.addEnemy(k, x, z, lv);
    // elites com afixo
    this.addEnemy("golem", -88, -52, 7, { elite: "Vampírico" });
    this.addEnemy("cavaleiro", 88, 40, 7, { elite: "Flamejante" });
    // guardião da cripta (chave)
    this.addEnemy("cavaleiro", 0, -44, 5, { guardian: true, name: "Guardião da Cripta", elite: "Guardião" });
    // Malachar dormindo na arena
    this.bossRef = this.addEnemy("malachar", 0, -102, 10, { boss: true, state: "dormant" });
    this.chests = [
      { id: 1, x: -52, z: -20, ry: 0.6 }, { id: 2, x: 56, z: -52, ry: 0 },
      { id: 3, x: 74, z: 82, ry: -0.8 }, { id: 4, x: -70, z: 44, ry: 1.2 },
      { id: 5, x: 16, z: -44, ry: 0.3 }, { id: 6, x: -84, z: -50, ry: 0 },
    ];
    const npc = (n: Partial<Npc> & { name: string; model: string; x: number; z: number }) => {
      this.npcs.push({
        role: "morador", ry: 0, homeX: n.x, homeZ: n.z, tx: n.x, tz: n.z,
        t: this.rng() * 4, guard: false, walkPhase: 0, moving: false, lines: [], ...n,
      });
    };
    npc({
      name: "Marta, a Vigia", role: "marta", model: "marta", x: 3.5, z: 63, ry: Math.PI,
      lines: [],
    });
    npc({
      name: "Ivar, o Mercador", role: "mercador", model: "ivar", x: -9.5, z: 43, ry: Math.PI / 2,
      lines: [{ speaker: "Ivar", text: "Kael! Vivo, afinal. Tenho poções, e compro o que você arrancar dos mortos. Ouro é ouro, mesmo em Valdris." }],
    });
    npc({
      name: "Bruno, o Ferreiro", role: "ferreiro", model: "ferreiro", x: 9.5, z: 43, ry: -Math.PI / 2,
      lines: [{ speaker: "Bruno", text: "Sua lâmina tá cega de cinza, rapaz. Traz ouro que eu deixo ela cantando de novo." }],
    });
    npc({
      name: "Lia, a Alquimista", role: "alquimista", model: "alquimista", x: -9.5, z: 69, ry: Math.PI / 2,
      lines: [{ speaker: "Lia", text: "O eclipse mexe com tudo: com a lua, com os mortos, com você. Bebe isto antes de sair — e volta vivo." }],
    });
    npc({
      name: "Tomé, o Taberneiro", role: "taberneiro", model: "taberneiro", x: 9.5, z: 69, ry: -Math.PI / 2,
      lines: [{ speaker: "Tomé", text: "Senta, exilado. A primeira caneca é por conta da casa — se você voltar da cripta, a segunda também." }],
    });
    const guardPosts: [number, number, number, string][] = [
      [-5, 17, Math.PI, "Portão norte: estrada reta até a cripta e, depois dela, o portão da arena. Não desvia, Kael."],
      [5, 17, Math.PI, "Saída norte é por aqui. Se os mortos te encurralarem, corre pra dentro que a gente segura."],
      [-5, 24, Math.PI, "A avenida leva direto ao portão norte. Oeste é floresta, leste é lago — placas na praça."],
      [5, 24, Math.PI, "Cidade é zona segura. Lá fora, cada estrada tem seu monstro."],
      [-40, 51, -Math.PI / 2, "Portão oeste: a estrada entra na Floresta dos Exilados. Lobos e aranhas, Kael. Volta antes do sino."],
      [-40, 61, -Math.PI / 2, "Oeste é caça e madeira — e dente. Se ouvir uivo, não corre em linha reta."],
      [40, 51, Math.PI / 2, "Portão leste: planície de cinzas e o Lago Sereno à direita. Espectros gostam da margem."],
      [40, 61, Math.PI / 2, "Leste tem loot nos destroços, mas o chão queima de cinza velha. Pisa leve."],
      [-16, 52, Math.PI, "Praça segura, Kael. Três saídas: norte, oeste e leste. O poste de placas aponta."],
      [16, 60, Math.PI, "Se perder o rumo, segue a estrada e as tochas dos marcos. Todas voltam pra Valdris."],
    ];
    for (const [x, z, ry, line] of guardPosts) {
      npc({
        name: "Guarda de Valdris", role: "guarda", model: "guarda", x, z,
        ry, guard: true,
        lines: [{ speaker: "Guarda", text: line }],
      });
    }
    const residentLines = [
      "Você viu o céu? O eclipse não acaba nunca...",
      "Dizem que o Malachar guarda o Coração de Cinzas na arena do norte.",
      "Minha irmã foi pra cripta e não voltou. Não vá sozinho.",
      "Os guardas seguram o portão, mas a floresta já era.",
      "Se achar uma lâmina melhor nos mortos, usa. Eles não precisam mais.",
    ];
    for (let i = 0; i < 14; i++) {
      const x = (this.rng() - 0.5) * 56, z = CITY.z + (this.rng() - 0.5) * 56;
      npc({
        name: "Morador de Valdris", role: "morador", model: `morador${i % 6}`,
        x: Math.abs(x) < 8 ? x + 12 : x, z, ry: this.rng() * 6.28,
        lines: [{ speaker: "Morador", text: residentLines[i % residentLines.length] ?? "" }],
      });
    }
  }

  // ---------- entrada ----------
  private bindInput() {
    const el = this.canvas;
    el.style.touchAction = "none";
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchDist = 0;
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        if (a && b) pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
      this.ensureAudio();
    });
    el.addEventListener("pointermove", (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        if (a && b) {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinchDist > 0) this.camDist = clamp(this.camDist * (pinchDist / d), 4.2, 11.5);
          pinchDist = d;
        }
        return;
      }
      // arrasto gira a visão orbital livre (nunca trava no personagem)
      this.camYaw -= dx * 0.0052;
      this.camPitch = clamp(this.camPitch + dy * 0.0042, -0.08, 1.05);
      this.lastDragT = this.time;
    });
    const up = (e: PointerEvent) => { pointers.delete(e.pointerId); pinchDist = 0; };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist + Math.sign(e.deltaY) * 0.7, 4.2, 11.5);
    }, { passive: false });
    window.addEventListener("keydown", (e) => {
      this.device = "teclado";
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (!this.started || this.paused) return;
      if (k === "j" || k === "f") this.attack();
      if (k === "k" || k === "shift") this.dash();
      if (k === " ") { e.preventDefault(); this.jump(); }
      if (k === "tab") { e.preventDefault(); this.toggleLock(); }
      if (k === "l" || k === "q") this.special();
      if (k === "r") this.usePotion();
      if (k === "e") this.interact();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
  }
  setJoystick(x: number, y: number) {
    this.moveX = x; this.moveY = y;
    if (x !== 0 || y !== 0) this.device = "toque";
  }
  jump() {
    if (!this.started || this.paused || this.dead || !this.grounded) return;
    this.ensureAudio();
    this.vy = 7.6; this.grounded = false;
    this.noiseHit(0.08, 0.05, 500);
  }
  toggleLock() {
    if (!this.started || this.dead) return;
    this.lockOn = !this.lockOn && !!this.nearestEnemy(18);
    this.toast(this.lockOn ? "Alvo travado" : "Trava solta", "info");
    this.pushHud();
  }
  centerCamera() { this.camYaw = this.pry + Math.PI; this.camPitch = 0.34; }
  setPhoto(i: number | null) { this.photoIndex = i; this.smoothCam = null; }
  capturePhoto(done: (blob: Blob | null) => void) {
    this.draw();
    this.canvas.toBlob(done, "image/png");
  }

  // ---------- áudio sintetizado ----------
  private ensureAudio() {
    if (!this.audio) {
      try { this.audio = new AudioContext(); } catch { this.audio = null; }
    }
    if (this.audio?.state === "suspended") void this.audio.resume();
    if (this.audio && !this.ambientStarted) {
      this.ambientStarted = true;
      const ctx = this.audio;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const gain = ctx.createGain(); gain.gain.value = 0.05;
      const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    }
  }
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0) {
    if (!this.audio) return;
    const ctx = this.audio;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  private noiseHit(dur: number, vol: number, freq: number) {
    if (!this.audio) return;
    const ctx = this.audio;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }

  // ---------- início / save ----------
  startNew() {
    this.ensureAudio();
    this.started = true;
    this.cb.onDialogue([
      { speaker: "Valdris", text: "O eclipse dura há sete anos. O reino apodrece, os mortos andam — e o Coração de Cinzas, que pode apagar o eclipse, está com Malachar." },
      { speaker: "Kael", text: "Minha irmã definhou esperando o sol voltar. Eu não vou esperar mais. Onde começo, Marta?" },
      { speaker: "Marta, a Vigia", text: "Fala comigo na praça, Kael. Depois a gente limpa a estrada dos cultistas — e eu te conto da Chave de Cinzas." },
    ], null);
    this.toast("Três saídas sinalizadas: norte (cripta/arena), oeste (floresta), leste (lago)", "dica");
    this.pushHud();
  }
  startContinue(s: SaveData) {
    this.ensureAudio();
    this.px = s.x; this.pz = s.z;
    this.level = s.level; this.xp = s.xp; this.gold = s.gold; this.potions = s.potions;
    this.maxHp = s.maxHp; this.maxMana = s.maxMana;
    this.hp = clamp(s.hp, 1, s.maxHp); this.mana = this.maxMana;
    this.quest = s.quest; this.questKills = s.kills;
    this.inventory = s.inventory; this.equipped = s.equipped;
    this.openedChests = new Set(s.chests);
    this.ending = s.ending;
    this.nextItemId = Math.max(1, ...this.inventory.map((i) => i.id + 1));
    this.gateOpen = this.quest >= 4;
    if (this.quest >= 5 && this.bossRef) { this.bossRef.state = "dead"; this.bossRef.hp = 0; }
    this.camYaw = this.pry + Math.PI;
    this.started = true;
    this.toast("Progresso carregado. O eclipse continua.", "info");
    this.pushHud();
  }
  private serialize(): SaveData {
    return {
      v: 1, x: this.px, z: this.pz, level: this.level, xp: this.xp, gold: this.gold,
      potions: this.potions, hp: Math.round(this.hp), maxHp: this.maxHp, maxMana: this.maxMana,
      quest: this.quest, kills: this.questKills, inventory: this.inventory,
      equipped: this.equipped, chests: [...this.openedChests], ending: this.ending,
    };
  }
  private toast(text: string, kind = "info") { this.cb.onToast(text, kind); }

  // ---------- itens ----------
  private weaponPower() {
    const id = this.equipped.arma;
    const item = this.inventory.find((i) => i.id === id);
    return 14 + (item?.power ?? 0) + (this.level - 1) * 3;
  }
  private armorPower() {
    let p = 0;
    for (const slot of ["armadura", "elmo"]) {
      const item = this.inventory.find((i) => i.id === this.equipped[slot]);
      p += item?.power ?? 0;
    }
    return p;
  }
  private rollItem(level: number, guaranteed = false): Item {
    const roll = this.rng();
    const rarity: Rarity = guaranteed
      ? (roll > 0.6 ? "épico" : "raro")
      : roll > 0.985 ? "lendário" : roll > 0.93 ? "épico" : roll > 0.78 ? "raro" : roll > 0.5 ? "incomum" : "comum";
    const slot = (["arma", "armadura", "elmo"] as const)[Math.floor(this.rng() * 3)] ?? "arma";
    const mult = { comum: 1, incomum: 1.5, raro: 2.2, "épico": 3.2, "lendário": 4.6 }[rarity];
    const power = Math.round((4 + level * 2.2) * mult * (slot === "arma" ? 1 : 0.55));
    const names = slot === "arma" ? WEAPON_NAMES : slot === "armadura" ? ARMOR_NAMES : HELM_NAMES;
    const prefix = { comum: "", incomum: "Reforçada ", raro: "do Eclipse ", "épico": "Amaldiçoada ", "lendário": "Lendária " }[rarity];
    return {
      id: this.nextItemId++,
      name: prefix + (names[Math.floor(this.rng() * names.length)] ?? "Peça"),
      slot, rarity, power,
    };
  }
  equip(itemId: number) {
    const item = this.inventory.find((i) => i.id === itemId);
    if (!item) return;
    this.equipped[item.slot] = item.id;
    this.toast(`${item.name} equipado (${item.slot} +${item.power})`, "item");
    this.tone(520, 0.12, "triangle", 0.12, 160);
    this.cb.onSave(this.serialize());
    this.pushHud();
  }
  sell(itemId: number) {
    const item = this.inventory.find((i) => i.id === itemId);
    if (!item || this.equipped[item.slot] === item.id) return;
    this.gold += item.power * 3;
    this.inventory = this.inventory.filter((i) => i.id !== itemId);
    this.toast(`Vendeu ${item.name} por ${item.power * 3} de ouro`, "item");
    this.pushHud();
  }
  buyPotion() {
    if (this.gold < 25) { this.toast("Ouro insuficiente (poção: 25)", "erro"); return; }
    this.gold -= 25; this.potions++;
    this.toast(`Poção comprada · você tem ${this.potions}`, "item");
    this.tone(660, 0.1, "triangle", 0.1, 120);
    this.pushHud();
  }
  upgradeWeapon() {
    const item = this.inventory.find((i) => i.id === this.equipped.arma);
    if (!item) { this.toast("Equipe uma arma primeiro", "erro"); return; }
    if (this.gold < 80) { this.toast("Ouro insuficiente (reforço: 80)", "erro"); return; }
    this.gold -= 80; item.power += 6;
    this.toast(`${item.name} reforçada: +6 de poder`, "item");
    this.noiseHit(0.15, 0.2, 2400);
    this.cb.onSave(this.serialize());
    this.pushHud();
  }
  healAtInn() {
    if (this.gold < 15) { this.toast("Ouro insuficiente (descanso: 15)", "erro"); return; }
    this.gold -= 15; this.hp = this.maxHp; this.mana = this.maxMana;
    this.toast("Descansado. Vida e mana cheias.", "info");
    this.pushHud();
  }

  // ---------- ações de combate ----------
  attack() {
    if (!this.started || this.paused || this.dead) return;
    this.ensureAudio();
    // buffer de input: toque durante o golpe enfileira o próximo combo
    if (this.attackT >= 0 && this.attackT < this.attackDur * 0.55) {
      this.attackBuffered = true;
      return;
    }
    if (this.attackT >= 0 && this.comboWindow > 0) this.combo = (this.combo + 1) % 3;
    else if (this.attackT < 0) this.combo = 0;
    this.attackT = 0;
    this.attackDur = [0.4, 0.38, 0.52][this.combo] ?? 0.4;
    this.comboWindow = 0.6;
    // mira suave: vira para o inimigo próximo mais alinhado à câmera
    const near = this.nearestEnemy(5.2);
    if (near) {
      this.pry = Math.atan2(near.x - this.px, near.z - this.pz);
      const nd = dist2d(this.px, this.pz, near.x, near.z);
      if (nd > 2.2) { // avanço do golpe: fecha a distância sem atravessar parede
        const step = Math.min(0.85, nd - 1.9);
        const [lx, lz] = this.collideCircle(
          this.px + Math.sin(this.pry) * step, this.pz + Math.cos(this.pry) * step, 0.55);
        this.px = lx; this.pz = lz;
      }
    }
    this.noiseHit(0.16, 0.13, 1100 + this.combo * 450); // whoosh da lâmina
    this.fovKick = Math.min(0.05, this.fovKick + 0.02);
    // arco da lâmina (rastro de partículas = motion blur adaptado)
    const fx = Math.sin(this.pry), fz = Math.cos(this.pry);
    for (let i = 0; i < 14; i++) {
      const a = this.pry + (i / 13 - 0.5) * 2.0 * (this.combo === 1 ? -1 : 1);
      this.spawnParticle(
        this.px + Math.sin(a) * 1.7, 1.35 + (this.combo === 2 ? -0.3 : 0.15), this.pz + Math.cos(a) * 1.7,
        Math.sin(a) * 1.2, 0.2, Math.cos(a) * 1.2, 0.22, 26, [0.75, 0.8, 1.0], 0);
    }
    void fx; void fz;
    const dmgBase = this.weaponPower() * (this.combo === 2 ? 1.55 : 1);
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === "dead" || e.state === "dormant") continue;
      const d = dist2d(this.px, this.pz, e.x, e.z);
      if (d > 2.9 + e.scale * 0.5) continue;
      const ang = Math.abs(((Math.atan2(e.x - this.px, e.z - this.pz) - this.pry + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (ang > 1.25 && d > 1.2) continue;
      hitAny = true;
      const crit = this.rng() < 0.16;
      this.damageEnemy(e, dmgBase * (crit ? 1.85 : 1) * (0.9 + this.rng() * 0.25), crit);
      e.vx += Math.sin(this.pry) * (this.combo === 2 ? 7 : 3.5);
      e.vz += Math.cos(this.pry) * (this.combo === 2 ? 7 : 3.5);
    }
    if (hitAny) {
      this.hitstop = this.combo === 2 ? 0.075 : 0.045; // peso do impacto
      this.tone(190, 0.09, "triangle", 0.16, -90); // impacto seco
      this.shake = Math.min(0.35, this.shake + 0.12);
      this.noiseHit(0.1, 0.22, 700);
      this.mana = clamp(this.mana + 4, 0, this.maxMana);
    }
  }
  dash() {
    if (!this.started || this.paused || this.dead || this.dashCd > 0) return;
    this.ensureAudio();
    const mv = this.moveVector();
    if (mv.mag > 0.1) { this.dashDirX = mv.x / mv.mag; this.dashDirZ = mv.z / mv.mag; }
    else { this.dashDirX = Math.sin(this.pry); this.dashDirZ = Math.cos(this.pry); }
    this.pry = Math.atan2(this.dashDirX, this.dashDirZ);
    this.dashT = 0; this.dashCd = 1.6; this.iframes = Math.max(this.iframes, 0.42);
    this.attackT = -1; this.attackBuffered = false;
    this.fovKick = 0.07;
    this.noiseHit(0.18, 0.12, 900);
  }
  special() {
    if (!this.started || this.paused || this.dead || this.specialCd > 0) return;
    if (this.mana < 40) { this.toast("Mana insuficiente para o Giro do Eclipse (40)", "erro"); return; }
    this.ensureAudio();
    this.mana -= 40;
    this.specialT = 0; this.specialCd = 5;
    this.iframes = Math.max(this.iframes, 0.5);
    this.shake = Math.min(0.5, this.shake + 0.25);
    this.tone(220, 0.5, "sawtooth", 0.1, 520);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      this.spawnParticle(this.px + Math.sin(a) * 0.6, 1.1, this.pz + Math.cos(a) * 0.6,
        Math.sin(a) * 9, 1.2, Math.cos(a) * 9, 0.55, 34, [0.62, 0.42, 1.0], -2);
    }
    for (const e of this.enemies) {
      if (e.state === "dead" || e.state === "dormant") continue;
      if (dist2d(this.px, this.pz, e.x, e.z) < 4.6 + e.scale * 0.5) {
        this.damageEnemy(e, this.weaponPower() * 2.3, false);
        const d = Math.max(0.5, dist2d(this.px, this.pz, e.x, e.z));
        e.vx += ((e.x - this.px) / d) * 9;
        e.vz += ((e.z - this.pz) / d) * 9;
      }
    }
    this.pushHud();
  }
  usePotion() {
    if (!this.started || this.paused || this.dead || this.potionCd > 0) return;
    if (this.potions <= 0) { this.toast("Sem poções — compre com o Ivar ou a Lia", "erro"); return; }
    if (this.hp >= this.maxHp - 1) { this.toast("Vida já está cheia", "info"); return; }
    this.potions--; this.potionCd = 1.2;
    const heal = Math.round(this.maxHp * 0.45);
    this.hp = clamp(this.hp + heal, 0, this.maxHp);
    this.floater(this.px, 2.3, this.pz, `+${heal}`, "#5fd35f", 1);
    for (let i = 0; i < 22; i++)
      this.spawnParticle(this.px + (this.rng() - 0.5), 0.4 + this.rng() * 1.4, this.pz + (this.rng() - 0.5),
        0, 1.6, 0, 0.8, 22, [0.35, 0.95, 0.4], -1);
    this.tone(440, 0.25, "sine", 0.12, 220);
    this.pushHud();
  }
  private nearestEnemy(maxD: number): Enemy | null {
    let best: Enemy | null = null, bd = maxD;
    for (const e of this.enemies) {
      if (e.state === "dead" || e.state === "dormant") continue;
      const d = dist2d(this.px, this.pz, e.x, e.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  private damageEnemy(e: Enemy, raw: number, crit: boolean) {
    const dmg = Math.max(1, Math.round(raw));
    e.hp -= dmg;
    e.flash = 1;
    e.hitT = 0.28;
    if (e.state === "idle") e.state = "chase";
    this.target = e;
    this.floater(e.x, 1.6 * e.scale + 0.7, e.z, crit ? `${dmg}!` : `${dmg}`, crit ? "#ffb02e" : "#ffffff", crit ? 1.5 : 1);
    for (let i = 0; i < (crit ? 16 : 8); i++)
      this.spawnParticle(e.x, 1.2 * e.scale, e.z,
        (this.rng() - 0.5) * 4, this.rng() * 3, (this.rng() - 0.5) * 4,
        0.5, 20, e.kind === "espectro" ? [0.5, 0.7, 1.2] : [0.85, 0.25, 0.12], 6);
    if (e.hp <= 0) this.killEnemy(e);
    this.pushHud();
  }
  private killEnemy(e: Enemy) {
    e.state = "dead";
    e.deathT = 0;
    e.respawnT = e.boss || e.guardian ? Infinity : 55;
    this.floater(e.x, 2.1 * e.scale + 0.6, e.z, `+${e.xp} XP`, "#ffd27a", 0.95);
    this.gainXp(e.xp);
    const goldDrop = Math.round(e.gold * (0.7 + this.rng() * 0.8));
    this.loots.push({ x: e.x, z: e.z, item: null, gold: goldDrop, potion: this.rng() < 0.14, t: 0 });
    if (e.elite || this.rng() < 0.3) {
      this.loots.push({ x: e.x + 0.7, z: e.z + 0.4, item: this.rollItem(e.level, !!e.elite), gold: 0, potion: false, t: 0 });
    }
    for (let i = 0; i < 34; i++)
      this.spawnParticle(e.x, 1 + this.rng(), e.z, (this.rng() - 0.5) * 6, this.rng() * 4.5,
        (this.rng() - 0.5) * 6, 0.9, 26, [1.0, 0.55, 0.2], 4);
    this.tone(140, 0.35, "triangle", 0.14, -70);
    if (e.kind === "cultista" && this.quest === 1) {
      this.questKills++;
      if (this.questKills >= 5) {
        this.quest = 2;
        this.toast("Estrada limpa! Fale com a Marta sobre a Chave de Cinzas.", "missao");
        this.cb.onSave(this.serialize());
      } else {
        this.toast(`Cultistas derrotados: ${this.questKills}/5`, "missao");
      }
    }
    if (e.guardian) {
      this.quest = 3;
      this.toast("Você pegou a CHAVE DE CINZAS do Guardião!", "missao");
      this.loots.push({ x: e.x, z: e.z, item: this.rollItem(6, true), gold: 120, potion: true, t: 0 });
      this.cb.onSave(this.serialize());
    }
    if (e.boss) {
      this.quest = 5;
      this.loots.push({ x: e.x, z: e.z, item: this.rollItem(10, true), gold: 500, potion: true, t: 0 });
      for (let i = 0; i < 140; i++)
        this.spawnParticle(e.x, 2 + this.rng() * 3, e.z, (this.rng() - 0.5) * 12, this.rng() * 8,
          (this.rng() - 0.5) * 12, 1.6, 36, [1.0, 0.6, 0.2], 3);
      this.shake = 0.8;
      this.cb.onSave(this.serialize());
      setTimeout(() => this.cb.onEnding(), 1600);
    }
    if (this.target === e) this.target = null;
  }
  private gainXp(amount: number) {
    this.xp += amount;
    const next = this.xpNext();
    if (this.xp >= next) {
      this.xp -= next;
      this.level++;
      this.maxHp += 16; this.maxMana += 8;
      this.hp = this.maxHp; this.mana = this.maxMana;
      this.toast(`Nível ${this.level}! Vida e mana restauradas.`, "missao");
      this.tone(392, 0.4, "triangle", 0.14, 392);
      for (let i = 0; i < 50; i++) {
        const a = this.rng() * Math.PI * 2;
        this.spawnParticle(this.px + Math.sin(a) * 0.8, 0.2, this.pz + Math.cos(a) * 0.8,
          0, 3.2 + this.rng() * 2, 0, 1.1, 26, [1.0, 0.82, 0.35], -1);
      }
    }
  }
  private xpNext() { return 90 + (this.level - 1) * 70; }
  private hurtPlayer(raw: number, fromX: number, fromZ: number) {
    if (this.dead || this.iframes > 0 || !this.started) return;
    const dmg = Math.max(1, Math.round(raw * (1 - Math.min(0.55, this.armorPower() * 0.012))));
    this.hp -= dmg;
    this.iframes = 0.55;
    this.hurtFlash = 1;
    this.shake = Math.min(0.6, this.shake + 0.28);
    this.floater(this.px, 2.4, this.pz, `-${dmg}`, "#ff5a4a", 1.15);
    this.noiseHit(0.14, 0.24, 420);
    void fromX; void fromZ;
    if (this.hp <= 0) {
      this.dead = true; this.deadT = 0;
      this.toast("Você caiu... Os guardas te arrastam de volta à praça.", "erro");
      this.gold = Math.max(0, this.gold - Math.round(this.gold * 0.1));
    }
    this.pushHud();
  }

  // ---------- interação / história ----------
  interact() {
    if (!this.started || this.paused || this.dead) return;
    this.ensureAudio();
    if (this.interactKind === "gate") {
      if (this.quest >= 3 && !this.gateOpen) {
        this.gateOpen = true;
        this.quest = 4;
        this.toast("A Chave de Cinzas gira. O portão da arena se abre...", "missao");
        this.tone(98, 1.2, "sawtooth", 0.12, 60);
        this.shake = 0.5;
        this.cb.onSave(this.serialize());
        this.pushHud();
      } else if (!this.gateOpen) {
        this.cb.onDialogue([
          { speaker: "Portão da Arena", text: "Selado com cinza e sangue antigo. Só a Chave de Cinzas — guardada pelo Guardião da Cripta, ao norte — abre isto." },
        ], null);
      }
      return;
    }
    if (this.interactKind === "chest") {
      const chest = this.chests.find((c) => dist2d(this.px, this.pz, c.x, c.z) < 3 && !this.openedChests.has(c.id));
      if (chest) {
        this.openedChests.add(chest.id);
        const item = this.rollItem(Math.max(2, this.level + 1), true);
        this.inventory.push(item);
        this.gold += 60;
        this.potions++;
        this.toast(`Baú: ${item.name} (${item.rarity}) +60 ouro +1 poção`, "item");
        this.lootCard = { name: item.name, rarity: item.rarity, delta: this.itemDelta(item) };
        this.lootCardT = 4;
        this.tone(784, 0.3, "triangle", 0.12, 200);
        this.cb.onSave(this.serialize());
        this.pushHud();
      }
      return;
    }
    if (this.interactKind === "shrine") {
      this.hp = this.maxHp; this.mana = this.maxMana;
      this.toast("Santuário do Eclipse: vida e mana restauradas. Jogo salvo.", "info");
      for (let i = 0; i < 40; i++)
        this.spawnParticle(this.px + (this.rng() - 0.5) * 2, this.rng() * 2.4, this.pz + (this.rng() - 0.5) * 2,
          0, 1.4, 0, 1.2, 24, [0.65, 0.5, 1.0], -1);
      this.cb.onSave(this.serialize());
      this.pushHud();
      return;
    }
    const npc = this.interactNpc;
    if (!npc) return;
    npc.ry = Math.atan2(this.px - npc.x, this.pz - npc.z);
    if (npc.role === "marta") {
      if (this.quest === 0) {
        this.quest = 1; this.questKills = 0;
        this.cb.onDialogue([
          { speaker: "Marta, a Vigia", text: "Kael. Você voltou mesmo. Os cultistas tomaram a estrada do norte e a floresta — sem limpar isso, ninguém chega à cripta." },
          { speaker: "Kael", text: "E a Chave de Cinzas?" },
          { speaker: "Marta, a Vigia", text: "Com o Guardião da Cripta do Arquiteto. Mas primeiro: derruba 5 cultistas. A cidade precisa respirar — e você, enferrujado, precisa de prática." },
          { speaker: "Marta, a Vigia", text: "Dica de vigia: esquiva (botão de setas) te deixa intocável por um instante. E o Giro do Eclipse limpa roda de inimigo." },
        ], null);
        this.cb.onSave(this.serialize());
      } else if (this.quest === 1) {
        this.cb.onDialogue([{ speaker: "Marta, a Vigia", text: `Cultistas caídos: ${this.questKills} de 5. Eles rondam a estrada do norte e a borda da floresta, a oeste.` }], null);
      } else if (this.quest === 2) {
        this.quest = 3 - 1; // mantém 2 até pegar a chave; libera objetivo da cripta
        this.quest = 2;
        this.cb.onDialogue([
          { speaker: "Marta, a Vigia", text: "A estrada respirou. Agora ouve: a Chave de Cinzas abre o portão da arena onde Malachar devora o Coração. Quem guarda a chave é o Guardião da Cripta, no cemitério ao norte." },
          { speaker: "Kael", text: "Então é lá que eu vou." },
          { speaker: "Marta, a Vigia", text: "Vai com poção cheia e lâmina afiada. O Bruno reforça sua arma, a Lia vende elixir. E Kael... volta pra contar." },
        ], null);
        this.quest = 2;
        // objetivo passa a ser o guardião (quest 2 = buscar chave)
        this.cb.onSave(this.serialize());
      } else if (this.quest >= 3 && this.quest < 5) {
        this.cb.onDialogue([{ speaker: "Marta, a Vigia", text: "Você tem a chave. A arena fica no extremo norte, depois da cripta. Que o sol te encontre do outro lado, Kael." }], null);
      } else {
        this.cb.onDialogue([{ speaker: "Marta, a Vigia", text: this.ending === "sol" ? "O céu clareando... você fez isso, Kael." : "Valdris continua de pé, de um jeito ou de outro. Obrigada, Kael." }], null);
      }
      this.pushHud();
      return;
    }
    this.cb.onDialogue(npc.lines, npc.role);
  }
  chooseEnding(which: string) {
    this.ending = which;
    this.quest = 6;
    this.cb.onDialogue(
      which === "sol"
        ? [
            { speaker: "Kael", text: "O Coração de Cinzas... Ele não era uma arma. Era o sol, aprisionado. Vai. Volta pro céu." },
            { speaker: "Valdris", text: "Pela primeira vez em sete anos, a luz toca as torres de Valdris. Os mortos descansam. Sua irmã, onde estiver, sente o calor." },
          ]
        : [
            { speaker: "Kael", text: "Se o eclipse é poder... então que ele obedeça a mim. Ninguém mais vai definhar esperando." },
            { speaker: "Valdris", text: "O novo senhor do eclipse senta no trono de cinzas. Valdris sobrevive — sob um céu que nunca clareia, e um rei que nunca dorme." },
          ],
      null,
    );
    this.cb.onSave(this.serialize());
    this.pushHud();
  }
  private itemDelta(item: Item): number {
    const cur = this.inventory.find((i) => i.id === this.equipped[item.slot]);
    return item.power - (cur?.power ?? 0);
  }

  // ---------- atualização ----------
  private moveVector() {
    let ix = this.moveX, iy = this.moveY;
    if (this.pad?.connected) { ix += this.pad.moveX; iy += this.pad.moveY; }
    if (this.keys.has("w") || this.keys.has("arrowup")) iy -= 1;
    if (this.keys.has("s") || this.keys.has("arrowdown")) iy += 1;
    if (this.keys.has("a") || this.keys.has("arrowleft")) ix -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright")) ix += 1;
    const mag = Math.min(1, Math.hypot(ix, iy));
    if (mag < 0.08) return { x: 0, z: 0, mag: 0 };
    const nx = ix / Math.max(1, Math.hypot(ix, iy));
    const ny = iy / Math.max(1, Math.hypot(ix, iy));
    // relativo à câmera: cima do joystick = para onde a câmera olha
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
    const rx = -fz, rz = fx;
    return { x: (fx * -ny + rx * nx) * mag, z: (fz * -ny + rz * nx) * mag, mag };
  }
  private collideCircle(x: number, z: number, rad: number): [number, number] {
    for (const c of this.world.colliders) {
      const d = dist2d(x, z, c.x, c.z);
      const min = c.r + rad;
      if (d < min && d > 0.001) {
        x = c.x + ((x - c.x) / d) * min;
        z = c.z + ((z - c.z) / d) * min;
      }
    }
    const dc = Math.hypot(x, z + 4);
    if (dc > WORLD_RADIUS) {
      x = (x / dc) * WORLD_RADIUS;
      z = -4 + ((z + 4) / dc) * WORLD_RADIUS;
    }
    // portão da arena fechado
    if (!this.gateOpen && Math.abs(x) < 3.6 && z < -74.6 && z > -77.6) {
      z = -74.6;
    }
    return [x, z];
  }
  private inCity(x: number, z: number) {
    return Math.abs(x) < CITY.half && z > CITY.gateZ && z < 96;
  }
  private regionName() {
    const { px: x, pz: z } = this;
    if (this.inCity(x, z)) return "Valdris · zona segura";
    if (dist2d(x, z, 0, -96) < 22) return "Arena do Eclipse";
    if (dist2d(x, z, 0, -55) < 24) return "Cripta do Arquiteto";
    if (dist2d(x, z, 56, -52) < 18) return "Ruínas do Santuário";
    if (dist2d(x, z, 58, 74) < 22) return "Lago Sereno";
    if (x < -30) return "Floresta dos Exilados";
    if (x > 32) return "Planície de Cinzas";
    if (z < -20) return "Estrada do Norte";
    return "Planalto dos Exilados";
  }
  private questInfo(): { title: string; text: string; x: number; z: number } {
    switch (this.quest) {
      case 0: return { title: "O Despertar", text: "Fale com Marta na praça", x: 3.5, z: 63 };
      case 1: return { title: "Limpar a Estrada", text: `Derrote cultistas (${this.questKills}/5)`, x: -9, z: -6 };
      case 2: return { title: "A Chave de Cinzas", text: "Derrote o Guardião da Cripta", x: 0, z: -44 };
      case 3: return { title: "O Portão da Arena", text: "Abra o portão ao norte", x: 0, z: -74 };
      case 4: return { title: "Malachar", text: "Enfrente o Devorador do Eclipse", x: 0, z: -102 };
      case 5: return { title: "O Coração de Cinzas", text: "Decida o destino de Valdris", x: this.px, z: this.pz };
      default: return { title: "Valdris Livre", text: "Explore, cace elites, abra baús", x: 0, z: 56 };
    }
  }

  private frame(rawDt: number) {
    this.lastDt = Math.max(rawDt, 0.001);
    // FPS / qualidade adaptativa
    if (rawDt > 0) this.fpsEma = lerp(this.fpsEma, 1 / Math.max(rawDt, 0.001), 0.04);
    this.qualityT += rawDt;
    if (this.qualityT > 1.4) {
      this.qualityT = 0;
      if (this.fpsEma < 20 && this.qualityTier > 0) { this.qualityTier = 0; this.applyQuality(); }
      else if (this.fpsEma < 42 && this.qualityTier > 0) { this.qualityTier--; this.applyQuality(); }
      else if (this.fpsEma > 57 && this.qualityTier < 2) { this.qualityTier++; this.applyQuality(); }
    }
    let dt = rawDt;
    if (this.hitstop > 0) { this.hitstop -= rawDt; dt *= 0.18; }
    if (!this.paused) {
      this.time += dt;
      this.update(dt);
    }
    if (this.r.isSoftware) {
      // renderizador software (auditoria/aparelho fraco): desenha a ~20fps
      // p/ não travar a thread principal; a lógica segue em tempo real
      this.softwareDrawAcc += rawDt;
      if (this.softwareDrawAcc < 0.05) return;
      this.softwareDrawAcc = 0;
    }
    this.draw();
    this.hudT += rawDt;
    if (this.hudT > 0.2) { this.hudT = 0; this.pushHud(); }
    if (this.started && !this.paused) {
      this.saveT += rawDt;
      if (this.saveT > 12) { this.saveT = 0; this.cb.onSave(this.serialize()); }
    }
  }
  private applyQuality() {
    const dpr = window.devicePixelRatio || 1;
    const pr = ([Math.min(dpr, 1.0), Math.min(dpr, 1.4), Math.min(dpr, 1.9)][this.qualityTier] ?? 1.5)
      * (this.r.isSoftware ? 0.32 : 1);
    this.r.resize(pr);
    this.r.detail = this.qualityTier > 0 ? 1 : 0;
    this.r.shadowsOn = !this.r.isSoftware; // sombra suave em GPU real; software sem shadow map
    this.r.setShadowSize(this.r.isSoftware ? 512 : this.qualityTier === 2 ? 2048 : 1024);
  }

  private update(dt: number) {
    const t = this.time;
    // gamepad (padrão third-person controller): analógicos + botões com borda
    this.pad = pollGamepad();
    if (this.pad.connected && this.started && !this.dead) {
      const prev = this.padPrev;
      const edge = (now: boolean, was: boolean | undefined) => now && !was;
      if (Math.abs(this.pad.moveX) > 0.05 || Math.abs(this.pad.moveY) > 0.05
        || this.pad.attack || this.pad.dash || this.pad.jump) this.device = "controle";
      this.camYaw -= this.pad.camX * dt * 2.6;
      this.camPitch = clamp(this.camPitch + this.pad.camY * dt * 1.9, -0.08, 1.05);
      if (this.pad.camX || this.pad.camY) this.lastDragT = t;
      if (edge(this.pad.attack, prev?.attack)) this.attack();
      if (edge(this.pad.dash, prev?.dash)) this.dash();
      if (edge(this.pad.special, prev?.special)) this.special();
      if (edge(this.pad.potion, prev?.potion)) this.usePotion();
      if (edge(this.pad.jump, prev?.jump)) {
        if (this.interactLabel()) this.interact(); else this.jump();
      }
      if (edge(this.pad.lock, prev?.lock)) this.toggleLock();
    }
    this.padPrev = this.pad;
    // gravidade do pulo
    if (!this.grounded) {
      this.vy -= 21 * dt;
      this.py += this.vy * dt;
      if (this.py <= 0) {
        this.py = 0; this.vy = 0; this.grounded = true;
        for (let i = 0; i < 8; i++) {
          this.spawnParticle(this.px + (this.rng() - 0.5) * 0.7, 0.12,
            this.pz + (this.rng() - 0.5) * 0.7,
            (this.rng() - 0.5) * 2.4, 0.7, (this.rng() - 0.5) * 2.4,
            0.4, 15, [0.55, 0.5, 0.45], 1.5);
        }
        this.noiseHit(0.07, 0.05, 300);
      }
    }
    // trava de alvo: câmera mantém o inimigo enquadrado
    if (this.lockOn && this.started && !this.dead) {
      const lock = this.nearestEnemy(20);
      if (!lock || lock.state === "dead") this.lockOn = false;
      else {
        const want = Math.atan2(lock.x - this.px, lock.z - this.pz) + Math.PI;
        this.camYaw = angleLerp(this.camYaw, want, dt * 5);
        this.lastDragT = t;
      }
    }
    // timers
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.specialCd = Math.max(0, this.specialCd - dt);
    this.potionCd = Math.max(0, this.potionCd - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.fovKick = Math.max(0, this.fovKick - dt * 0.25);
    this.slowT = Math.max(0, this.slowT - dt);
    this.comboWindow = Math.max(0, this.comboWindow - dt);
    if (this.attackT >= 0) {
      this.attackT += dt;
      if (this.attackT >= this.attackDur * 0.62 && this.attackBuffered) {
        this.attackBuffered = false;
        this.attackT = -1;
        this.attack();
      } else if (this.attackT > this.attackDur) this.attackT = -1;
    }
    if (this.specialT >= 0) { this.specialT += dt; if (this.specialT > 0.55) this.specialT = -1; }
    if (this.dashT >= 0) { this.dashT += dt; if (this.dashT > 0.3) this.dashT = -1; }
    if (this.lootCardT > 0) { this.lootCardT -= dt; if (this.lootCardT <= 0) this.lootCard = null; }
    this.mana = clamp(this.mana + dt * 3.2, 0, this.maxMana);
    if (this.inCity(this.px, this.pz) && !this.dead) {
      this.hp = clamp(this.hp + dt * 2.2, 0, this.maxHp);
    }

    if (this.dead) {
      this.deadT += dt;
      if (this.deadT > 2.2) {
        this.dead = false;
        this.px = 0; this.pz = 68; this.hp = this.maxHp; this.mana = this.maxMana;
        this.camYaw = 0;
        for (const e of this.enemies) if (e.state === "chase") e.state = "idle";
        this.cb.onSave(this.serialize());
      }
    } else if (this.started) {
      const mv = this.moveVector();
      this.moving = mv.mag > 0.08;
      let speed = 6.6 * (this.slowT > 0 ? 0.42 : 1);
      if (this.attackT >= 0) speed *= 0.3;
      // aceleração/desaceleração suaves (nada de arranque robótico)
      const accel = this.moving ? 11 : 14;
      const blend = 1 - Math.exp(-dt * accel);
      this.velX = lerp(this.velX, mv.x * speed, blend);
      this.velZ = lerp(this.velZ, mv.z * speed, blend);
      let vx = this.velX, vz = this.velZ;
      if (this.dashT >= 0) {
        const dashSpeed = 17.5 * (1 - easeOut(this.dashT / 0.3) * 0.5);
        vx = this.dashDirX * dashSpeed;
        vz = this.dashDirZ * dashSpeed;
        this.velX = vx; this.velZ = vz;
        this.spawnParticle(this.px, 0.9, this.pz, 0, 0.4, 0, 0.42, 34, [0.55, 0.45, 1.0], 0);
        this.spawnParticle(this.px, 0.25, this.pz, (this.rng() - 0.5) * 2, 0.8, (this.rng() - 0.5) * 2, 0.5, 20, [0.6, 0.55, 0.5], 2);
      }
      this.moveSpeedNow = Math.hypot(vx, vz);
      if (this.moving && this.dashT < 0 && this.attackT < 0) {
        let targetRy = Math.atan2(mv.x, mv.z);
        // lock suave: inimigo perto -> Kael encara ele e strafa ao redor
        const lock = this.nearestEnemy(6.5);
        if (lock && lock.state !== "idle") {
          const faceRy = Math.atan2(lock.x - this.px, lock.z - this.pz);
          targetRy = angleLerp(targetRy, faceRy, 0.55);
        }
        this.pry = angleLerp(this.pry, targetRy, dt * 12);
        // alinhamento suave da câmera atrás do movimento (sem travar):
        // só quando o jogador não arrastou a visão recentemente
        if (t - this.lastDragT > 2.6 && mv.mag > 0.7) {
          this.camYaw = angleLerp(this.camYaw, this.pry + Math.PI, dt * 0.55);
        }
      }
      // inclinação lateral na virada (bank) + capa com mola
      let dRy = (this.pry - this.prevPry) / Math.max(dt, 0.001);
      if (dRy > 20) dRy = 20; if (dRy < -20) dRy = -20;
      this.prevPry = this.pry;
      this.bank = lerp(this.bank, clamp(dRy * 0.045, -0.34, 0.34), 1 - Math.exp(-dt * 7));
      const capeTarget = clamp(this.moveSpeedNow / 6.6, 0, 1.6) * 0.62 + (this.dashT >= 0 ? 0.5 : 0);
      this.capeVel += ((capeTarget - this.capeSwing) * 42 - this.capeVel * 7.5) * dt;
      this.capeSwing += this.capeVel * dt;
      const [nx, nz] = this.collideCircle(this.px + vx * dt, this.pz + vz * dt, 0.55);
      this.px = nx; this.pz = nz;
      if (this.moveSpeedNow > 0.5) {
        const prevPhase = this.walkPhase;
        this.walkPhase += dt * this.moveSpeedNow * 1.72;
        // passos: poeira + som abafado a cada passada
        if (Math.floor(this.walkPhase / Math.PI) !== Math.floor(prevPhase / Math.PI) && this.moveSpeedNow > 2.4) {
          this.spawnParticle(this.px, 0.12, this.pz, (this.rng() - 0.5) * 1.2, 0.7, (this.rng() - 0.5) * 1.2,
            0.45, 16, [0.55, 0.5, 0.45], 1.5);
          if (this.moveSpeedNow > 4.5) this.noiseHit(0.05, 0.035, 320);
        }
      }
    }

    this.updateEnemies(dt);
    this.updateNpcs(dt);
    this.updateProjectiles(dt);
    this.updateLoots(dt);
    this.updateParticles(dt);
    this.updateInteract();
    // alvo = inimigo vivo mais perto (cartão ao lado do minimapa)
    const near = this.nearestEnemy(16);
    if (near && (near.state === "chase" || near.state === "windup" || dist2d(this.px, this.pz, near.x, near.z) < 9)) {
      this.target = near;
    } else if (this.target && (this.target.state === "dead" || dist2d(this.px, this.pz, this.target.x, this.target.z) > 20)) {
      this.target = null;
    }
    // boss desperta ao entrar na arena
    if (this.bossRef && this.bossRef.state === "dormant" && this.gateOpen &&
      dist2d(this.px, this.pz, 0, -96) < 17) {
      this.bossRef.state = "chase";
      this.toast("MALACHAR, O DEVORADOR DO ECLIPSE", "missao");
      this.tone(65, 1.6, "sawtooth", 0.16, 40);
      this.shake = 0.7;
    }
  }

  private updateEnemies(dt: number) {
    const playerSafe = this.inCity(this.px, this.pz);
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt * 5);
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.state === "dead") e.deathT += dt;
      e.attackCd = Math.max(0, e.attackCd - dt);
      if (e.state === "dead") {
        if (Number.isFinite(e.respawnT)) {
          e.respawnT -= dt;
          if (e.respawnT <= 0 && dist2d(this.px, this.pz, e.homeX, e.homeZ) > 34) {
            e.hp = e.maxHp; e.x = e.homeX; e.z = e.homeZ; e.state = "idle";
          }
        }
        continue;
      }
      if (e.state === "dormant" || !this.started) continue;
      const d = dist2d(e.x, e.z, this.px, this.pz);
      const aggroR = e.boss ? 40 : e.kind === "lobo" ? 17 : 14.5;
      if (e.state === "idle") {
        e.t -= dt;
        if (e.t <= 0) {
          e.t = 2 + this.rng() * 3;
          e.ry = this.rng() * Math.PI * 2;
        }
        if (d < aggroR && !playerSafe && !this.dead) {
          e.state = "chase";
          // matilha acorda junta
          for (const o of this.enemies) {
            if (o !== e && o.state === "idle" && dist2d(o.x, o.z, e.x, e.z) < 9) o.state = "chase";
          }
        }
      }
      // empurrão do golpe
      if (Math.abs(e.vx) > 0.1 || Math.abs(e.vz) > 0.1) {
        const [nx, nz] = this.collideCircle(e.x + e.vx * dt, e.z + e.vz * dt, 0.6 * e.scale);
        e.x = nx; e.z = nz;
        e.vx *= Math.pow(0.0015, dt); e.vz *= Math.pow(0.0015, dt);
      }
      if (e.state === "chase") {
        if ((d > 42 && !e.boss) || playerSafe || this.dead) {
          // volta pra casa
          const hd = dist2d(e.x, e.z, e.homeX, e.homeZ);
          if (hd > 1.5) {
            e.ry = angleLerp(e.ry, Math.atan2(e.homeX - e.x, e.homeZ - e.z), dt * 4);
            e.x += Math.sin(e.ry) * e.speed * 0.6 * dt;
            e.z += Math.cos(e.ry) * e.speed * 0.6 * dt;
            e.walkPhase += dt * e.speed;
          } else { e.state = "idle"; e.hp = Math.min(e.maxHp, e.hp + dt * 8); }
          continue;
        }
        e.ry = angleLerp(e.ry, Math.atan2(this.px - e.x, this.pz - e.z), dt * 6);
        const wantRange = e.ranged ? 8.5 : e.range * 0.92;
        let move = 0;
        if (d > wantRange) move = 1;
        else if (e.ranged && d < 5) move = -0.7;
        if (e.kind === "lobo" && d > 4 && d < 9 && e.attackCd <= 0) {
          // investida do lobo
          e.state = "windup"; e.t = 0.45;
        } else if (move !== 0) {
          const sp = e.speed * (e.kind === "morcego" ? 1 : 1);
          const [nx, nz] = this.collideCircle(
            e.x + Math.sin(e.ry) * sp * move * dt,
            e.z + Math.cos(e.ry) * sp * move * dt, 0.55 * e.scale);
          e.x = nx; e.z = nz;
          e.walkPhase += dt * sp * 1.7;
        }
        // separação: mobs não empilham um dentro do outro
        for (const o of this.enemies) {
          if (o === e || o.state === "dead" || o.state === "dormant") continue;
          const od = dist2d(e.x, e.z, o.x, o.z);
          const minD = 1.05 * (e.scale + o.scale) * 0.5 + 0.35;
          if (od > 0.01 && od < minD) {
            e.x += ((e.x - o.x) / od) * (minD - od) * 0.5;
            e.z += ((e.z - o.z) / od) * (minD - od) * 0.5;
          }
        }
        if (d <= (e.ranged ? 12.5 : e.range + 0.4) && e.attackCd <= 0 && move <= 0) {
          // token de ataque: no máximo 2 mobs comuns atacam ao mesmo tempo
          const attackers = this.enemies.filter((o) =>
            o !== e && !o.boss && (o.state === "windup" || o.state === "attack")).length;
          if (!e.boss && attackers >= 2) {
            e.attackCd = 0.35 + this.rng() * 0.4;
          } else {
            e.state = "windup";
            e.t = e.kind === "golem" || e.boss ? 0.85 : e.ranged ? 0.7 : 0.44;
          }
        }
        // fases do chefão
        if (e.boss) {
          const frac = e.hp / e.maxHp;
          const newPhase = frac < 0.33 ? 2 : frac < 0.66 ? 1 : 0;
          if (newPhase > e.phase) {
            e.phase = newPhase;
            e.speed += 0.45; e.dmg = Math.round(e.dmg * 1.18);
            this.toast(newPhase === 1 ? "Malachar invoca os mortos!" : "Malachar entra em fúria!", "missao");
            this.shake = 0.6;
            for (let i = 0; i < 3; i++) {
              const a = this.rng() * Math.PI * 2;
              this.addEnemy(i === 0 ? "espectro" : "esqueleto",
                e.x + Math.sin(a) * 6, e.z + Math.cos(a) * 6, 8);
            }
            for (let i = 0; i < 60; i++)
              this.spawnParticle(e.x, 2, e.z, (this.rng() - 0.5) * 10, this.rng() * 6,
                (this.rng() - 0.5) * 10, 1, 32, [0.65, 0.4, 1.0], 3);
          }
        }
      } else if (e.state === "windup") {
        e.t -= dt;
        e.ry = angleLerp(e.ry, Math.atan2(this.px - e.x, this.pz - e.z), dt * 3);
        if (e.t <= 0) {
          e.state = "attack";
          e.t = 0.32;
          this.enemyStrike(e);
        }
      } else if (e.state === "attack") {
        e.t -= dt;
        if (e.kind === "lobo" || e.kind === "morcego") {
          e.x += Math.sin(e.ry) * 11 * dt;
          e.z += Math.cos(e.ry) * 11 * dt;
          const [nx, nz] = this.collideCircle(e.x, e.z, 0.5);
          e.x = nx; e.z = nz;
        }
        if (e.t <= 0) {
          e.state = "chase";
          e.attackCd = e.boss ? 1.1 : e.kind === "golem" ? 1.9 : e.ranged ? 1.7 : 1.05 + this.rng() * 0.5;
        }
      }
      // altura de voo
      if (e.kind === "morcego") e.y = 2.3 + Math.sin(this.time * 3.1 + e.id) * 0.45;
      if (e.kind === "espectro") e.y = 0.35 + Math.sin(this.time * 2.2 + e.id * 2) * 0.14;
    }
  }
  private enemyStrike(e: Enemy) {
    const d = dist2d(e.x, e.z, this.px, this.pz);
    if (e.ranged) {
      const from: Vec3 = [e.x, 1.9, e.z];
      const to: Vec3 = [this.px, 1.3, this.pz];
      const dist = Math.max(1, Math.hypot(to[0] - from[0], to[2] - from[2]));
      const sp = 15;
      this.projectiles.push({
        x: from[0], y: from[1], z: from[2],
        vx: ((to[0] - from[0]) / dist) * sp, vy: ((to[1] - from[1]) / dist) * sp + 0.6,
        vz: ((to[2] - from[2]) / dist) * sp,
        dmg: e.dmg, friendly: false, color: [0.65, 0.4, 1.2], life: 2.4,
      });
      this.tone(880, 0.22, "sawtooth", 0.05, -520);
      return;
    }
    if (e.kind === "golem" || e.boss) {
      // pancada em área com telegraph prévio (anel no chão durante o windup)
      this.shake = Math.min(0.7, this.shake + 0.4);
      this.noiseHit(0.3, 0.3, 180);
      for (let i = 0; i < 36; i++) {
        const a = this.rng() * Math.PI * 2, rr2 = this.rng() * 3.4;
        this.spawnParticle(e.x + Math.sin(a) * rr2, 0.2, e.z + Math.cos(a) * rr2,
          Math.sin(a) * 2, 2.6 + this.rng() * 2.5, Math.cos(a) * 2, 0.8, 26, [0.7, 0.6, 0.5], 7);
      }
      if (d < 4.1) this.hurtPlayer(e.dmg, e.x, e.z);
      if (e.boss && e.phase >= 1) {
        for (let i = -1; i <= 1; i++) {
          const a = Math.atan2(this.px - e.x, this.pz - e.z) + i * 0.32;
          this.projectiles.push({
            x: e.x, y: 2.6, z: e.z, vx: Math.sin(a) * 14, vy: 0.4, vz: Math.cos(a) * 14,
            dmg: Math.round(e.dmg * 0.7), friendly: false, color: [1.2, 0.5, 0.15], life: 2.2,
          });
        }
      }
      return;
    }
    if (d < e.range + 0.85) {
      this.hurtPlayer(e.dmg, e.x, e.z);
      if (e.kind === "aranha") { this.slowT = 2.2; this.toast("Veneno da aranha: você está lento!", "erro"); }
      if (e.kind === "espectro" || e.elite === "Vampírico") {
        e.hp = Math.min(e.maxHp, e.hp + e.dmg * 0.45);
        this.floater(e.x, 2.4, e.z, "drenou", "#b46bff", 0.85);
      }
      if (e.elite === "Flamejante") {
        for (let i = 0; i < 14; i++)
          this.spawnParticle(this.px, 1.2, this.pz, (this.rng() - 0.5) * 3, 2, (this.rng() - 0.5) * 3,
            0.6, 24, [1.1, 0.5, 0.12], 2);
      }
    }
    this.noiseHit(0.1, 0.12, 600);
  }

  private updateNpcs(dt: number) {
    for (const n of this.npcs) {
      n.moving = false;
      if (n.guard) {
        // guardas ajudam na borda da cidade e voltam à base
        const threat = this.enemies.find((e) =>
          e.state === "chase" && !e.boss &&
          dist2d(e.x, e.z, this.px, this.pz) < 13 &&
          this.pz < CITY.gateZ + 16 && Math.abs(this.px) < 30);
        if (threat && dist2d(n.x, n.z, threat.x, threat.z) < 30) {
          const d = dist2d(n.x, n.z, threat.x, threat.z);
          n.ry = angleLerp(n.ry, Math.atan2(threat.x - n.x, threat.z - n.z), dt * 7);
          if (d > 2.1) {
            n.x += Math.sin(n.ry) * 5.6 * dt;
            n.z += Math.cos(n.ry) * 5.6 * dt;
            n.moving = true; n.walkPhase += dt * 9;
          } else {
            n.t -= dt;
            if (n.t <= 0) {
              n.t = 0.9;
              this.damageEnemy(threat, 26 + this.level * 4, false);
              this.noiseHit(0.1, 0.1, 800);
            }
          }
          continue;
        }
        const hd = dist2d(n.x, n.z, n.homeX, n.homeZ);
        if (hd > 0.6) {
          n.ry = angleLerp(n.ry, Math.atan2(n.homeX - n.x, n.homeZ - n.z), dt * 5);
          n.x += Math.sin(n.ry) * 4.2 * dt;
          n.z += Math.cos(n.ry) * 4.2 * dt;
          n.moving = true; n.walkPhase += dt * 7;
        } else {
          n.ry = angleLerp(n.ry, Math.PI, dt * 2);
        }
        continue;
      }
      if (n.role !== "morador") continue;
      n.t -= dt;
      const d = dist2d(n.x, n.z, n.tx, n.tz);
      if (d < 0.8) {
        if (n.t <= 0) {
          n.t = 2 + this.rng() * 5;
          // passeia pelas ruas (evita prédios ficando nas avenidas/praça)
          if (this.rng() > 0.5) { n.tx = (this.rng() - 0.5) * 6; n.tz = 22 + this.rng() * 66; }
          else { n.tx = (this.rng() - 0.5) * 70; n.tz = CITY.z + (this.rng() - 0.5) * 6; }
        }
      } else {
        n.ry = angleLerp(n.ry, Math.atan2(n.tx - n.x, n.tz - n.z), dt * 4);
        n.x += Math.sin(n.ry) * 1.7 * dt;
        n.z += Math.cos(n.ry) * 1.7 * dt;
        n.moving = true; n.walkPhase += dt * 4.6;
      }
    }
  }
  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vy -= dt * 1.2;
      this.spawnParticle(p.x, p.y, p.z, 0, 0, 0, 0.32, 30, p.color, 0);
      if (!p.friendly && dist2d(p.x, p.z, this.px, this.pz) < 0.85 && Math.abs(p.y - 1.3) < 1.2) {
        p.life = 0;
        this.hurtPlayer(p.dmg, p.x, p.z);
      }
      if (p.y < 0.1) p.life = 0;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }
  private updateLoots(dt: number) {
    for (const l of this.loots) {
      l.t += dt;
      // ímã de loot: voa até o Kael de perto
      const ld = dist2d(l.x, l.z, this.px, this.pz);
      if (l.t > 0.35 && ld < 4.2 && ld > 0.05 && !this.dead) {
        const pull = (1 - ld / 4.2) * 11 * dt;
        l.x += ((this.px - l.x) / ld) * pull;
        l.z += ((this.pz - l.z) / ld) * pull;
      }
      if (l.t > 0.45 && dist2d(l.x, l.z, this.px, this.pz) < 1.7) {
        l.t = -999;
        if (l.gold > 0) {
          this.gold += l.gold;
          this.floater(this.px, 2.2, this.pz, `+${l.gold} ouro`, "#ffd27a", 0.95);
          this.tone(990, 0.09, "triangle", 0.08, 240);
        }
        if (l.potion) {
          this.potions++;
          this.toast(`Poção encontrada · você tem ${this.potions}`, "item");
        }
        if (l.item) {
          this.inventory.push(l.item);
          const delta = this.itemDelta(l.item);
          this.lootCard = { name: l.item.name, rarity: l.item.rarity, delta };
          this.lootCardT = 4.5;
          this.toast(`${l.item.name} (${l.item.rarity}) ${delta >= 0 ? "▲ melhor" : "▼ pior"} — abra a mochila`, "item");
          this.tone(660, 0.16, "triangle", 0.11, 180);
          this.cb.onSave(this.serialize());
        }
        this.pushHud();
      }
    }
    this.loots = this.loots.filter((l) => l.t > -100 && l.t < 90);
  }
  private updateInteract() {
    this.interactNpc = null;
    this.interactKind = null;
    if (!this.started || this.dead) return;
    if (dist2d(this.px, this.pz, 0, -74) < 4.2 && !this.gateOpen) { this.interactKind = "gate"; return; }
    for (const c of this.chests) {
      if (!this.openedChests.has(c.id) && dist2d(this.px, this.pz, c.x, c.z) < 3) {
        this.interactKind = "chest"; return;
      }
    }
    if (dist2d(this.px, this.pz, 56, -52) < 4) { this.interactKind = "shrine"; return; }
    let best: Npc | null = null, bd = 3.6;
    for (const n of this.npcs) {
      const d = dist2d(this.px, this.pz, n.x, n.z);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) { this.interactNpc = best; this.interactKind = "npc"; }
  }
  private interactLabel(): string | null {
    if (this.interactKind === "gate") return this.quest >= 3 ? "Abrir o portão" : "Portão selado";
    if (this.interactKind === "chest") return "Abrir baú";
    if (this.interactKind === "shrine") return "Rezar no santuário";
    if (this.interactNpc) return `Falar com ${this.interactNpc.name.split(",")[0]}`;
    return null;
  }

  // ---------- partículas / floaters ----------
  private spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number,
    life: number, size: number, color: Vec3, grav: number) {
    const cap = [420, 700, 1000][this.qualityTier] ?? 700;
    if (this.particles.length >= cap) return;
    this.particles.push({ x, y, z, vx, vy, vz, life, maxLife: life, size, color, grav, drag: 1.6 });
  }
  private updateParticles(dt: number) {
    // cinzas/brasas ambientes voando (partículas do eclipse)
    const ambientRate = [10, 18, 28][this.qualityTier] ?? 18;
    if (this.rng() < ambientRate * dt) {
      const a = this.rng() * Math.PI * 2, rad = 4 + this.rng() * 22;
      const ember = this.rng() > 0.72;
      this.spawnParticle(
        this.px + Math.cos(a) * rad, 0.3 + this.rng() * 5, this.pz + Math.sin(a) * rad,
        0.7 + this.rng() * 0.8, ember ? 0.55 : -0.35, 0.3,
        4.5, ember ? 15 : 11,
        ember ? [1.0, 0.5, 0.16] : [0.62, 0.6, 0.66], ember ? -0.25 : 0.12);
    }
    // aura do Malachar em fúria
    if (this.bossRef && (this.bossRef.state === "chase" || this.bossRef.state === "windup") && this.rng() < dt * 26) {
      const b = this.bossRef;
      const a = this.rng() * Math.PI * 2;
      this.spawnParticle(b.x + Math.sin(a) * 1.4, 0.3 + this.rng() * 2.6, b.z + Math.cos(a) * 1.4,
        0, 1.8, 0, 0.8, 26, b.phase >= 2 ? [1.1, 0.4, 0.1] : [0.65, 0.4, 1.0], -1);
    }
    // spray da fonte da praça
    if (dist2d(this.px, this.pz, 0, 56) < 34 && this.rng() < dt * 9) {
      const a = this.rng() * Math.PI * 2;
      this.spawnParticle(Math.cos(a) * 0.4, 3.1, 56 + Math.sin(a) * 0.4,
        Math.cos(a) * 1.5, 1.6 + this.rng(), Math.sin(a) * 1.5, 0.85, 3.2, [0.10, 0.18, 0.30], 5.5);
    }
    // vaga-lumes na floresta / fumaça de chaminé na cidade
    if (this.px < -24 && this.rng() < dt * 7) {
      this.spawnParticle(this.px + (this.rng() - 0.5) * 18, 0.7 + this.rng() * 1.8,
        this.pz + (this.rng() - 0.5) * 18, (this.rng() - 0.5) * 0.6, 0.25, (this.rng() - 0.5) * 0.6,
        2.6, 13, [0.45, 0.95, 0.55], -0.08);
    }
    if (this.inCity(this.px, this.pz) && this.rng() < dt * 5) {
      const hx = (this.rng() > 0.5 ? -1 : 1) * (13 + this.rng() * 12);
      this.spawnParticle(hx, 8.6 + this.rng() * 2, 43 + this.rng() * 26,
        0.5, 0.9, 0.2, 3.4, 30, [0.42, 0.42, 0.48], -0.12);
    }
    // chamas das tochas próximas
    for (const [tx, ty, tz] of this.world.torches) {
      if (dist2d(tx, tz, this.px, this.pz) < 26 && this.rng() < dt * 22) {
        this.spawnParticle(tx + (this.rng() - 0.5) * 0.2, ty + 0.25, tz + (this.rng() - 0.5) * 0.2,
          0.25, 1.5 + this.rng(), 0.1, 0.55, 24, [1.1, 0.55, 0.16], -1.5);
      }
    }
    for (const p of this.particles) {
      p.life -= dt;
      p.vy -= p.grav * dt;
      const dragF = Math.pow(0.4, dt * p.drag * 0.4);
      p.vx *= dragF; p.vz *= dragF;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05) { p.y = 0.05; p.vy = Math.abs(p.vy) * 0.35; }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  private floater(x: number, y: number, z: number, text: string, color: string, scale: number) {
    // de-empilha: dedupe + teto de floaters simultâneos
    if (text === this.lastFloaterText && this.time - this.lastFloaterT < 0.35) return;
    this.lastFloaterText = text; this.lastFloaterT = this.time;
    if (this.floaters.length >= 8) {
      const old = this.floaters.shift();
      if (old) { old.el.remove(); }
    }
    let el = this.floaterPool.pop();
    if (!el) {
      el = document.createElement("div");
      el.className = "floater";
    }
    el.textContent = text;
    el.style.color = color;
    el.style.fontSize = `${Math.round(17 * scale)}px`;
    el.style.opacity = "1";
    this.floaterLayer.appendChild(el);
    const slot = this.floaters.length % 4;
    this.floaters.push({ el, x: x + (slot - 1.5) * 0.35, y: y + slot * 0.22, z, t: 0, vy: 1.15 });
  }
  private updateFloaters(view: Mat4, proj: Mat4) {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const vp = matMul(proj, view);
    for (const f of this.floaters) {
      f.t += 1 / 60;
      f.y += f.vy / 60;
      const cx = (vp[0] ?? 0) * f.x + (vp[4] ?? 0) * f.y + (vp[8] ?? 0) * f.z + (vp[12] ?? 0);
      const cy = (vp[1] ?? 0) * f.x + (vp[5] ?? 0) * f.y + (vp[9] ?? 0) * f.z + (vp[13] ?? 0);
      const cw = (vp[3] ?? 0) * f.x + (vp[7] ?? 0) * f.y + (vp[11] ?? 0) * f.z + (vp[15] ?? 0);
      if (cw <= 0.1) { f.el.style.opacity = "0"; continue; }
      const sx = (cx / cw * 0.5 + 0.5) * w;
      const sy = (0.5 - cy / cw * 0.5) * h;
      f.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%,-100%)`;
      f.el.style.opacity = String(clamp(1.15 - f.t / 0.95, 0, 1));
    }
    const alive = this.floaters.filter((f) => f.t < 0.95);
    for (const f of this.floaters) if (f.t >= 0.95) { f.el.remove(); this.floaterPool.push(f.el); }
    this.floaters = alive;
  }

  // ---------- desenho ----------
  private drawCharacter(
    opaque: DrawItem[], transparent: DrawItem[],
    modelKey: string, x: number, y: number, z: number, ry: number, scale: number,
    pose: {
      walk: number; moveAmt: number; attackP: number; combo: number;
      windup: boolean; specialP: number; dashing: boolean; flash: number;
      castPose: boolean; dead: boolean; time: number;
      bank?: number; capeSwing?: number; recoil?: number; deathP?: number;
      gesture?: number; jumping?: boolean;
    },
  ) {
    const model = this.models.get(modelKey) ?? this.models.get("cavaleiro");
    if (!model) return;
    const t = pose.time;
    const move = clamp(pose.moveAmt, 0, 1.4);
    const breathe = Math.sin(t * 1.9) * 0.5 + 0.5;
    // quique da passada (2x por ciclo) + respiração no idle
    const bob = move > 0.08
      ? Math.abs(Math.sin(pose.walk)) * 0.085 * Math.min(1, move)
      : breathe * 0.022;
    const deathP = pose.deathP ?? (pose.dead ? 1 : 0);
    const deathEase = easeOut(Math.min(1, deathP * 1.6));
    const sink = Math.max(0, deathP - 0.62) * 1.5;
    let rootRy = ry;
    if (pose.specialP >= 0) rootRy += easeInOut(pose.specialP) * Math.PI * 2;
    // torção do tronco no golpe (o corpo inteiro entra no arco)
    let torsoTwist = 0;
    if (pose.attackP >= 0) {
      const sw = swingCurve(pose.attackP);
      torsoTwist = (pose.combo === 1 ? -1 : 1) * (sw * 0.55 - 0.12);
    } else if (pose.windup) torsoTwist = -0.3;
    rootRy += torsoTwist * 0.55;
    const lean = pose.dashing ? 0.42
      : move * 0.13
      + (pose.attackP >= 0 ? swingCurve(pose.attackP) * 0.16 : 0)
      - (pose.recoil ?? 0) * 0.4;
    const crouch = pose.combo === 2 && pose.attackP >= 0
      ? Math.sin(Math.min(1, pose.attackP) * Math.PI) * 0.16
      : move > 0.08 ? Math.abs(Math.cos(pose.walk)) * 0.035 : 0;
    const bank = (pose.bank ?? 0) + (move > 0.08 ? Math.sin(pose.walk) * 0.035 * move : 0);
    const isHumanoid = !!model.parts.armUpperL;
    const root = matMul(
      compose(x, y + (isHumanoid ? 0 : bob) - crouch - deathEase * 0.55 - sink, z,
        rootRy, deathP > 0 ? -1.42 * deathEase : lean, bank),
      compose(0, 0, 0, 0, 0, 0, scale, scale, scale),
    );
    // GLB estático do zip (NPC/mob/boss): o corpo inteiro anima — quique da
    // passada, avanço no golpe, recuo ao conjurar, queda na morte (root já
    // traz lean/twist/death; aqui entram avanço e escala do modelo)
    const staticDef = STATIC_CHARACTERS[modelKey];
    const staticModel = staticDef ? this.staticModels.get(staticDef.model) : undefined;
    if (staticDef && staticModel) {
      const lunge = pose.attackP >= 0 ? swingCurve(pose.attackP) * 0.42
        : pose.windup ? -0.16 : 0;
      const castRise = pose.castPose ? 0.16 + Math.sin(t * 5.2) * 0.04 : 0;
      const hover = modelKey === "cultista" ? 0.22 + Math.sin(t * 2.3) * 0.05 : 0;
      const m = matMul(
        compose(
          x + Math.sin(ry) * lunge,
          y + bob - crouch + castRise + hover - deathEase * 0.35 - sink,
          z + Math.cos(ry) * lunge,
          rootRy, deathP > 0 ? -1.42 * deathEase : lean - (pose.castPose ? 0.22 : 0), bank,
        ),
        compose(0, 0, 0, 0, 0, 0,
          scale * staticDef.scale, scale * staticDef.scale, scale * staticDef.scale),
      );
      for (const group of staticModel.groups) {
        opaque.push(this.staticItem(group, m, pose.flash));
      }
      return;
    }
    const swing = Math.sin(pose.walk) * 0.85 * Math.min(1, move);
    const push = (partName: string, rx = 0, rz = 0, partRy = 0) => {
      const part = model.parts[partName];
      if (!part) return;
      const m = partMatrix(root, part, rx, rz, partRy);
      for (const mesh of part.meshes) {
        const item: DrawItem = { mesh, model: m, flash: pose.flash };
        if (mesh.material.alpha < 0.99) transparent.push(item);
        else opaque.push(item);
      }
    };
    const isQuad = modelKey === "lobo" || modelKey === "aranha";
    const isBat = modelKey === "morcego";
    if (isBat) {
      const flap = Math.sin(t * 13) * 0.9;
      push("torso", 0.3 + Math.sin(t * 6.5) * 0.08);
      push("armL", 0, flap);
      push("armR", 0, -flap);
      return;
    }
    if (isQuad) {
      const gallop = modelKey === "lobo" ? Math.sin(pose.walk) * 0.14 * move : 0;
      push("torso", gallop);
      push("head", pose.attackP >= 0 ? swingCurve(pose.attackP) * 0.65
        : pose.windup ? -0.35 : Math.sin(t * 2.1) * 0.06);
      const scuttle = modelKey === "aranha" ? Math.sin(pose.walk * 2.4) * 0.2 : swing;
      push("legL", scuttle);
      push("legR", -scuttle);
      return;
    }
    // humanoide: esqueleto FK (rig.ts) — clips idle/walk/run/attack/dash/
    // hit/death/jump misturados; tronco torce e braços/cabeça/capa herdam.
    const rigPose = sampleRig({
      time: t, walkPhase: pose.walk, moveAmt: move,
      attackP: pose.attackP, combo: pose.combo,
      windup: pose.windup, castPose: pose.castPose,
      gesture: pose.gesture ?? 0,
      specialP: pose.specialP, dashing: pose.dashing,
      jumping: pose.jumping ?? false,
      recoil: pose.recoil ?? 0, deathP,
      bank,
      capeSwing: (pose.capeSwing ?? move * 0.55)
        + (pose.attackP >= 0 ? swingCurve(pose.attackP) * 0.3 : 0),
    });
    const glb = this.glbModels.get(modelKey);
    if (glb) {
      opaque.push({
        mesh: glb.mesh, model: root, flash: pose.flash,
        skin: { bones: glbBoneMatrices(glb, rigPose), tex: glb.tex },
      });
      return;
    }
    const bulk = model.bulk ?? 1;
    const fk = fkMatrices(rigPose, bulk, model.scale ?? 1);
    for (const [partName, part] of Object.entries(model.parts)) {
      const m = rigPartMatrix(root, fk, partName, part.pivot, bulk, model.scale ?? 1);
      if (!m) continue;
      for (const mesh of part.meshes) {
        const item: DrawItem = { mesh, model: m, flash: pose.flash };
        if (mesh.material.alpha < 0.99) transparent.push(item);
        else opaque.push(item);
      }
    }
  }

  private draw() {
    const r = this.r;
    const dpr = window.devicePixelRatio || 1;
    const pr = ([Math.min(dpr, 1.0), Math.min(dpr, 1.4), Math.min(dpr, 1.9)][this.qualityTier] ?? 1.5)
      * (r.isSoftware ? 0.32 : 1);
    r.resize(pr);
    const aspect = Math.max(0.4, this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight));
    // câmera
    let camTarget: Vec3 = [this.px, 1.78 + this.py * 0.72, this.pz];
    let yaw = this.camYaw, pitch = this.camPitch, dist = this.camDist;
    if (!this.started) {
      yaw = Math.sin(this.time * 0.12) * 0.4;
      pitch = 0.26;
      dist = 8.2;
      camTarget = [0, 1.9, 63];
    }
    const photo = this.photoIndex !== null ? PHOTO_SPOTS[this.photoIndex] : undefined;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const back: Vec3 = [Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp];
    const right: Vec3 = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const shoulder = 0.85;
    // colisão da câmera (anti-oclusão: puxa pra perto de parede/árvore)
    let effDist = dist;
    for (let s = 0.25; s <= 1.001; s += 0.09) {
      const cx = camTarget[0] + back[0] * dist * s + right[0] * shoulder;
      const cz = camTarget[2] + back[2] * dist * s + right[2] * shoulder;
      const cy = camTarget[1] + back[1] * dist * s;
      let blocked = cy < 0.55;
      if (!blocked) {
        for (const b of this.world.camBlockers) {
          if (dist2d(cx, cz, b.x, b.z) < b.r * 0.92) { blocked = true; break; }
        }
      }
      if (blocked) { effDist = Math.max(2.2, dist * (s - 0.09)); break; }
    }
    // distância suavizada (colisão puxa rápido, volta devagar) + recuo em combate
    const combatPull = this.target && this.started ? 0.9 : 0;
    const wantDist = effDist + (effDist >= dist - 0.01 ? combatPull : 0);
    const distRate = wantDist < this.smoothDist ? 16 : 3.2;
    this.smoothDist = lerp(this.smoothDist, wantDist, 1 - Math.exp(-this.lastDt * distRate));
    const useDist = Math.min(this.smoothDist, effDist + combatPull);
    const shakeX = Math.sin(this.time * 67) * this.shake * 0.16;
    const shakeY = Math.cos(this.time * 83) * this.shake * 0.13;
    const rawCam: Vec3 = [
      camTarget[0] + back[0] * useDist + right[0] * shoulder + shakeX,
      Math.max(0.55, camTarget[1] + back[1] * useDist + shakeY),
      camTarget[2] + back[2] * useDist + right[2] * shoulder,
    ];
    // câmera com inércia cinematográfica (nunca perde o Kael: alvo é ele)
    if (!this.smoothCam || !this.started) this.smoothCam = rawCam;
    const camBlend = 1 - Math.exp(-this.lastDt * 14);
    this.smoothCam = [
      lerp(this.smoothCam[0], rawCam[0], camBlend),
      lerp(this.smoothCam[1], rawCam[1], camBlend),
      lerp(this.smoothCam[2], rawCam[2], camBlend),
    ];
    let camPos: Vec3 = this.smoothCam;
    let lookAt: Vec3 = [
      camTarget[0] + right[0] * shoulder,
      camTarget[1] + 0.12,
      camTarget[2] + right[2] * shoulder,
    ];
    if (photo) {
      const drift = Math.sin(this.time * 0.16) * 0.55;
      camPos = [photo.cam[0] + drift, photo.cam[1] + Math.sin(this.time * 0.11) * 0.12, photo.cam[2]];
      lookAt = photo.look;
    }
    const view = matLookAt(camPos, lookAt);
    const fov = (photo ? (aspect < 1 ? 1.12 : 0.96) : aspect < 1 ? 1.22 : 1.08) + this.fovKick + clamp((this.moveSpeedNow - 6) * 0.012, 0, 0.09);
    const proj = matPerspective(fov, aspect, photo ? 0.3 : 0.12, 420);

    const opaque: DrawItem[] = [];
    const transparent: DrawItem[] = [];
    const identity = compose(0, 0, 0);
    for (const mesh of this.world.opaque) opaque.push({ mesh, model: identity });
    for (const mesh of this.world.transparent) transparent.push({ mesh, model: identity, noShadow: true });
    // avenida com cobble_albedo/cobble_bump amostrados (UV em metros)
    for (const mapped of this.world.mapped) {
      const mt = this.mapTextures.get(mapped.mapId);
      if (mt) {
        opaque.push({
          mesh: mapped.mesh, model: identity,
          map: { tex: mt.tex, bump: mt.bump, scale: 1 / 3.2, bumpAmt: mt.bumpAmt },
        });
      }
    }
    // cenário GLB do zip (casas/capela/poço/lampiões/pinheiros/chão)
    for (const inst of SCENERY) {
      const model = this.staticModels.get(inst.model);
      if (!model) continue;
      if (dist2d(inst.x, inst.z, camPos[0], camPos[2]) > 105) continue;
      const m = compose(inst.x, inst.y ?? 0, inst.z, inst.ry, 0, 0,
        inst.scale, inst.scale, inst.scale);
      for (const group of model.groups) opaque.push(this.staticItem(group, m));
    }

    const idlePose = {
      walk: 0, moveAmt: 0, attackP: -1, combo: 0, windup: false,
      specialP: -1, dashing: false, flash: 0, castPose: false, dead: false, time: this.time,
    };
    // Kael (some no modo foto: só as estruturas)
    const kaelX = this.started ? this.px : 0;
    const kaelZ = this.started ? this.pz : 63;
    const kaelRy = this.started ? this.pry : Math.PI + Math.sin(this.time * 0.12) * 0.4;
    if (photo?.id === "kael") {
      this.drawCharacter(opaque, transparent, "kael", 0, 0, 64.5, Math.PI - 0.35, 1, { ...idlePose });
      this.drawCharacter(opaque, transparent, "ivar", 2.35, 0, 64.0, Math.PI + 0.3, 1, { ...idlePose, gesture: 0.6 });
      this.drawCharacter(opaque, transparent, "lobo", -2.55, 0, 64.2, Math.PI - 0.7, 1, { ...idlePose });
      this.drawCharacter(opaque, transparent, "cultista", 4.2, 0, 62.9, Math.PI + 0.5, 1, { ...idlePose, castPose: true });
    }
    if (!photo) this.drawCharacter(opaque, transparent, "kael", kaelX, this.started ? this.py : 0, kaelZ, kaelRy, 1, {
      ...idlePose,
      walk: this.walkPhase,
      moveAmt: this.started ? clamp(this.moveSpeedNow / 6.4, 0, 1) : 0,
      attackP: this.attackT >= 0 ? this.attackT / this.attackDur : -1,
      combo: this.combo,
      specialP: this.specialT >= 0 ? this.specialT / 0.55 : -1,
      dashing: this.dashT >= 0,
      jumping: !this.grounded,
      flash: this.hurtFlash * 0.8,
      dead: this.dead,
      bank: this.bank,
      capeSwing: this.capeSwing,
      recoil: this.hurtFlash * 0.55,
      deathP: this.dead ? Math.min(1, this.deadT / 0.9) : 0,
    });
    // sombra de contato (AO) sob personagens
    const blob = (x: number, z: number, rad: number, alpha: number) => {
      transparent.push({
        mesh: { ...this.discMesh, material: { ...this.discMesh.material, color: hex(0x05060a), emissive: [0, 0, 0], alpha } },
        model: compose(x, 0.045, z, 0, 0, 0, rad, 1, rad),
        noShadow: true,
      });
    };
    if (!photo) blob(kaelX, kaelZ, 0.85, 0.42);

    // NPCs
    for (const n of photo ? [] : this.npcs) {
      if (dist2d(n.x, n.z, camPos[0], camPos[2]) > 58) continue;
      this.drawCharacter(opaque, transparent, n.model, n.x, 0, n.z, n.ry, 1, {
        ...idlePose, walk: n.walkPhase, moveAmt: n.moving ? 0.55 : 0, time: this.time + n.x * 1.3,
        gesture: !n.moving && !n.guard ? 0.7 : 0,
        windup: n.guard && n.moving,
      });
      blob(n.x, n.z, 0.75, 0.36);
    }
    // inimigos
    for (const e of photo ? [] : this.enemies) {
      if (e.state === "dead" && e.deathT > 1.15) continue;
      if (dist2d(e.x, e.z, camPos[0], camPos[2]) > 62 && !e.boss) continue;
      const chasing = e.state === "chase";
      this.drawCharacter(opaque, transparent, e.guardian ? "guardiao" : e.kind, e.x, e.y, e.z, e.ry, e.scale, {
        ...idlePose,
        walk: e.walkPhase,
        moveAmt: chasing ? 0.9 : 0.12,
        attackP: e.state === "attack" ? 1 - e.t / 0.32 : -1,
        combo: 0,
        windup: e.state === "windup",
        castPose: e.ranged && e.state === "windup",
        flash: e.flash,
        time: this.time + e.id * 1.7,
        recoil: e.hitT > 0 ? Math.sin((e.hitT / 0.28) * Math.PI) : 0,
        deathP: e.state === "dead" ? Math.min(1, e.deathT / 1.05) : 0,
        dead: e.state === "dead",
      });
      if (e.kind !== "morcego") blob(e.x, e.z, 0.8 * e.scale, 0.4);
      // anel de elite / alvo / telegraph
      if (e.elite) {
        const col = e.elite === "Vampírico" ? hex(0xb46bff) : e.elite === "Flamejante" ? hex(0xff7a2f) : hex(0xffb02e);
        transparent.push({
          mesh: { ...this.ringMesh, material: { ...this.ringMesh.material, color: col, alpha: 0.75 } },
          model: compose(e.x, 0.07, e.z, this.time * 1.4, 0, 0, 1.25 * e.scale, 1, 1.25 * e.scale),
          noShadow: true,
        });
      }
      if (this.target === e) {
        transparent.push({
          mesh: this.ringMesh,
          model: compose(e.x, 0.08, e.z, -this.time * 2, 0, 0,
            (1.05 + Math.sin(this.time * 5) * 0.07) * e.scale, 1,
            (1.05 + Math.sin(this.time * 5) * 0.07) * e.scale),
          noShadow: true,
        });
      }
      if (e.state === "windup") {
        // telegraph legível de TODO golpe: disco pulsante no alcance real
        const big = e.kind === "golem" || e.boss;
        const windTotal = big ? 0.85 : e.ranged ? 0.7 : 0.44;
        const windP = clamp(1 - e.t / windTotal, 0, 1);
        const rad = (big ? 4.1 : e.ranged ? 1.5 : e.range + 0.85)
          * (0.93 + Math.sin(this.time * 15) * 0.05);
        transparent.push({
          mesh: {
            ...this.discMesh,
            material: { ...this.discMesh.material, alpha: (big ? 0.22 : 0.16) + windP * 0.34 },
          },
          model: compose(e.x, 0.06, e.z, 0, 0, 0, rad, 1, rad),
          noShadow: true,
        });
        transparent.push({
          mesh: this.ringMesh,
          model: compose(e.x, 0.075, e.z, this.time * 3, 0, 0, rad, 1, rad),
          noShadow: true,
        });
        transparent.push({
          mesh: { ...this.discMesh, material: { ...this.discMesh.material, alpha: 0.5 } },
          model: compose(e.x, 0.07, e.z, 0, 0, 0, rad * windP, 1, rad * windP),
          noShadow: true,
        });
      }
    }
    // baús
    for (const c of this.chests) {
      const opened = this.openedChests.has(c.id);
      const bau = this.staticModels.get("cenario_bau_tesouro");
      if (bau) {
        const m = compose(c.x, opened ? -0.12 : 0, c.z, c.ry, 0, 0, 1.15, 1.15, 1.15);
        for (const group of bau.groups) opaque.push(this.staticItem(group, m));
      } else {
        for (const mesh of this.chestMeshes) {
          opaque.push({ mesh, model: compose(c.x, opened ? -0.12 : 0, c.z, c.ry) });
        }
      }
      if (!opened) {
        transparent.push({
          mesh: this.beamMesh,
          model: compose(c.x, 0, c.z, this.time * 0.8, 0, 0, 0.8, 0.8, 0.8),
          noShadow: true,
        });
      }
    }
    // loot no chão: feixe por raridade
    for (const l of this.loots) {
      const bobY = Math.sin(this.time * 3 + l.x) * 0.12;
      if (l.item) {
        const col = hex(parseInt(RARITY_COLOR[l.item.rarity].slice(1), 16));
        transparent.push({
          mesh: { ...this.beamMesh, material: { ...this.beamMesh.material, color: col, emissive: [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7] } },
          model: compose(l.x, 0, l.z, this.time * 1.6),
          noShadow: true,
        });
        opaque.push({
          mesh: { ...this.discMesh, material: mat(col, 0.35, 0.7, TEX.metal, [col[0] * 0.4, col[1] * 0.4, col[2] * 0.4]) },
          model: compose(l.x, 0.55 + bobY, l.z, this.time * 2.4, 0.7, 0, 0.32, 0.32, 0.32),
          noShadow: true,
        });
      } else {
        opaque.push({
          mesh: { ...this.discMesh, material: mat(hex(0xffd27a), 0.3, 0.9, TEX.metal, [0.35, 0.22, 0.04]) },
          model: compose(l.x, 0.32 + bobY, l.z, this.time * 3, 0.9, 0, 0.3, 0.3, 0.3),
          noShadow: true,
        });
      }
    }
    // barreira do portão
    if (!this.gateOpen) {
      transparent.push({
        mesh: { ...this.discMesh, material: mat(hex(0x7b5cff), 0.4, 0, TEX.flat, [0.4, 0.25, 0.9], 0.34) },
        model: compose(0, 3.4, -76, 0, Math.PI / 2, 0, 3.6, 1, 3.6),
        noShadow: true,
      });
    }
    // projéteis como esferas luminosas (via partículas já têm rastro)
    for (const p of this.projectiles) {
      opaque.push({
        mesh: { ...this.discMesh, material: mat(hex(0xffffff), 0.3, 0, TEX.flat, p.color) },
        model: compose(p.x, p.y, p.z, 0, 0, 0, 0.22, 0.22, 0.22),
        noShadow: true,
      });
    }
    // luzes pontuais: 6 mais perto + lanterna do Kael
    if (photo && !r.isSoftware) r.detail = 1; // foto no detalhe máximo (GPU real)
    const lightFocus = photo ? photo.look : [this.px, 0, this.pz] as Vec3;
    const anchors = [...this.world.lightAnchors]
      .sort((a, b2) => dist2d(a.pos[0], a.pos[2], lightFocus[0], lightFocus[2]) - dist2d(b2.pos[0], b2.pos[2], lightFocus[0], lightFocus[2]))
      .slice(0, 5);
    r.pointLights = [
      { pos: photo ? [photo.look[0], 2.6, photo.look[2] + 3] : [kaelX, 2.4, kaelZ], color: [0.52, 0.4, 0.26], radius: 11 },
      ...anchors.map((a, i) => {
        const flick = 0.9 + Math.sin(this.time * 11 + i * 2.7 + a.pos[0]) * 0.09
          + Math.sin(this.time * 23 + i * 5.1) * 0.05;
        return { ...a, color: [a.color[0] * flick, a.color[1] * flick, a.color[2] * flick] as Vec3 };
      }),
    ];
    // partículas
    const n = this.particles.length;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 4);
    this.particles.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3);
      const fade = clamp(p.life / p.maxLife, 0, 1);
      col.set([p.color[0] * fade, p.color[1] * fade, p.color[2] * fade, p.size], i * 4);
    });
    r.render({
      camPos, view, proj, time: this.time,
      opaque, transparent,
      textured: this.world.textured.map((t) => ({ mesh: t.mesh, model: identity, tex: t.tex, alpha: 1 })),
      particles: { pos, col, count: n, alpha: 0.85 },
      focus: photo ? photo.look : [this.px, 0, this.pz],
    });
    this.updateFloaters(view, proj);
  }

  private pushHud() {
    const q = this.questInfo();
    const qDist = Math.round(dist2d(this.px, this.pz, q.x, q.z));
    const qAng = Math.atan2(q.x - this.px, q.z - this.pz);
    const minimap: HudState["minimap"] = [];
    for (const e of this.enemies) {
      if (e.state === "dead" || e.state === "dormant") continue;
      if (dist2d(e.x, e.z, this.px, this.pz) < 55) {
        minimap.push({ x: e.x, z: e.z, kind: e.boss ? "boss" : e.elite ? "elite" : "mob" });
      }
    }
    for (const n of this.npcs) {
      if (n.role !== "morador" && dist2d(n.x, n.z, this.px, this.pz) < 55) {
        minimap.push({ x: n.x, z: n.z, kind: n.guard ? "guarda" : "npc" });
      }
    }
    for (const c of this.chests) {
      if (!this.openedChests.has(c.id) && dist2d(c.x, c.z, this.px, this.pz) < 55) {
        minimap.push({ x: c.x, z: c.z, kind: "bau" });
      }
    }
    minimap.push({ x: q.x, z: q.z, kind: "missao" });
    for (const [gx, gz] of [[0, 14], [-44, 56], [44, 56]] as [number, number][]) {
      if (dist2d(gx, gz, this.px, this.pz) < 90) {
        minimap.push({ x: gx, z: gz, kind: "portao" });
      }
    }
    const bossActive = this.bossRef && this.bossRef.state !== "dormant" && this.bossRef.state !== "dead";
    this.cb.onHud({
      hp: Math.ceil(this.hp), maxHp: this.maxHp,
      mana: Math.floor(this.mana), maxMana: this.maxMana,
      level: this.level, xp: this.xp, xpNext: this.xpNext(),
      gold: this.gold, potions: this.potions,
      questTitle: q.title, questText: q.text, questDist: qDist,
      questAngle: qAng - (this.camYaw + Math.PI),
      region: this.regionName(),
      target: this.target && this.target.state !== "dead" ? {
        name: this.target.name, level: this.target.level,
        hp: Math.max(0, Math.ceil(this.target.hp)), maxHp: this.target.maxHp,
        elite: this.target.elite,
      } : null,
      lootCard: this.lootCard,
      interact: this.interactLabel(),
      specialCd: this.specialCd, dashCd: this.dashCd, potionCd: this.potionCd,
      playerX: this.px, playerZ: this.pz, camYaw: this.camYaw,
      minimap,
      boss: bossActive && this.bossRef ? {
        name: this.bossRef.name, hp: Math.max(0, Math.ceil(this.bossRef.hp)), maxHp: this.bossRef.maxHp,
      } : null,
      fps: Math.round(this.fpsEma),
      quality: ["leve", "equilibrado", "alto"][this.qualityTier] ?? "equilibrado",
      inventory: [...this.inventory],
      equipped: { ...this.equipped },
      weaponPower: this.weaponPower(), armorPower: this.armorPower(),
      started: this.started, dead: this.dead,
      device: this.device, locked: this.lockOn,
    });
  }
}
