import * as THREE from "three";

const FLOOR_Y = -0.9;
const STREET_HALF = 1.0;

function rand(a, b) {
  return a + Math.random() * (b - a);
}

function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#050820");
  g.addColorStop(0.35, "#1a1060");
  g.addColorStop(0.55, "#5a2a9a");
  g.addColorStop(0.62, "#c04a9a");
  g.addColorStop(1, "#c04a9a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function windowTile(colors) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0d0830";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 8; y < 124; y += 16) {
    for (let x = 8; x < 124; x += 16) {
      if (Math.random() < 0.35) {
        ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
        ctx.fillRect(x, y, 8, 10);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function floorTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#140a3c";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.anisotropy = 8;
  return tex;
}

function makeBuilding(x, z, w, h, d, tiles, edgeColor) {
  const tile = tiles[Math.floor(Math.random() * tiles.length)];
  const front = tile.clone();
  front.needsUpdate = true;
  front.repeat.set(w / 0.45, h / 0.6);
  const side = tile.clone();
  side.needsUpdate = true;
  side.repeat.set(d / 0.45, h / 0.6);
  const dark = new THREE.MeshBasicMaterial({ color: 0x0a0624 });
  const mats = [
    new THREE.MeshBasicMaterial({ map: side }),
    new THREE.MeshBasicMaterial({ map: side }),
    dark,
    dark,
    new THREE.MeshBasicMaterial({ map: front }),
    dark,
  ];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  mesh.position.set(x, FLOOR_Y + h / 2, z);
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry),
    new THREE.LineBasicMaterial({ color: edgeColor })
  );
  mesh.add(edges);
  return mesh;
}

export function createWorld(scene) {
  scene.fog = new THREE.Fog(0x6a2f9a, 7, 55);

  const skyGroup = new THREE.Group();
  const farGroup = new THREE.Group();
  const nearGroup = new THREE.Group();
  scene.add(skyGroup, farGroup, nearGroup);

  // Sky
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false })
  );
  sky.position.set(0, 2.5, -40);
  skyGroup.add(sky);

  // Stars
  const starPos = [];
  for (let i = 0; i < 120; i++) starPos.push(rand(-9, 9), rand(2, 12), -39);
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  skyGroup.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })
    )
  );

  // Moon with glow
  const moon = new THREE.Group();
  moon.position.set(2.9, 7, -36);
  moon.scale.x = 0.75;
  for (const [r, o, z] of [[2.8, 0.06, -0.3], [2.1, 0.08, -0.2], [1.64, 0.12, -0.1]]) {
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(r, 48),
      new THREE.MeshBasicMaterial({ color: 0x9a8aff, transparent: true, opacity: o, depthWrite: false, fog: false })
    );
    glow.position.z = z;
    moon.add(glow);
  }
  moon.add(
    new THREE.Mesh(
      new THREE.CircleGeometry(1.23, 48),
      new THREE.MeshBasicMaterial({ color: 0xe8e4ff, fog: false })
    )
  );
  skyGroup.add(moon);

  // Clouds
  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0x8a5cff,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    fog: false,
  });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    for (const [dx, r] of [[-0.6, 0.45], [0, 0.65], [0.65, 0.4]]) {
      const c = new THREE.Mesh(new THREE.CircleGeometry(r, 16), cloudMat);
      c.position.x = dx;
      g.add(c);
    }
    g.scale.x = 0.75;
    g.position.set(rand(-9, 9), rand(3.5, 7.5), -32);
    g.userData.vx = rand(0.15, 0.3);
    skyGroup.add(g);
    clouds.push(g);
  }

  // Buildings
  const tiles = [
    windowTile(["#ffd36a", "#00e5ff"]),
    windowTile(["#00e5ff", "#ff4fd8", "#ffffff"]),
    windowTile(["#ff4fd8", "#a066ff", "#ffd36a"]),
  ];
  const edgeColors = [0x00e5ff, 0xff4fd8, 0xa066ff];
  const edge = () => edgeColors[Math.floor(Math.random() * edgeColors.length)];

  // Two rows of towers along the street
  for (const side of [-1, 1]) {
    let z = -1.6;
    while (z > -22) {
      const w = rand(0.7, 1.2);
      const d = rand(1.2, 2.2);
      const h = rand(2.5, 6);
      nearGroup.add(makeBuilding(side * (STREET_HALF + w / 2), z - d / 2, w, h, d, tiles, edge()));
      z -= d + rand(0.1, 0.5);
    }
  }

  // Far skyline (lower in the middle so the moon stays visible)
  for (let x = -8; x < 8; x += 1.2) {
    const w = rand(0.8, 1.4);
    const h = Math.abs(x) < 2.5 ? rand(2, 4.5) : rand(3.5, 9);
    farGroup.add(makeBuilding(x, -27, w, h, 1.2, tiles, edge()));
  }

  // Floor with neon grid
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ map: floorTexture() })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, FLOOR_Y - 0.01, -22);
  scene.add(floor);

  // Glowing kerb strips on both sides of the street
  const strips = [];
  for (const x of [-STREET_HALF + 0.05, STREET_HALF - 0.05]) {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(0.04, 60),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true })
    );
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, FLOOR_Y + 0.005, -22);
    scene.add(s);
    strips.push(s);
  }

  let time = 0;
  let shift = 0;
  function update(dt, handX = 0) {
    time += dt;
    for (const c of clouds) {
      c.position.x += c.userData.vx * dt;
      if (c.position.x > 11) c.position.x = -11;
    }
    shift += (handX - shift) * Math.min(1, dt * 4);
    skyGroup.position.x = -shift * 0.13;
    farGroup.position.x = -shift * 0.16;
    nearGroup.position.x = -shift * 0.13;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.5);
    for (const s of strips) s.material.opacity = pulse;
  }

  return { update };
}