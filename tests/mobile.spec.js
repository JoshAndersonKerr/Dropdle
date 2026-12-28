import { test, expect } from '@playwright/test';
import { openGame } from './helpers.js';

// Dispatch a touch event on an element (Playwright has no multi-step touch drag API).
async function touch(page, selector, type, x, y, id = 1) {
  await page.evaluate(([selector, type, x, y, id]) => {
    const el = document.querySelector(selector);
    const t = new Touch({ identifier: id, target: el, clientX: x, clientY: y });
    const active = type === 'touchend' || type === 'touchcancel' ? [] : [t];
    el.dispatchEvent(new TouchEvent(type, { touches: active, targetTouches: active, changedTouches: [t], bubbles: true, cancelable: true }));
  }, [selector, type, x, y, id]);
}
const stickAt = async page => page.evaluate(() => ({ x: window.__dropdle.stick.x, z: window.__dropdle.stick.z }));

test.describe('touch device', () => {
  test('switches to touch controls and a fixed camera', async ({ page }) => {
    await openGame(page);
    expect(await page.evaluate(() => window.__dropdle.IS_TOUCH)).toBe(true);
    await expect(page.locator('body')).toHaveClass(/touch/);
    await expect(page.locator('#help')).toBeHidden();
    await expect(page.locator('#jumpBtn')).toBeVisible();
    await expect(page.locator('#resetBtn')).toBeVisible();
    await expect(page.locator('#startScreen')).toContainText('Drag on the left to steer');
    const look = await page.evaluate(() => ({ ...window.__dropdle.look }));
    expect(look).toMatchObject({ yaw: 0, pitch: 1.05, dist: 16 });
  });

  test('HUD and start card fit on a phone screen', async ({ page }) => {
    await openGame(page);
    const vw = page.viewportSize().width;
    for (const sel of ['#hud', '.card']) {
      const box = await page.locator(sel).first().boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vw + 1);
    }
  });

  test('joystick appears where you touch and steers', async ({ page }) => {
    await openGame(page);
    await page.tap('#startBtn');
    await touch(page, '#stickZone', 'touchstart', 100, 600);
    await expect(page.locator('#stickBase')).toBeVisible();
    expect(await stickAt(page)).toEqual({ x: 0, z: 0 });

    await touch(page, '#stickZone', 'touchmove', 100, 545); // full push up
    let s = await stickAt(page);
    expect(s.x).toBeCloseTo(0, 5);
    expect(s.z).toBeCloseTo(-1, 5);
    const [ix, iz] = await page.evaluate(() => window.__dropdle.input());
    expect(ix).toBeCloseTo(0, 5);
    expect(iz).toBeCloseTo(-1, 5); // same direction as W

    await touch(page, '#stickZone', 'touchmove', 400, 600); // past the edge: capped at 1
    s = await stickAt(page);
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(1, 5);
    expect(s.x).toBeGreaterThan(0);

    await touch(page, '#stickZone', 'touchend', 400, 600);
    await expect(page.locator('#stickBase')).toBeHidden();
    expect(await stickAt(page)).toEqual({ x: 0, z: 0 });
  });

  test('joystick is analog and has a dead zone', async ({ page }) => {
    await openGame(page);
    await touch(page, '#stickZone', 'touchstart', 100, 600);
    await touch(page, '#stickZone', 'touchmove', 104, 600); // tiny wobble
    expect(await stickAt(page)).toEqual({ x: 0, z: 0 });
    await touch(page, '#stickZone', 'touchmove', 130, 600); // about half way
    const s = await stickAt(page);
    expect(s.x).toBeGreaterThan(0.3);
    expect(s.x).toBeLessThan(0.7);
    await touch(page, '#stickZone', 'touchend', 130, 600);
  });

  test('a second finger does not take over the joystick', async ({ page }) => {
    await openGame(page);
    await touch(page, '#stickZone', 'touchstart', 100, 600, 1);
    await touch(page, '#stickZone', 'touchmove', 155, 600, 1);
    await touch(page, '#stickZone', 'touchstart', 200, 500, 2);
    await touch(page, '#stickZone', 'touchend', 200, 500, 2);
    const s = await stickAt(page);
    expect(s.x).toBeCloseTo(1, 5);
    await touch(page, '#stickZone', 'touchend', 155, 600, 1);
  });

  test('JUMP button holds Space while pressed', async ({ page }) => {
    await openGame(page);
    await page.tap('#startBtn');
    await touch(page, '#jumpBtn', 'touchstart', 0, 0);
    expect(await page.evaluate(() => window.__dropdle.keys.Space)).toBe(true);
    await expect(page.locator('#jumpBtn')).toHaveClass(/on/);
    await touch(page, '#jumpBtn', 'touchend', 0, 0);
    expect(await page.evaluate(() => window.__dropdle.keys.Space)).toBe(false);
  });

  test('JUMP actually launches the ball off the platform', async ({ page }) => {
    await openGame(page);
    await page.tap('#startBtn');
    const H = await page.evaluate(() => window.__dropdle.level.H);
    await touch(page, '#jumpBtn', 'touchstart', 0, 0);
    await page.waitForFunction(h => window.__dropdle.player.position.y > h + 1, H, { timeout: 2000 });
    await touch(page, '#jumpBtn', 'touchend', 0, 0);
  });

  test('reset button resets to checkpoint during a run only', async ({ page }) => {
    await openGame(page);
    await touch(page, '#resetBtn', 'touchstart', 0, 0);
    await expect(page.locator('#resets')).toHaveText('0');
    await page.tap('#startBtn');
    await touch(page, '#resetBtn', 'touchstart', 0, 0);
    await expect(page.locator('#resets')).toHaveText('1');
  });

  test('touch does not move the camera', async ({ page }) => {
    await openGame(page);
    await page.tap('#startBtn');
    await page.touchscreen.tap(300, 300);
    await touch(page, '#stickZone', 'touchstart', 100, 600);
    await touch(page, '#stickZone', 'touchmove', 150, 560);
    await touch(page, '#stickZone', 'touchend', 150, 560);
    expect(await page.evaluate(() => ({ ...window.__dropdle.look }))).toMatchObject({ yaw: 0, pitch: 1.05, dist: 16 });
  });
});
