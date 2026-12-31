// On-screen text: level, resets, flash messages and the win screen.
import { TOTAL_LEVELS, dateKey, dayNumber } from './daily.js';
import { state } from './state.js';

export function flash(text, color) {
  const f = document.getElementById('flash');
  f.textContent = text; f.style.color = color; f.style.opacity = 1;
  clearTimeout(flash.t); flash.t = setTimeout(() => f.style.opacity = 0, 900);
}

export function fmt(ms) {
  const s = ms / 1000, m = Math.floor(s / 60);
  return `${m}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

export function updateHud() {
  document.getElementById('levelLabel').textContent = `Level ${state.levelIdx + 1} / ${TOTAL_LEVELS}${state.practice ? ' (practice)' : ''}`;
  document.getElementById('resets').textContent = state.resets;
  document.getElementById('levels').innerHTML = Array.from({ length: TOTAL_LEVELS }, (_, i) =>
    `<span class="${i < state.levelIdx ? 'done' : i === state.levelIdx ? 'cur' : ''}"></span>`).join('');
}

export function showWin() {
  document.getElementById('winScreen').classList.remove('hidden');
  document.getElementById('winTime').textContent = fmt(state.elapsed);
  document.getElementById('winResets').textContent = state.resets;
  document.getElementById('winDate').textContent = `Dropdle #${dayNumber} · ${dateKey}`;
}
