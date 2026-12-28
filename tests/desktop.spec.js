import { test, expect } from '@playwright/test';
import { openGame, simulate, storeKey, FIXED_DATE } from './helpers.js';

// Puts the ball just above the ground at (dx, dz) from the pad, with obstacles removed.
const dropNearPad = (dx, dz) => `
  g.level.obstacles = [];
  const t = g.level.target;
  g.player.position.set(t.x + ${dx}, g.PR + 2, t.z + ${dz});
  g.state.vel.set(0, 0, 0); g.state.grounded = false;`;

test.describe('page load', () => {
  test('shows the start screen, date and HUD', async ({ page }) => {
    await openGame(page);
    await expect(page.locator('#startScreen')).toBeVisible();
    await expect(page.locator('#startBtn')).toHaveText('Play');
    await expect(page.locator('#dateLabel')).toHaveText(/Dropdle #\d+ · 2026-03-15/);
    await expect(page.locator('#levelLabel')).toHaveText('Level 1 / 5');
    await expect(page.locator('#levels span')).toHaveCount(5);
    await expect(page.locator('#levels span.cur')).toHaveCount(1);
    await expect(page.locator('#help')).toBeVisible();
    await expect(page.locator('#touch')).toBeHidden();
    expect(await page.evaluate(() => window.__dropdle.IS_TOUCH)).toBe(false);
  });

  test('has no console errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => m.type() === 'error' && errors.push(m.text()));
    await openGame(page);
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  test('Play starts the run and the timer', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await expect(page.locator('#startScreen')).toBeHidden();
    expect(await page.evaluate(() => window.__dropdle.state.running)).toBe(true);
    await expect(page.locator('#timer')).not.toHaveText('0:00.0', { timeout: 3000 });
    await expect(page.locator('#alt')).toHaveText(/Altitude \d+ m · Pad \d+ m away/);
  });
});

test.describe('daily levels', () => {
  test('are the same for the same date', async ({ page }) => {
    await openGame(page);
    const [a, b] = await page.evaluate(() => {
      const g = window.__dropdle, sig = l => JSON.stringify([l.H, l.target, l.wall, l.obstacles.map(o => [o.type, o.size, o.base])]);
      return [sig(g.generateLevel(2)), sig(g.generateLevel(2))];
    });
    expect(a).toBe(b);
  });

  test('differ between dates', async ({ browser }) => {
    const pad = async date => {
      const page = await browser.newPage();
      await openGame(page, { date });
      const t = await page.evaluate(() => window.__dropdle.level.target);
      await page.close();
      return t;
    };
    expect(await pad(new Date('2026-03-15T12:00:00'))).not.toEqual(await pad(new Date('2026-03-16T12:00:00')));
  });

  test('get harder each level and keep obstacles inside the wall and out of the safe zones', async ({ page }) => {
    await openGame(page);
    const levels = await page.evaluate(() => {
      const g = window.__dropdle;
      return Array.from({ length: g.TOTAL_LEVELS }, (_, i) => {
        const l = g.generateLevel(i), t = l.target;
        return {
          H: l.H, r: t.r, n: l.obstacles.length,
          outsideWall: l.obstacles.filter(o => Math.hypot(o.base.x - l.wall.x, o.base.z - l.wall.z) > l.wall.r - 3 + 1e-6).length,
          overPad: l.obstacles.filter(o => o.base.y < 12 && Math.hypot(o.base.x - t.x, o.base.z - t.z) < 12).length,
          underPlatform: l.obstacles.filter(o => o.base.y > l.H - 20 && Math.hypot(o.base.x, o.base.z) < 10.5).length,
          padInsideWall: Math.hypot(t.x - l.wall.x, t.z - l.wall.z) + t.r < l.wall.r,
        };
      });
    });
    for (let i = 0; i < levels.length; i++) {
      const l = levels[i];
      expect(l.outsideWall, `level ${i + 1}`).toBe(0);
      expect(l.overPad, `level ${i + 1}`).toBe(0);
      expect(l.underPlatform, `level ${i + 1}`).toBe(0);
      expect(l.padInsideWall, `level ${i + 1}`).toBe(true);
      expect(l.r).toBeGreaterThan(2);
      if (i > 0) {
        expect(l.H).toBeGreaterThan(levels[i - 1].H);
        expect(l.r).toBeLessThan(levels[i - 1].r);
      }
    }
  });
});

test.describe('physics', () => {
  test('ball rests on the platform at spawn', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { frames: 120 });
    const H = await page.evaluate(() => window.__dropdle.level.H + window.__dropdle.PR);
    expect(r.dead).toBe(false);
    expect(r.grounded).toBe(true);
    expect(r.y).toBeCloseTo(H, 5);
  });

  test('Space jumps off the platform', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { frames: 1, setup: 'g.keys.Space = true;' });
    expect(r.vy).toBeGreaterThan(0);
    expect(r.grounded).toBe(false);
  });

  test('walking off the edge starts a fall', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { frames: 90, setup: 'g.level.obstacles = []; g.keys.KeyD = true;' });
    const H = await page.evaluate(() => window.__dropdle.level.H);
    expect(r.grounded).toBe(false);
    expect(r.y).toBeLessThan(H);
  });

  test('fall speed is capped at terminal velocity', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { frames: 240, setup: 'g.level.obstacles = []; g.player.position.set(10, g.level.H - 5, 0); g.state.grounded = false;' });
    expect(r.dead).toBe(false);
    expect(r.vy).toBeCloseTo(-38, 5);
  });

  test('the containing wall keeps the ball inside without a reset', async ({ page }) => {
    await openGame(page);
    await simulate(page, { frames: 5, setup: `g.level.obstacles = []; const w = g.level.wall;
      g.player.position.set(w.x + w.r + 20, 200, w.z); g.state.grounded = false;` });
    const d = await page.evaluate(() => {
      const g = window.__dropdle, w = g.level.wall, p = g.player.position;
      return { dist: Math.hypot(p.x - w.x, p.z - w.z), max: w.r - g.PR, resets: g.state.resets };
    });
    expect(d.dist).toBeLessThanOrEqual(d.max + 1e-6);
    expect(d.resets).toBe(0);
  });

  test('hitting the tower resets', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { frames: 2, setup: 'g.level.obstacles = []; g.player.position.set(0, g.level.H - 20, 0); g.state.grounded = false;' });
    expect(r.dead).toBe(true);
    expect(r.resets).toBe(1);
    await expect(page.locator('#flash')).toHaveText(/Hit the tower/);
  });

  test('hitting an obstacle resets', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { frames: 1, setup: `const o = g.level.obstacles[0];
      g.level.obstacles = [o]; g.player.position.copy(o.mesh.position); g.state.grounded = false; g.state.vel.set(0,0,0);` });
    expect(r.dead).toBe(true);
    expect(r.resets).toBe(1);
    await expect(page.locator('#flash')).toHaveText(/Crashed/);
  });

  test('every obstacle collides at its centre and not far away', async ({ page }) => {
    await openGame(page);
    const res = await page.evaluate(() => {
      const g = window.__dropdle, p = { x: 0, y: 0, z: 0 };
      let missedCentre = 0;
      for (const o of g.level.obstacles) {
        const keep = g.level.obstacles; g.level.obstacles = [o];
        if (!g.hitsObstacle(o.mesh.position.clone())) missedCentre++;
        g.level.obstacles = keep;
      }
      const far = g.player.position.clone().set(0, -500, 0);
      return { missedCentre, farHit: g.hitsObstacle(far), total: g.level.obstacles.length, _: p };
    });
    expect(res.total).toBeGreaterThan(0);
    expect(res.missedCentre).toBe(0);
    expect(res.farHit).toBe(false);
  });

  test('landing on the pad clears the level and saves a checkpoint', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { setup: dropNearPad(0, 0) });
    expect(r.dead).toBe(true);
    expect(r.pendingNext).toBe(true);
    expect(r.resets).toBe(0);
    await expect(page.locator('#flash')).toHaveText(/Level 1 cleared/);
    expect(await page.evaluate(() => window.__dropdle.state.checkpoint)).toBe(1);
  });

  test('landing on the very edge of the pad still counts', async ({ page }) => {
    await openGame(page);
    const r = await simulate(page, { setup: dropNearPad('t.r + g.PR * 0.5', 0) });
    expect(r.pendingNext).toBe(true);
    expect(r.resets).toBe(0);
  });

  test('missing the pad resets instead of falling through the ground', async ({ page }) => {
    await openGame(page);
    // aim 10m from the pad, towards the wall centre so it stays inside the wall
    const r = await simulate(page, { frames: 2000, setup: `${dropNearPad(0, 0)}
      const w = g.level.wall, dx = w.x - t.x, dz = w.z - t.z, d = Math.hypot(dx, dz);
      g.player.position.x += dx / d * (t.r + 10); g.player.position.z += dz / d * (t.r + 10);` });
    expect(r.dead).toBe(true);
    expect(r.pendingNext).toBe(false);
    expect(r.resets).toBe(1);
    expect(r.visible).toBe(false);
    expect(r.y).toBeGreaterThan(0);
    await expect(page.locator('#flash')).toHaveText(/Missed the pad/);
  });

  test('a failed ball respawns on the platform', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await page.evaluate(() => window.__dropdle.fail('Reset'));
    await page.waitForFunction(() => !window.__dropdle.state.dead, null, { timeout: 3000 });
    const s = await page.evaluate(() => {
      const g = window.__dropdle;
      return { y: g.player.position.y, top: g.level.H + g.PR, visible: g.player.visible, grounded: g.state.grounded };
    });
    expect(s.visible).toBe(true);
    expect(s.grounded).toBe(true);
    expect(s.y).toBeCloseTo(s.top, 1);
  });

  test('failing again while already resetting only counts once', async ({ page }) => {
    await openGame(page);
    const n = await page.evaluate(() => { const g = window.__dropdle; g.fail('a'); g.fail('b'); return g.state.resets; });
    expect(n).toBe(1);
  });
});

