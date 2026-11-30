import * as THREE from "three";

export function createExplosions(scene) {
  const particles = [];
  const geometry = new THREE.CircleGeometry(0.03, 8);
  const COUNT = 14;
  const SPEED = 0.9;
  const LIFE = 0.5;

  function burst(x, y) {
    for (let i = 0; i < COUNT; i++) {
      const angle = (i / COUNT) * Math.PI * 2 + Math.random() * 0.4;
      const speed = SPEED * (0.5 + Math.random() * 0.8);
      const material = new THREE.MeshBasicMaterial({
        color: 0xffaa22,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, 0);
      scene.add(mesh);
      particles.push({
        mesh,
        life: LIFE,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      });
    }
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        particles.splice(i, 1);
      } else {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.material.opacity = p.life / LIFE;
      }
    }
  }

  return { burst, update };
}