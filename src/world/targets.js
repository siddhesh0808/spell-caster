import * as THREE from "three";

// camera setup from main.js (z = 0 plane maps to -1..1)
const CAM_Y = -0.35;
const CAM_Z = 5;

// behaviour numbers
const SPAWN_Z = [-14, -10]; // drones appear this far away
const HOVER_Z = [-2.8, 0.6]; // they stop and wander inside this depth range
const X_LIMIT = 0.8;
const Y_MIN = 0.05;
const Y_MAX = 0.85;

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const persp = (z) => CAM_Z / (CAM_Z - z);

// shared geometry and materials
const bodyGeo = new THREE.SphereGeometry(0.07, 16, 12);
const coreGeo = new THREE.SphereGeometry(0.038, 16, 12);
const glowGeo = new THREE.SphereGeometry(0.075, 16, 12);
const armGeo = new THREE.BoxGeometry(0.12, 0.012, 0.022);
const podGeo = new THREE.SphereGeometry(0.02, 10, 8);
const discGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.003, 18);
const bladeGeo = new THREE.BoxGeometry(0.11, 0.004, 0.01);
const ringGeo = new THREE.TorusGeometry(0.2, 0.005, 8, 48);
const finGeo = new THREE.BoxGeometry(0.012, 0.05, 0.05);

