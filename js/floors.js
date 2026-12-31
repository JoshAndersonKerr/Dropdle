// Floor levels: full-width floors with randomly shaped holes to fall through.
import * as THREE from 'three';
import { PR } from './scene.js';

export const FLOOR_T = 0.6;           // floor thickness
const FLOOR_SPACING = 60;             // roughly one floor per this many metres of tower
const HOLE_MIN = 3, HOLE_MAX = 5;     // hole size, as a multiple of the ball's size
const BALL_FIT = 0.65;                // how much of the ball's width must be over a hole to pass (1 = all of it)
const MAX_STEP = 4;                   // furthest sideways move between floors on the guaranteed route (more only if the pad is too far)
const TOWER_CLEAR = 6.5;              // keep hole centres this far from the tower's axis

const polar = (n, radius) => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2, r = radius(a, i);
  return [Math.cos(a) * r, Math.sin(a) * r];
});

function distToEdges(pts, x, z) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[j], dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

function insidePolygon(pts, x, z) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

// Outlines that fit exactly in a circle of radius 1. The narrowest reach 0.62 of the way
// out from the centre, so keep HOLE_MIN / HOLE_MAX at or below 0.62.
const SHAPES = [
  () => polar(28, () => 1),                               // circle
  () => polar(4, () => 1),                                // square
  () => polar(5, () => 1),                                // pentagon
  () => polar(6, () => 1),                                // hexagon
  () => polar(10, (a, i) => i % 2 ? 0.62 : 1),            // star
  () => [[.78, .625], [-.78, .625], [-.78, -.625], [.78, -.625]], // rectangle
  () => { // plus sign
    const w = 0.45, l = 0.89;
    return [[l, w], [w, w], [w, l], [-w, l], [-w, w], [-l, w], [-l, -w], [-w, -w], [-w, -l], [w, -l], [w, -w], [l, -w]];
  },
  rng => { // blob
    const p = rng() * 6.28, q = rng() * 6.28;
    const pts = polar(28, a => 1 + 0.11 * Math.sin(2 * a + p) + 0.09 * Math.sin(3 * a + q));
    const max = Math.max(...pts.map(v => Math.hypot(...v)));
    return pts.map(v => [v[0] / max, v[1] / max]);
  },
];

// The narrowest opening is at least HOLE_MIN balls wide and the widest at most HOLE_MAX.
function makeHole(rng, x, z) {
  const unit = SHAPES[Math.floor(rng() * SHAPES.length)](rng);
  const min = HOLE_MIN * PR / distToEdges(unit, 0, 0), max = HOLE_MAX * PR;
  const r = min + rng() * (max - min), a = rng() * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
  return { x, z, pts: unit.map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]) };
}

/**
 * Floors from top to bottom. holes[0] of each floor is on a route that can always be
 * steered, starting beside the platform and ending directly above the pad.
 */
export function generateFloors(rng, idx, { H, target, wall }) {
  const R = (a, b) => a + rng() * (b - a);
  const n = Math.round(H / FLOOR_SPACING), gap = H / (n + 1);
  const dist = Math.hypot(target.x, target.z), ux = target.x / dist, uz = target.z / dist;
  const inWall = (x, z) => Math.hypot(x - wall.x, z - wall.z) < wall.r - 4;
  const floors = [];
  let x = ux * 10, z = uz * 10;
  for (let k = 0; k < n; k++) {
    if (k > 0) {
      // wander, but stay on the pad's side of the tower and close enough to still reach the pad
      const left = n - 1 - k, dx = target.x - x, dz = target.z - z, d = Math.hypot(dx, dz);
      let nx = x + dx / (left + 1), nz = z + dz / (left + 1);
      for (let tries = 0; left && tries < 40; tries++) {
        const a = R(0, Math.PI * 2), s = R(2, MAX_STEP), cx = x + Math.cos(a) * s, cz = z + Math.sin(a) * s;
        if (cx * ux + cz * uz < TOWER_CLEAR || !inWall(cx, cz)) continue;
        if (Math.hypot(target.x - cx, target.z - cz) > left * (MAX_STEP - 0.5)) continue;
        nx = cx; nz = cz; break;
      }
      x = nx; z = nz;
    }
    const holes = [makeHole(rng, x, z)];
    const count = Math.floor(R(24, 45)) - idx * 3;
    for (let tries = 0; holes.length < count && tries < 400; tries++) {
      const a = R(0, Math.PI * 2), s = Math.sqrt(rng()) * wall.r;
      const hx = wall.x + Math.cos(a) * s, hz = wall.z + Math.sin(a) * s;
      if (!inWall(hx, hz) || Math.hypot(hx, hz) < TOWER_CLEAR) continue;
      if (holes.some(h => Math.hypot(h.x - hx, h.z - hz) < 2 * HOLE_MAX * PR + 1)) continue;
      holes.push(makeHole(rng, hx, hz));
    }
    floors.push({ y: H - gap * (k + 1), holes });
  }
  return floors;
}

const FLOOR_MATS = [0x4a6fa5, 0xb5654a, 0x6a4c93].map(color => new THREE.MeshLambertMaterial({ color }));
const RIM_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });

export function buildFloor(floor, i, wall) {
  // drawn in the x/y plane, then laid flat (shape y = -z)
  const path = pts => pts.map(([x, z]) => new THREE.Vector2(x, -z));
  const disc = new THREE.Shape().absarc(wall.x, -wall.z, wall.r, 0, Math.PI * 2);
  disc.holes = floor.holes.map(h => new THREE.Path(path(h.pts)));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(disc, { depth: FLOOR_T, bevelEnabled: false, curveSegments: 64 }), FLOOR_MATS[i % FLOOR_MATS.length]);
  mesh.geometry.rotateX(-Math.PI / 2);
  mesh.position.y = floor.y - FLOOR_T / 2;
  mesh.receiveShadow = true;
  // bright outline around each hole
  const rims = floor.holes.map(h => {
    const s = new THREE.Shape(path(h.pts.map(([x, z]) => [h.x + (x - h.x) * 1.18, h.z + (z - h.z) * 1.18])));
    s.holes = [new THREE.Path(path(h.pts))];
    return s;
  });
  const rim = new THREE.Mesh(new THREE.ShapeGeometry(rims), RIM_MAT);
  rim.geometry.rotateX(-Math.PI / 2);
  rim.position.y = FLOOR_T + 0.05;
  mesh.add(rim);
  floor.mesh = mesh;
  return mesh;
}

export function hitsFloor(p, floors) {
  for (const f of floors) {
    const dy = Math.max(0, Math.abs(p.y - f.y) - FLOOR_T / 2);
    if (dy >= PR) continue;
    const hole = f.holes.find(h => Math.hypot(p.x - h.x, p.z - h.z) <= HOLE_MAX * PR && insidePolygon(h.pts, p.x, p.z));
    const d = hole ? distToEdges(hole.pts, p.x, p.z) : 0;
    if (hole && d >= PR * (2 * BALL_FIT - 1)) continue; // enough of the ball is over the hole
    if (d * d + dy * dy < PR * PR) return true;
  }
  return false;
}
