export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const FALL = 12;
export const TURN_PER_FLOOR = 5 * DEG;
export const SPIN = FALL * TURN_PER_FLOOR;
export const PITCH = 0.5;
export const LANE = 1.98;
export const BALL_R = 0.395;
export const POWER_TIME = 5;
const CHARGE_TIME = 2;
const JUMP_TIME = 0.68;
const JUMP_HEIGHT = 1.92 / PITCH;
const RAMP = 33;
export const wrap = angle => ((angle % TAU) + TAU) % TAU;
const cap = (min, value, max) => Math.max(min, Math.min(max, value));

export const profiles = {
  square: { sides: 4, inner: 1.90, outer: 3.10, masks: [1, 5, 3] },
  hex: { sides: 6, inner: 1.395, outer: 2.53, masks: [1, 9, 21, 7] },
  petal: { sides: 6, inner: 1.33, outer: 2.18, masks: [1, 21, 3, 7] }
};
export const skies = [
  ['#96ac7d', '#849c95', '#627fbd'],
  ['#ff6d00', '#fb8e00', '#f7b900'],
  ['#ffefaa', '#def6bf', '#a6f9e4'],
  ['#5b283f', '#a94439', '#e47732']
];
const gold = [0.995, 0.778, 0.100];
const pink = [0.969, 0.104, 0.555];
// The opening two towers have two 12-floor sections; the next three have three.
const openings = [
  ['square', gold, 0, [1, 3], [0, 1]],
  ['square', pink, 1, [3, 1], [0, 2]],
  ['hex', gold, 1, [9, 1, 7], [0, 1, 4]],
  ['hex', gold, 1, [9, 21, 1], [0, 3, 1]],
  ['square', pink, 1, [3, 5, 1], [0, 1, 3]],
  ['petal', gold, 2, [3, 1, 21, 7], [0, 3, 1, 4]]
];
function randomFor(seed) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(1664525, a) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
export function stageFor(number) {
  const level = cap(1, Math.trunc(Number(number)) || 1, 999999);
  const random = randomFor(Math.imul(level, 0x9e3779b1));
  let shape, paint, sky, masks, starts;
  if (level <= openings.length) {
    [shape, paint, sky, masks, starts] = openings[level - 1];
  } else {
    const names = Object.keys(profiles);
    shape = names[Math.floor(random() * names.length)];
    paint = random() < 0.5 ? pink : gold;
    sky = Math.floor(random() * skies.length);
    const blocks = Math.min(9, 4 + Math.floor((level - 6) / 3));
    const profile = profiles[shape];
    masks = []; starts = [];
    for (let k = 0; k < blocks; k++) {
      masks.push(k === 0 ? 1 : profile.masks[Math.floor(random() * profile.masks.length)]);
      starts.push(k === 0 ? 0 : Math.floor(random() * profile.sides));
    }
  }
  const profile = profiles[shape];
  const sector = TAU / profile.sides;
  const layers = [];
  for (let group = 0; group < masks.length; group++) {
    for (let row = 0; row < 12; row++) {
      const i = layers.length;
      layers.push({ angle: starts[group] * sector - i * TURN_PER_FLOOR, mask: masks[group] });
    }
  }
  return { level, shape, paint, sky: skies[sky], sides: profile.sides, layers, yaw: 22 * DEG };
}
export function sectorAt(stage, index, spin) {
  return Math.floor(wrap(-spin - stage.layers[index].angle) / (TAU / stage.sides)) % stage.sides;
}
export function isDark(stage, index, spin) {
  return (stage.layers[index].mask & (1 << sectorAt(stage, index, spin))) !== 0;
}
export function spinAt(state, time = state.time) { return wrap(state.stage.yaw + SPIN * time); }
function jump(phase) {
  const t = (phase % JUMP_TIME) / JUMP_TIME;
  return 4 * t * (1 - t) * JUMP_HEIGHT;
}
export function newRound(level = 1) {
  const s = { stage: stageFor(level), mode: 'ready', time: 0, next: 0, position: 0, camera: 0,
    movement: 'bounce', jumpClock: 0.18, held: false, speed: 0, charge: 0, fireUntil: 0, ignition: -10 };
  s.position = -jump(s.jumpClock);
  return s;
}
export function press(s) {
  if (s.mode === 'ready') s.mode = 'play';
  if (s.mode !== 'play' || s.held) return;
  s.held = true;
  s.movement = 'dive';
  s.speed = Math.max(s.speed, FALL * 0.63);
}
export function release(s) {
  s.held = false;
  if (s.mode === 'play' && s.movement === 'dive') s.movement = 'land';
}
export const powered = (s, now = s.time) => s.fireUntil > now;
export function ringFill(s) {
  return powered(s) ? cap(0, (s.fireUntil - s.time) / POWER_TIME, 1) : s.charge;
}
function bounceAt(s) {
  s.movement = 'bounce'; s.position = s.next; s.jumpClock = 0; s.speed = 0;
}
function substep(s, dt, event) {
  const start = s.time;
  s.time += dt;
  if (s.movement === 'bounce') {
    s.jumpClock += dt;
    if (s.jumpClock >= JUMP_TIME) {
      s.jumpClock %= JUMP_TIME;
      event('bounce', s.next, s.time - s.jumpClock);
    }
    s.position = s.next - jump(s.jumpClock);
  } else {
    const from = s.position;
    const v0 = s.speed;
    const rampTime = Math.min(dt, Math.max(0, (FALL - v0) / RAMP));
    s.speed = Math.min(FALL, v0 + RAMP * rampTime);
    const rampDistance = v0 * rampTime + 0.5 * RAMP * rampTime * rampTime;
    const distance = rampDistance + s.speed * (dt - rampTime);
    const to = from + distance;
    s.position = to;
    if (to >= s.next) {
      const contactDistance = Math.max(0, s.next - from);
      const travel = contactDistance <= rampDistance
        ? 2 * contactDistance / (v0 + Math.sqrt(v0 * v0 + 2 * RAMP * contactDistance))
        : rampTime + (contactDistance - rampDistance) / s.speed;
      const at = start + travel;
      const index = s.next;
      if (!s.held) {
        bounceAt(s);
        event('bounce', index, at);
      } else if (index === s.stage.layers.length) {
        s.mode = 'won'; s.held = false; s.fireUntil = 0; s.charge = 0; bounceAt(s);
        event('win', index, at);
      } else if (isDark(s.stage, index, spinAt(s, at)) && !powered(s, at)) {
        s.mode = 'lost'; s.held = false; s.charge = 0; bounceAt(s);
        event('lose', index, at);
      } else {
        ++s.next;
        event('break', index, at);
        if (!powered(s, at)) {
          s.charge = Math.min(1, s.charge + 1 / (FALL * CHARGE_TIME));
          if (s.charge >= 1 - 1e-7) {
            s.charge = 0; s.ignition = at; s.fireUntil = at + POWER_TIME;
            event('ignite', index, at);
          }
        }
      }
    }
  }
  if (!s.held && !powered(s)) s.charge = Math.max(0, s.charge - dt / 5.5);
  // Follow the descending floor, independent of the idle jump.
  const target = Math.max(0, Math.min(s.next, s.movement === 'bounce' ? s.next : s.position, s.stage.layers.length));
  s.camera = Math.max(s.camera, target - (target - s.camera) * Math.exp(-24 * dt));
}
const noop = () => {};
export function advance(s, seconds, event = noop) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  for (let left = seconds; left > 0.00000001;) {
    const dt = Math.min(left, 1 / 120);
    substep(s, dt, event); left -= dt;
  }
}
