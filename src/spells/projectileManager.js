// OUTPUT: createProjectileManager(scene) returns { fire(x, y), update(dtSeconds) }.
import * as THREE from "three";

export function createProjectileManager(scene) {
  const projectiles = [];
  return {
        projectiles,
    fire(x, y) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0x00ccff })
      );
      mesh.position.set(x, y, 0);
      scene.add(mesh);
      projectiles.push({ mesh, life: 0 });
    },
    update(dt) {
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life += dt;
        p.mesh.position.y += dt * 1.5;
        p.mesh.scale.setScalar(Math.max(0.1, 1 - p.life));
        if (p.life > 1.2) {
          scene.remove(p.mesh);
          projectiles.splice(i, 1);
        }
      }
    },
  };
}