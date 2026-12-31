import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { Game, type DialogueLine, type HudState, type SaveData } from "./game/game";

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
    if (game) game.paused = !!(dialogue || showInventory || showPause || showEnding);
  }, [dialogue, showInventory, showPause, showEnding]);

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
        p.kind === "guarda" ? "#7ab8ff" : "#9fd38a";
      const r = p.kind === "missao" ? 4.5 : p.kind === "boss" ? 5 : 3;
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

  const game = () => gameRef.current;
  const started = hud?.started ?? false;

  // joystick
  const joyRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyPointer = useRef<number | null>(null);
  const joyMove = (e: React.PointerEvent) => {
    const base = joyRef.current;
    if (!base || joyPointer.current !== e.pointerId) return;
    const rect = base.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const max = rect.width / 2 - 8;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    setJoyKnob({ x: dx, y: dy });
    game()?.setJoystick(dx / max, dy / max);
  };
  const joyEnd = (e: React.PointerEvent) => {
    if (joyPointer.current !== e.pointerId) return;
    joyPointer.current = null;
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

      {started && hud && (
        <>
          {/* topo direito: ouro, mochila, pausa */}
          <div className="top-bar">
            <span className="gold-chip"><Icon d={ICONS.coin} size={16} /> {hud.gold}</span>
            <button type="button" className="chip-btn" aria-label="Abrir inventário"
              onClick={() => setShowInventory(true)}>
              <Icon d={ICONS.bag} size={17} /> Mochila
            </button>
            <button type="button" className="chip-btn icon-only" aria-label="Pausar"
              onClick={() => setShowPause(true)}>
              <Icon d={ICONS.pause} size={17} />
            </button>
          </div>

          {/* minimapa + cartão resumido + missão (nada no centro) */}
          <div className="minimap-wrap">
            <canvas ref={minimapRef} width={132} height={132} className="minimap" aria-label="Minimapa" />
            <div className="region-label">{hud.region}</div>
            {hud.target && (
              <div className="target-card">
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
              <div className="target-card">
                <div className="target-name" style={{ color: RARITY_COLOR[hud.lootCard.rarity] }}>
                  {hud.lootCard.name}
                </div>
                <div className="target-hp">
                  {hud.lootCard.rarity} · {hud.lootCard.delta >= 0 ? `▲ +${hud.lootCard.delta} melhor` : `▼ ${hud.lootCard.delta} pior`}
                </div>
              </div>
            )}
            <div className="quest-card">
              <div className="quest-title">{hud.questTitle}</div>
              <div className="quest-text">{hud.questText}</div>
              <div className="quest-dist">
                <span className="quest-arrow" style={{ transform: `rotate(${(-hud.questAngle * 180) / Math.PI}deg)` }}>➤</span>
                {hud.questDist} m
              </div>
            </div>
          </div>

          {/* orbe de vida (esquerda) */}
          <div className="orb orb-hp" aria-label={`Vida ${hud.hp} de ${hud.maxHp}`}>
            <div className="orb-fill hp-fill" style={{ height: `${hpFrac * 100}%` }} />
            <div className="orb-glass" />
            <div className="orb-value">{hud.hp}</div>
            <div className="orb-level">Nv. {hud.level}</div>
          </div>
          <div className="xp-bar" aria-hidden="true">
            <div style={{ width: `${xpFrac * 100}%` }} />
          </div>

          {/* joystick */}
          <div
            ref={joyRef}
            className="joystick"
            role="slider"
            aria-label="Joystick de movimento"
            aria-valuetext="Arraste para mover o Kael"
            onPointerDown={(e) => {
              joyPointer.current = e.pointerId;
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              joyMove(e);
            }}
            onPointerMove={joyMove}
            onPointerUp={joyEnd}
            onPointerCancel={joyEnd}
          >
            <div className="joy-knob" style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}>
              <Icon d={ICONS.eclipse} size={24} />
            </div>
          </div>
          <button type="button" className="center-cam" aria-label="Centralizar câmera atrás do Kael"
            onClick={() => game()?.centerCamera()}>
            <Icon d={ICONS.center} size={20} />
          </button>

          {/* orbe de mana + botões medalhão (direita) */}
          <div className="orb orb-mana" aria-label={`Mana ${hud.mana} de ${hud.maxMana}`}>
            <div className="orb-fill mana-fill" style={{ height: `${manaFrac * 100}%` }} />
            <div className="orb-glass" />
            <div className="orb-value">{hud.mana}</div>
          </div>
          <div className="combat-buttons">
            <button type="button" className="medallion med-small" aria-label={`Usar poção, você tem ${hud.potions}`}
              onPointerDown={(e) => { e.preventDefault(); game()?.usePotion(); }}>
              <Icon d={ICONS.flask} size={22} />
              <span>POÇÃO</span>
              <em>{hud.potions}</em>
              {hud.potionCd > 0 && <i className="cd-veil" style={{ height: `${(hud.potionCd / 1.2) * 100}%` }} />}
            </button>
            <button type="button" className="medallion med-small" aria-label="Esquiva"
              onPointerDown={(e) => { e.preventDefault(); game()?.dash(); }}>
              <Icon d={ICONS.dash} size={24} />
              <span>ESQUIVA</span>
              {hud.dashCd > 0 && <i className="cd-veil" style={{ height: `${(hud.dashCd / 1.6) * 100}%` }} />}
            </button>
            <button type="button" className="medallion med-mid" aria-label="Especial: Giro do Eclipse"
              onPointerDown={(e) => { e.preventDefault(); game()?.special(); }}>
              <Icon d={ICONS.eclipse} size={28} />
              <span>ESPECIAL</span>
              <em>{hud.specialCd > 0 ? hud.specialCd.toFixed(0) : "40"}</em>
              {hud.specialCd > 0 && <i className="cd-veil" style={{ height: `${(hud.specialCd / 5) * 100}%` }} />}
            </button>
            <button type="button" className="medallion med-big" aria-label="Atacar"
              onPointerDown={(e) => { e.preventDefault(); startAttack(); }}
              onPointerUp={stopAttack} onPointerLeave={stopAttack} onPointerCancel={stopAttack}>
              <Icon d={ICONS.sword} size={38} />
              <span>ATACAR</span>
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
      {!started && !gameError && (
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
            <p className="title-controls">
              Joystick move · arraste a tela gira a câmera no ombro · pinça aproxima<br />
              ATACAR em combo · ESQUIVA intocável · ESPECIAL gira em área<br />
              Versão 58
            </p>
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
            Teclado: WASD move · J ataca · K esquiva · Q especial · R poção · E interage.
          </p>
          <button type="button" className="btn-primary" onClick={() => setShowPause(false)}>
            Voltar ao jogo
          </button>
          <button type="button" className="btn-ghost" onClick={() => { setShowPause(false); setShowInventory(true); }}>
            Mochila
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
