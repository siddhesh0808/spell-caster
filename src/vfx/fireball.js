import * as THREE from "three";

// Lower = less glow around the ball (0 to 1)
const GLOW_OPACITY = 0.5;

function makeCanvas(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")];
}

function radial(stops, size = 128) {
  const [c, ctx] = makeCanvas(size);
  const h = size / 2;
  const g = ctx.createRadialGradient(h, h, 0, h, h, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// One flame shape, tip pointing up. Used for the wisps and for the pattern inside the ball.
const flamePath = new Path2D();
flamePath.moveTo(64, 122);
flamePath.bezierCurveTo(22, 104, 28, 62, 56, 42);
flamePath.bezierCurveTo(52, 28, 62, 14, 70, 6);
flamePath.bezierCurveTo(74, 26, 98, 50, 102, 80);
flamePath.bezierCurveTo(106, 104, 90, 122, 64, 122);
flamePath.closePath();

function makeFlameTex() {
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createLinearGradient(0, 6, 0, 122);
  g.addColorStop(0, "rgba(255,210,70,0.95)");
  g.addColorStop(0.5, "rgba(255,140,20,0.95)");
  g.addColorStop(1, "rgba(220,60,0,0.85)");
  ctx.fillStyle = g;
  ctx.fill(flamePath);
  return new THREE.CanvasTexture(c);
}

// The flames drawn on the ball (this layer spins slowly)
function makeSwirlTex() {
  const [c, ctx] = makeCanvas(256);
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.clip();
  const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 80);
  glow.addColorStop(0, "rgba(255,215,90,0.75)");
  glow.addColorStop(1, "rgba(255,170,40,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? "rgba(255,150,30,0.8)" : "rgba(255,200,70,0.85)";
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate((i * Math.PI) / 3 + 0.3);
    ctx.translate(0, -28);
    ctx.scale(0.75, 0.75);
    ctx.translate(-64, -64);
    ctx.fill(flamePath);
    ctx.restore();
  }
  return new THREE.CanvasTexture(c);
}

// Glossy shine spot on the upper left of the ball
function makeShineTex() {
  const [c, ctx] = makeCanvas(256);
  ctx.translate(88, 78);
  ctx.rotate(-0.7);
  ctx.scale(1, 0.55);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 40);
  g.addColorStop(0, "rgba(255,245,220,0.9)");
  g.addColorStop(1, "rgba(255,220,160,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(c);
}

const glowTex = radial([[0, "rgba(255,120,20,0.5)"], [0.5, "rgba(255,70,0,0.18)"], [1, "rgba(255,40,0,0)"]]);
const baseTex = radial(
  [
    [0, "rgba(255,150,40,1)"],
    [0.5, "rgba(240,85,10,1)"],
    [0.85, "rgba(185,35,0,1)"],
    [0.95, "rgba(130,15,0,1)"],
    [1, "rgba(110,10,0,0)"],
  ],
  256
);
const softTex = radial([[0, "rgba(255,255,255,1)"], [0.6, "rgba(255,255,255,0.4)"], [1, "rgba(255,255,255,0)"]]);
const flameTex = makeFlameTex();
const swirlTex = makeSwirlTex();
const shineTex = makeShineTex();

function sprite(tex, { additive = false, color = 0xffffff, opacity = 1 } = {}) {
  return new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      color,
      opacity,
      transparent: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    })
  );
}

// Glossy orange fireball with flames inside and flame tongues around it. Scale it by the radius.
export function makeFireMesh() {
  const g = new THREE.Group();

  const glow = sprite(glowTex, { additive: true, opacity: GLOW_OPACITY });
  glow.renderOrder = 0;

  const base = sprite(baseTex);
  base.renderOrder = 2;
  const swirl = sprite(swirlTex);
  swirl.renderOrder = 3;
  const shine = sprite(shineTex);
  shine.renderOrder = 5;
  g.add(glow, base, swirl, shine);

  // Flame tongues: odd ones in front of the ball, even ones behind it
  const wisps = [];
  for (let i = 0; i < 8; i++) {
    const s = sprite(flameTex);
    s.renderOrder = i % 2 ? 4 : 1;
    wisps.push({ s, size: 1.2 + (i % 3) * 0.2 });
    g.add(s);
  }

  glow.onBeforeRender = () => {
    const t = performance.now() / 1000;
    glow.scale.setScalar(4.2 + Math.sin(t * 9) * 0.3);
    base.scale.setScalar(2.2 + Math.sin(t * 13) * 0.06);
    swirl.scale.setScalar(2.2 + Math.sin(t * 13) * 0.06);
    shine.scale.setScalar(2.2);
    swirl.material.rotation = t * 1.2;
    wisps.forEach((w, i) => {
      const a = (i / wisps.length) * Math.PI * 2 + t * 0.6;
      const rad = 0.95 + Math.sin(t * 7 + i * 2) * 0.08;
      w.s.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      w.s.material.rotation = a - Math.PI / 2 + Math.sin(t * 9 + i) * 0.25;
      w.s.scale.setScalar(w.size * (1 + Math.sin(t * 11 + i * 3) * 0.2));
    });
  };
  return g;
}

// Sparks and flame wisps flying off fireballs
export function createSparks(scene) {
  const live = [];
  const free = [];

  function spawn(x, y, vx, vy, life, size, kind) {
    const s = free.pop() || sprite(softTex, { additive: true });
    if (!s.parent) scene.add(s);
    s.visible = true;
    s.material.color.setRGB(1, 0.55, 0.1);
    s.material.opacity = 0.5;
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
          rnd(0.35, 0.6), r * rnd(1.2, 1.8), "flame"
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
          s.material.color.setRGB(1, 0.75 - k * 0.5, 0.2 - k * 0.2);
          s.scale.setScalar(d.size * (1 - k * 0.5));
          s.material.opacity = (1 - k) * 0.9;
        } else {
          d.vy += 0.3 * dt;
          s.material.color.setRGB(1 - k * 0.3, 0.45 - k * 0.35, 0);
          s.scale.setScalar(d.size * (1 - k * 0.6));
          s.material.opacity = (1 - k) * 0.4;
        }
      }
    },
  };
}