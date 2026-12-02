import * as THREE from "three";

const FLOOR_Y = -0.9;
const FOG_COLOR = 0x9fd8e6;
const PLAZA_HALF = 2.2;
const HOUSE_X = 2.9;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function mat(color) {
  return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 1, metalness: 0 });
}

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  return m;
}

function cobbleTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#4a3320";
  g.fillRect(0, 0, 512, 512);
  const w = 512 / 9;
  const h = 51.2;
  const r = (h / 1.5) * 0.93;
  for (let row = -1; row <= 10; row++) {
    for (let col = -1; col <= 9; col++) {
      const cx = col * w + (row % 2 ? w / 2 : 0);
      const cy = row * h;
      g.fillStyle = `hsl(${22 + Math.random() * 10}, ${48 + Math.random() * 12}%, ${42 + Math.random() * 12}%)`;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = ((-90 + 60 * i) * Math.PI) / 180;
        const px = cx + Math.cos(a) * r * 0.95;
        const py = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();
    }
  }
  for (let i = 0; i < 70; i++) {
    g.fillStyle = "rgba(95,135,45,0.45)";
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 6, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function skyTexture() {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#2a9bc2");
  grad.addColorStop(0.45, "#6cc6dc");
  grad.addColorStop(0.61, "#9fd8e6");
  grad.addColorStop(1, "#9fd8e6");
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function house(w, h, d, wallColor, roofColor, rh) {
  const g = new THREE.Group();
  const beam = 0x5a3a22;
  g.add(box(w, h, d, wallColor, 0, h / 2, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(box(0.09, h, 0.09, beam, (sx * w) / 2, h / 2, (sz * d) / 2));
  }
  g.add(box(w + 0.03, 0.07, d + 0.03, beam, 0, h * 0.55, 0));
  g.add(box(w + 0.03, 0.07, d + 0.03, beam, 0, h, 0));

  const hd = d / 2 + 0.12;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(0, rh);
  shape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: w + 0.3, bevelEnabled: false });
  roofGeo.translate(0, 0, -(w + 0.3) / 2);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, mat(roofColor));
  roof.position.y = h;
  g.add(roof);

  g.add(box(0.2, 0.5, 0.2, 0xe8dfcf, w * 0.25, h + rh * 0.75, 0));
  g.add(box(0.38, 0.7, 0.05, 0x4a2f1c, 0, 0.35, d / 2 + 0.02));

  const win = (x, y) => {
    g.add(box(0.36, 0.42, 0.04, beam, x, y, d / 2 + 0.02));
    g.add(box(0.28, 0.34, 0.05, 0x5b7fa0, x, y, d / 2 + 0.03));
  };
  win(-w * 0.3, 0.5);
  win(w * 0.3, 0.5);
  if (h > 1.5) {
    win(-w * 0.3, h * 0.78);
    win(0, h * 0.78);
    win(w * 0.3, h * 0.78);
  }
  return g;
}

function autumnTree(x, z, s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.12 * s, 1.1 * s, 6), mat(0x6b4630));
  trunk.position.y = 0.55 * s;
  g.add(trunk);
  const spots = [
    [0, 1.45, 0, 0.62],
    [-0.38, 1.15, 0.12, 0.5],
    [0.4, 1.2, -0.1, 0.52],
    [0.05, 1.8, 0.05, 0.4],
  ];
  for (const [dx, dy, dz, r] of spots) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), mat(pick([0xe2552b, 0xf0782f, 0xd9441f])));
    m.position.set(dx * s, dy * s, dz * s);
    g.add(m);
  }
  g.position.set(x, FLOOR_Y, z);
  return g;
}

function pineTree(x, z, s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.4 * s, 6), mat(0x6b4630));
  trunk.position.y = 0.2 * s;
  g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.6 * s * (1 - i * 0.2), 0.75 * s, 7),
      mat(i % 2 ? 0x4ea03a : 0x6fc04a)
    );
    cone.position.y = (0.55 + i * 0.5) * s;
    g.add(cone);
  }
  g.position.set(x, FLOOR_Y, z);
  return g;
}

function lamp(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.3, 6), mat(0x1c1c22));
  pole.position.y = 0.65;
  g.add(pole);
  const lantern = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.18, 0.13),
    new THREE.MeshBasicMaterial({ color: 0xffd36b })
  );
  lantern.position.y = 1.38;
  g.add(lantern);
  g.add(box(0.18, 0.05, 0.18, 0x1c1c22, 0, 1.5, 0));
  g.position.set(x, FLOOR_Y, z);
  return g;
}

function flowerBed(x, z) {
  const g = new THREE.Group();
  g.add(box(0.5, 0.1, 1.2, 0x5a3a22, 0, 0.05, 0));
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.05, 0),
      mat(pick([0xff5a7a, 0xffffff, 0xffd34a, 0xe0314b]))
    );
    f.position.set(rand(-0.2, 0.2), 0.16, rand(-0.5, 0.5));
    g.add(f);
  }
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), mat(0x5fb23c));
  bush.position.set(0, 0.2, rand(-0.3, 0.3));
  g.add(bush);
  g.position.set(x, FLOOR_Y, z);
  return g;
}

