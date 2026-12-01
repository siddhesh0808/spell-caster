import * as THREE from "three";
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";
import { toWorld } from "./vision/mapper.js";
import { classifyGesture } from "./gestures/classifier.js";
import { createProjectileManager } from "./spells/projectileManager.js";
import { createHud } from "./ui/hud.js";
import { createTargets } from "./world/targets.js";
import { createTrail } from "./vfx/trail.js";
import { createExplosions } from "./vfx/explosion.js";
import { createWorld } from "./world/background.js";

const W = 800;
const H = 600;

const renderer = new THREE.WebGLRenderer({ alpha: true });
renderer.setSize(W, H);
renderer.domElement.style.cssText = "position:fixed;top:0;left:0;pointer-events:none";
document.body.appendChild(renderer.domElement);

const hud = createHud();
const oldHud = document.getElementById("hud");
if (oldHud) oldHud.style.display = "none";

let mana = 1;
let timeLeft = 60;
let highScore = Number(localStorage.getItem("highScore")) || 0;
let gameOver = false;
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

const timerLabel = document.createElement("div");
timerLabel.style.cssText = "position:fixed;top:10px;left:10px;font:28px sans-serif;color:white;background:black;padding:4px 12px";
timerLabel.textContent = "time: 60";
document.body.appendChild(timerLabel);

const overScreen = document.createElement("div");
overScreen.style.cssText = `position:fixed;top:0;left:0;width:${W}px;height:${H}px;display:none;align-items:center;justify-content:center;text-align:center;font:40px sans-serif;color:white;background:rgba(0,0,0,0.75);cursor:pointer;z-index:100`;
overScreen.onclick = () => location.reload();
document.body.appendChild(overScreen);

// ---------- Right side panel ----------
const panel = document.createElement("div");
panel.style.cssText = `position:fixed;top:0;left:${W + 20}px;width:300px;font:16px sans-serif;color:white`;
document.body.appendChild(panel);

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

const SPELLS = [
  { name: "Bolt", how: "Make a fist, then open your hand", what: "Shoots 1 ball. Costs 10% mana.", gestures: ["fist", "open"] },
  { name: "Fan", how: "Peace sign", what: "Shoots 3 balls in a fan. Costs 25% mana.", gestures: ["peace"] },
  { name: "Beam", how: "Point with your index finger only", what: "Laser that kills targets it touches. Drains mana while held.", gestures: ["point"] },
  { name: "Freeze", how: "Rock sign (index + pinky up)", what: "Slows all targets for 4 seconds. Costs 30% mana.", gestures: ["rock"] },
];
const spellBoxes = SPELLS.map((s) =>
  box(
    "<b style='font-size:20px'>" + s.name + "</b><br>" +
    "<span style='color:#66ccff'>" + s.how + "</span><br>" +
    "<small style='color:#aaa'>" + s.what + "</small>"
  )
);

function setGesture(g) {
  hud.setGesture(g);
  gestureBox.textContent = "gesture: " + g;
  SPELLS.forEach((s, i) => {
    spellBoxes[i].style.borderColor = s.gestures.includes(g) ? "#00ccff" : "#2a2a4a";
  });
}

// ---------- Scene ----------
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.z = 5;

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.05, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0xff3300 })
);
scene.add(ball);
const projectiles = createProjectileManager(scene);
let lastFistTime = 0;
let lastPeaceTime = 0;
let slowUntil = 0;

// Gesture smoothing: a gesture counts after 4 frames in a row
let candidate = "none";
let candCount = 0;
let stable = "none";

// Beam (point spell)
const BEAM_LENGTH = 3;
const beam = new THREE.Mesh(
  new THREE.PlaneGeometry(1, 0.04),
  new THREE.MeshBasicMaterial({ color: 0xffee00 })
);
beam.visible = false;
scene.add(beam);
let lastBeamTime = 0;

let score = 0;
const explosions = createExplosions(scene);
const targets = createTargets(scene, 3, (x, y) => explosions.burst(x, y));
const trail = createTrail(scene);
const world = createWorld(scene);

function onHit() {
  score++;
  hud.setScore(score);
  scoreBox.textContent = "score: " + score;
}

function checkHits() {
  targets.checkHits(projectiles.projectiles, onHit);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby)));
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

