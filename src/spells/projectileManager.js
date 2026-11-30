// OUTPUT: createProjectileManager(scene) returns { projectiles, fire(x, y, vx, vy), update(dtSeconds) }.
import * as THREE from "three";

export function createProjectileManager(scene) {
  const projectiles = [];
  return {
    projectiles,
    fire(x, y, vx = 0, vy = 1.5) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0x00ccff })
      );
      mesh.position.set(x, y, 0);
      scene.add(mesh);
      projectiles.push({ mesh, life: 0, vx, vy });
    },
    update(dt) {
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life += dt;
        p.mesh.position.x += dt * p.vx;
        p.mesh.position.y += dt * p.vy;
        p.mesh.scale.setScalar(Math.max(0.1, 1 - p.life));
        if (p.life > 1.2) {
          scene.remove(p.mesh);
          projectiles.splice(i, 1);
        }
      }
    },
  };
}