export function createWorld(scene) {
  scene.fog = new THREE.Fog(FOG_COLOR, 8, 50);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9a070, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1d0, 2.2);
  sun.position.set(-5, 8, 6);
  scene.add(sun);

  const skyGroup = new THREE.Group();
  const far = new THREE.Group();
  const near = new THREE.Group();
  scene.add(skyGroup, far, near);

  // sky
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(130, 30),
    new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false })
  );
  sky.position.set(0, 3, -45);
  skyGroup.add(sky);

  const sunBall = new THREE.Mesh(
    new THREE.SphereGeometry(1.2, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false })
  );
  sunBall.position.set(-6, 9, -44);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, fog: false })
  );
  halo.position.copy(sunBall.position);
  skyGroup.add(sunBall, halo);

  const clouds = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false })
    );
    c.scale.set(rand(3, 6), rand(0.15, 0.3), 0.5);
    c.position.set(rand(-25, 25), rand(4, 11), -40);
    c.userData.speed = rand(0.3, 0.7);
    skyGroup.add(c);
    clouds.push(c);
  }

  // far layer
  for (const [x, r, h, col] of [
    [-16, 10, 8, 0x7aa08a],
    [-5, 8, 6, 0x86ad94],
    [9, 11, 9, 0x7aa08a],
    [20, 8, 6, 0x86ad94],
  ]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat(col));
    m.position.set(x, FLOOR_Y + h / 2, -42);
    far.add(m);
  }
  const hall = house(5, 2.6, 3, 0xefe3cc, 0xc9602f, 1.4);
  hall.position.set(0, FLOOR_Y, -34);
  far.add(hall);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 4, 8), mat(0xd9aa62));
  tower.position.set(3.8, FLOOR_Y + 2, -37);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.6, 8), mat(0x3f8f7a));
  towerRoof.position.set(3.8, FLOOR_Y + 4.8, -37);
  far.add(tower, towerRoof);

  // ground
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 120), mat(0x7cc24d));
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(0, FLOOR_Y - 0.02, -40);
  near.add(grass);

  const tex = cobbleTexture();
  tex.repeat.set(2.2, 35);
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(PLAZA_HALF * 2, 80),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1, metalness: 0 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, FLOOR_Y, -35);
  near.add(plaza);

  for (const sx of [-1, 1]) {
    near.add(box(0.18, 0.12, 80, 0x6e7378, sx * (PLAZA_HALF + 0.09), FLOOR_Y + 0.05, -35));
  }

  // houses: left faces +x, right faces -x
  const walls = [0xefe3cc, 0xe8d3b0, 0xf2ead8];
  const roofs = [0xd8703a, 0xc9602f, 0xe08a45];
  const houseSpots = [
    [-1, -11.5],
    [-1, -19],
    [-1, -26.5],
    [1, -9.5],
    [1, -17],
    [1, -24.5],
  ];
  for (const [side, z] of houseSpots) {
    const d = 2.2;
    const h = rand(1.2, 2.2);
    const hs = house(2.6, h, d, pick(walls), pick(roofs), rand(0.9, 1.3));
    hs.position.set(side * (HOUSE_X + d / 2), FLOOR_Y, z);
    hs.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    near.add(hs);
  }

  // trees
  for (const [x, z, s] of [
    [-3.1, -15.2, 2.0],
    [-3.1, -22.7, 2.2],
    [3.0, -6.5, 1.5],
    [3.1, -13.2, 1.9],
    [3.2, -28.2, 2.3],
  ]) near.add(autumnTree(x, z, s));
  for (const [x, z, s] of [
    [-3.1, -8.8, 1.7],
    [-3.1, -30, 2.4],
    [3.1, -21, 1.8],
    [3.1, -33, 2.6],
  ]) near.add(pineTree(x, z, s));

  // lamps and flower beds
  for (const z of [-7, -13, -20, -27]) {
    near.add(lamp(-(PLAZA_HALF + 0.3), z));
    near.add(lamp(PLAZA_HALF + 0.3, z - 3));
  }
  near.add(flowerBed(-2.55, -9));
  near.add(flowerBed(2.55, -12));
  near.add(flowerBed(-2.55, -16));
  near.add(flowerBed(2.55, -19));

  // falling leaves
  const leafGeo = new THREE.PlaneGeometry(0.08, 0.055);
  const leaves = [];
  function resetLeaf(m, anywhere) {
    const z = rand(-14, -2);
    const half = 0.2 * (5 - z);
    m.position.set(rand(-half, half), anywhere ? rand(FLOOR_Y, 3.5) : 3.6, z);
  }
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(
      leafGeo,
      new THREE.MeshBasicMaterial({ color: pick([0xe2552b, 0xf0782f, 0xf2a03a]), side: THREE.DoubleSide })
    );
    m.userData = { phase: rand(0, 6), fall: rand(0.2, 0.45), spin: rand(1, 4) };
    resetLeaf(m, true);
    scene.add(m);
    leaves.push(m);
  }

  let t = 0;
  function update(dt, handX = 0) {
    t += dt;
    for (const c of clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 28) c.position.x = -28;
    }
    for (const m of leaves) {
      const u = m.userData;
      m.position.y -= u.fall * dt;
      m.position.x += Math.sin(t * 1.5 + u.phase) * 0.15 * dt;
      m.rotation.x += u.spin * dt;
      m.rotation.z += u.spin * 0.7 * dt;
      if (m.position.y < FLOOR_Y) resetLeaf(m, false);
    }
    const k = 1 - Math.exp(-dt * 4);
    skyGroup.position.x += (-handX * 0.08 - skyGroup.position.x) * k;
    far.position.x += (-handX * 0.2 - far.position.x) * k;
    near.position.x += (-handX * 0.35 - near.position.x) * k;
  }

  return { update };
}