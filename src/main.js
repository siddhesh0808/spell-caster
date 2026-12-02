import * as THREE from "three";
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";
import { toWorld } from "./vision/mapper.js";
import { classifyGesture } from "./gestures/classifier.js";
import { createProjectileManager } from "./spells/projectileManager.js";
import { createHud } from "./ui/hud.js";
import { createTargets } from "./world/targets.js";
import { createTrail } from "./vfx/trail.js";
import { createExplosions } from "./vfx/explosion.js";
import { createTopHud } from "./ui/topHud.js";
import { createWorld } from "./world/background.js";
import { sfx, startMusic, toggleMute } from "./audio/sound.js";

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

const overScreen = document.createElement("div");
overScreen.style.cssText = `display:none;align-items:center;justify-content:center;text-align:center;font:40px sans-serif;color:white;background:rgba(0,0,0,0.75);cursor:pointer;z-index:100`;
overScreen.onclick = () => location.reload();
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

const beamBox = box(
  "<b style='font-size:20px'>Beam</b><br>" +
  "<span style='color:#66ccff'>Point with your index finger only</span><br>" +
  "<small style='color:#aaa'>Laser that kills targets it touches. Drains mana while held.</small>"
);

function setGesture(g) {
  hud.setGesture(g);
  gestureBox.textContent = "gesture: " + g;
  beamBox.style.borderColor = g === "point" ? "#00ccff" : "#2a2a4a";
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
let hits = 0, shots = 0, combo = 0, lastHitTime = 0;
const explosions = createExplosions(scene);
const targets = createTargets(scene, 3, (x, y) => explosions.burst(x, y));
const trail = createTrail(scene);
const world = createWorld(scene);

function onHit() {
  score++;
  hits++;
  combo++;
  lastHitTime = performance.now();
  hud.setScore(score);
  scoreBox.textContent = "score: " + score;
  sfx.hit();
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
  loadText.textContent = "Ready! Point with your index finger to cast the beam. Press M to mute.";
  startBtn.style.display = "block";
  await new Promise((r) => { startBtn.onclick = r; });
  loadScreen.style.display = "none";
  startMusic();

  startTracking(video, handLandmarker, (landmarks) => {
    if (gameOver) return;
    const now = performance.now();
    const p = toWorld(landmarks[8]);
    ball.position.set(p.x, p.y, 0);
    handX = p.x;

    const raw = classifyGesture(landmarks);
    if (raw === candidate) candCount++;
    else {
      candidate = raw;
      candCount = 1;
    }
    if (candCount >= 4) stable = candidate;
    const g = stable;
    setGesture(g);

    if (g === "point" && !exhausted) {
      const d = aimDir(landmarks, 5, 8);
      beam.scale.x = BEAM_LENGTH;
      beam.position.set(p.x + (d.dx * BEAM_LENGTH) / 2, p.y + (d.dy * BEAM_LENGTH) / 2, 0);
      beam.rotation.z = Math.atan2(d.dy, d.dx);
      beam.visible = true;
      lastBeamTime = now;
      sfx.beam();
      checkBeamHits(p.x, p.y, d.dx, d.dy);
    }
  });

  let last = performance.now();
  function draw() {
    const now = performance.now();
    const dt = (now - last) / 1000;
    projectiles.update(dt);
    targets.update(dt);
    trail.update(dt, projectiles.projectiles);
    explosions.update(dt);
    if (now - lastHitTime > 2500) combo = 0;
    topHud.update({ score, time: timeLeft, hits, shots, combo, mana });
    world.update(dt, handX);
    const firing = now - lastBeamTime < 200;
    if (firing) mana = Math.max(0, mana - dt * 0.3);
    else mana = Math.min(1, mana + dt * 0.15);
    if (mana <= 0) exhausted = true;
    if (exhausted && mana >= 0.3) exhausted = false;
    if (exhausted) beam.visible = false;
    manaFill.style.width = mana * 100 + "%";
    if (!gameOver) {
      timeLeft -= dt;
      timerLabel.textContent = "time: " + Math.ceil(Math.max(0, timeLeft));
      if (timeLeft <= 0) {
        gameOver = true;
        sfx.over();
        beam.visible = false;
        if (score > highScore) {
          highScore = score;
          localStorage.setItem("highScore", String(highScore));
        }
        overScreen.innerHTML = "Game over<br>score: " + score + "<br>best: " + highScore + "<br><small>click to restart</small>";
        overScreen.style.display = "flex";
      }
    }
    if (now - lastBeamTime > 400) beam.visible = false;
    last = now;
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  draw();
}

main();