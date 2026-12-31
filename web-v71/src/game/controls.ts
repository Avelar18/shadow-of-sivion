// Controles mobile + gamepad, implementação própria no padrão dos addons
// gratuitos auditados (licenças MIT, nenhum código copiado):
// - Virtual Joystick (MarcoFazioRandom) — modos Fixed/Dynamic/Following,
//   deadzone e curva de resposta:
//   https://github.com/MarcoFazioRandom/Virtual-Joystick-Godot
// - mobile_controls (HubbleCommand) — joystick flutuante + gestos:
//   https://github.com/HubbleCommand/mobile_controls
// - Controller Icons (rsubtil, MIT; ícones Xelu CC0) — prompts por
//   dispositivo; aqui os glifos são SVG próprios:
//   https://github.com/rsubtil/controller_icons

export type JoystickMode = "flutuante" | "seguidor" | "fixo";
export type InputDevice = "toque" | "teclado" | "controle";

export const JOYSTICK_MODES: { id: JoystickMode; label: string; hint: string }[] = [
  { id: "seguidor", label: "Seguidor", hint: "a base desliza atrás do polegar" },
  { id: "flutuante", label: "Flutuante", hint: "nasce onde o polegar toca" },
  { id: "fixo", label: "Fixo", hint: "sempre no mesmo canto" },
];

/**
 * Vetor analógico do joystick: deadzone radial + curva de resposta,
 * magnitude 0–1 (padrão dos addons MIT acima).
 */
export function joystickVector(
  dx: number, dy: number, radius: number, deadzone = 0.14,
): { x: number; y: number; knobX: number; knobY: number } {
  const len = Math.hypot(dx, dy);
  const clamped = Math.min(len, radius);
  const ux = len > 0.001 ? dx / len : 0;
  const uy = len > 0.001 ? dy / len : 0;
  const mag = clamped / radius;
  if (mag < deadzone) return { x: 0, y: 0, knobX: ux * clamped, knobY: uy * clamped };
  const curved = Math.pow(Math.min(1, (mag - deadzone) / (1 - deadzone)), 0.85);
  return { x: ux * curved, y: uy * curved, knobX: ux * clamped, knobY: uy * clamped };
}

/**
 * Modo seguidor: quando o polegar passa do raio, a base desliza junto
 * (o vetor continua no máximo sem o dedo "sair" do joystick).
 */
export function followingOrigin(
  origin: { x: number; y: number }, px: number, py: number, radius: number,
): { x: number; y: number } {
  const dx = px - origin.x, dy = py - origin.y;
  const len = Math.hypot(dx, dy);
  if (len <= radius) return origin;
  return { x: px - (dx / len) * radius, y: py - (dy / len) * radius };
}

export interface GamepadState {
  connected: boolean;
  moveX: number; moveY: number;
  camX: number; camY: number;
  attack: boolean; dash: boolean; special: boolean;
  potion: boolean; jump: boolean; interact: boolean; lock: boolean;
}

const axis = (v: number | undefined, dead = 0.18) => {
  const x = v ?? 0;
  return Math.abs(x) < dead ? 0 : x;
};
const btn = (gp: Gamepad, i: number) => gp.buttons[i]?.pressed ?? false;

/** Lê o primeiro gamepad (layout padrão: X atacar, B esquiva, Y especial,
 *  A pular/interagir, LB poção, RB trava de alvo, analógicos mover/câmera). */
export function pollGamepad(): GamepadState {
  const empty: GamepadState = {
    connected: false, moveX: 0, moveY: 0, camX: 0, camY: 0,
    attack: false, dash: false, special: false,
    potion: false, jump: false, interact: false, lock: false,
  };
  if (typeof navigator === "undefined" || !navigator.getGamepads) return empty;
  const gp = [...navigator.getGamepads()].find((g) => g && g.connected);
  if (!gp) return empty;
  return {
    connected: true,
    moveX: axis(gp.axes[0]), moveY: axis(gp.axes[1]),
    camX: axis(gp.axes[2], 0.22), camY: axis(gp.axes[3], 0.22),
    attack: btn(gp, 2), dash: btn(gp, 1), special: btn(gp, 3),
    potion: btn(gp, 4), jump: btn(gp, 0), interact: btn(gp, 0),
    lock: btn(gp, 5) || btn(gp, 11),
  };
}
