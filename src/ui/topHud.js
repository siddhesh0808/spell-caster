import "./topHud.css";

export function createTopHud() {
  const root = document.createElement("div");
  root.className = "top-hud";
  root.innerHTML =
    '<div class="hp score"><div class="hp-in"><span class="hp-icon">🏆</span><div><div class="hp-label">Score <span class="v-best"></span></div><div class="hp-val v-score">0</div></div></div></div>' +
    '<div class="hp time"><div class="hp-in"><span class="hp-icon">⏱</span><div class="hp-val v-time">60</div></div></div>' +
    '<div class="top-right">' +
    '<div class="hp hits"><div class="hp-in"><span class="hp-icon">🎯</span><div><div class="hp-label">Targets Hit</div><div class="hp-val v-hits">0 / 0</div></div></div></div>' +
    '<div class="hp mana"><div class="hp-in"><span class="hp-icon">✦</span><div><div class="hp-label">Mana</div><div class="mana-bar"><div class="mana-fill"></div></div></div></div></div>' +
    "</div>";
  document.body.appendChild(root);

  const comboEl = document.createElement("div");
  comboEl.className = "combo";
  document.body.appendChild(comboEl);

  const scoreEl = root.querySelector(".v-score");
  const timeEl = root.querySelector(".v-time");
  const hitsEl = root.querySelector(".v-hits");
    const bestEl = root.querySelector(".v-best");
  const manaFill = root.querySelector(".mana-fill");
  let lastScore = -1;
  let lastCombo = 0;

  function pop(el) {
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  function update(s) {
    if (s.score !== lastScore) {
      scoreEl.textContent = s.score;
      pop(scoreEl);
      lastScore = s.score;
    }
    timeEl.textContent = "Time: " + Math.ceil(Math.max(0, s.time));
    timeEl.classList.toggle("low", s.time <= 10);
        bestEl.textContent = s.best ? "· Best " + s.best : "";
    bestEl.style.color = s.best > 0 && s.score > s.best ? "#44ff88" : "";
    const shots = Math.max(s.shots, s.hits);
    hitsEl.textContent = s.hits + " / " + shots;
    const m = Math.max(0, Math.min(1, s.mana === undefined ? 1 : s.mana));
    manaFill.style.width = m * 100 + "%";
    if (s.combo !== lastCombo) {
      lastCombo = s.combo;
      if (s.combo >= 2) {
        comboEl.textContent = "Combo x" + s.combo;
        comboEl.classList.add("show");
        pop(comboEl);
      } else {
        comboEl.classList.remove("show");
      }
    }
  }

  return { update };
}