test.describe('controls', () => {
  test('movement is relative to the camera', async ({ page }) => {
    await openGame(page);
    const r = await page.evaluate(() => {
      const g = window.__dropdle, out = {};
      g.keys.KeyW = true;
      g.look.yaw = 0; out.forward0 = g.input();
      g.look.yaw = Math.PI / 2; out.forward90 = g.input();
      g.keys.KeyW = false; g.keys.KeyD = true; g.keys.KeyS = false;
      g.look.yaw = 0; out.right0 = g.input();
      g.keys.KeyD = false; g.keys.ArrowUp = true; g.keys.ArrowLeft = true; out.diag = g.input();
      g.keys.ArrowUp = g.keys.ArrowLeft = false; out.none = g.input();
      return out;
    });
    const close = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));
    close(r.forward0, [0, -1]);
    close(r.forward90, [-1, 0]);
    close(r.right0, [1, 0]);
    expect(Math.hypot(...r.diag)).toBeCloseTo(1, 5); // diagonals are not faster
    close(r.none, [0, 0]);
  });

  test('R key resets to checkpoint during a run', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await page.keyboard.press('KeyR');
    await expect(page.locator('#resets')).toHaveText('1');
    await expect(page.locator('#flash')).toHaveText(/Reset/);
  });

  test('R key does nothing before the run starts', async ({ page }) => {
    await openGame(page);
    await page.keyboard.press('KeyR');
    await expect(page.locator('#resets')).toHaveText('0');
  });

  test('mouse wheel zooms within limits', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await page.mouse.move(400, 300);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 500);
    expect(await page.evaluate(() => window.__dropdle.look.dist)).toBe(30);
    for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -500);
    expect(await page.evaluate(() => window.__dropdle.look.dist)).toBe(5);
  });

  test('dragging the mouse turns the camera', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    const before = await page.evaluate(() => window.__dropdle.look.yaw);
    await page.mouse.move(400, 300);
    await page.mouse.down();
    await page.mouse.move(600, 300, { steps: 5 });
    await page.mouse.up();
    expect(await page.evaluate(() => window.__dropdle.look.yaw)).not.toBe(before);
  });
});

