// Obstacle visuals (purely cosmetic: each fills its collision box).
import * as THREE from 'three';

function canvasTex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const TEX = {
  crate: canvasTex((g, w, h) => {
    g.fillStyle = '#b07a3f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7a4f22'; g.lineWidth = 6;
    for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#8a5a2b'; g.fillRect(0, 0, w, 24); g.fillRect(0, h - 24, w, 24); g.fillRect(0, 0, 24, h); g.fillRect(w - 24, 0, 24, h);
    g.lineWidth = 22; g.beginPath(); g.moveTo(20, 20); g.lineTo(w - 20, h - 20); g.strokeStyle = '#8a5a2b'; g.stroke();
  }),
  beach: canvasTex((g, w, h) => {
    const cols = ['#ff4d4d', '#ffffff', '#3d8bff', '#ffffff', '#ffd23d', '#ffffff'];
    cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 6, 0, w / 6 + 1, h); });
  }),
  soccer: canvasTex((g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) {
      const cx = (x + (y % 2) * 0.5) * w / 5, cy = (y + 0.5) * h / 4;
      g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; g.lineTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 13); } g.fill();
    }
  }),
  basket: canvasTex((g, w, h) => {
    g.fillStyle = '#e8742a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a1408'; g.lineWidth = 5;
    [0, w / 4, w / 2, 3 * w / 4].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); });
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  }),
  tennis: canvasTex((g, w, h) => {
    g.fillStyle = '#d4f03c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath();
    for (let x = 0; x <= w; x += 4) g.lineTo(x, h / 2 + Math.sin(x / w * Math.PI * 4) * h * 0.25);
    g.stroke();
  }),
  bark: canvasTex((g, w, h) => {
    g.fillStyle = '#6b4423'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = i % 2 ? '#4e2f17' : '#7d5530'; g.fillRect(Math.random() * w, 0, 2 + Math.random() * 5, h); }
  }),
};
const MAT = {
  crate: new THREE.MeshLambertMaterial({ map: TEX.crate }),
  rock: new THREE.MeshStandardMaterial({ color: 0x7d7a74, roughness: 1, flatShading: true }),
  moss: new THREE.MeshStandardMaterial({ color: 0x5b7a3a, roughness: 1, flatShading: true }),
  bark: new THREE.MeshLambertMaterial({ map: TEX.bark }),
  wood: new THREE.MeshLambertMaterial({ color: 0xd9b27c }),
  rope: new THREE.MeshLambertMaterial({ color: 0xcdb98a }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc2452d, roughness: .5, metalness: .4 }),
  balls: ['beach', 'soccer', 'basket', 'tennis'].map(k => new THREE.MeshStandardMaterial({ map: TEX[k], roughness: .55 })),
  birdBody: [0x2b2b2b, 0xf2f2f2, 0x5d6d7e].map(c => new THREE.MeshLambertMaterial({ color: c })),
  beak: new THREE.MeshLambertMaterial({ color: 0xffa000 }),
  hay: new THREE.MeshLambertMaterial({ color: 0xe3c26a }),
};
const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 20, 14),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  ring: new THREE.CircleGeometry(1, 14),
  wing: new THREE.BoxGeometry(1, 0.08, 0.5),
  beak: new THREE.ConeGeometry(0.18, 0.5, 6),
};
Object.values(GEO).forEach(g => g.userData.shared = true);

function part(geo, mat, sx, sy, sz, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; return m;
}
// lay out an n×m grid of cells filling the x/z footprint
function cellGrid(sx, sz, cell, fn) {
  const nx = Math.max(1, Math.round(sx / cell)), nz = Math.max(1, Math.round(sz / cell));
  const cw = sx / nx, cd = sz / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) fn(-sx / 2 + cw * (i + .5), -sz / 2 + cd * (j + .5), cw, cd, i, j);
}

// Formation outline for movers: keep only grid cells whose centre lies inside the shape
function inShape(shape, x, z, sx, sz) {
  const u = x / (sx / 2), v = z / (sz / 2);
  if (shape === 'circle') return u * u + v * v <= 1.05;
  if (shape === 'rhombus') return Math.abs(u) + Math.abs(v) <= 1.05;
  return true;
}

