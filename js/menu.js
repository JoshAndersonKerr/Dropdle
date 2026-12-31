// Start and win screen buttons, and loading saved progress. Runs on import.
import { TOTAL_LEVELS, STORE_KEY, dateKey, dayNumber } from './daily.js';
import { state } from './state.js';
import { fmt, showWin } from './hud.js';
import { startLevel } from './game.js';

document.getElementById('shareBtn').onclick = () => {
  const txt = `Dropdle #${dayNumber} 🪂\n⏱ ${fmt(state.elapsed)}\n🔁 ${state.resets} resets`;
  navigator.clipboard?.writeText(txt);
  document.getElementById('shareBtn').textContent = 'Copied!';
};
document.getElementById('replayBtn').onclick = () => {
  document.getElementById('winScreen').classList.add('hidden');
  state.practice = true; state.finished = false; state.running = true;
  startLevel(0);
};

// Load saved progress for today
const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
document.getElementById('dateLabel').textContent = `Dropdle #${dayNumber} · ${dateKey}`;
if (saved) {
  state.resets = saved.resets; state.checkpoint = saved.checkpoint;
  if (saved.finished) {
    state.finished = true; state.elapsed = saved.elapsed;
    document.getElementById('startScreen').classList.add('hidden');
    startLevel(TOTAL_LEVELS - 1);
    showWin();
  } else {
    document.getElementById('startBtn').textContent = `Continue (Level ${saved.checkpoint + 1})`;
  }
}
if (!state.finished) startLevel(state.checkpoint || 0);

document.getElementById('startBtn').onclick = () => {
  document.getElementById('startScreen').classList.add('hidden');
  state.running = true;
  state.startTime = performance.now() - (saved && !saved.finished ? saved.elapsed : 0);
};
