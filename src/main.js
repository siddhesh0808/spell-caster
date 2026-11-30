
import { startCamera, loadHandModel, startTracking } from "./vision/tracker.js";

async function main() {
  const video = await startCamera();
  const handLandmarker = await loadHandModel();
  console.log("hand model loaded");
  startTracking(video, handLandmarker);
}

main();