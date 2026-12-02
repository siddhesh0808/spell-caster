import * as THREE from "three";
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";
import { toWorld } from "./vision/mapper.js";
import { getHandPose } from "./vision/handPose.js";
import { drawDebug } from "./vision/debugView.js";
import { classifyGesture } from "./gestures/classifier.js";
import { createProjectileManager } from "./spells/projectileManager.js";
import { createHud } from "./ui/hud.js";
import { createTargets } from "./world/targets.js";
import { createTrail } from "./vfx/trail.js";
import { createExplosions } from "./vfx/explosion.js";
import { makeFireMesh, createSparks } from "./vfx/fireball.js";
import { createTopHud } from "./ui/topHud.js";
import { createWorld } from "./world/background.js";
import { sfx, startMusic, toggleMute } from "./audio/sound.js";
import { showMenu } from "./ui/menu.js";

const W = 800;
const H = 600;

const renderer = new THREE.WebGLRenderer({ alpha: true });
renderer.setSize(W, H, false);
renderer.domElement.style.cssText = "pointer-events:none";
renderer.domElement.classList.add("stage");
document.body.appendChild(renderer.domElement);

const hud = createHud();
const topHud = createTopHud();
const oldHud = document.getElementById("hud");
if (oldHud) oldHud.style.display = "none";

window.addEventListener("keydown", (e) => {
  if (e.key === "m" || e.key === "M") toggleMute();
});

let mana = 1;
let exhausted = false;
let timeLeft = 60;
let highScore = Number(localStorage.getItem("highScore")) || 0;
let gameOver = false;

// ---------- Loading screen ----------
const spinStyle = document.createElement("style");
spinStyle.textContent = "@keyframes spin{to{transform:rotate(360deg)}}";
document.head.appendChild(spinStyle);
const loadScreen = document.createElement("div");
loadScreen.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:#0a0a1a;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;color:white";
loadScreen.innerHTML = "<div style='font-size:48px;font-weight:bold;margin-bottom:30px'>Spell Caster</div>";
const spinner = document.createElement("div");
spinner.style.cssText = "width:50px;height:50px;border:6px solid #333;border-top-color:#00ccff;border-radius:50%;animation:spin 1s linear infinite;margin-bottom:20px";
const loadText = document.createElement("div");
loadText.style.cssText = "font-size:22px;margin-bottom:20px";
const startBtn = document.createElement("button");
startBtn.textContent = "START";
startBtn.style.cssText = "display:none;font-size:28px;padding:12px 50px;border:none;border-radius:8px;background:#00ccff;color:#000;cursor:pointer";
loadScreen.append(spinner, loadText, startBtn);
document.body.appendChild(loadScreen);

// ---------- Timer and game over ----------
const timerLabel = document.createElement("div");
timerLabel.style.cssText = "position:fixed;top:10px;left:10px;font:28px sans-serif;color:white;background:black;padding:4px 12px";
timerLabel.textContent = "time: 60";
timerLabel.style.display = "none";
document.body.appendChild(timerLabel);
const comboLabel = document.createElement("div");
comboLabel.style.cssText = "position:fixed;top:18%;left:50%;transform:translateX(-50%);font:bold 64px sans-serif;color:#ffdd33;text-shadow:0 0 12px #ff6600,0 0 4px #000;z-index:70;pointer-events:none;opacity:0;transition:opacity 0.3s";
document.body.appendChild(comboLabel);


const overScreen = document.createElement("div");
overScreen.style.cssText = `display:none;align-items:center;justify-content:center;text-align:center;font:40px sans-serif;color:white;background:rgba(0,0,0,0.75);cursor:pointer;z-index:100`;
overScreen.onclick = () => startRound();
document.body.appendChild(overScreen);
overScreen.classList.add("stage");

// ---------- Right side panel ----------
const panel = document.createElement("div");
panel.style.cssText = `position:fixed;top:0;left:${W + 20}px;width:300px;font:16px sans-serif;color:white`;
document.body.appendChild(panel);
panel.style.display = "none";

function box(html) {
  const d = document.createElement("div");
  d.style.cssText = "background:#14142a;border:1px solid #2a2a4a;border-radius:8px;padding:10px 12px;margin-bottom:10px";
  d.innerHTML = html;
  panel.appendChild(d);
  return d;
}

const gestureBox = box("gesture: none");
gestureBox.style.fontSize = "22px";
const scoreBox = box("score: 0");
scoreBox.style.fontSize = "22px";
const manaBox = box("mana");
const manaBar = document.createElement("div");
manaBar.style.cssText = "margin-top:6px;width:100%;height:14px;background:#333";
const manaFill = document.createElement("div");
manaFill.style.cssText = "height:100%;width:100%;background:#00aaff";
manaBar.appendChild(manaFill);
manaBox.appendChild(manaBar);

