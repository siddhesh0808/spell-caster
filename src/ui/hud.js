import "./hud.css";

const SPELLS = [
  { name: "Bolt", hint: "fist, then open", gestures: ["fist", "open"] },
  { name: "Fan", hint: "peace sign", gestures: ["peace"] },
];

export function createHud() {
  const root = document.createElement("div");
  root.id = "hud";
  const gesture = document.createElement("div");
  gesture.className = "hud-box";
  const score = document.createElement("div");
  score.className = "hud-box";
  root.append(gesture, score);

  const fills = [];
  const spellEls = SPELLS.map((s) => {
    const el = document.createElement("div");
    el.className = "hud-box spell";
    el.innerHTML =
      s.name +
      "<small>" + s.hint + "</small>" +
      '<div class="bar-track"><div class="bar-fill"></div></div>';
    fills.push(el.querySelector(".bar-fill"));
    root.append(el);
    return el;
  });

  document.body.appendChild(root);

  function setGesture(g) {
    gesture.textContent = g;
    SPELLS.forEach((s, i) =>
      spellEls[i].classList.toggle("active", s.gestures.includes(g))
    );
  }
  function setScore(n) {
    score.textContent = "score: " + n;
  }
  function setBar(i, fraction) {
    fills[i].style.width = Math.max(0, Math.min(1, fraction)) * 100 + "%";
  }
  setGesture("none");
  setScore(0);
  return { setGesture, setScore, setBar };
}