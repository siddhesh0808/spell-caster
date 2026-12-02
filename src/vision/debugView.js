const FINGERS = [
  { name: "thumb", ids: [0, 1, 2, 3, 4], color: "#7dff9a" },
  { name: "index", ids: [5, 6, 7, 8], color: "#ffd24d" },
  { name: "middle", ids: [9, 10, 11, 12], color: "#ff8a5c" },
  { name: "ring", ids: [13, 14, 15, 16], color: "#ff5ca8" },
  { name: "pinky", ids: [17, 18, 19, 20], color: "#b48cff" },
];
const PALM = [0, 1, 5, 9, 13, 17];

const cv = document.createElement("canvas");
cv.width = 560;
cv.height = 420;
cv.style.cssText = "position:fixed;bottom:10px;left:10px;z-index:70;border:2px solid #00ccff;background:#000";
document.body.appendChild(cv);
const c = cv.getContext("2d");
let on = true;
let labels = true;

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "d") {
    on = !on;
    cv.style.display = on ? "block" : "none";
  }
  if (k === "l") labels = !labels;
});

function bend(lm, a, b, c2) {
  const v1 = [lm[b].x - lm[a].x, lm[b].y - lm[a].y, lm[b].z - lm[a].z];
  const v2 = [lm[c2].x - lm[b].x, lm[c2].y - lm[b].y, lm[c2].z - lm[b].z];
  const dot = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
  const m = Math.hypot(...v1) * Math.hypot(...v2) || 1;
  return (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI;
}

export function drawDebug(lm) {
  if (!on) return;
  const video = document.getElementById("webcam");
  if (video && video.videoWidth) {
    const h = Math.round((cv.width * video.videoHeight) / video.videoWidth);
    if (cv.height !== h) cv.height = h;
  }
  cv.style.width = "560px";
  cv.style.height = "auto";
  const W = cv.width;
  const H = cv.height;
  const X = (p) => (1 - p.x) * W;
  const Y = (p) => p.y * H;

  c.clearRect(0, 0, W, H);
  if (video && video.readyState >= 2) {
    c.save();
    c.translate(W, 0);
    c.scale(-1, 1);
    c.drawImage(video, 0, 0, W, H);
    c.restore();
  }

  // palm outline
  c.beginPath();
  PALM.forEach((i, k) => (k ? c.lineTo(X(lm[i]), Y(lm[i])) : c.moveTo(X(lm[i]), Y(lm[i]))));
  c.closePath();
  c.fillStyle = "rgba(255,150,200,0.18)";
  c.fill();
  c.strokeStyle = "#ffb3d9";
  c.lineWidth = 1.5;
  c.stroke();

  // fingers
  for (const f of FINGERS) {
    c.strokeStyle = f.color;
    c.lineWidth = 1.5;
    c.beginPath();
    f.ids.forEach((i, k) => (k ? c.lineTo(X(lm[i]), Y(lm[i])) : c.moveTo(X(lm[i]), Y(lm[i]))));
    c.stroke();
    f.ids.forEach((i) => {
      const r = Math.max(2, Math.min(7, 3.5 - lm[i].z * 30));
      c.fillStyle = f.color;
      c.beginPath();
      c.arc(X(lm[i]), Y(lm[i]), r, 0, Math.PI * 2);
      c.fill();
      if (labels) {
        c.fillStyle = "#fff";
        c.font = "10px monospace";
        c.fillText(String(i), X(lm[i]) + 6, Y(lm[i]) - 4);
      }
    });
    // bend angle (0 = straight, bigger = more curled)
    const ids = f.ids;
    const n = ids.length;
    const curl = Math.round(bend(lm, ids[n - 3], ids[n - 2], ids[n - 1]) + bend(lm, ids[n - 4], ids[n - 3], ids[n - 2]));
    const tip = lm[ids[n - 1]];
    c.fillStyle = f.color;
    c.font = "bold 13px monospace";
    c.fillText(f.name + " " + curl, Math.max(4, Math.min(W - 90, X(tip) - 25)), Math.max(14, Y(tip) - 14));
  }

  // wrist
  c.fillStyle = "#ff4466";
  c.beginPath();
  c.arc(X(lm[0]), Y(lm[0]), 7, 0, Math.PI * 2);
  c.fill();

  // palm normal
  const a = { x: lm[5].x - lm[0].x, y: lm[5].y - lm[0].y, z: lm[5].z - lm[0].z };
  const b = { x: lm[17].x - lm[0].x, y: lm[17].y - lm[0].y, z: lm[17].z - lm[0].z };
  let nx = a.y * b.z - a.z * b.y;
  let ny = a.z * b.x - a.x * b.z;
  let nz = a.x * b.y - a.y * b.x;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  const cx = (X(lm[0]) + X(lm[5]) + X(lm[17])) / 3;
  const cy = (Y(lm[0]) + Y(lm[5]) + Y(lm[17])) / 3;
  c.strokeStyle = "#00e5ff";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(cx, cy);
  c.lineTo(cx - nx * 60, cy + ny * 60);
  c.stroke();

  const roll = (Math.atan2(lm[9].y - lm[0].y, lm[9].x - lm[0].x) * 180) / Math.PI;
  const size = Math.hypot(lm[9].x - lm[0].x, lm[9].y - lm[0].y);
  c.fillStyle = "rgba(0,0,0,0.6)";
  c.fillRect(0, 0, W, 38);
  c.fillStyle = "#00ff66";
  c.font = "13px monospace";
  c.fillText("roll " + roll.toFixed(0) + "  size " + size.toFixed(2) + "  palm normal " + nx.toFixed(2) + " " + ny.toFixed(2) + " " + nz.toFixed(2), 8, 16);
  c.fillText("number after finger name = curl (0 straight, ~300 fist). D hide, L labels", 8, 32);
}