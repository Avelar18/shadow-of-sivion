import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Game, PHOTO_SPOTS, type DialogueLine, type HudState, type SaveData } from "./game/game";
import {
  JOYSTICK_MODES, followingOrigin, joystickVector, type JoystickMode,
} from "./game/controls";
// HUD kit do Luiz (sivion_hud_kit_5): retrato + ícones dele, layout literal
import kaelPortrait from "./assets/hud/kael_portrait.jpg";
import iconAttack from "./assets/hud/icons/attack_sword.svg";
import iconFire from "./assets/hud/icons/skill_fire.svg";
import iconVoid from "./assets/hud/icons/skill_void.svg";
import iconDash from "./assets/hud/icons/skill_dash.svg";
import iconJump from "./assets/hud/icons/skill_jump.svg";
import iconPotion from "./assets/hud/icons/potion_health.svg";
import iconMana from "./assets/hud/icons/potion_mana.svg";
import iconSettings from "./assets/hud/icons/icon_settings.svg";
import iconMenu from "./assets/hud/icons/icon_menu.svg";
import conceptArt from "./assets/concept.jpg";

interface Toast { id: number; text: string; kind: string }
interface DialogueState { lines: DialogueLine[]; index: number; role: string | null }

const RARITY_COLOR: Record<string, string> = {
  comum: "#c8c8c8", incomum: "#5fd35f", raro: "#4aa8ff", "épico": "#b46bff", "lendário": "#ffb02e",
};

