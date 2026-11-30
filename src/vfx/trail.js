import * as THREE from "three";

export function createTrail(scene) {
  const dots = [];
  const geometry = new THREE.CircleGeometry(0.04, 12);

  function update(dt, projectiles) {
    for (const p of projectiles) {
      const material = new THREE.MeshBasicMaterial({
        color: 0x66ddff,
        transparent: true,
        opacity: 0.7,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(p.mesh.position);
      scene.add(mesh);
      dots.push({ mesh, life: 0.35 });
    }

    for (let i = dots.length - 1; i >= 0; i--) {
      const d = dots[i];
      d.life -= dt;
      if (d.life <= 0) {
        scene.remove(d.mesh);
        d.mesh.material.dispose();
        dots.splice(i, 1);
      } else {
        d.mesh.material.opacity = 0.7 * (d.life / 0.35);
      }
    }
  }

  return { update };
}