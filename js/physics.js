// Player movement and collisions.
import * as THREE from 'three';
import { PR, player } from './scene.js';
import { level } from './level.js';
import { hitsFloor } from './floors.js';
import { state } from './state.js';
import { keys, input } from './input.js';
import { fail, succeed } from './game.js';

const GRAV = 30, TERMINAL = 38, WALK = 7, AIR_ACC = 22, AIR_MAX = 13;
const tmp = new THREE.Vector3(), inv = new THREE.Quaternion();

export function hitsObstacle(p) {
  for (const o of level.obstacles) {
    const m = o.mesh;
    if (Math.abs(p.y - m.position.y) > 12) continue;
    tmp.copy(p).sub(m.position);
    inv.copy(m.quaternion).invert(); tmp.applyQuaternion(inv);
    const cx = THREE.MathUtils.clamp(tmp.x, -o.half.x, o.half.x);
    const cy = THREE.MathUtils.clamp(tmp.y, -o.half.y, o.half.y);
    const cz = THREE.MathUtils.clamp(tmp.z, -o.half.z, o.half.z);
    if ((tmp.x - cx) ** 2 + (tmp.y - cy) ** 2 + (tmp.z - cz) ** 2 >= PR * PR) continue;
    // boulders are lumpy ellipsoids (radius 0.85–1.0 of the box half-size), not boxes
    if (o.boulder) {
      const k = 0.9, a = tmp.x / (o.half.x * k + PR), b = tmp.y / (o.half.y * k + PR), c = tmp.z / (o.half.z * k + PR);
      if (a * a + b * b + c * c > 1) continue;
    }
    // round and diamond formations leave their box corners empty
    const u = Math.abs(tmp.x) / (o.half.x + PR), w = Math.abs(tmp.z) / (o.half.z + PR);
    if (o.shape === 'circle' && u * u + w * w > 1) continue;
    if (o.shape === 'rhombus' && u + w > 1) continue;
    return true;
  }
  return false;
}

export function step(dt) {
  const [ix, iz] = input();
  const v = state.vel, p = player.position;
  if (state.grounded) {
    v.x = ix * WALK; v.z = iz * WALK;
    if (keys.Space) { v.y = 9; state.grounded = false; }
  } else {
    v.x += ix * AIR_ACC * dt; v.z += iz * AIR_ACC * dt;
    if (!ix) v.x *= 1 - 1.5 * dt;
    if (!iz) v.z *= 1 - 1.5 * dt;
    const h = Math.hypot(v.x, v.z);
    if (h > AIR_MAX) { v.x *= AIR_MAX / h; v.z *= AIR_MAX / h; }
    v.y = Math.max(v.y - GRAV * dt, -TERMINAL);
  }
  p.addScaledVector(v, dt);

  // Containing wall: clamp inside and cancel only the outward velocity (slide, no bounce)
  const w = level.wall, wx = p.x - w.x, wz = p.z - w.z, wd = Math.hypot(wx, wz), lim = w.r - PR;
  if (wd > lim) {
    const nx = wx / wd, nz = wz / wd;
    p.x = w.x + nx * lim; p.z = w.z + nz * lim;
    const out = v.x * nx + v.z * nz;
    if (out > 0) { v.x -= out * nx; v.z -= out * nz; }
  }

  // Platform
  const onPlat = Math.abs(p.x) < 4 && Math.abs(p.z) < 4;
  if (onPlat && p.y <= level.H + PR && p.y > level.H - 1 && v.y <= 0) {
    p.y = level.H + PR; v.y = 0; state.grounded = true;
  } else if (state.grounded && !onPlat) {
    state.grounded = false;
  }
  // Tower side
  if (p.y < level.H - 1 && Math.hypot(p.x, p.z) < 2.6 + PR) return fail('Hit the tower');

  if (hitsObstacle(p) || hitsFloor(p, level.floors)) return fail('Crashed');

  if (p.y <= PR + 0.3) {
    const d = Math.hypot(p.x - level.target.x, p.z - level.target.z);
    // forgiving: counts once most of the ball is over the pad
    if (d <= level.target.r + PR * 0.6) succeed();
    else fail('Missed the pad');
  }
}
