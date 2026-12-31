// Game flow: starting levels, failing, clearing, finishing and saving progress.
import { TOTAL_LEVELS, STORE_KEY } from './daily.js';
import { PR, player } from './scene.js';
import { level, buildLevel } from './level.js';
import { state } from './state.js';
import { flash, updateHud, showWin } from './hud.js';

export function spawnAtCheckpoint() {
  player.position.set(0, level.H + PR, 2.5);
  state.vel.set(0, 0, 0);
  state.grounded = true; state.dead = false;
  player.visible = true;
}

export function startLevel(idx) {
  state.levelIdx = idx;
  buildLevel(idx);
  spawnAtCheckpoint();
  updateHud();
}

export function fail(msg) {
  if (state.dead) return;
  if (!state.practice) state.resets++;
  state.dead = true; state.deadTimer = 0.9;
  player.visible = false;
  flash(msg + ' — back to checkpoint', '#ff6b6b');
  updateHud(); save();
}

export function succeed() {
  state.dead = true; state.deadTimer = 1.0;
  if (state.levelIdx + 1 >= TOTAL_LEVELS) { finish(); return; }
  flash(`Level ${state.levelIdx + 1} cleared! Checkpoint saved`, '#3ddc84');
  state.pendingNext = true;
  if (!state.practice) { state.checkpoint = state.levelIdx + 1; save(); }
}

function finish() {
  state.running = false; state.finished = true;
  if (!state.practice) { state.elapsed = performance.now() - state.startTime; save(); }
  showWin();
}

function save() {
  if (state.practice) return;
  const elapsed = state.finished ? state.elapsed : (state.startTime ? performance.now() - state.startTime : 0);
  localStorage.setItem(STORE_KEY, JSON.stringify({ checkpoint: state.checkpoint || 0, resets: state.resets, elapsed, finished: state.finished }));
}
setInterval(() => { if (state.running) save(); }, 2000);
