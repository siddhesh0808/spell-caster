import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
export async function startCamera() {
  const video = document.getElementById("webcam");
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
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
  function loop() {
    if (video.readyState >= 2) {
      const result = handLandmarker.detectForVideo(video, performance.now());
      if (result.landmarks.length > 0) {
        onHand(result.landmarks[0]);
      }
    }
    requestAnimationFrame(loop);
  }
  loop();
}