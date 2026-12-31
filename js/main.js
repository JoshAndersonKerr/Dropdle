// Entry point: the frame loop, camera and test handle.
import * as THREE from 'three';
import { TOTAL_LEVELS, dateKey, dayNumber, levelType, levelTypeFor } from './daily.js';
import { renderer, scene, camera, sun, PR, player, dropMarker } from './scene.js';
import { level, generateLevel, updateObstacles } from './level.js';
import { FLOOR_T, hitsFloor } from './floors.js';
import { state } from './state.js';
import { keys, look, stick, IS_TOUCH, input } from './input.js';
import { fmt } from './hud.js';
import { spawnAtCheckpoint, startLevel, fail, succeed } from './game.js';
import { step, hitsObstacle } from './physics.js';
import './menu.js';

const tmp = new THREE.Vector3();
const clock = new THREE.Clock();
const camPos = new THREE.Vector3();
let worldT = 0;

function tick() {
  const dt = Math.min(clock.getDelta(), 1 / 30);
  worldT += dt;
  if (level) updateObstacles(worldT);

  if (state.running && !state.finished) {
    if (state.dead) {
      state.deadTimer -= dt;
      if (state.deadTimer <= 0) {
        if (state.pendingNext) { state.pendingNext = false; startLevel(state.levelIdx + 1); }
        else spawnAtCheckpoint();
      }
    } else {
      // substeps for fast falls
      for (let i = 0; i < 3 && !state.dead; i++) step(dt / 3);
    }
    if (!state.practice) document.getElementById('timer').textContent = fmt(performance.now() - state.startTime);
  } else if (state.finished) {
    document.getElementById('timer').textContent = fmt(state.elapsed);
  }

  // Camera
  const p = player.position;
  const cp = Math.cos(look.pitch), sp = Math.sin(look.pitch);
  const desired = tmp.set(p.x + Math.sin(look.yaw) * cp * look.dist, p.y + 1 + sp * look.dist, p.z + Math.cos(look.yaw) * cp * look.dist);
  if (camPos.lengthSq() === 0) camPos.copy(desired);
  camPos.lerp(desired, 1 - Math.exp(-20 * dt));
  if (level) { // keep camera inside the wall so it never looks through it
    const w = level.wall, cx = camPos.x - w.x, cz = camPos.z - w.z, cd = Math.hypot(cx, cz), lim = w.r - 1;
    if (cd > lim) { camPos.x = w.x + cx / cd * lim; camPos.z = w.z + cz / cd * lim; }
  }
  camera.position.copy(camPos);
  camera.lookAt(p.x, p.y + 1, p.z);

  sun.position.set(p.x + 40, p.y + 80, p.z + 30);
  sun.target.position.set(p.x, p.y - 20, p.z);

  dropMarker.position.x = p.x; dropMarker.position.z = p.z;
  if (level) {
    const dT = Math.hypot(p.x - level.target.x, p.z - level.target.z);
    // floors already passed are hidden so they don't block the view of the ball
    for (const f of level.floors) f.mesh.visible = p.y > f.y;
    // the marker sits on the next surface below: green means a hole (floors) or the pad (ground)
    const next = level.floors.find(f => f.y < p.y);
    const safe = next ? !hitsFloor({ x: p.x, y: next.y, z: p.z }, [next]) : dT <= level.target.r + PR * 0.6;
    dropMarker.position.y = next ? next.y + FLOOR_T / 2 + 0.1 : 0.05;
    dropMarker.material.color.set(safe ? 0x3ddc84 : 0xff5a36);
    document.getElementById('alt').textContent = `Altitude ${Math.max(0, p.y - PR).toFixed(0)} m · Pad ${dT.toFixed(0)} m away`;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// Read-only handle for the automated tests in tests/ (not used by the game itself)
window.__dropdle = {
  state, keys, look, stick, player, PR, TOTAL_LEVELS, IS_TOUCH, dateKey, dayNumber, levelType, levelTypeFor,
  get level() { return level; },
  generateLevel, startLevel, step, input, hitsObstacle, hitsFloor, fail, succeed, fmt,
};