function Icon({ d, size = 26 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const ICONS = {
  sword: "M5 19 L16.5 7.5 M14 4 l6 6 -2.5 1 -4.5 -4.5 Z M4 15 l5 5 M3 21 l2.5-2.5",
  eclipse: "M20 13.5 A8.5 8.5 0 1 1 10.5 4 a7 7 0 0 0 9.5 9.5 Z",
  dash: "M4 6 l6 6 -6 6 M11 6 l6 6 -6 6",
  flask: "M10 3 h4 M11 3 v5 l-4.5 8.5 A2.4 2.4 0 0 0 8.6 20 h6.8 a2.4 2.4 0 0 0 2.1-3.5 L13 8 V3 M8 15 h8",
  bag: "M6 8 h12 l-1 12 H7 Z M9 8 a3 3 0 0 1 6 0",
  pause: "M9 5 v14 M15 5 v14",
  talk: "M4 5 h16 v10 H9 l-5 4 Z",
  coin: "M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0-18 M12 7 v10 M15 9.2 c-.6-1-4.8-1.2-4.8.8 0 2.6 5.6 1.4 5.6 3.8 0 2.1-4.4 1.9-5.2.6",
  center: "M12 3 v4 M12 17 v4 M3 12 h4 M17 12 h4 M12 15 a3 3 0 1 0 0-6 a3 3 0 0 0 0 6",
  jump: "M12 19 V6 M6 11 l6-6 6 6 M5 21 h14",
  lock: "M12 15 a3 3 0 1 0 0-6 a3 3 0 0 0 0 6 M12 2 v3 M12 19 v3 M2 12 h3 M19 12 h3",
  pad: "M7 8 h10 a5 5 0 0 1 5 5 c0 2.8-2.2 5-4.6 5-1.5 0-2.6-.8-3.6-2 H10.2 c-1 1.2-2.1 2-3.6 2C4.2 18 2 15.8 2 13 a5 5 0 0 1 5-5 Z M7.5 11 v4 M5.5 13 h4 M16 11.5 h.01 M18.5 14 h.01",
};

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const floaterRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialogue, setDialogue] = useState<DialogueState | null>(null);
  const [showInventory, setShowInventory] = useState(false);
  const [showPause, setShowPause] = useState(false);
  const [showEnding, setShowEnding] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [photo, setPhoto] = useState<number | null>(null);
  const [compareUrl, setCompareUrl] = useState<string | null>(null);
  const [gameError, setGameError] = useState<string | null>(null);
  const toastId = useRef(0);
  const saveTimer = useRef<number>(0);
  const pendingSave = useRef<SaveData | null>(null);

  const saveQuery = useQuery({ queryKey: ["save"], queryFn: () => api.getSave({}) });
  const saveMutation = useMutation({
    mutationFn: (payload: string) => api.saveGame({ payload }),
    onError: () => {},
  });
  const resetMutation = useMutation({
    mutationFn: () => api.resetSave({}),
    onError: () => {},
  });
  const saveMutateRef = useRef(saveMutation.mutate);
  saveMutateRef.current = saveMutation.mutate;

  const pushToast = useCallback((text: string, kind: string) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, kind }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3600);
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !floaterRef.current || gameRef.current) return;
    try {
      const game = new Game(canvasRef.current, floaterRef.current, {
        onHud: (h) => setHud(h),
        onToast: pushToast,
        onDialogue: (lines, role) => {
          setDialogue({ lines, index: 0, role });
          if (gameRef.current) gameRef.current.paused = true;
        },
        onEnding: () => {
          setShowEnding(true);
          if (gameRef.current) gameRef.current.paused = true;
        },
        onSave: (s) => {
          pendingSave.current = s;
          window.clearTimeout(saveTimer.current);
          saveTimer.current = window.setTimeout(() => {
            if (pendingSave.current) {
              saveMutateRef.current(JSON.stringify(pendingSave.current));
              pendingSave.current = null;
            }
          }, 700);
        },
      });
      gameRef.current = game;
    } catch (e) {
      setGameError(e instanceof Error ? e.message : "WebGL indisponível");
    }
    return () => {
      gameRef.current?.destroy();
      gameRef.current = null;
    };
  }, [pushToast]);

  useEffect(() => {
    const game = gameRef.current;
    if (game) game.paused = !!(dialogue || showInventory || showPause || showEnding || photo !== null || compareUrl !== null);
  }, [dialogue, showInventory, showPause, showEnding, photo, compareUrl]);

  // minimapa
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas || !hud?.started) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const S = canvas.width;
    const scale = S / 110;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = "rgba(16,20,28,0.92)";
    ctx.fillRect(0, 0, S, S);
    const toMap = (x: number, z: number): [number, number] => [
      S / 2 + (x - hud.playerX) * scale,
      S / 2 + (z - hud.playerZ) * scale,
    ];
    // cidade / estrada / arena como referência
    ctx.fillStyle = "rgba(201,164,92,0.16)";
    const [cx0, cz0] = toMap(-44, 14);
    ctx.fillRect(cx0, cz0, 88 * scale, 82 * scale);
    ctx.strokeStyle = "rgba(232,221,200,0.35)";
    ctx.lineWidth = 2;
    const [rx0, rz0] = toMap(0, 96);
    const [rx1, rz1] = toMap(0, -96);
    ctx.beginPath(); ctx.moveTo(rx0, rz0); ctx.lineTo(rx1, rz1); ctx.stroke();
    ctx.strokeStyle = "rgba(123,92,255,0.7)";
    const [ax, az] = toMap(0, -96);
    ctx.beginPath(); ctx.arc(ax, az, 19 * scale, 0, Math.PI * 2); ctx.stroke();
    for (const p of hud.minimap) {
      const [mx, mz] = toMap(p.x, p.z);
      if (mx < 3 || mz < 3 || mx > S - 3 || mz > S - 3) continue;
      ctx.fillStyle =
        p.kind === "missao" ? "#ffd27a" :
        p.kind === "boss" ? "#ff4030" :
        p.kind === "elite" ? "#b46bff" :
        p.kind === "mob" ? "#e05545" :
        p.kind === "bau" ? "#ffb02e" :
        p.kind === "guarda" ? "#7ab8ff" :
        p.kind === "portao" ? "#ffffff" : "#9fd38a";
      const r = p.kind === "missao" ? 4.5 : p.kind === "boss" ? 5 : p.kind === "portao" ? 3.6 : 3;
      ctx.beginPath(); ctx.arc(mx, mz, r, 0, Math.PI * 2); ctx.fill();
      if (p.kind === "missao") {
        ctx.strokeStyle = "#ffd27a";
        ctx.beginPath(); ctx.arc(mx, mz, 7.5, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // jogador (seta na direção da câmera)
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(-(hud.camYaw + Math.PI) + Math.PI);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(4.5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }, [hud]);

  const savedData: SaveData | null = (() => {
    const payload = saveQuery.data?.payload;
    if (!payload) return null;
    try { return JSON.parse(payload) as SaveData; } catch { return null; }
  })();

  const startNew = () => {
    resetMutation.mutate();
    setConfirmNew(false);
    gameRef.current?.startNew();
  };
  const startContinue = () => {
    if (savedData) gameRef.current?.startContinue(savedData);
  };

  const openPhoto = (i: number) => { setPhoto(i); setShowPause(false); gameRef.current?.setPhoto(i); };
  const closePhoto = () => { setPhoto(null); gameRef.current?.setPhoto(null); };
  const stepPhoto = (dir: number) => {
    const next = ((photo ?? 0) + dir + PHOTO_SPOTS.length) % PHOTO_SPOTS.length;
    openPhoto(next);
  };
  const downloadPhoto = () => {
    const spot = photo !== null ? PHOTO_SPOTS[photo] : undefined;
    gameRef.current?.capturePhoto((blob) => {
      if (!blob || !spot) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shadow-of-sivion-${spot.id}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    });
  };

  const openCompare = () => {
    setShowPause(false);
    gameRef.current?.capturePhoto((blob) => {
      setCompareUrl(blob ? URL.createObjectURL(blob) : "");
    });
  };
  const closeCompare = () => {
    if (compareUrl) URL.revokeObjectURL(compareUrl);
    setCompareUrl(null);
  };
  const downloadCompare = () => {
    if (!compareUrl) return;
    const concept = new Image();
    const shot = new Image();
    let loaded = 0;
    const compose = () => {
      if (++loaded < 2) return;
      const W = 1600, H = 980, half = W / 2;
      const canvas = document.createElement("canvas");
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#0b0d14"; ctx.fillRect(0, 0, W, H);
      const cover = (img: HTMLImageElement, x: number) => {
        const scale = Math.max(half / img.width, (H - 70) / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.save();
        ctx.beginPath(); ctx.rect(x, 70, half, H - 70); ctx.clip();
        ctx.drawImage(img, x + (half - w) / 2, 70 + (H - 70 - h) / 2, w, h);
        ctx.restore();
      };
      cover(concept, 0);
      cover(shot, half);
      ctx.fillStyle = "#e8ddc8";
      ctx.font = "600 30px Georgia, serif";
      ctx.fillText("CONCEPT", 28, 46);
      ctx.fillText("JOGO — SHADOW OF SIVION v71", half + 28, 46);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "shadow-of-sivion-concept-vs-jogo.png";
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, "image/png");
    };
    concept.onload = compose;
    shot.onload = compose;
    concept.src = conceptArt as string;
    shot.src = compareUrl;
  };

  const game = () => gameRef.current;
  const started = hud?.started ?? false;

  // joystick flutuante: nasce onde o polegar toca na zona esquerda
  const [joyBase, setJoyBase] = useState<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [joyMode, setJoyMode] = useState<JoystickMode>(() => {
    try {
      const saved = window.localStorage.getItem("sivion-joystick");
      return saved === "flutuante" || saved === "fixo" ? saved : "seguidor";
    } catch { return "seguidor"; }
  });
  const changeJoyMode = (m: JoystickMode) => {
    setJoyMode(m);
    try { window.localStorage.setItem("sivion-joystick", m); } catch { /* sem storage */ }
  };
  const joyPointer = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const JOY_R = 52;
  const joyStart = (e: React.PointerEvent) => {
    if (joyPointer.current !== null) return;
    joyPointer.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    // fixo: base no canto padrão; flutuante/seguidor: nasce no polegar
    const origin = joyMode === "fixo"
      ? { x: 163, y: window.innerHeight - 79 }
      : { x: e.clientX, y: e.clientY };
    joyOrigin.current = origin;
    setJoyBase(origin);
    setJoyKnob({ x: 0, y: 0 });
    if (joyMode === "fixo") joyMove(e);
  };
  const joyMove = (e: React.PointerEvent) => {
    if (joyPointer.current !== e.pointerId) return;
    if (joyMode === "seguidor") {
      joyOrigin.current = followingOrigin(
        joyOrigin.current, e.clientX, e.clientY, JOY_R);
      setJoyBase({ ...joyOrigin.current });
    }
    const v = joystickVector(
      e.clientX - joyOrigin.current.x, e.clientY - joyOrigin.current.y, JOY_R);
    setJoyKnob({ x: v.knobX, y: v.knobY });
    game()?.setJoystick(v.x, v.y);
  };
  const joyEnd = (e: React.PointerEvent) => {
    if (joyPointer.current !== e.pointerId) return;
    joyPointer.current = null;
    setJoyBase(null);
    setJoyKnob({ x: 0, y: 0 });
    game()?.setJoystick(0, 0);
  };

  const attackHold = useRef<number>(0);
  const startAttack = () => {
    game()?.attack();
    window.clearInterval(attackHold.current);
    attackHold.current = window.setInterval(() => game()?.attack(), 340);
  };
  const stopAttack = () => window.clearInterval(attackHold.current);

  const hpFrac = hud ? Math.max(0, hud.hp / hud.maxHp) : 1;
  const manaFrac = hud ? Math.max(0, hud.mana / hud.maxMana) : 1;
  const xpFrac = hud ? Math.min(1, hud.xp / hud.xpNext) : 0;

  return (
    <div className="game-root">
      <canvas ref={canvasRef} className="game-canvas" aria-label="Shadow of Sivion em terceira pessoa" />
      <div className="vignette" aria-hidden="true" />
      {hud && hud.hp / hud.maxHp < 0.28 && started && !hud.dead && (
        <div className="hurt-vignette" aria-hidden="true" />
      )}
      <div ref={floaterRef} className="floater-layer" aria-hidden="true" />

      {gameError && (
        <div className="panel center-panel" role="alert">
          <h2>Não foi possível abrir o jogo</h2>
          <p>{gameError}. Tente recarregar — se persistir, o aparelho pode não suportar WebGL2.</p>
        </div>
      )}

      {/* avisos pequenos na borda esquerda, somem sozinhos */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>
        ))}
      </div>

      {started && hud && photo === null && (
        <>
          {/* HUD kit do Luiz: retrato+orbes | placa de missão | minimapa circular */}
          <div className="kit-top">
            <div className="kit-player">
              <div className="kit-portrait"><img src={kaelPortrait} alt="Kael" /></div>
              <div className="kit-status">
                <div className="kit-name-row">
                  <span className="kit-lvl">Nv. {hud.level}</span>
                  <span className="kit-name">Kael</span>
                </div>
                <div className="kit-orbs">
                  <div className="kit-orb kit-orb-hp" aria-label={`Vida ${hud.hp} de ${hud.maxHp}`}>
                    <div className="kit-liquid kit-liquid-hp" style={{ height: `${hpFrac * 100}%` }} />
                    <div className="kit-swirl" /><div className="kit-shine" />
                  </div>
                  <div className="kit-orb kit-orb-mana" aria-label={`Mana ${hud.mana} de ${hud.maxMana}`}>
                    <div className="kit-liquid kit-liquid-mana" style={{ height: `${manaFrac * 100}%` }} />
                    <div className="kit-swirl kit-swirl-rev" /><div className="kit-shine" />
                    <div className="kit-mana-icon"><img src={iconMana} alt="" /></div>
                  </div>
                </div>
              </div>
              <div className="kit-xp"><div style={{ width: `${xpFrac * 100}%` }} /></div>
              <div className="kit-badge kit-badge-hp">{hud.hp} / {hud.maxHp}</div>
              <div className="kit-badge kit-badge-mana">{hud.mana} / {hud.maxMana}</div>
              <div className="kit-gold"><Icon d={ICONS.coin} size={13} /> {hud.gold}</div>
            </div>

            <div className="kit-quest">
              <div className="kit-quest-title">{hud.questTitle}</div>
              <div className="kit-quest-sub">{hud.questText}</div>
              <div className="kit-quest-dist">
                <span className="quest-arrow" style={{ transform: `rotate(${(-hud.questAngle * 180) / Math.PI}deg)` }}>➤</span>
                {hud.questDist} m · {hud.region}
              </div>
            </div>

            <div className="kit-map-cluster">
              <button type="button" className="kit-mini-btn" aria-label="Pausar e configurações"
                onClick={() => setShowPause(true)}>
                <img src={iconSettings} alt="" />
              </button>
              <div className="kit-minimap-wrap">
                <canvas ref={minimapRef} width={220} height={220} className="kit-minimap" aria-label="Minimapa" />
                <button type="button" className="kit-mini-btn kit-map-menu" aria-label="Abrir inventário (mochila)"
                  onClick={() => setShowInventory(true)}>
                  <img src={iconMenu} alt="" />
                </button>
                <button type="button" className="kit-mini-btn kit-map-list" aria-label="Centralizar câmera atrás do Kael"
                  onClick={() => game()?.centerCamera()}>
                  <span className="kit-center-icon"><Icon d={ICONS.center} size={17} /></span>
                </button>
              </div>
              {hud.target && (
                <div className="target-card kit-target">
                  <div className="target-name">
                    {hud.target.name} <span>Nv. {hud.target.level}</span>
                    {hud.target.elite && <span className="elite-tag">{hud.target.elite}</span>}
                  </div>
                  <div className="target-bar">
                    <div style={{ width: `${Math.max(0, (hud.target.hp / hud.target.maxHp) * 100)}%` }} />
                  </div>
                  <div className="target-hp">{hud.target.hp} / {hud.target.maxHp}</div>
                </div>
              )}
              {!hud.target && hud.lootCard && (
                <div className="target-card kit-target">
                  <div className="target-name" style={{ color: RARITY_COLOR[hud.lootCard.rarity] }}>
                    {hud.lootCard.name}
                  </div>
                  <div className="target-hp">
                    {hud.lootCard.rarity} · {hud.lootCard.delta >= 0 ? `▲ +${hud.lootCard.delta} melhor` : `▼ ${hud.lootCard.delta} pior`}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* joystick do kit (zona esquerda; base segue o polegar no modo seguidor) */}
          <div
            className="joy-zone"
            role="slider"
            aria-label="Joystick de movimento"
            aria-valuetext="Toque e arraste para mover o Kael"
            onPointerDown={joyStart}
            onPointerMove={joyMove}
            onPointerUp={joyEnd}
            onPointerCancel={joyEnd}
          >
            <div
              className={`joystick kit-joystick ${joyBase ? "joy-active" : ""}`}
              style={joyBase ? { left: joyBase.x - 63, top: joyBase.y - 63, bottom: "auto" } : undefined}
            >
              <div className="joy-knob kit-knob" style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }} />
            </div>
          </div>

          {/* arco de skills do kit: vórtice, arranque, salto, fogo, poção, ataque */}
          <div className="kit-skills">
            <button type="button" className={`kit-skill kit-btn-void ${hud.locked ? "kit-on" : ""}`}
              aria-label={hud.locked ? "Soltar trava de alvo" : "Vórtice do Eclipse: travar alvo"}
              aria-pressed={hud.locked}
              onPointerDown={(e) => { e.preventDefault(); game()?.toggleLock(); }}>
              <span className="kit-key">2</span><img src={iconVoid} alt="" />
            </button>
            <button type="button" className="kit-skill kit-btn-dash" aria-label="Arranque: esquiva"
              onPointerDown={(e) => { e.preventDefault(); game()?.dash(); }}>
              <span className="kit-key">⇧</span><img src={iconDash} alt="" />
              {hud.dashCd > 0 && <i className="kit-cd">{hud.dashCd.toFixed(1)}</i>}
            </button>
            <button type="button" className="kit-skill kit-btn-jump" aria-label="Salto: pular"
              onPointerDown={(e) => { e.preventDefault(); game()?.jump(); }}>
              <img src={iconJump} alt="" />
            </button>
            <button type="button" className="kit-skill kit-btn-fire" aria-label="Lâmina Flamejante: especial Giro do Eclipse"
              onPointerDown={(e) => { e.preventDefault(); game()?.special(); }}>
              <span className="kit-key">1</span><img src={iconFire} alt="" />
              {hud.specialCd > 0 && <i className="kit-cd">{hud.specialCd.toFixed(1)}</i>}
            </button>
            <button type="button" className="kit-skill kit-btn-potion" aria-label={`Poção de vida, você tem ${hud.potions}`}
              onPointerDown={(e) => { e.preventDefault(); game()?.usePotion(); }}>
              <span className="kit-key">R</span><img src={iconPotion} alt="" />
              <span className="kit-count">{hud.potions}</span>
              {hud.potionCd > 0 && <i className="kit-cd">{hud.potionCd.toFixed(1)}</i>}
            </button>
            <button type="button" className="kit-skill kit-btn-attack" aria-label="Atacar"
              onPointerDown={(e) => { e.preventDefault(); startAttack(); }}
              onPointerUp={stopAttack} onPointerLeave={stopAttack} onPointerCancel={stopAttack}>
              <img src={iconAttack} alt="" />
            </button>
          </div>

          {hud.interact && !dialogue && (
            <button type="button" className="interact-btn" aria-label={hud.interact}
              onClick={() => game()?.interact()}>
              <Icon d={ICONS.talk} size={19} /> {hud.interact}
            </button>
          )}
          {hud.dead && <div className="death-note">Você caiu sob o eclipse...</div>}
        </>
      )}

      {/* título */}
      {!started && !gameError && photo === null && (
        <div className="title-wrap">
          <div className="title-card">
            <div className="title-kicker">VALDRIS · SETE ANOS DE ECLIPSE</div>
            <h1>Shadow of Sivion</h1>
            <div className="title-sub">3ª PESSOA</div>
            <p className="title-story">
              Kael, o cavaleiro exilado, atravessa o reino apodrecido atrás do
              Coração de Cinzas — para salvar a irmã e, talvez, o próprio sol.
            </p>
            {savedData && !confirmNew && (
              <button type="button" className="btn-primary" onClick={startContinue}>
                Continuar · Nv. {savedData.level}
              </button>
            )}
            {!confirmNew ? (
              <button type="button" className={savedData ? "btn-ghost" : "btn-primary"}
                onClick={() => (savedData ? setConfirmNew(true) : startNew())}>
                Nova história
              </button>
            ) : (
              <div className="confirm-row">
                <span>Apagar o progresso salvo?</span>
                <button type="button" className="btn-danger" onClick={startNew}>Apagar e começar</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirmNew(false)}>Voltar</button>
              </div>
            )}
            <button type="button" className="btn-ghost" onClick={() => openPhoto(0)}>
              Fotos do 3D e das estruturas
            </button>
            <button type="button" className="btn-ghost" onClick={openCompare}>
              Concept × jogo lado a lado
            </button>
            <p className="title-controls">
              Joystick seguidor move · arraste a tela gira a câmera · pinça aproxima<br />
              Combo · esquiva intocável · especial em área · pulo · trava de alvo<br />
              Versão 71 · pacote Blender do Luiz: Kael cavaleiro GLB + NPCs/mobs/boss/cenário e texturas corrigidas · HUD do kit do Luiz · concept como modelo
            </p>
          </div>
        </div>
      )}

      {/* modo foto: estruturas no padrão da vila, sem HUD */}
      {photo !== null && PHOTO_SPOTS[photo] && (
        <div className="photo-ui">
          <div className="photo-caption">
            <div className="photo-count">Foto {photo + 1} de {PHOTO_SPOTS.length}</div>
            <h2>{PHOTO_SPOTS[photo].title}</h2>
            <p>{PHOTO_SPOTS[photo].sub}</p>
          </div>
          <div className="photo-controls">
            <button type="button" className="btn-ghost photo-btn" aria-label="Foto anterior" onClick={() => stepPhoto(-1)}>‹ Anterior</button>
            <button type="button" className="btn-primary photo-btn" aria-label="Baixar esta foto" onClick={downloadPhoto}>Baixar foto</button>
            <button type="button" className="btn-ghost photo-btn" aria-label="Próxima foto" onClick={() => stepPhoto(1)}>Próxima ›</button>
            <button type="button" className="btn-ghost photo-btn" aria-label="Fechar fotos" onClick={closePhoto}>Fechar</button>
          </div>
        </div>
      )}

      {/* concept × jogo lado a lado (print p/ comparar com a arte) */}
      {compareUrl !== null && (
        <div className="compare-overlay" role="dialog" aria-label="Comparação concept e jogo">
          <div className="compare-head">
            <h2>Concept × jogo</h2>
            <span>arte conceitual aprovada × captura atual do jogo</span>
          </div>
          <div className="compare-grid">
            <figure>
              <img src={conceptArt as string} alt="Arte conceitual do Shadow of Sivion" />
              <figcaption>Concept</figcaption>
            </figure>
            <figure>
              {compareUrl
                ? <img src={compareUrl} alt="Captura atual do jogo" />
                : <div className="compare-empty">Captura indisponível neste aparelho</div>}
              <figcaption>Jogo · v71 · pacote Blender</figcaption>
            </figure>
          </div>
          <div className="photo-controls compare-controls">
            <button type="button" className="btn-primary photo-btn" aria-label="Baixar comparação lado a lado"
              onClick={downloadCompare} disabled={!compareUrl}>
              Baixar lado a lado
            </button>
            <button type="button" className="btn-ghost photo-btn" aria-label="Atualizar captura do jogo"
              onClick={openCompare}>
              Atualizar captura
            </button>
            <button type="button" className="btn-ghost photo-btn" aria-label="Fechar comparação"
              onClick={closeCompare}>
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* diálogo (embaixo, centro livre durante o jogo) */}
      {dialogue && (
        <div className="dialogue" role="dialog" aria-label="Diálogo">
          <div className="dialogue-speaker">{dialogue.lines[dialogue.index]?.speaker}</div>
          <p className="dialogue-text">{dialogue.lines[dialogue.index]?.text}</p>
          {dialogue.index === dialogue.lines.length - 1 && dialogue.role && (
            <div className="shop-row">
              {(dialogue.role === "mercador" || dialogue.role === "alquimista") && (
                <button type="button" className="btn-shop" onClick={() => game()?.buyPotion()}>
                  Poção · 25 ouro
                </button>
              )}
              {dialogue.role === "ferreiro" && (
                <button type="button" className="btn-shop" onClick={() => game()?.upgradeWeapon()}>
                  Reforçar arma +6 · 80 ouro
                </button>
              )}
              {dialogue.role === "taberneiro" && (
                <button type="button" className="btn-shop" onClick={() => game()?.healAtInn()}>
                  Descansar · 15 ouro
                </button>
              )}
              <span className="shop-gold">Seu ouro: {hud?.gold ?? 0}</span>
            </div>
          )}
          <button
            type="button"
            className="btn-primary dialogue-next"
            onClick={() => {
              if (dialogue.index < dialogue.lines.length - 1) {
                setDialogue({ ...dialogue, index: dialogue.index + 1 });
              } else {
                setDialogue(null);
              }
            }}
          >
            {dialogue.index < dialogue.lines.length - 1 ? "Continuar" : "Fechar"}
          </button>
        </div>
      )}

      {/* inventário */}
      {showInventory && hud && (
        <div className="panel inventory-panel" role="dialog" aria-label="Inventário">
          <div className="panel-head">
            <h2>Mochila do Kael</h2>
            <button type="button" className="chip-btn" aria-label="Fechar inventário"
              onClick={() => setShowInventory(false)}>Fechar</button>
          </div>
          <div className="char-stats">
            <span>Nv. {hud.level}</span>
            <span>Ataque {hud.weaponPower}</span>
            <span>Defesa {hud.armorPower}</span>
            <span>Ouro {hud.gold}</span>
            <span>Poções {hud.potions}</span>
          </div>
          <div className="equip-row">
            {(["arma", "armadura", "elmo"] as const).map((slot) => {
              const item = hud.inventory.find((i) => i.id === hud.equipped[slot]);
              return (
                <div key={slot} className="equip-slot">
                  <label>{slot}</label>
                  <strong style={{ color: item ? RARITY_COLOR[item.rarity] : "#8a8f98" }}>
                    {item ? `${item.name} +${item.power}` : "— vazio —"}
                  </strong>
                </div>
              );
            })}
          </div>
          <div className="item-list">
            {hud.inventory.length === 0 && (
              <p className="empty-note">Mochila vazia. Derrote monstros e abra baús para achar equipamento.</p>
            )}
            {[...hud.inventory].sort((a, b) => b.power - a.power).map((item) => {
              const equipped = hud.equipped[item.slot] === item.id;
              const current = hud.inventory.find((i) => i.id === hud.equipped[item.slot]);
              const delta = item.power - (current?.power ?? 0);
              return (
                <div key={item.id} className={`item-row ${equipped ? "equipped" : ""}`}>
                  <div className="item-info">
                    <strong style={{ color: RARITY_COLOR[item.rarity] }}>{item.name}</strong>
                    <span>
                      {item.slot} · {item.rarity} · poder {item.power}
                      {!equipped && (delta >= 0
                        ? <em className="delta-up"> ▲ +{delta}</em>
                        : <em className="delta-down"> ▼ {delta}</em>)}
                      {equipped && <em className="delta-up"> · equipado</em>}
                    </span>
                  </div>
                  {!equipped && (
                    <>
                      <button type="button" className="btn-small" aria-label={`Equipar ${item.name}`}
                        onClick={() => game()?.equip(item.id)}>Equipar</button>
                      <button type="button" className="btn-small ghost" aria-label={`Vender ${item.name}`}
                        onClick={() => game()?.sell(item.id)}>Vender {item.power * 3}</button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* pausa */}
      {showPause && hud && (
        <div className="panel center-panel" role="dialog" aria-label="Pausa">
          <h2>Pausa sob o eclipse</h2>
          <p className="pause-info">
            Gráficos: {hud.quality} · {hud.fps} FPS (ajuste automático)<br />
            Câmera 3ª pessoa livre: arraste para girar, pinça para aproximar.<br />
            Teclado: WASD move · J ataca · K esquiva · Q especial · Espaço pula ·
            Tab trava alvo · R poção · E interage.<br />
            Controle: analógicos movem/câmera · X ataca · B esquiva · Y especial ·
            A pula/interage · LB poção · RB trava alvo.
            {hud.device === "controle" && <> <Icon d={ICONS.pad} size={16} /> controle ativo</>}
          </p>
          <div className="joy-settings" role="group" aria-label="Modo do joystick">
            <span>Joystick:</span>
            {JOYSTICK_MODES.map((m) => (
              <button key={m.id} type="button"
                className={`btn-small ${joyMode === m.id ? "" : "ghost"}`}
                aria-pressed={joyMode === m.id}
                aria-label={`Joystick ${m.label}: ${m.hint}`}
                onClick={() => changeJoyMode(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          <p className="credits">
            Packs originais instalados no Godot 4.4 (nada pago, licenças
            livres): Universal Animation Library — Quaternius (CC0, rig do
            Kael) · Virtual Joystick — MarcoFazioRandom (MIT) · mobile_controls
            — HubbleCommand (MIT) · Controller Icons — rsubtil (MIT) / Xelu
            (CC0) · Third Person Controller — Jeheno (MIT) · Procedural World
            — SirNeirda (MIT, fontes C#) · Dialogue Manager — Nathan Hoad
            (MIT) · Save System — CodingQuests (MIT) · Sky3D e HTerrain (MIT)
            · Phantom Camera (MIT) · Kenney partículas/áudio UI (CC0).
            Neste Space rodam os equivalentes próprios. Modelos e texturas: pacote Blender do Luiz (sivion_blender_assets) — Kael the_cartoon_knight (rig de 71 ossos, braços abaixados e skinado no rig do jogo), NPCs, mobs, mini-boss, boss Arauto do Eclipse, casas/capela/poço/lampiões/pinheiros/baús/chão de paralelepípedo e as texturas cobble/pedra/ardósia corrigidas (sRGB, relevo, repetição). GLBs anteriores (Broken Vow e knight-breastplate) substituídos.
          </p>
          <button type="button" className="btn-primary" onClick={() => setShowPause(false)}>
            Voltar ao jogo
          </button>
          <button type="button" className="btn-ghost" onClick={() => { setShowPause(false); setShowInventory(true); }}>
            Mochila
          </button>
          <button type="button" className="btn-ghost" onClick={() => openPhoto(0)}>
            Fotos do 3D e das estruturas
          </button>
          <button type="button" className="btn-ghost" onClick={openCompare}>
            Concept × jogo lado a lado
          </button>
        </div>
      )}

      {/* escolha final */}
      {showEnding && (
        <div className="panel center-panel ending-panel" role="dialog" aria-label="O Coração de Cinzas">
          <div className="title-kicker">MALACHAR CAIU</div>
          <h2>O Coração de Cinzas pulsa na sua mão</h2>
          <p>
            Dentro dele, o sol aprisionado. Você pode libertá-lo — ou sentar
            no trono do eclipse e governar a noite para sempre.
          </p>
          <button type="button" className="btn-primary"
            onClick={() => { setShowEnding(false); game()?.chooseEnding("sol"); }}>
            Libertar o sol
          </button>
          <button type="button" className="btn-danger"
            onClick={() => { setShowEnding(false); game()?.chooseEnding("eclipse"); }}>
            Tomar o trono do eclipse
          </button>
        </div>
      )}
    </div>
  );
}
