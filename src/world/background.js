import * as THREE from "three";

function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#050820");
  g.addColorStop(0.5, "#1a1060");
  g.addColorStop(0.8, "#5a2a9a");
  g.addColorStop(1, "#c04a9a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function cityTexture(base, edge, windowColors, minH, maxH, centerLow) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d");
  let x = 0;
  while (x < 1024) {
    const w = 40 + Math.random() * 70;
    let h = minH + Math.random() * (maxH - minH);
    if (centerLow && x + w / 2 > 380 && x + w / 2 < 680) h *= 0.3;
    const top = 1024 - h;
    ctx.fillStyle = base;
    ctx.fillRect(x, top, w, h);
    if (Math.random() < 0.3) ctx.fillRect(x + w / 2 - 2, top - 50, 4, 50);
    for (let wy = top + 12; wy < 1010; wy += 16) {
      for (let wx = x + 7; wx < x + w - 9; wx += 13) {
        if (Math.random() < 0.3) {
          ctx.fillStyle = windowColors[Math.floor(Math.random() * windowColors.length)];
          ctx.fillRect(wx, wy, 5, 8);
        }
      }
    }
    ctx.fillStyle = edge;
    ctx.fillRect(x, top, w, 3);
    x += w + 2;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function floorTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#2a1a6a");
  g.addColorStop(1, "#0a0620");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(0,200,255,0.55)";
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const y = 256 * t * t;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,60,200,0.45)";
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(512 + i * 12, 0);
    ctx.lineTo(512 + i * 110, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function flat(w, h, color, opacity, x, y, z) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
  );
  m.position.set(x, y, z);
  return m;
}

export function createWorld(scene) {
  // Sky
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: skyTexture() })
  );
  sky.position.z = -3;
  scene.add(sky);

  // Stars
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const starGeo = new THREE.CircleGeometry(0.007, 6);
  for (let i = 0; i < 60; i++) {
    const s = new THREE.Mesh(starGeo, starMat);
    s.position.set(Math.random() * 2 - 1, 0.1 + Math.random() * 0.9, -2.9);
    s.scale.x = 0.75;
    scene.add(s);
  }

  // Moon with glow
  const moon = new THREE.Group();
  moon.position.set(0.35, 0.55, -2.8);
  moon.scale.x = 0.75;
  for (const [r, o] of [[0.34, 0.06], [0.26, 0.08], [0.2, 0.12]]) {
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(r, 48),
      new THREE.MeshBasicMaterial({ color: 0x9a8aff, transparent: true, opacity: o })
    );
    moon.add(glow);
  }
  moon.add(
    new THREE.Mesh(
      new THREE.CircleGeometry(0.15, 48),
      new THREE.MeshBasicMaterial({ color: 0xe8e4ff })
    )
  );
  scene.add(moon);

  // Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 0.18 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    for (const [dx, r] of [[-0.08, 0.06], [0, 0.09], [0.09, 0.055]]) {
      const c = new THREE.Mesh(new THREE.CircleGeometry(r, 16), cloudMat);
      c.position.x = dx;
      g.add(c);
    }
    g.scale.x = 0.75;
    g.position.set(Math.random() * 2 - 1, 0.35 + Math.random() * 0.5, -2.6);
    g.userData.vx = 0.015 + Math.random() * 0.02;
    scene.add(g);
    clouds.push(g);
  }

  // Far city (dim) and near city (bright neon)
  const far = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: cityTexture("#1b1450", "#5a3aff", ["#3a4aff", "#7a4aff"], 250, 520, false),
      transparent: true,
    })
  );
  far.position.set(0, 0.45, -2.5);
  scene.add(far);

  const near = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({
      map: cityTexture("#100a30", "#00e5ff", ["#ffd36a", "#00e5ff", "#ff4fd8"], 300, 820, true),
      transparent: true,
    })
  );
  near.position.set(0, 0.45, -2);
  scene.add(near);

  // Floor with neon grid
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 0.55),
    new THREE.MeshBasicMaterial({ map: floorTexture() })
  );
  floor.position.set(0, -0.725, -1);
  scene.add(floor);

  // Neon lines at the horizon (these pulse)
  const horizonGlow = flat(2, 0.07, 0xff3ccf, 0.3, 0, -0.45, -0.95);
  const horizonLine = flat(2, 0.012, 0x00e5ff, 1, 0, -0.45, -0.9);
  scene.add(horizonGlow, horizonLine);

  // Side platforms with neon rails
  const neon = [];
  for (const x of [-0.72, 0.72]) {
    scene.add(flat(0.65, 0.05, 0x1a1245, 1, x, -0.33, -1.5));
    const top = flat(0.65, 0.01, 0x00e5ff, 1, x, -0.305, -1.45);
    const bottom = flat(0.65, 0.008, 0xff3ccf, 1, x, -0.355, -1.45);
    scene.add(top, bottom);
    neon.push(top, bottom);
  }
  neon.push(horizonLine);

  let time = 0;
  function update(dt) {
    time += dt;
    for (const c of clouds) {
      c.position.x += c.userData.vx * dt;
      if (c.position.x > 1.3) c.position.x = -1.3;
    }
    const pulse = 0.75 + 0.25 * Math.sin(time * 2.5);
    for (const n of neon) n.material.opacity = pulse;
    horizonGlow.material.opacity = 0.2 + 0.15 * Math.sin(time * 2.5);
  }

  return { update };
}