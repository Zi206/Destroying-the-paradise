import { TAU, PITCH, BALL_R, profiles } from './game.js';

export const MATERIAL = {
  paint: 0, dark: 1, shaft: 2, ball: 3, landing: 4, band: 5, fire: 6, cut: 7, darkCut: 8
};
export function turn(x, z, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + z * s, z * c - x * s];
}
function unit(x, y, z) {
  const k = Math.hypot(x, y, z) || 1; return [x / k, y / k, z / k];
}
function vertex(mesh, p, n, mat) { mesh.push(p[0], p[1], p[2], n[0], n[1], n[2], mat); }
function quad(mesh, a, b, c, d, normal, mat) {
  for (const p of [a, b, c, a, c, d]) vertex(mesh, p, normal, mat);
}
function polar(angle, radius, y) { return [radius * Math.sin(angle), y, radius * Math.cos(angle)]; }

export function wedge(shape, slot) {
  const { sides, inner, edge, alternate } = profiles[shape];
  const contour = alternate && slot % 2 ? alternate : edge;
  const step = TAU / sides, mesh = [], bottom = -0.35;
  for (let j = 0; j < contour.length - 1; j++) {
    const [[fraction, ra], [nextFraction, rb]] = [contour[j], contour[j + 1]];
    const a = (slot + fraction) * step, b = (slot + nextFraction) * step;
    const it = polar(a, inner, 0), jt = polar(b, inner, 0);
    const at = polar(a, ra - .18, 0), bt = polar(b, rb - .18, 0);
    const ah = polar(a, ra, -.095), bh = polar(b, rb, -.095);
    const ab = polar(a, ra - .10, bottom), bb = polar(b, rb - .10, bottom);
    const ib = polar(a, inner, bottom), jb = polar(b, inner, bottom);
    const n = unit(ah[2] - bh[2], 0, bh[0] - ah[0]);
    quad(mesh, it, at, bt, jt, [0, 1, 0], MATERIAL.paint);
    quad(mesh, at, ah, bh, bt, unit(n[0], 1.4, n[2]), MATERIAL.cut);
    quad(mesh, ah, ab, bb, bh, unit(n[0], -.25, n[2]), MATERIAL.paint);
    quad(mesh, jb, bb, ab, ib, [0, -1, 0], MATERIAL.paint);
    quad(mesh, jt, jb, ib, it, unit(jt[2] - it[2], 0, it[0] - jt[0]), MATERIAL.paint);
    if (j === 0) {
      const normal = [-Math.cos(a), 0, Math.sin(a)];
      quad(mesh, it, ib, ab, at, normal, MATERIAL.paint);
      for (const p of [at, ab, ah]) vertex(mesh, p, normal, MATERIAL.cut);
    }
    if (j === contour.length - 2) {
      const normal = [Math.cos(b), 0, -Math.sin(b)];
      quad(mesh, bt, bb, jb, jt, normal, MATERIAL.paint);
      for (const p of [bt, bh, bb]) vertex(mesh, p, normal, MATERIAL.cut);
    }
  }
  const mid = (slot + 0.5) * step;
  return { data: new Float32Array(mesh), pivot: polar(mid, 1.90, bottom * 0.5) };
}
export function towerMesh(stage, pieces) {
  const stride = pieces.reduce((n, p) => n + p.data.length, 0);
  const data = new Float32Array(stride * stage.layers.length);
  let out = 0;
  for (const [i, layer] of stage.layers.entries()) {
    const c = Math.cos(layer.angle), s = Math.sin(layer.angle);
    for (const [j, piece] of pieces.entries()) {
      const v = piece.data, mat = (layer.mask >> j) & 1;
      for (let k = 0; k < v.length; k += 7) {
        data[out++] = v[k] * c + v[k + 2] * s; data[out++] = v[k + 1] - i * PITCH;
        data[out++] = v[k + 2] * c - v[k] * s;
        data[out++] = v[k + 3] * c + v[k + 5] * s; data[out++] = v[k + 4];
        data[out++] = v[k + 5] * c - v[k + 3] * s; data[out++] = v[k + 6] + mat;
      }
    }
  }
  return { data, perFloor: stride / 7 };
}
export function shaft(top, bottom) {
  const sections = Math.ceil((top - bottom) / 2);
  const levels = Array.from({ length: sections + 1 }, (_, i) => [top + (bottom - top) * i / sections, .69, MATERIAL.shaft]);
  return lathe(levels, 12);
}
export function pedestal() {
  return lathe([[0, 2.38, MATERIAL.landing], [-.16, 2.64, MATERIAL.band], [-.22, 2.63, MATERIAL.landing],
    [-.44, 2.48, MATERIAL.band], [-.49, 2.43, MATERIAL.landing], [-.67, 1.66, MATERIAL.landing]], 12, true);
}
function lathe(levels, sides, cap = false) {
  const mesh = [];
  for (let j = 0; j < sides; j++) {
    const a = j * TAU / sides, b = (j + 1) * TAU / sides;
    const mid = (a + b) / 2;
    for (let row = 0; row < levels.length - 1; row++) {
      const [[y, radius, mat], [low, lowRadius]] = [levels[row], levels[row + 1]];
      const normal = unit(Math.sin(mid), (lowRadius - radius) / (y - low), Math.cos(mid));
      quad(mesh, polar(a, radius, y), polar(a, lowRadius, low), polar(b, lowRadius, low), polar(b, radius, y), normal, mat);
    }
    if (cap) {
      const [y, radius] = levels[0], c = polar(a, radius - .11, y), d = polar(b, radius - .11, y);
      for (const p of [[0, y, 0], c, d]) vertex(mesh, p, [0, 1, 0], MATERIAL.landing);
      quad(mesh, c, polar(a, radius, y), polar(b, radius, y), d, [0, 1, 0], MATERIAL.band);
    }
  }
  return new Float32Array(mesh);
}
export function sphere() {
  const mesh = [], lat = 22, lon = 36;
  for (let j = 0; j < lat; j++) for (let i = 0; i < lon; i++) {
    for (const [u, v] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
      const h = v * Math.PI / lat, a = u * TAU / lon;
      const n = [Math.sin(h) * Math.sin(a), Math.cos(h), Math.sin(h) * Math.cos(a)];
      vertex(mesh, n.map(k => k * BALL_R), n, MATERIAL.ball);
    }
  }
  return new Float32Array(mesh);
}
export const TILT = 21 * Math.PI / 180;
export const Z_EYE = 11.5;
export const EYE_HEIGHT = 2.65;
export function camera(width, height, floors) {
  const f = Math.min(height, width * 16 / 9) * 0.5 / Math.tan(32.5 * Math.PI / 180);
  return { width, height, f, eye: EYE_HEIGHT - floors * PITCH };
}
export function project(cam, x, y, z) {
  const dy = y - cam.eye, dz = z - Z_EYE;
  const up = dy * Math.cos(TILT) - dz * Math.sin(TILT);
  const depth = -dy * Math.sin(TILT) - dz * Math.cos(TILT);
  const k = cam.f / Math.max(0.25, depth);
  return { x: cam.width / 2 + x * k, y: cam.height / 2 - up * k, k, depth };
}
