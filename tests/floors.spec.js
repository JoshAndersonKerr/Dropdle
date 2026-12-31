import { test, expect } from '@playwright/test';
import { openGame, simulate } from './helpers.js';

const open = (page, opts = {}) => openGame(page, { ...opts, type: 'floors' });

test('days are split between the two level types', async ({ page }) => {
  await openGame(page);
  const floors = await page.evaluate(() => {
    let n = 0;
    for (let i = 0; i < 365; i++) n += window.__dropdle.levelTypeFor(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)) === 'floors';
    return n;
  });
  expect(floors).toBeGreaterThan(140);
  expect(floors).toBeLessThan(225);
});

test('floor levels keep the tower, pad and wall, and are the same each time', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = window.__dropdle, base = l => JSON.stringify([l.H, l.target, l.wall]);
    return [0, 1, 2, 3, 4].map(i => {
      const f = g.generateLevel(i, 'floors'), m = g.generateLevel(i, 'movers');
      return { same: base(f) === base(m), repeat: JSON.stringify(f) === JSON.stringify(g.generateLevel(i, 'floors')),
        floors: f.floors.length, obstacles: f.obstacles.length, moverFloors: m.floors.length };
    });
  });
  for (const l of r) expect(l).toMatchObject({ same: true, repeat: true, obstacles: 0, moverFloors: 0 });
  expect(r.map(l => l.floors)).toEqual([7, 9, 11, 12, 14]);
});

test('holes are 3 to 5 balls wide, and the last floor has one above the pad', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = window.__dropdle, out = { min: Infinity, max: 0, counts: new Set(), padOff: 0 };
    for (let i = 0; i < 5; i++) {
      const l = g.generateLevel(i);
      for (const f of l.floors) {
        out.counts.add(f.holes.length);
        for (const h of f.holes) {
          h.pts.forEach(([ax, az], k) => {
            out.max = Math.max(out.max, Math.hypot(ax - h.x, az - h.z) / g.PR);
            const [bx, bz] = h.pts[(k + 1) % h.pts.length];
            for (let t = 0; t <= 1; t += 0.02) out.min = Math.min(out.min, Math.hypot(ax + (bx - ax) * t - h.x, az + (bz - az) * t - h.z) / g.PR);
          });
        }
      }
      out.padOff = Math.max(out.padOff, Math.min(...l.floors.at(-1).holes.map(h => Math.hypot(h.x - l.target.x, h.z - l.target.z))));
    }
    return { ...out, counts: out.counts.size };
  });
  expect(r.min).toBeGreaterThanOrEqual(3 - 1e-6);
  expect(r.max).toBeLessThanOrEqual(5 + 1e-6);
  expect(r.counts).toBeGreaterThan(5);
  expect(r.padOff).toBeLessThan(1e-6);
});

const dropAt = offset => `
  const f = g.level.floors[0], h = f.holes[0];
  g.player.position.set(h.x + ${offset}, f.y + 5, h.z);
  g.state.vel.set(0, -30, 0); g.state.grounded = false;`;

test('the ball falls through a hole but crashes on the floor beside it', async ({ page }) => {
  await open(page);
  expect((await simulate(page, { frames: 20, setup: dropAt(0) })).dead).toBe(false);
  const r = await simulate(page, { frames: 20, setup: dropAt('5 * g.PR + 0.1') });
  expect(r).toMatchObject({ dead: true, resets: 1 });
});

test('the ball passes when at least 65% of its width is over the hole', async ({ page }) => {
  await open(page);
  const hits = await page.evaluate(() => {
    const g = window.__dropdle, floor = { y: 0, holes: [{ x: 0, z: 0, pts: [[2, 2], [-2, 2], [-2, -2], [2, -2]] }] };
    // put the given share of the ball's width inside the hole's straight edge at x = 2
    return [1, 0.8, 0.66, 0.64, 0.3, 0].map(share => g.hitsFloor({ x: 2 + g.PR - share * 2 * g.PR, y: 0, z: 0 }, [floor]));
  });
  expect(hits).toEqual([false, false, false, true, true, true]);
});

test('every level can be cleared with the normal controls', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const g = window.__dropdle, out = [];
    for (let i = 0; i < 5; i++) {
      g.state.resets = 0; g.startLevel(i);
      g.keys.Space = true;
      for (let n = 0; n < 180 * 60 && !g.state.dead; n++) {
        const p = g.player.position, v = g.state.vel, f = g.level.floors.find(f => f.y > p.y - 1.5 && f.y < p.y + 1) || g.level.floors.find(f => f.y < p.y);
        const to = f ? f.holes[0] : g.level.target;
        // aim for the fastest speed that still leaves room to brake
        const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1e-6, want = Math.min(6 * d, Math.sqrt(36 * d)) / d;
        let x = (dx * want - v.x) / 2, z = (dz * want - v.z) / 2;
        const m = Math.max(1, Math.hypot(x, z)); // same limit as the joystick
        g.stick.x = x / m; g.stick.z = z / m;
        g.step(1 / 180);
      }
      out.push(g.state.resets);
    }
    return out;
  });
  expect(r).toEqual([0, 0, 0, 0, 0]);
});
