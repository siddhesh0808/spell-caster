
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";

async function main() {
  const video = await startCamera();
  const handLandmarker = await loadHandModel();
  console.log("hand model loaded");
  startTracking(video, handLandmarker, (landmarks) => {
    console.log("index tip:", landmarks[8].x.toFixed(2), landmarks[8].y.toFixed(2));
  });
}

main();