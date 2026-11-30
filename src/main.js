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
      projectiles.fire(p.x, p.y);
      lastFistTime = 0;
    }
  });
  let last = performance.now();
  function draw() {
    const now = performance.now();
    projectiles.update((now - last) / 1000);
    last = now;
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  draw();
}

main();