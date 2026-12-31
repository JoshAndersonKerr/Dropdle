// Level generation, building the level in the scene, and obstacle movement.
import * as THREE from 'three';
import { dateKey, levelType, hashStr, mulberry32 } from './daily.js';
import { scene } from './scene.js';
import { makeVisual } from './visuals.js';
import { generateFloors, buildFloor } from './floors.js';

let levelGroup = null;
export let level = null; // { H, target:{x,z,r}, obstacles:[], floors:[] }

export function generateLevel(idx, type = levelType) {
  const rng = mulberry32(hashStr(dateKey + ':' + idx));
  const R = (a, b) => a + rng() * (b - a);
  const H = 440 + idx * 100;
  const ang = R(0, Math.PI * 2), dist = R(25, 45 + idx * 6);
  const target = { x: Math.cos(ang) * dist, z: Math.sin(ang) * dist, r: 4.2 - idx * 0.45 };
  const obstacles = [];
  const EXTRA_EARLY = [20, 16, 12]; // extra obstacles for levels 1-3
  const count = 80 + idx * 25 + (EXTRA_EARLY[idx] || 0);
  const SPREAD = 30;
  const OBSTACLE_SCALE = 1.5;
  // Containing wall: circle around the tower→pad path
  const wall = { x: target.x / 2, z: target.z / 2, r: dist / 2 + 24 };
  if (type === 'floors') return { H, target, obstacles, wall, floors: generateFloors(rng, idx, { H, target, wall }) };
  const EXTRA_NEAR_PAD = Math.round(count * 0.33); // extra obstacles in the bottom third, near the pad
  for (let i = 0; i < count + EXTRA_NEAR_PAD; i++) {
    const y = i < count ? R(10, H - 14) : R(10, H / 3);
    const t = 1 - y / H;
    let cx = target.x * t + R(-SPREAD, SPREAD), cz = target.z * t + R(-SPREAD, SPREAD);
    // keep obstacle centers inside the wall
    const wd = Math.hypot(cx - wall.x, cz - wall.z), wmax = wall.r - 3;
    if (wd > wmax) { cx = wall.x + (cx - wall.x) * wmax / wd; cz = wall.z + (cz - wall.z) * wmax / wd; }
    const roll = rng();
    let o;
    if (roll < 0.45) {
      o = { type: 'slab', size: [R(4, 10), R(1, 2), R(4, 10)] };
    } else if (roll < 0.75 || idx === 0) {
      o = { type: 'mover', size: [R(4, 8), 1.2, R(4, 8)], axis: rng() < .5 ? 'x' : 'z', amp: R(5, 12), speed: R(0.6, 1.4 + idx * 0.25), phase: R(0, 6.28), shape: ['square', 'rhombus', 'circle'][Math.floor(rng() * 3)] };
    } else {
      o = { type: 'spinner', size: [R(14, 22), 1, 1.4], speed: R(0.6, 1.2 + idx * 0.25) * (rng() < .5 ? -1 : 1), phase: R(0, 6.28) };
    }
    o.size = o.size.map(s => s * OBSTACLE_SCALE);
    o.base = new THREE.Vector3(cx, y, cz);
    // keep the area just above the pad and just below the platform clear
    const dxT = cx - target.x, dzT = cz - target.z;
    if (y < 12 && Math.hypot(dxT, dzT) < 8 * OBSTACLE_SCALE) continue;
    if (y > H - 20 && Math.hypot(cx, cz) < 7 * OBSTACLE_SCALE) continue;
    obstacles.push(o);
  }
  return { H, target, obstacles, wall, floors: [] };
}

export function buildLevel(idx) {
  if (levelGroup) { scene.remove(levelGroup); levelGroup.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
  level = generateLevel(idx);
  levelGroup = new THREE.Group();
  const { H, target } = level;

  // Tower + platform
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.5, H - 1, 16), new THREE.MeshLambertMaterial({ color: 0x9aa5b1 }));
  tower.position.y = (H - 1) / 2; tower.castShadow = true; levelGroup.add(tower);
  const plat = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 8), new THREE.MeshLambertMaterial({ color: 0xe0e6ee }));
  plat.position.y = H - 0.5; plat.castShadow = plat.receiveShadow = true; levelGroup.add(plat);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.2, 8.2), new THREE.MeshBasicMaterial({ color: 0xffd54a }));
  edge.position.y = H - 1.05; levelGroup.add(edge);

  // Target pad + beacon
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(target.r, target.r, 0.3, 40), new THREE.MeshLambertMaterial({ color: 0x3ddc84, emissive: 0x0b5f2f }));
  pad.position.set(target.x, 0.15, target.z); pad.receiveShadow = true; levelGroup.add(pad);
  const bull = new THREE.Mesh(new THREE.CylinderGeometry(target.r * 0.35, target.r * 0.35, 0.32, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  bull.position.copy(pad.position); levelGroup.add(bull);
  // bright core + soft glow, unaffected by fog so it reads from the top of the tower
  const beaconGeo = r => new THREE.CylinderGeometry(r, r, H * 1.2, 16, 1, true);
  const beaconMat = o => new THREE.MeshBasicMaterial({ color: 0x5dffa4, transparent: true, opacity: o, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beacon = new THREE.Mesh(beaconGeo(0.6), beaconMat(0.75));
  beacon.add(new THREE.Mesh(beaconGeo(1.6), beaconMat(0.25)));
  beacon.position.set(target.x, H * 0.6, target.z); levelGroup.add(beacon);

  // Containing wall (glassy cylinder with guide rings)
  const { wall } = level, wallH = H + 30;
  const wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(wall.r, wall.r, wallH, 96, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x9fc4e0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  wallMesh.position.set(wall.x, wallH / 2, wall.z); levelGroup.add(wallMesh);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
  for (let y = 20; y <= wallH; y += 40) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(wall.r, 0.15, 6, 128), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.set(wall.x, y, wall.z); levelGroup.add(ring);
  }

  level.floors.forEach((f, i) => levelGroup.add(buildFloor(f, i, wall)));

  // Obstacles
  level.obstacles.forEach((o, i) => {
    const { obj: m, anim } = makeVisual(o, i);
    o.mesh = m; o.anim = anim; o.half = new THREE.Vector3(o.size[0] / 2, o.size[1] / 2, o.size[2] / 2);
    levelGroup.add(m);
  });
  scene.add(levelGroup);
  updateObstacles(0);
}

export function updateObstacles(t) {
  for (const o of level.obstacles) {
    o.mesh.position.copy(o.base);
    if (o.type === 'mover') {
      const off = Math.sin(t * o.speed + o.phase) * o.amp;
      o.mesh.position[o.axis] += off;
      o.anim?.(t, Math.cos(t * o.speed + o.phase), off);
    }
    if (o.type === 'spinner') o.mesh.rotation.y = t * o.speed + o.phase;
  }
}
