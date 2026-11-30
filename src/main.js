import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";
import { toWorld } from "./vision/mapper.js";

async function main() {
  const video = await startCamera();
  const handLandmarker = await loadHandModel();
  console.log("hand model loaded");
  startTracking(video, handLandmarker, (landmarks) => {
    const p = toWorld(landmarks[8]);
    console.log("world:", p.x.toFixed(2), p.y.toFixed(2));
  });
}

main();