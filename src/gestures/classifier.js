// OUTPUT: classifyGesture(landmarks) returns "fist", "open", "point", "peace" or "none".
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function isUp(lm, tip, pip) {
  return d(lm[0], lm[tip]) > d(lm[0], lm[pip]);
}

export function classifyGesture(lm) {
  const index = isUp(lm, 8, 6);
  const middle = isUp(lm, 12, 10);
  const ring = isUp(lm, 16, 14);
  const pinky = isUp(lm, 20, 18);
  const count = [index, middle, ring, pinky].filter(Boolean).length;

  if (count === 0) return "fist";
  if (count === 4) return "open";
  if (index && !middle && !ring && !pinky) return "point";
  if (index && middle && !ring && !pinky) return "peace";
    if (index && !middle && !ring && pinky) return "rock";
  return "none";
}