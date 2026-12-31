// Shared helpers. The page exposes window.__dropdle (see the end of js/main.js).
export const FIXED_DATE = new Date('2026-03-15T12:00:00');

/** Open the game on a fixed date and level type ('movers' or 'floors'), with no saved progress unless `storage` is given. */
export async function openGame(page, { date = FIXED_DATE, storage = null, type = 'movers' } = {}) {
  await page.clock.setFixedTime(date);
  await page.addInitScript(([s]) => {
    if (sessionStorage.getItem('__seeded')) return; // only seed once, so reload() keeps saved progress
    sessionStorage.setItem('__seeded', '1');
    localStorage.clear();
    if (s) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, [storage]);
  await page.goto(`/?type=${type}`);
  await page.waitForFunction(() => window.__dropdle?.level);
}

export const storeKey = d => `dropdle-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Run the physics by hand (game must not be running, so the frame loop doesn't also step). */
export async function simulate(page, { frames = 600, dt = 1 / 60, setup = '' } = {}) {
  return page.evaluate(([frames, dt, setup]) => {
    const g = window.__dropdle;
    new Function('g', setup)(g);
    let n = 0;
    for (; n < frames && !g.state.dead; n++) g.step(dt);
    const p = g.player.position;
    return { frames: n, dead: g.state.dead, x: p.x, y: p.y, z: p.z, vy: g.state.vel.y, grounded: g.state.grounded,
      resets: g.state.resets, pendingNext: !!g.state.pendingNext, visible: g.player.visible };
  }, [frames, dt, setup]);
}
