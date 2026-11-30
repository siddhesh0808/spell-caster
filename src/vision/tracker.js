// OUTPUT: startTracking calls onHand(landmarks) every frame a hand is seen.
// landmarks = array of 21 points { x, y, z }.
// x, y are 0 to 1 across the camera picture (0,0 = top-left). NOT mirrored.
// Point 4 = thumb tip, 8 = index tip, 12 = middle tip, 16 = ring tip, 20 = pinky tip.

import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
export async function startCamera() {
  const video = document.getElementById("webcam");
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480, frameRate: 30 },
  });
  video.srcObject = stream;
    video.style.transform = "scaleX(-1)";
  return video;
}

export async function loadHandModel() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
  );
  const handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numHands: 1,
  });
  return handLandmarker;
}

export function startTracking(video, handLandmarker, onHand) {
  let lastTime = -1;
  function loop() {
    if (video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const result = handLandmarker.detectForVideo(video, performance.now());
      if (result.landmarks.length > 0) {
        onHand(result.landmarks[0]);
      }
    }
    requestAnimationFrame(loop);
  }
  loop();
}
