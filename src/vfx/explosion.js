import * as THREE from "three";

const sparkGeo = new THREE.OctahedronGeometry(1, 0);
const ringGeo = new THREE.RingGeometry(0.8, 1, 32);
const flashGeo = new THREE.SphereGeometry(1, 12, 12);
const COLORS = [0xffaa22, 0xffdd55, 0xff6622];

export function createExplosions(scene) {
  const items = [];

  function add(mesh, props) {
    scene.add(mesh);
    items.push({ mesh, age: 0, ...props });
  }

  function mat(color, opacity) {
    return new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  function burst(x, y) {
    const flash = new THREE.Mesh(flashGeo, mat(0xfff2b0, 0.9));
    flash.position.set(x, y, 0);
    add(flash, { type: "flash", life: 0.25, size: 0.25 });

    const ring = new THREE.Mesh(ringGeo, mat(0xffaa22, 0.8));
    ring.position.set(x, y, 0.02);
    add(ring, { type: "ring", life: 0.4, size: 0.5 });

    for (let i = 0; i < 18; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.6 + Math.random() * 0.8;
      const spark = new THREE.Mesh(sparkGeo, mat(COLORS[i % 3], 1));
      spark.position.set(x, y, 0);
      add(spark, {
        type: "spark",
        life: 0.5 + Math.random() * 0.3,
        size: 0.02 + Math.random() * 0.025,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.sin(phi) * Math.sin(theta) * speed,
        vz: Math.cos(phi) * speed,
        spin: 4 + Math.random() * 8,
      });
    }
  }

  function update(dt) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.age += dt;
      const k = 1 - it.age / it.life;
      if (k <= 0) {
        scene.remove(it.mesh);
        it.mesh.material.dispose();
        items.splice(i, 1);
        continue;
      }
      it.mesh.material.opacity = k;
      if (it.type === "spark") {
        it.vy -= 1.2 * dt;
        it.mesh.position.x += it.vx * dt;
        it.mesh.position.y += it.vy * dt;
        it.mesh.position.z += it.vz * dt;
        it.mesh.rotation.x += it.spin * dt;
        it.mesh.rotation.y += it.spin * dt;
        it.mesh.scale.setScalar(it.size * (0.4 + k * 0.6));
      } else {
        it.mesh.scale.setScalar(it.size * (1.1 - k));
      }
    }
  }

  return { burst, update };
}