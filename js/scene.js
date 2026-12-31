// Renderer, camera, lights, ground, player ball and drop marker.
import * as THREE from 'three';

export const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b6e8);
scene.fog = new THREE.Fog(0x87b6e8, 400, 1400);
export const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 2000);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.9));
export const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 600 });
scene.add(sun, sun.target);

// Ground
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshLambertMaterial({ color: 0x6b8f4e }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(2000, 200, 0x557a3d, 0x557a3d);
grid.position.y = 0.02; scene.add(grid);

// Player
export const PR = 0.6;
export const player = new THREE.Mesh(new THREE.SphereGeometry(PR, 24, 16), new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: .4 }));
player.castShadow = true;
scene.add(player);

// Drop indicator (where you'd land straight down)
export const dropMarker = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 32), new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: .8 }));
dropMarker.rotation.x = -Math.PI / 2; dropMarker.position.y = 0.05;
scene.add(dropMarker);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
