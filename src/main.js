import * as THREE from "three";
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";
import { toWorld } from "./vision/mapper.js";

const W = 640;
const H = 480;

const renderer = new THREE.WebGLRenderer({ alpha: true });
renderer.setSize(W, H);
renderer.domElement.style.cssText = "position:fixed;top:0;left:0;pointer-events:none";
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
camera.position.z = 5;

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.05, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0xff3300 })
);
scene.add(ball);

async function main() {
  const video = await startCamera();
  video.style.cssText += ";position:fixed;top:0;left:0;width:640px;height:480px";
  const handLandmarker = await loadHandModel();
  startTracking(video, handLandmarker, (landmarks) => {
    const p = toWorld(landmarks[8]);
    ball.position.set(p.x, p.y, 0);
  });
  function draw() {
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  draw();
}

main();