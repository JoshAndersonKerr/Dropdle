// Shared game state.
import * as THREE from 'three';

export const state = {
  levelIdx: 0, resets: 0, startTime: null, elapsed: 0, running: false, finished: false, practice: false,
  vel: new THREE.Vector3(), grounded: false, dead: false, deadTimer: 0, levelTime: 0,
};
