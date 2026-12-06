export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const FALL = 12;
export const TURN_PER_FLOOR = 5 * DEG;
export const SPIN = FALL * TURN_PER_FLOOR;
export const PITCH = 0.52;
export const LANE = 2.02;
export const BALL_R = 0.34;
export const POWER_TIME = 5;
const CHARGE_TIME = 2;
const JUMP_TIME = 0.62;
const JUMP_HEIGHT = 1.26 / PITCH;
const RAMP = 36;
export const wrap = angle => ((angle % TAU) + TAU) % TAU;
const cap = (min, value, max) => Math.max(min, Math.min(max, value));

export const profiles = {
  facet: { sides: 8, inner: 0.88, edge: [[0, 2.63], [.24, 3.12], [.73, 3.02], [1, 2.63]] },
  kite: { sides: 5, inner: 0.85, edge: [[0, 2.68], [.57, 3.32], [.77, 3.22], [1, 2.68]] },
  fan: { sides: 6, inner: 0.85, edge: [[0, 2.62], [.26, 3.37], [.71, 3.25], [1, 2.62]],
    alternate: [[0, 2.62], [.52, 2.52], [1, 2.62]] },
  cog: { sides: 10, inner: 0.94, edge: [[0, 2.76], [.26, 2.76], [.32, 3.21], [.68, 3.21], [.74, 2.76], [1, 2.76]] }
};

const themes = [
  { paint: [1, .64, .34], accent: '#fbd4a3', glow: '#bc6358', sky: ['#13192b', '#362038', '#110e24'] },
  { paint: [.27, .90, .77], accent: '#a6fce4', glow: '#327b8d', sky: ['#0c192d', '#154153', '#0b162d'] },
  { paint: [.72, .59, 1], accent: '#dfcbff', glow: '#7845ba', sky: ['#151432', '#342958', '#0c1027'] },
  { paint: [1, .46, .58], accent: '#ffc2cc', glow: '#a34264', sky: ['#29152a', '#45243b', '#11122a'] }
];

// Each band gives its length, heading, per-floor twist and dark-sector mask.
const openings = [
  { name: '琥珀锻炉', shape: 'facet', theme: 0, bands: [[6, 0, -3, 0], [9, 18, -5, 0x1c], [9, -47, -5, 0x1c], [7, 59, -7, 0x61]] },
  { name: '潮汐棱镜', shape: 'kite', theme: 1, bands: [[5, 0, -6, 0], [11, -24, -4, 0x06], [8, 58, -7, 0x12], [10, -92, -5, 0x0c]] },
  { name: '紫晶三翼', shape: 'fan', theme: 2, bands: [[7, 10, -3, 0x04], [7, 31, -8, 0x19], [8, 111, -3, 0x0c], [11, -6, -5, 0x16], [6, 72, -5, 0x05]] },
  { name: '星尘齿盘', shape: 'cog', theme: 3, direction: -1, bands: [[6, 0, 4, 0x0c0], [11, -15, 7, 0x113], [8, 25, 4, 0x252], [10, -9, 6, 0x073], [7, 60, 3, 0x18a]] },
  { name: '金砂裂隙', shape: 'kite', theme: 0, bands: [[8, 4, -6, 0x06], [9, 72, -7, 0x05], [12, 6, -4, 0x13], [8, 35, -9, 0x14], [9, -12, -5, 0x0b]] },
  { name: '琉璃逆流', shape: 'facet', theme: 1, direction: -1, bands: [[5, 24, 5, 0x0c], [10, -8, 7, 0x5a], [11, 96, 4, 0x93], [9, -12, 8, 0x26], [8, 33, 3, 0x55], [6, 84, 6, 0x32]] },
  { name: '极夜裂谷', shape: 'fan', theme: 2, bands: [[7, 0, -5, 0x06], [10, 24, -5, 0x06], [8, -17, -5, 0x0c], [11, 42, -7, 0x33], [8, -12, -5, 0x2c], [10, 65, -6, 0x15]] },
  { name: '绯红涡轮', shape: 'cog', theme: 3, direction: -1, bands: [[10, 12, 5, 0x1c0], [9, 69, 8, 0x2c4], [8, 8, 4, 0x296], [9, -28, 5, 0x069], [11, 22, 7, 0x155], [10, 66, 6, 0x06b]] }
];
function randomFor(seed) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(1664525, a) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
function generatedLayout(level) {
  const random = randomFor(Math.imul(level, 0x9e3779b1));
  const source = openings[(level - 1) % openings.length];
  const sides = profiles[source.shape].sides;
  const direction = level % 2 ? 1 : -1;
  const count = Math.min(11, 6 + Math.floor((level - 9) / 5));
  const bands = Array.from({ length: count }, (_, group) => {
    const offset = Math.floor(random() * sides);
    const darkCount = 1 + Math.floor(random() * (group ? Math.ceil(sides * .58) : Math.ceil(sides * .34)));
    let mask = 0;
    for (let i = 0; i < darkCount; i++) mask |= 1 << ((offset + i) % sides);
    if (group % 3 === 2) mask |= 1 << ((offset + darkCount + 1) % sides);
    return [group === 0 ? 7 : 8 + Math.floor(random() * 4), Math.floor(random() * 110) - 55,
      -(3 + Math.floor(random() * 6)) * direction, mask];
  });
  return { name: source.name, shape: source.shape, theme: source.theme, bands, direction };
}
export function stageFor(number) {
  const level = cap(1, Math.trunc(Number(number)) || 1, 999999);
  const layout = openings[level - 1] || generatedLayout(level);
  const { name, shape, theme, bands, direction = 1 } = layout;
  const layers = [];
  for (const [height, heading, twist, mask] of bands) {
    for (let row = 0; row < height; row++) layers.push({ angle: (heading + row * twist) * DEG, mask });
  }
  return { level, name, shape, theme: themes[theme], sides: profiles[shape].sides, layers, direction, yaw: 38 * DEG };
}
export function sectorAt(stage, index, spin) {
  return Math.floor(wrap(-spin - stage.layers[index].angle) / (TAU / stage.sides)) % stage.sides;
}
export function isDark(stage, index, spin) {
  return (stage.layers[index].mask & (1 << sectorAt(stage, index, spin))) !== 0;
}
export function spinAt(state, time = state.time) { return wrap(state.stage.yaw + state.stage.direction * SPIN * time); }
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
export const powered = (s, now = s.time) => s.fireUntil - now > 1e-8;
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
