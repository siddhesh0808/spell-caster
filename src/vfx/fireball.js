import * as THREE from "three";

function radial(stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const glowTex = radial([[0, "rgba(255,140,30,0.55)"], [0.5, "rgba(255,70,0,0.2)"], [1, "rgba(255,40,0,0)"]]);
const bodyTex = radial([[0, "rgba(255,255,200,1)"], [0.25, "rgba(255,200,40,1)"], [0.6, "rgba(255,90,0,0.85)"], [1, "rgba(200,20,0,0)"]]);
const coreTex = radial([[0, "rgba(255,255,255,1)"], [0.5, "rgba(255,240,150,0.9)"], [1, "rgba(255,220,80,0)"]]);
const softTex = radial([[0, "rgba(255,255,255,1)"], [0.6, "rgba(255,255,255,0.4)"], [1, "rgba(255,255,255,0)"]]);

function sprite(tex, color = 0xffffff) {
  return new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
}

// Fireball with glow, flickering body, hot core and flame tongues. Scale it by the radius.
export function makeFireMesh() {
  const g = new THREE.Group();
  const glow = sprite(glowTex);
  const body = sprite(bodyTex);
  const core = sprite(coreTex);
  g.add(glow, body, core);

  const tongues = [];
  for (let i = 0; i < 4; i++) {
    const t = sprite(bodyTex, 0xff8833);
    tongues.push(t);
    g.add(t);
  }

  glow.onBeforeRender = () => {
    const t = performance.now() / 1000;
    glow.scale.setScalar(5 + Math.sin(t * 9) * 0.4);
    body.scale.setScalar(2.6 + Math.sin(t * 13 + 1) * 0.15);
    core.scale.setScalar(1.2 + Math.sin(t * 17) * 0.1);
    tongues.forEach((s, i) => {
      s.position.set(Math.cos(t * (6 + i * 2) + i * 2) * 0.35, Math.sin(t * (7 + i * 2) + i) * 0.35, 0);
      s.scale.setScalar(1.3 + Math.sin(t * 11 + i * 3) * 0.4);
    });
  };
  return g;
}

// Sparks and flame wisps flying off fireballs
export function createSparks(scene) {
  const live = [];
  const free = [];

  function spawn(x, y, vx, vy, life, size, kind) {
    const s = free.pop() || sprite(softTex);
    if (!s.parent) scene.add(s);
    s.visible = true;
    s.position.set(x, y, 0.01);
    s.userData = { vx, vy, life, t: 0, size, kind };
    s.scale.setScalar(size);
    live.push(s);
  }

  const rnd = (a, b) => a + Math.random() * (b - a);

  return {
    // x,y = fireball position, r = radius, vx,vy = its velocity (0,0 while charging)
    emit(x, y, r, vx, vy) {
      const sp = Math.hypot(vx, vy);
      const bx = sp ? -vx / sp : 0;
      const by = sp ? -vy / sp : 0;
      for (let i = 0; i < 2; i++) {
        spawn(
          x + rnd(-0.5, 0.5) * r, y + rnd(-0.5, 0.5) * r,
          bx * sp * rnd(0.1, 0.35) + rnd(-0.15, 0.15),
          by * sp * rnd(0.1, 0.35) + rnd(-0.1, 0.25),
          rnd(0.35, 0.6), r * rnd(1.6, 2.4), "flame"
        );
        const a = Math.random() * Math.PI * 2;
        const v = rnd(0.5, 1.4);
        spawn(
          x, y,
          bx * sp * 0.3 + Math.cos(a) * v,
          by * sp * 0.3 + Math.sin(a) * v,
          rnd(0.4, 0.9), (0.03 + r * 0.1) * rnd(0.6, 1.2), "spark"
        );
      }
    },
    burst(x, y) {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = rnd(0.5, 2.2);
        spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.4, 1), rnd(0.03, 0.07), "spark");
      }
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = rnd(0.1, 0.6);
        spawn(x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(0.4, 0.7), rnd(0.2, 0.4), "flame");
      }
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i];
        const d = s.userData;
        d.t += dt;
        const k = d.t / d.life;
        if (k >= 1) {
          s.visible = false;
          live.splice(i, 1);
          free.push(s);
          continue;
        }
        s.position.x += d.vx * dt;
        s.position.y += d.vy * dt;
        if (d.kind === "spark") {
          d.vy -= 0.8 * dt;
          s.material.color.setRGB(1, 1 - k * 0.6, 0.5 - k * 0.5);
          s.scale.setScalar(d.size * (1 - k * 0.5));
        } else {
          d.vy += 0.3 * dt;
          s.material.color.setRGB(1 - k * 0.3, 0.75 - k * 0.65, 0.2 - k * 0.2);
          s.scale.setScalar(d.size * (1 - k * 0.6));
        }
        s.material.opacity = (1 - k) * (d.kind === "spark" ? 1 : 0.7);
      }
    },
  };
}