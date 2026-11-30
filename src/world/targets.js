import * as THREE from "three";

const SIZE = 0.2;
const texture = new THREE.TextureLoader().load("/target.png");
texture.colorSpace = THREE.SRGBColorSpace;
const geometry = new THREE.PlaneGeometry(SIZE, SIZE);

export function createTargets(scene, count = 3, onKill = () => {}) {
  const targets = [];

  function spawn() {
    const t = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ map: texture, transparent: true })
    );
    t.position.set((Math.random() - 0.5) * 1.6, 0.2 + Math.random() * 0.7, 0);
    t.userData.vx = (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.25);
    scene.add(t);
    targets.push(t);
  }

  for (let i = 0; i < count; i++) spawn();

  function kill(i) {
    onKill(targets[i].position.x, targets[i].position.y);
    scene.remove(targets[i]);
    targets[i].material.dispose();
    targets.splice(i, 1);
    spawn();
  }

  function checkHits(projectiles, onHit) {
    for (let i = targets.length - 1; i >= 0; i--) {
      for (const p of projectiles) {
        if (p.mesh.position.distanceTo(targets[i].position) < 0.18) {
          kill(i);
          onHit();
          break;
        }
      }
    }
  }

  function update(dt, speed = 1) {
    for (const t of targets) {
      t.position.x += t.userData.vx * dt * speed;
      if (t.position.x > 0.9 || t.position.x < -0.9) t.userData.vx *= -1;
    }
  }

  return { targets, spawn, kill, checkHits, update };
}