import * as THREE from "three";
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";
import { toWorld } from "./vision/mapper.js";
import { classifyGesture } from "./gestures/classifier.js";
import { createProjectileManager } from "./spells/projectileManager.js";

const W = 640;
const H = 480;

const renderer = new THREE.WebGLRenderer({ alpha: true });
renderer.setSize(W, H);
renderer.domElement.style.cssText = "position:fixed;top:0;left:0;pointer-events:none";
document.body.appendChild(renderer.domElement);
const label = document.createElement("div");
label.style.cssText = "position:fixed;top:490px;left:10px;font:32px sans-serif;color:white;background:black;padding:4px 12px";
document.body.appendChild(label);
const scoreLabel = document.createElement("div");
scoreLabel.style.cssText = "position:fixed;top:490px;left:200px;font:32px sans-serif;color:white;background:black;padding:4px 12px";
scoreLabel.textContent = "score: 0";
document.body.appendChild(scoreLabel);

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

let score = 0;
const targets = [];
function spawnTarget() {
  const t = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0x33dd33 })
  );
  t.position.set((Math.random() - 0.5) * 1.6, 0.2 + Math.random() * 0.7, 0);
  scene.add(t);
  targets.push(t);
}
spawnTarget();
spawnTarget();
spawnTarget();

function checkHits() {
  for (let i = targets.length - 1; i >= 0; i--) {
    for (const p of projectiles.projectiles) {
      if (p.mesh.position.distanceTo(targets[i].position) < 0.18) {
        scene.remove(targets[i]);
        targets.splice(i, 1);
        score++;
        scoreLabel.textContent = "score: " + score;
        spawnTarget();
        break;
      }
    }
  }
}

// Direction your hand points: wrist (0) to middle fingertip (12).
function aimVelocity(lm, angle = 0) {
  const a = toWorld(lm[0]);
  const b = toWorld(lm[12]);
  let dx = (b.x - a.x) * 320;
  let dy = (b.y - a.y) * 240;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rx = dx * c - dy * s;
  const ry = dx * s + dy * c;
  return { vx: (rx * 360) / 320, vy: (ry * 360) / 240 };
}

async function main() {
  const video = await startCamera();
  video.style.cssText += ";position:fixed;top:0;left:0;width:640px;height:480px";
  const handLandmarker = await loadHandModel();
  startTracking(video, handLandmarker, (landmarks) => {
    const p = toWorld(landmarks[8]);
    ball.position.set(p.x, p.y, 0);
    const g = classifyGesture(landmarks);
    label.textContent = g;
    if (g === "fist") lastFistTime = performance.now();
    if (g === "open" && performance.now() - lastFistTime < 600) {
      const v = aimVelocity(landmarks);
      projectiles.fire(p.x, p.y, v.vx, v.vy);
      lastFistTime = 0;
    }
    if (g === "peace" && performance.now() - lastPeaceTime > 700) {
      for (const angle of [-0.35, 0, 0.35]) {
        const v = aimVelocity(landmarks, angle);
        projectiles.fire(p.x, p.y, v.vx, v.vy);
      }
      lastPeaceTime = performance.now();
    }
  });
  let last = performance.now();
  function draw() {
    const now = performance.now();
    projectiles.update((now - last) / 1000);
    checkHits();
    last = now;
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  draw();
}

main();