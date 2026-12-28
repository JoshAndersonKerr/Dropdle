# Dropdle

A daily 3D falling game that runs in the browser. Jump off a tower, steer your fall past the obstacles, and land on a small green pad. Every day brings five new levels, and they're the same for every player. Clear all five as fast as you can, with as few resets as you can.

## Playing

Open `index.html` in a modern browser. The page loads Three.js from a CDN (an online code library), so you need an internet connection. If your browser won't load it straight from the file, serve the folder locally instead:

```sh
npx serve .
# or
python -m http.server
```

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Walk on the platform; steer while falling (relative to the camera) |
| Space | Jump |
| Mouse | Look around (click the game to lock the mouse; Esc to release; or hold a button and drag) |
| Mouse wheel | Zoom the camera in or out |
| R | Go back to your checkpoint (counts as a reset) |

## Rules

- Each level starts on top of a tower. Land on the **green pad** to clear the level.
- Hitting an obstacle or the tower, or landing on the ground anywhere off the pad, sends you back to your last checkpoint and counts as a reset.
- A see-through wall surrounds each level. You can slide along it, and touching it never costs a reset.
- Each level you clear saves a checkpoint.
- The timer runs from when you press **Play** until you clear level 5. Your time and reset count are your score.

### Aiming aids
- The ring on the ground shows where you'd land if you fell straight down. It turns green when you're over the pad.
- A light beam rises from the pad.
- The bottom of the screen shows your altitude and how far away the pad is.

## Daily levels

Levels are generated from the local date using a seeded random number generator, so everyone gets the same five levels on the same day. Each level is harder than the last:

- The tower gets taller: 440 m on level 1, up to 840 m on level 5.
- The pad gets smaller and farther away.
- Obstacles move faster. There are more obstacles on every level: levels 1–3 get some extras, and levels 4–5 have the most. A third more are packed into the bottom third of the fall, near the pad.

Obstacles come in three types:

| Type | Behaviour | Looks like |
|---|---|---|
| Still | Doesn't move | Boulders, log rafts, crate stacks, hay bales |
| Mover | Slides back and forth | Flocks of birds, rolling sport balls, in a square, diamond or circle formation |
| Spinner | Spins in place | Logs, steel girders |

## Progress & sharing

- Your progress (checkpoint, time and resets) is saved in the browser's `localStorage` for the day. If you refresh, you can continue where you left off.
- When you finish, **Copy result** copies a short summary you can share:
  ```
  Dropdle #345 🪂
  ⏱ 3:12.4
  🔁 7 resets
  ```
- **Practice again** lets you replay the day's levels without changing your score.

## Tweaking

Everything is in `index.html`. The main settings:

| What | Where |
|---|---|
| Tower height, pad size/distance, obstacle count | `generateLevel()`: `H`, `target`, `count`, `EXTRA_EARLY` |
| Obstacle spread, size, wall size | `SPREAD`, `OBSTACLE_SCALE`, `wall.r` in `generateLevel()` |
| Gravity, fall speed, steering | `GRAV`, `TERMINAL`, `AIR_ACC`, `AIR_MAX` |
| Mouse sensitivity | `SENS` |
| Obstacle models | `makeVisual()` |
| Wall opacity | wall material in `buildLevel()` |

## Tech

- One HTML file with no build step
- [Three.js](https://threejs.org/) r160, loaded from unpkg
- Textures are drawn in code at runtime, so there are no image files

## Deployment

The site is hosted on [Cloudflare Pages](https://pages.cloudflare.com/), which is connected directly to this GitHub repo. Every push to `main` deploys automatically, so there's no build step or GitHub Actions workflow to maintain.

## Testing

The tests use [Playwright](https://playwright.dev) to play the game in a real Chromium browser, on a desktop and on an emulated phone (Pixel 7). They need Node.js and an internet connection, since the page loads Three.js from a CDN.

```sh
npm install
npx playwright install chromium   # first time only
npm test
```

The game exposes `window.__dropdle` (at the end of `index.html`) so the tests can read its state and run the physics directly.