const fireBox = box(
  "<b style='font-size:20px'>Fireball</b><br>" +
  "<span style='color:#ffaa44'>Point to charge, move toward target, close finger to shoot</span><br>" +
  "<small style='color:#aaa'>Longer charge = bigger and stronger.</small>"
);

function setGesture(g) {
  hud.setGesture(g);
  gestureBox.textContent = "gesture: " + g;
  fireBox.style.borderColor = g === "point" ? "#ff8800" : "#2a2a4a";
}

// ---------- Scene ----------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(22.62, 1, 0.1, 100);
camera.position.set(0, -0.35, 5);
camera.setViewOffset(1, 1, 0, -0.175, 1, 1);

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.05, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0xff3300 })
);
scene.add(ball);
const projectiles = createProjectileManager(scene);

// Gesture smoothing: a gesture counts after 4 frames in a row
let candidate = "none";
let candCount = 0;
let stable = "none";
let handX = 0;

// ---------- Fireball ----------

const chargeBall = makeFireMesh();
chargeBall.visible = false;
scene.add(chargeBall);

// Aim line: shows where the fireball will go
const aimLine = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
  new THREE.LineBasicMaterial({ color: 0xffdd33 })
);
aimLine.frustumCulled = false;
aimLine.visible = false;
scene.add(aimLine);

const fireballs = [];
let charging = false;
let charge = 0;
let fx = 0, fy = 0;
let aimX = 0, aimY = 1;
let ax = 0, ay = 0;
let lastPointTime = 0;
let needRelease = false;
let moveHist = [];
let missFrames = 0;
let last = 0;
let lastBeam = 0;

const FIRE_SPEED = 2.0;
const MAX_CHARGE_RADIUS = 0.3;
const MIN_CHARGE = 0.3;
const DRIFT_LIMIT = 0.45;
const MAX_CHARGE_TIME = 3.5;

function chargeRadius() {
  return Math.min(MAX_CHARGE_RADIUS, 0.05 + charge * 0.07);
}

function cancelCharge() {
  charging = false;
  charge = 0;
  chargeBall.visible = false;
  aimLine.visible = false;
  moveHist = [];
  missFrames = 0;
}

// Works out position and direction from hand history.
// delay = how many ms before the last "point" frame to read (skips the finger-closing motion).
function computeAim(delay) {
  const cutoff = lastPointTime - delay;
  const old = moveHist.filter((s) => s.t <= cutoff);
  if (!old.length) return { x: fx, y: fy, dx: aimX, dy: aimY };
  const last = old[old.length - 1];
  let dx = last.ax;
  let dy = last.ay;
  const first = old.find((s) => s.t >= last.t - 250);
  if (first && first !== last) {
    const mx = (last.x - first.x) * 400;
    const my = (last.y - first.y) * 300;
    const len = Math.hypot(mx, my);
    if (len > 25) {
      dx = mx / len;
      dy = my / len;
    }
  }
  return { x: last.x, y: last.y, dx, dy };
}

function releaseFireball() {
  if (charge < MIN_CHARGE) {
    cancelCharge();
    return;
  }
  const a = computeAim(100);
  const r = chargeRadius();
  const mesh = makeFireMesh();
  mesh.scale.setScalar(r);
  mesh.position.set(a.x, a.y, 0);
  scene.add(mesh);
  fireballs.push({
    mesh,
    r,
    damage: 1 + charge * 2,
    vx: a.dx * FIRE_SPEED,
    vy: a.dy * FIRE_SPEED,
    life: 0,
  });
  shots++;
  sfx.bolt();
  cancelCharge();
}

let score = 0;
let shake = 0;
let slowUntil = 0;
let hits = 0, shots = 0, combo = 0, lastHitTime = 0;
const explosions = createExplosions(scene);
const sparks = createSparks(scene);
const targets = createTargets(scene, 3, (x, y) => explosions.burst(x, y));
const trail = createTrail(scene);
const world = createWorld(scene);
function floatText(text, x, y, color) {
  const v = new THREE.Vector3(x, y, 0).project(camera);
  const r = renderer.domElement.getBoundingClientRect();
  const el = document.createElement("div");
  el.textContent = text;
  el.style.cssText = "position:fixed;font:bold 36px sans-serif;pointer-events:none;z-index:70;transform:translate(-50%,-50%);text-shadow:0 0 6px #000;transition:transform 0.8s ease-out,opacity 0.8s;color:" + color;
  el.style.left = r.left + ((v.x + 1) / 2) * r.width + "px";
  el.style.top = r.top + ((1 - v.y) / 2) * r.height + "px";
  document.body.appendChild(el);
  void el.offsetWidth;
  el.style.transform = "translate(-50%,-150px)";
  el.style.opacity = "0";
  setTimeout(() => el.remove(), 850);
}

