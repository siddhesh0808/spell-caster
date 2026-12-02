import * as THREE from "three";

const geo = new THREE.IcosahedronGeometry(1, 0);

export function createTrail(scene) {
  const dots = [];

  function spawn(x, y, z, size, color, opacity, life) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    scene.add(mesh);
    dots.push({ mesh, age: 0, life, size, opacity });
  }

  function update(dt, projectiles) {
    for (const p of projectiles) {
      const pos = p.mesh.position;
      spawn(pos.x + (Math.random() - 0.5) * 0.03, pos.y + (Math.random() - 0.5) * 0.03, pos.z + (Math.random() - 0.5) * 0.08, 0.035, 0x66ddff, 0.8, 0.35);
      spawn(pos.x, pos.y, pos.z - 0.03, 0.075, 0x2a8cff, 0.3, 0.45);
    }
    for (let i = dots.length - 1; i >= 0; i--) {
      const d = dots[i];
      d.age += dt;
      const k = 1 - d.age / d.life;
      if (k <= 0) {
        scene.remove(d.mesh);
        d.mesh.material.dispose();
        dots.splice(i, 1);
        continue;
      }
      d.mesh.scale.setScalar(d.size * k);
      d.mesh.material.opacity = d.opacity * k;
      d.mesh.rotation.x += dt * 4;
      d.mesh.rotation.y += dt * 3;
    }
  }

  return { update };
}