import { TAU, PITCH, BALL_R, profiles } from './game.js';

export const MATERIAL = { paint: 0, dark: 1, rod: 2, ball: 3, white: 4, check: 5, fire: 6 };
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
  const { sides, inner, outer } = profiles[shape], step = TAU / sides;
  const stations = shape === 'petal' ? [0, 0.32, 0.68, 1] : [0, 1];
  const outerRadii = shape === 'petal' ? [outer, 2.68, 2.68, outer] : [outer, outer];
  const mesh = [], bottom = -0.493;
  for (let j = 0; j < stations.length - 1; j++) {
    const a = (slot + stations[j]) * step, b = (slot + stations[j + 1]) * step;
    const it = polar(a, inner, 0), jt = polar(b, inner, 0);
    const ot = polar(a, outerRadii[j], 0), pt = polar(b, outerRadii[j + 1], 0);
    const ib = [it[0], bottom, it[2]], jb = [jt[0], bottom, jt[2]];
    const ob = [ot[0], bottom, ot[2]], pb = [pt[0], bottom, pt[2]];
    quad(mesh, it, ot, pt, jt, [0, 1, 0], 0);
    quad(mesh, jb, pb, ob, ib, [0, -1, 0], 0);
    quad(mesh, ot, ob, pb, pt, unit(ot[2] - pt[2], 0, pt[0] - ot[0]), 0);
    quad(mesh, jt, jb, ib, it, unit(jt[2] - it[2], 0, it[0] - jt[0]), 0);
    if (j === 0) quad(mesh, it, ib, ob, ot, [-Math.cos(a), 0, Math.sin(a)], 0);
    if (j === stations.length - 2) quad(mesh, pt, pb, jb, jt, [Math.cos(b), 0, -Math.sin(b)], 0);
  }
  const mid = (slot + 0.5) * step;
  const r = shape === 'square' ? 1.81 : 1.89;
  return { data: new Float32Array(mesh), pivot: polar(mid, r, bottom * 0.5) };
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
        data[out++] = v[k + 5] * c - v[k + 3] * s; data[out++] = mat;
      }
    }
  }
  return { data, perFloor: stride / 7 };
}
export function cylinder(radius, top, bottom, finish = false) {
  const mesh = [], sides = 48, rows = finish ? 2 : Math.ceil((top - bottom) / 2);
  for (let j = 0; j < sides; j++) {
    const a = j * TAU / sides, b = (j + 1) * TAU / sides;
    const n1 = [Math.sin(a), 0, Math.cos(a)], n2 = [Math.sin(b), 0, Math.cos(b)];
    for (let row = 0; row < rows; row++) {
      const y = top + (bottom - top) * row / rows, low = y + (bottom - top) / rows;
      const atop = polar(a, radius, y), btop = polar(b, radius, y);
      const alow = polar(a, radius, low), blow = polar(b, radius, low);
      const mat = finish ? ((Math.floor(j / 2) + row) % 2 ? MATERIAL.check : MATERIAL.white) : MATERIAL.rod;
      for (const [p, n] of [[atop, n1], [alow, n1], [blow, n2], [atop, n1], [blow, n2], [btop, n2]]) vertex(mesh, p, n, mat);
    }
    if (finish) for (const p of [[0, top, 0], polar(a, radius, top), polar(b, radius, top)]) vertex(mesh, p, [0, 1, 0], MATERIAL.white);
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
export const TILT = 15.54 * Math.PI / 180;
export const Z_EYE = 10.54;
export const EYE_HEIGHT = 1.68;
export function camera(width, height, floors) {
  const f = Math.min(height, width * 16 / 9) * 0.5 / Math.tan(35 * Math.PI / 180);
  return { width, height, f, eye: EYE_HEIGHT - floors * PITCH };
}
export function project(cam, x, y, z) {
  const dy = y - cam.eye, dz = z - Z_EYE;
  const up = dy * Math.cos(TILT) - dz * Math.sin(TILT);
  const depth = -dy * Math.sin(TILT) - dz * Math.cos(TILT);
  const k = cam.f / Math.max(0.25, depth);
  return { x: cam.width / 2 + x * k, y: cam.height / 2 - up * k, k, depth };
}