test.describe('progress, scoring and saving', () => {
  test('clearing a level advances to the next one', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await page.evaluate(() => window.__dropdle.succeed());
    await expect(page.locator('#levelLabel')).toHaveText('Level 2 / 5', { timeout: 3000 });
    await expect(page.locator('#levels span.done')).toHaveCount(1);
  });

  test('resets and checkpoint are saved and offered on reload', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await page.evaluate(() => { const g = window.__dropdle; g.fail('x'); g.succeed(); });
    await page.waitForTimeout(100);
    const saved = JSON.parse(await page.evaluate(k => localStorage.getItem(k), storeKey(FIXED_DATE)));
    expect(saved).toMatchObject({ checkpoint: 1, resets: 1, finished: false });
    await page.reload();
    await page.waitForFunction(() => window.__dropdle?.level);
    await expect(page.locator('#startBtn')).toHaveText('Continue (Level 2)');
    await expect(page.locator('#resets')).toHaveText('1');
    await expect(page.locator('#levelLabel')).toHaveText('Level 2 / 5');
  });

  test('saved elapsed time carries over when continuing', async ({ page }) => {
    const key = storeKey(FIXED_DATE);
    await openGame(page, { storage: { [key]: JSON.stringify({ checkpoint: 2, resets: 3, elapsed: 65000, finished: false }) } });
    await page.click('#startBtn');
    await expect(page.locator('#timer')).toHaveText(/^1:0\d\.\d$/);
  });

  test('clearing the last level shows the win screen with time and resets', async ({ page }) => {
    await openGame(page);
    await page.click('#startBtn');
    await page.evaluate(() => { const g = window.__dropdle; g.fail('x'); g.state.dead = false; g.startLevel(4); g.succeed(); });
    await expect(page.locator('#winScreen')).toBeVisible();
    await expect(page.locator('#winResets')).toHaveText('1');
    await expect(page.locator('#winTime')).toHaveText(/^\d+:\d\d\.\d$/);
    const saved = JSON.parse(await page.evaluate(k => localStorage.getItem(k), storeKey(FIXED_DATE)));
    expect(saved.finished).toBe(true);
  });

  test('a finished day shows the win screen on reload', async ({ page }) => {
    await openGame(page, { storage: { [storeKey(FIXED_DATE)]: JSON.stringify({ checkpoint: 4, resets: 2, elapsed: 125300, finished: true }) } });
    await expect(page.locator('#startScreen')).toBeHidden();
    await expect(page.locator('#winScreen')).toBeVisible();
    await expect(page.locator('#winTime')).toHaveText('2:05.3');
    await expect(page.locator('#winResets')).toHaveText('2');
  });

  test('Copy result puts the score on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openGame(page, { storage: { [storeKey(FIXED_DATE)]: JSON.stringify({ checkpoint: 4, resets: 2, elapsed: 125300, finished: true }) } });
    await page.click('#shareBtn');
    await expect(page.locator('#shareBtn')).toHaveText('Copied!');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toMatch(/^Dropdle #\d+ 🪂\r?\n⏱ 2:05\.3\r?\n🔁 2 resets$/); // Windows clipboard uses \r\n
  });

  test('practice mode does not count resets or overwrite the saved score', async ({ page }) => {
    const key = storeKey(FIXED_DATE);
    const score = JSON.stringify({ checkpoint: 4, resets: 2, elapsed: 125300, finished: true });
    await openGame(page, { storage: { [key]: score } });
    await page.click('#replayBtn');
    await expect(page.locator('#winScreen')).toBeHidden();
    await expect(page.locator('#levelLabel')).toHaveText('Level 1 / 5 (practice)');
    await page.keyboard.press('KeyR');
    await page.evaluate(() => window.__dropdle.succeed());
    await page.waitForTimeout(2500);
    await expect(page.locator('#resets')).toHaveText('2');
    expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe(score);
  });

  test('time is formatted as m:ss.s', async ({ page }) => {
    await openGame(page);
    const r = await page.evaluate(() => [0, 5400, 65400, 600000].map(window.__dropdle.fmt));
    expect(r).toEqual(['0:00.0', '0:05.4', '1:05.4', '10:00.0']);
  });
});
