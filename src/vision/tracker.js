export async function startCamera() {
  const video = document.getElementById("webcam");
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  video.srcObject = stream;
    video.style.transform = "scaleX(-1)";
  return video;
}