const metal = new THREE.MeshStandardMaterial({ color: 0x3a4152, roughness: 0.45, metalness: 0.3, flatShading: true });
const dark = new THREE.MeshStandardMaterial({ color: 0x1c2029, roughness: 0.6, metalness: 0.2, flatShading: true });
const coreMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
const glowMat = new THREE.MeshBasicMaterial({
  color: 0xff3322,
  transparent: true,
  opacity: 0.35,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const discMat = new THREE.MeshBasicMaterial({
  color: 0x66ddff,
  transparent: true,
  opacity: 0.3,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const ringMat = new THREE.MeshBasicMaterial({
  color: 0xff5544,
  transparent: true,
  opacity: 0.75,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

function buildDrone() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hull = new THREE.Mesh(bodyGeo, metal);
  hull.scale.set(1.2, 0.8, 1);
  body.add(hull);

  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.z = 0.05;
  body.add(core);
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.z = 0.05;
  body.add(glow);

  const fin = new THREE.Mesh(finGeo, dark);
  fin.position.set(0, 0.055, -0.02);
  body.add(fin);

  const rotors = [];
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.x = s * 0.07;
    const arm = new THREE.Mesh(armGeo, dark);
    arm.position.x = s * 0.06;
    wing.add(arm);
    const pod = new THREE.Mesh(podGeo, metal);
    pod.position.set(s * 0.12, 0.012, 0);
    wing.add(pod);

    const rotor = new THREE.Group();
    rotor.position.set(s * 0.12, 0.035, 0);
    rotor.add(new THREE.Mesh(discGeo, discMat));
    rotor.add(new THREE.Mesh(bladeGeo, dark));
    wing.add(rotor);
    rotors.push(rotor);

    wing.rotation.z = s * 0.15;
    body.add(wing);
    wings.push(wing);
  }

  const ring = new THREE.Mesh(ringGeo, ringMat);
  root.add(ring);

  root.userData.parts = { body, core, glow, rotors, wings, ring };
  return root;
}

// The target object sits at its on-screen spot (x, y, z = 0) so aiming and hit tests
// stay simple. The visible drone model is a child placed at its real 3D depth,
// offset so the camera draws it exactly on that screen spot.
function buildTarget() {
  const t = new THREE.Group();
  const model = buildDrone();
  t.add(model);
  t.userData.model = model;
  t.userData.parts = model.userData.parts;
  return t;
}

function place(t) {
  const u = t.userData;
  const s = persp(u.z);
  const wx = t.position.x / s;
  const wy = CAM_Y + (t.position.y - CAM_Y) / s;
  u.model.position.set(wx - t.position.x, wy - t.position.y, u.z);
    u.hitR = 0.12 * s * u.size;
}

function pickXY(u) {
  u.tx = rand(-X_LIMIT, X_LIMIT);
  u.ty = rand(Y_MIN, Y_MAX);
  u.xyTimer = rand(1.2, 3);
}

function pickZ(u) {
  u.tz = rand(HOVER_Z[0], HOVER_Z[1]);
  u.zTimer = rand(2.5, 5);
}

function steer(cur, target, vel, maxV, dt) {
  const want = clamp((target - cur) * 1.4, -maxV, maxV);
  return vel + (want - vel) * Math.min(1, dt * 2.2);
}

export function createTargets(scene, count = 3, onKill = () => {}) {
  const targets = [];

  function spawn() {
    const t = buildTarget();
    const u = t.userData;
    u.size = rand(0.85, 1.25);
    u.model.scale.setScalar(u.size);
    u.z = rand(SPAWN_Z[0], SPAWN_Z[1]);
    t.position.set(rand(-0.6, 0.6), rand(0.1, 0.7), 0);
    u.vx = 0;
    u.vy = 0;
    u.vz = 0;
    u.maxXY = rand(0.3, 0.6);
    u.maxZ = rand(1.2, 2.2);
    u.arrived = false;
    u.phase = Math.random() * 10;
    u.bobSpeed = 1.5 + Math.random() * 1.5;
    pickXY(u);
    pickZ(u);
    place(t);
    scene.add(t);
    targets.push(t);
  }

  for (let i = 0; i < count; i++) spawn();

  function kill(i) {
    onKill(targets[i].position.x, targets[i].position.y);
    scene.remove(targets[i]);
    targets.splice(i, 1);
    spawn();
  }

  function checkHits(projectiles, onHit) {
    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      const r = 0.18 * persp(t.userData.z) * t.userData.size;
      for (const p of projectiles) {
        const dx = p.mesh.position.x - t.position.x;
        const dy = p.mesh.position.y - t.position.y;
        if (Math.hypot(dx, dy) < r) {
          kill(i);
          onHit();
          break;
        }
      }
    }
  }

  function update(dt, speed = 1) {
    const d = dt * speed;
    for (const t of targets) {
      const u = t.userData;
      u.phase += dt * u.bobSpeed;

      // pick new random waypoints
      u.xyTimer -= d;
      if (u.xyTimer <= 0 || (Math.abs(u.tx - t.position.x) < 0.08 && Math.abs(u.ty - t.position.y) < 0.08)) pickXY(u);
      if (u.z >= HOVER_Z[0]) u.arrived = true;
      u.zTimer -= d;
      if (u.arrived && u.zTimer <= 0) pickZ(u);

      // steer toward the waypoint (x, y, depth)
      u.vx = steer(t.position.x, u.tx, u.vx, u.maxXY, d);
      u.vy = steer(t.position.y, u.ty, u.vy, u.maxXY, d);
      u.vz = steer(u.z, u.tz, u.vz, u.maxZ, d);
      t.position.x = clamp(t.position.x + u.vx * d, -0.9, 0.9);
      t.position.y = clamp(t.position.y + u.vy * d, Y_MIN, Y_MAX);
      u.z = clamp(u.z + u.vz * d, SPAWN_Z[0] - 2, HOVER_Z[1]);
      place(t);

      // animation
      const { body, core, glow, rotors, wings, ring } = u.parts;
      body.position.y = Math.sin(u.phase) * 0.02;
      body.rotation.z += (-u.vx * 0.9 - body.rotation.z) * Math.min(1, dt * 5);
      body.rotation.x += (-u.vz * 0.08 - u.vy * 0.4 - body.rotation.x) * Math.min(1, dt * 5);
      body.rotation.y = Math.sin(u.phase * 0.6) * 0.25 + u.vx * 0.5;

      const pulse = 1 + Math.sin(u.phase * 3) * 0.15;
      core.scale.setScalar(pulse);
      glow.scale.setScalar(pulse * 1.1);

      for (const r of rotors) r.rotation.y += dt * 40;
      wings[0].rotation.z = -0.15 + Math.sin(u.phase * 2) * 0.06;
      wings[1].rotation.z = 0.15 - Math.sin(u.phase * 2) * 0.06;

      ring.rotation.z += dt * 1.2;
      ring.scale.setScalar(1 + Math.sin(u.phase * 2) * 0.04);
    }
  }

  return { targets, spawn, kill, checkHits, update };
}