function onHit(kind, x, y) {
  lastHitTime = performance.now();
  if (kind === "bomb") {
    timeLeft = Math.max(0, timeLeft - 3);
    combo = 0;
    comboLabel.textContent = "BOMB! -3s";
        floatText("-3s", x, y, "#ff4444");
    comboLabel.style.opacity = "1";
    sfx.hit();
    return;
  }
  combo++;
  hits++;
  const mult = Math.min(4, combo);
  let points = mult;
  timeLeft = Math.min(99, timeLeft + 0.5);
  if (kind === "golden") {
    points = 5;
    timeLeft = Math.min(99, timeLeft + 1.5);
    comboLabel.textContent = "GOLDEN +5!";
    comboLabel.style.opacity = "1";
  } else if (mult >= 2) {
    comboLabel.textContent = "x" + mult + " COMBO!";
    comboLabel.style.opacity = "1";
  }
  score += points;
    floatText("+" + points, x, y, kind === "golden" ? "#ffdd33" : "#ffffff");
  hud.setScore(score);
  scoreBox.textContent = "score: " + score;
  sfx.hit();
  mana = Math.min(1, mana + 0.1);
  if (exhausted && mana >= 0.3) exhausted = false;
}

function updateFireballs(dt) {
  for (let i = fireballs.length - 1; i >= 0; i--) {
    const f = fireballs[i];
    f.life += dt;
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.y += f.vy * dt;
    const px = f.mesh.position.x;
    const py = f.mesh.position.y;
    sparks.emit(px, py, f.r, f.vx, f.vy);

    let touched = false;
    for (const t of targets.targets) {
      if (Math.hypot(t.position.x - px, t.position.y - py) < f.r + t.userData.hitR) {
        touched = true;
        break;
      }
    }
    if (touched) {
      const R = f.r * 2 + 0.12;
      let kills = 0;
      for (let j = targets.targets.length - 1; j >= 0; j--) {
        const t = targets.targets[j].position;
        const hr = targets.targets[j].userData.hitR;
        if (Math.hypot(t.x - px, t.y - py) < R) {
          const kind = targets.targets[j].userData.kind;
          const tx = t.x, ty = t.y;
          targets.kill(j);
          onHit(kind, tx, ty);
          if (kind !== "bomb") kills++;
        }
      }
      explosions.burst(px, py);
      sparks.burst(px, py);
shake = Math.max(shake, 0.03 + f.r * 0.2);
      if (kills >= 2) {
        timeLeft = Math.min(99, timeLeft + (kills - 1));
        slowUntil = performance.now() + 400;
        floatText(kills + " KILLS!", px, py + 0.15, "#ff8800");
      }
    }
    if (touched || f.life > 2.5 || Math.abs(px) > 1.5 || Math.abs(py) > 1.5) {
      scene.remove(f.mesh);
      f.mesh.material.dispose();
      f.mesh.children[0].material.dispose();
      fireballs.splice(i, 1);
    }
  }
}
let spell = "fireball";
async function startRound() {
  overScreen.style.display = "none";
  gameOver = true;
  spell = await showMenu();
  for (const f of fireballs) scene.remove(f.mesh);
  fireballs.length = 0;
  cancelCharge();
  score = 0;
  hits = 0;
  shots = 0;
  combo = 0;
  lastHitTime = 0;
  timeLeft = 60;
  mana = 1;
  exhausted = false;
  needRelease = false;
  shake = 0;
  slowUntil = 0;
  stable = "none";
  candidate = "none";
  candCount = 0;
  comboLabel.style.opacity = "0";
  hud.setScore(0);
  scoreBox.textContent = "score: 0";
  last = performance.now();
  gameOver = false;
}
function aimDir(lm, from, to) {
  const a = toWorld(lm[from]);
  const b = toWorld(lm[to]);
  const dx = (b.x - a.x) * 400;
  const dy = (b.y - a.y) * 300;
  const len = Math.hypot(dx, dy) || 1;
  return { dx: dx / len, dy: dy / len };
}

