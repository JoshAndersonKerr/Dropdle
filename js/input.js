// Keyboard, mouse look and touch controls.
import * as THREE from 'three';
import { renderer } from './scene.js';
import { levelType } from './daily.js';
import { state } from './state.js';
import { fail } from './game.js';

export const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'KeyR' && state.running && !state.dead) fail('Reset'); if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });

// Mouse look (pointer lock, with click-drag fallback)
// steeper on floor days, so the ring on the next floor is in view
export const look = { yaw: 0, pitch: levelType === 'floors' ? 0.9 : 0.55, dist: 12, dragging: false };
const SENS = 0.0025;
renderer.domElement.addEventListener('click', () => { if (state.running && !IS_TOUCH) renderer.domElement.requestPointerLock?.(); });
renderer.domElement.addEventListener('mousedown', () => { if (!IS_TOUCH) look.dragging = true; });
addEventListener('mouseup', () => look.dragging = false);
addEventListener('mousemove', e => {
  if (document.pointerLockElement !== renderer.domElement && !look.dragging) return;
  look.yaw -= e.movementX * SENS;
  look.pitch = THREE.MathUtils.clamp(look.pitch + e.movementY * SENS, -0.35, 1.5);
});
addEventListener('wheel', e => { look.dist = THREE.MathUtils.clamp(look.dist + e.deltaY * 0.01, 5, 30); }, { passive: true });

// ---------- Touch controls ----------
// Fixed, steep camera + virtual joystick (analog) + jump/reset buttons.
export const IS_TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
export const stick = { x: 0, z: 0, id: null, ox: 0, oy: 0 };
if (IS_TOUCH) {
  document.body.classList.add('touch');
  Object.assign(look, { yaw: 0, pitch: 1.15, dist: 16 });
  const zone = document.getElementById('stickZone'), base = document.getElementById('stickBase'), knob = document.getElementById('stickKnob');
  const RADIUS = 55, DEAD = 0.12;
  const moveStick = t => {
    let dx = t.clientX - stick.ox, dy = t.clientY - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const m = Math.min(d, RADIUS) / RADIUS;
    // dead zone, then rescale so small drags give fine control
    const k = m < DEAD ? 0 : (m - DEAD) / (1 - DEAD) / (m || 1);
    stick.x = dx / RADIUS * k; stick.z = dy / RADIUS * k;
  };
  const endStick = () => { stick.id = null; stick.x = stick.z = 0; base.classList.add('hidden'); knob.style.transform = ''; };
  zone.addEventListener('touchstart', e => {
    e.preventDefault();
    if (stick.id !== null) return;
    const t = e.changedTouches[0];
    stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY;
    base.style.left = t.clientX + 'px'; base.style.top = t.clientY + 'px';
    base.classList.remove('hidden');
    moveStick(t);
  }, { passive: false });
  zone.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === stick.id) moveStick(t);
  }, { passive: false });
  const onEnd = e => { for (const t of e.changedTouches) if (t.identifier === stick.id) endStick(); };
  zone.addEventListener('touchend', onEnd); zone.addEventListener('touchcancel', onEnd);

  const jump = document.getElementById('jumpBtn');
  const setJump = on => e => { e.preventDefault(); keys.Space = on; jump.classList.toggle('on', on); };
  jump.addEventListener('touchstart', setJump(true), { passive: false });
  jump.addEventListener('touchend', setJump(false)); jump.addEventListener('touchcancel', setJump(false));
  document.getElementById('resetBtn').addEventListener('touchstart', e => {
    e.preventDefault(); if (state.running && !state.dead) fail('Reset');
  }, { passive: false });
  const how = document.createElement('p');
  how.innerHTML = '<b>Drag</b> on the left to steer · <b>JUMP</b> to leave the platform · <b>↺</b> to reset';
  document.getElementById('startBtn').before(how);
}

export function input() {
  let x = 0, z = 0;
  if (keys.KeyW || keys.ArrowUp) z -= 1;
  if (keys.KeyS || keys.ArrowDown) z += 1;
  if (keys.KeyA || keys.ArrowLeft) x -= 1;
  if (keys.KeyD || keys.ArrowRight) x += 1;
  const l = Math.hypot(x, z) || 1;
  x /= l; z /= l;
  if (stick.x || stick.z) { x = stick.x; z = stick.z; } // analog joystick, magnitude 0..1
  // rotate input by camera yaw so W always moves where the camera faces
  const c = Math.cos(look.yaw), s = Math.sin(look.yaw);
  return [x * c + z * s, -x * s + z * c];
}