export function makeVisual(o, i) {
  const [sx, sy, sz] = o.size, g = new THREE.Group();
  let anim = null;
  if (o.type === 'slab') {
    const v = i % 4;
    if (v === 0 || v === 2) { // boulder
      o.boulder = true;
      const geo = new THREE.IcosahedronGeometry(1, 2), pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const n = 0.85 + 0.15 * Math.abs(Math.sin(pos.getX(k) * 7.1 + i) * Math.cos(pos.getZ(k) * 5.3 + pos.getY(k) * 3.7));
        pos.setXYZ(k, pos.getX(k) * n, pos.getY(k) * n, pos.getZ(k) * n);
      }
      geo.computeVertexNormals();
      g.add(part(geo, v === 0 ? MAT.rock : MAT.moss, sx / 2, sy / 2, sz / 2));
    } else if (v === 1) { // log raft
      const r = sy / 2, n = Math.max(2, Math.round(sz / sy)), step = sz / n;
      for (let k = 0; k < n; k++) {
        const log = part(GEO.cyl, MAT.bark, Math.min(r, step / 2), sx, Math.min(r, step / 2), 0, 0, -sz / 2 + step * (k + .5));
        log.rotation.z = Math.PI / 2; g.add(log);
      }
      [-sx * .35, sx * .35].forEach(x => g.add(part(GEO.box, MAT.rope, 0.3, sy * 1.02, sz * 1.01, x)));
    } else { // crates or hay bales
      const hay = i % 8 === 3;
      cellGrid(sx, sz, Math.max(sy, 2.4), (x, z, cw, cd) => {
        g.add(part(GEO.box, hay ? MAT.hay : MAT.crate, cw * .96, sy, cd * .96, x, 0, z));
      });
    }
  } else if (o.type === 'mover') {
    if (i % 2 === 0) { // flock of birds
      const birds = [];
      cellGrid(sx, sz, 2.6, (x, z, cw, cd, a, b) => {
        if (!inShape(o.shape, x, z, sx, sz)) return;
        const s = Math.min(cw, cd) * 0.42, bird = new THREE.Group();
        const body = MAT.birdBody[(a + b + i) % 3];
        bird.add(part(GEO.sphere, body, s * .45, s * .35, s, 0, 0, 0));
        bird.add(part(GEO.sphere, body, s * .3, s * .3, s * .3, 0, s * .2, s * .85));
        const beak = part(GEO.beak, MAT.beak, s, s, s, 0, s * .2, s * 1.25); beak.rotation.x = Math.PI / 2; bird.add(beak);
        const wl = new THREE.Group(), wr = new THREE.Group();
        wl.add(part(GEO.wing, body, s * 1.1, s, s * 1.2, -s * .55)); wr.add(part(GEO.wing, body, s * 1.1, s, s * 1.2, s * .55));
        bird.add(wl, wr); bird.position.set(x, 0, z);
        birds.push({ wl, wr, ph: a * 1.3 + b * 0.7 }); g.add(bird);
      });
      // birds face along their flight axis
      g.children.forEach(b => b.rotation.y = o.axis === 'x' ? Math.PI / 2 : 0);
      anim = (t, vel) => {
        for (const b of birds) { const f = Math.sin(t * 12 + b.ph) * 0.6; b.wl.rotation.z = f; b.wr.rotation.z = -f; }
        g.children.forEach(b => b.rotation.y = (o.axis === 'x' ? Math.PI / 2 : 0) + (vel < 0 ? Math.PI : 0));
      };
    } else { // rack of sport balls rolling along
      const balls = [], r = sy / 2;
      cellGrid(sx, sz, sy, (x, z, cw, cd, a, b) => {
        if (!inShape(o.shape, x, z, sx, sz)) return;
        const rr = Math.min(r, cw / 2, cd / 2);
        const m = part(GEO.sphere, MAT.balls[(a * 3 + b + i) % 4], rr, rr, rr, x, 0, z);
        balls.push(m); g.add(m);
      });
      anim = (t, vel, off) => { for (const m of balls) { if (o.axis === 'x') m.rotation.z = -off / m.scale.x; else m.rotation.x = off / m.scale.x; } };
    }
  } else { // spinner: log or steel girder
    if (i % 2 === 0) {
      const r = Math.min(sy, sz) / 2;
      const log = part(GEO.cyl, MAT.bark, r, sx, sz / 2 * (r / (sz / 2)), 0, 0, 0); log.scale.set(sy / 2, sx, sz / 2); log.rotation.z = Math.PI / 2; g.add(log);
      [-1, 1].forEach(s => { const cap = part(GEO.ring, MAT.wood, sz / 2, sy / 2, 1, s * sx / 2 + s * 0.01); cap.rotation.y = s * Math.PI / 2; cap.scale.set(sz / 2, sy / 2, 1); g.add(cap); });
      const stub = part(GEO.cyl, MAT.bark, 0.25, sy * 0.6, 0.25, sx * 0.2, sy * 0.4); g.add(stub);
    } else {
      g.add(part(GEO.box, MAT.steel, sx, sy * .18, sz, 0, sy * .41));
      g.add(part(GEO.box, MAT.steel, sx, sy * .18, sz, 0, -sy * .41));
      g.add(part(GEO.box, MAT.steel, sx, sy * .7, sz * .2));
    }
  }
  return { obj: g, anim };
}