function checkBeamHits(ax, ay, dx, dy) {
  const bx = ax + dx * BEAM_LENGTH;
  const by = ay + dy * BEAM_LENGTH;
  for (let i = targets.targets.length - 1; i >= 0; i--) {
    const t = targets.targets[i].position;
    if (distToSegment(t.x, t.y, ax, ay, bx, by) < 0.12) {
      targets.kill(i);
      onHit();
    }
  }
}

function aimDir(lm, from, to) {
  const a = toWorld(lm[from]);
  const b = toWorld(lm[to]);
  let dx = (b.x - a.x) * 320;
  let dy = (b.y - a.y) * 240;
  const len = Math.hypot(dx, dy) || 1;
  return { dx: dx / len, dy: dy / len };
}

function aimVelocity(lm, angle = 0) {
  const d = aimDir(lm, 0, 12);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rx = d.dx * c - d.dy * s;
  const ry = d.dx * s + d.dy * c;
  return { vx: (rx * 360) / 320, vy: (ry * 360) / 240 };
}

async function main() {
    loadText.textContent = "Allow the camera when asked...";
  const video = await startCamera();
  video.style.cssText += `;position:fixed;top:${H + 20}px;left:${W + 20}px;width:240px;height:180px`;
    loadText.textContent = "Loading hand tracking...";
  const handLandmarker = await loadHandModel();
  spinner.style.display = "none";
  loadText.textContent = "Ready! Point with your index finger to cast the beam.";
  startBtn.style.display = "block";
  await new Promise((r) => { startBtn.onclick = r; });
  loadScreen.style.display = "none";
  startMusic();
  startTracking(video, handLandmarker, (landmarks) => {
    if (gameOver) return;
    const now = performance.now();
    const p = toWorld(landmarks[8]);
    ball.position.set(p.x, p.y, 0);

    const raw = classifyGesture(landmarks);
    if (raw === candidate) candCount++;
    else {
      candidate = raw;
      candCount = 1;
    }
    if (candCount >= 4) stable = candidate;
    const g = stable;
    setGesture(g);

    if (raw === "fist") lastFistTime = now;
    const afterFist = now - lastFistTime < 500;

    if (false) {
      mana -= 0.3;
      slowUntil = now + 4000;
    }
    if (false) {
      mana -= 0.1;
      const v = aimVelocity(landmarks);
      projectiles.fire(p.x, p.y, v.vx, v.vy);
      lastFistTime = 0;
    }
    if (false) {
      mana -= 0.25;
      for (const angle of [-0.35, 0, 0.35]) {
        const v = aimVelocity(landmarks, angle);
        projectiles.fire(p.x, p.y, v.vx, v.vy);
      }
      lastPeaceTime = now;
    }
    if (g === "point" && mana > 0.02) {
      const d = aimDir(landmarks, 5, 8);
      beam.scale.x = BEAM_LENGTH;
      beam.position.set(p.x + (d.dx * BEAM_LENGTH) / 2, p.y + (d.dy * BEAM_LENGTH) / 2, 0);
      beam.rotation.z = Math.atan2(d.dy, d.dx);
      beam.visible = true;
      lastBeamTime = now;
      mana = Math.max(0, mana - 0.012);
      checkBeamHits(p.x, p.y, d.dx, d.dy);
    }
  });
  let last = performance.now();
  function draw() {
    const now = performance.now();
    const dt = (now - last) / 1000;
    projectiles.update(dt);
    targets.update(dt, now < slowUntil ? 0.2 : 1);
    trail.update(dt, projectiles.projectiles);
    explosions.update(dt);
    world.update(dt);
    hud.setBar(0, 1 - (now - lastFistTime) / 600);
    hud.setBar(1, (now - lastPeaceTime) / 700);
    mana = Math.min(1, mana + dt * 0.15);
    manaFill.style.width = mana * 100 + "%";
    if (!gameOver) {
      timeLeft -= dt;
      timerLabel.textContent = "time: " + Math.ceil(Math.max(0, timeLeft));
      if (timeLeft <= 0) {
        gameOver = true;
        beam.visible = false;
        if (score > highScore) {
          highScore = score;
          localStorage.setItem("highScore", String(highScore));
        }
        overScreen.innerHTML = "Game over<br>score: " + score + "<br>best: " + highScore + "<br><small>click to restart</small>";
        overScreen.style.display = "flex";
      }
    }
    checkHits();
    if (now - lastBeamTime > 400) beam.visible = false;
    last = now;
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  draw();
}

main();