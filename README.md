# Dropdle

A daily 3D falling game that runs in the browser. Jump off a tower, steer your fall past the obstacles, and land on a small green pad. Every day brings five new levels, and they're the same for every player. Clear all five as fast as you can, with as few resets as you can.

## Playing

Serve the folder locally and open the address it prints in a modern browser. Opening `index.html` straight from disk won't work, because browsers block JavaScript modules on `file://` pages. The page loads Three.js from a CDN (an online code library), so you also need an internet connection.

```sh
npm run serve   # http://localhost:4173, needs Node.js but no install
# or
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

Each day is one of two types, picked at random from the date: all five levels have moving obstacles, or all five have floors.

### Moving obstacle days

- Obstacles move faster on later levels. There are more obstacles on every level: levels 1–3 get some extras, and levels 4–5 have the most. A third more are packed into the bottom third of the fall, near the pad.

Obstacles come in three types:

| Type | Behaviour | Looks like |
|---|---|---|
| Still | Doesn't move | Boulders, log rafts, crate stacks, hay bales |
| Mover | Slides back and forth | Flocks of birds, rolling sport balls, in a square, diamond or circle formation |
| Spinner | Spins in place | Logs, steel girders |

### Floor days

- Floors span the whole level, about 55 m apart: 7 on level 1, up to 14 on level 5. Touching one counts as hitting an obstacle, unless at least 65% of the ball's width is over a hole.
- Each floor has a random number of holes in random shapes, between 3 and 5 times the size of the ball. Later levels have fewer.
- One hole in the last floor is always directly above the pad, and there is always a route of holes close enough together to reach it.
- The ring sits on the next floor below you, and turns green when enough of the ball is over a hole to pass.
- Floors disappear once you've passed them, so they don't block the camera.

To try either type on your own computer, add `?type=floors` or `?type=movers` to the localhost address. The live site ignores this.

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

The page is in `index.html`, its styles are in `css/style.css`, and the game code is in `js/`. The main settings:

| What | Where |
|---|---|
| Tower height, pad size/distance, obstacle count | `generateLevel()` in `js/level.js`: `H`, `target`, `count`, `EXTRA_EARLY` |
| Obstacle spread, size, wall size | `SPREAD`, `OBSTACLE_SCALE`, `wall.r` in `generateLevel()` in `js/level.js` |
| Floor spacing, hole size, how much of the ball must fit | `FLOOR_SPACING`, `HOLE_MIN`, `HOLE_MAX`, `BALL_FIT` in `js/floors.js` |
| Number of holes | `count` in `generateFloors()` in `js/floors.js` |
| Gravity, fall speed, steering | `GRAV`, `TERMINAL`, `AIR_ACC`, `AIR_MAX` in `js/physics.js` |
| Mouse sensitivity | `SENS` in `js/input.js` |
| Obstacle models | `makeVisual()` in `js/visuals.js` |
| Wall opacity | wall material in `buildLevel()` in `js/level.js` |

## Tech

- Plain HTML, CSS and JavaScript modules with no build step
- [Three.js](https://threejs.org/) r160, loaded from unpkg
- Textures are drawn in code at runtime, so there are no image files

| File | Contents |
|---|---|
| `css/style.css` | All page styles |
| `js/main.js` | Entry point: frame loop, camera, test handle |
| `js/daily.js` | Date, puzzle number, seeded random numbers |
| `js/scene.js` | Renderer, camera, lights, ground, player |
| `js/visuals.js` | Obstacle textures and models |
| `js/level.js` | Level generation and obstacle movement |
| `js/floors.js` | Floors: holes, models and collisions |
| `js/state.js` | Shared game state |
| `js/input.js` | Keyboard, mouse and touch controls |
| `js/hud.js` | On-screen text and win screen |
| `js/game.js` | Level flow, resets, saving progress |
| `js/menu.js` | Start/win buttons, loading saved progress |
| `js/physics.js` | Movement and collisions |

## Deployment

The site is hosted on [Cloudflare Pages](https://pages.cloudflare.com/), which is connected directly to this GitHub repo. Every push to `main` deploys automatically, so there's no build step or GitHub Actions workflow to maintain.

## Testing

The tests use [Playwright](https://playwright.dev) to play the game in a real Chromium browser, on a desktop and on an emulated phone (Pixel 7). They need Node.js and an internet connection, since the page loads Three.js from a CDN.

```sh
npm install
npx playwright install chromium   # first time only
npm test
```

The game exposes `window.__dropdle` (at the end of `js/main.js`) so the tests can read its state and run the physics directly.