async function main() {
  loadText.textContent = "Allow the camera when asked...";
  const video = await startCamera();
  video.style.cssText += ";position:fixed;bottom:10px;right:10px;width:240px;height:180px;z-index:60";
  loadText.textContent = "Loading hand tracking...";
  const handLandmarker = await loadHandModel();
  spinner.style.display = "none";
  loadText.textContent = "Ready! Point to charge a fireball, move toward the target, close your finger to shoot. Press M to mute.";
  startBtn.style.display = "block";
  await new Promise((r) => { startBtn.onclick = r; });
  loadScreen.style.display = "none";
  startMusic();
    await startRound();

  startTracking(video, handLandmarker, (landmarks) => {
    if (gameOver) return;
    const now = performance.now();
    const p = toWorld(landmarks[8]);
    ball.position.set(p.x, p.y, 0);
    handX = p.x;
    drawDebug(landmarks);

    const raw = classifyGesture(landmarks);
    if (raw === candidate) candCount++;
    else {
      candidate = raw;
      candCount = 1;
    }
    if (candCount >= 4) stable = candidate;
    const g = stable;
    setGesture(g);

    if (raw !== "point") needRelease = false;

    // Starting a charge needs the stable gesture. Continuing uses the raw one (fast release).
    const pointNow = charging ? raw === "point" : g === "point";

    if (pointNow) {
      missFrames = 0;
      if (!exhausted && !needRelease) {
        const pose = getHandPose(landmarks);
        const d = aimDir(landmarks, 5, 8);
        aimX = d.dx;
        aimY = d.dy;
        fx = p.x;
        fy = p.y;
        lastPointTime = now;
        if (!charging) {
          charging = true;
          charge = 0;
          chargeBall.visible = true;
          aimLine.visible = true;
          moveHist = [];
          ax = pose.x;
          ay = pose.y;
        } else if (Math.hypot(pose.x - ax, pose.y - ay) > DRIFT_LIMIT) {
          cancelCharge();
          needRelease = true;
        } else {
          ax += (pose.x - ax) * 0.05;
          ay += (pose.y - ay) * 0.05;
        }
        if (charging) {
          moveHist.push({ x: p.x, y: p.y, ax: d.dx, ay: d.dy, t: now });
          while (moveHist.length && moveHist[0].t < now - 700) moveHist.shift();
        }
      }
    } else if (charging) {
      missFrames++;
      if (missFrames >= 2) releaseFireball();
    }
  });

  last = performance.now();
  function draw() {
    const now = performance.now();
    const realDt = (now - last) / 1000;
    const dt = now < slowUntil ? realDt * 0.3 : realDt;
    projectiles.update(dt);
    targets.update(dt);
    trail.update(dt, projectiles.projectiles);
    explosions.update(dt);
    sparks.update(dt);
    updateFireballs(dt);
    if (now - lastHitTime > 2500) combo = 0;
    if (now - lastHitTime > 800) comboLabel.style.opacity = "0";
    topHud.update({ score, time: timeLeft, hits, shots, combo, mana, best: highScore });
    world.update(dt, handX);

    if (charging) {
      charge += dt;
      mana = Math.max(0, mana - dt * 0.25);
      const a = computeAim(0);
      chargeBall.scale.setScalar(chargeRadius());
      chargeBall.position.set(a.x, a.y, 0);
      sparks.emit(a.x, a.y, chargeRadius(), 0, 0);
      const pos = aimLine.geometry.attributes.position;
      pos.setXYZ(0, a.x, a.y, 0);
      pos.setXYZ(1, a.x + a.dx * 0.4, a.y + a.dy * 0.4, 0);
      pos.needsUpdate = true;
      if (now - lastBeam > 250) {
        sfx.beam();
        lastBeam = now;
      }
      if (charge >= MAX_CHARGE_TIME || mana <= 0) {
        if (mana <= 0) exhausted = true;
        needRelease = true;
        releaseFireball();
      } else if (now - lastPointTime > 200) {
        releaseFireball();
      }
    } else {
      mana = Math.min(1, mana + dt * 0.15);
    }
    if (exhausted && mana >= 0.3) exhausted = false;
    manaFill.style.width = mana * 100 + "%";

    if (!gameOver) {
      timeLeft -= dt;
      timerLabel.textContent = "time: " + Math.ceil(Math.max(0, timeLeft));
      if (timeLeft <= 0) {
        gameOver = true;
        sfx.over();
        cancelCharge();
        if (score > highScore) {
          highScore = score;
          localStorage.setItem("highScore", String(highScore));
        }
        overScreen.innerHTML = "Game over<br>score: " + score + "<br>best: " + highScore + "<br><small>click to restart</small>";
        overScreen.style.display = "flex";
      }
    }
    last = now;
    renderer.render(scene, camera);
        camera.position.x = (Math.random() - 0.5) * 2 * shake;
    camera.position.y = -0.35 + (Math.random() - 0.5) * 2 * shake;
    shake = Math.max(0, shake - realDt * 0.4);
    requestAnimationFrame(draw);
  }
  draw();
}

main();