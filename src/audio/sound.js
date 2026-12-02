console.log("sound.js loaded");

let ctx = null;
let muted = false;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

const music = new Audio("/background_music.mp3");
music.loop = true;
music.volume = 0.3;
music.addEventListener("error", () => console.error("MUSIC FILE NOT FOUND:", music.src));

let musicOn = false;

export function startMusic() {
  if (muted || musicOn) return;
  music
    .play()
    .then(() => {
      musicOn = true;
      console.log("MUSIC PLAYING");
    })
    .catch((e) => console.error("MUSIC BLOCKED:", e.name, e.message));
}

// every click or key tries to start the music until it works
function unlock() {
  getCtx();
  startMusic();
}
window.addEventListener("click", unlock);
window.addEventListener("keydown", unlock);

export function toggleMute() {
  muted = !muted;
  if (muted) {
    music.pause();
    musicOn = false;
  } else {
    startMusic();
  }
}

function tone(freq, endFreq, dur, type = "sine", vol = 0.15, delay = 0) {
  if (muted) return;
  const c = getCtx();
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur);
}

let lastBeam = 0;

export const sfx = {
  bolt: () => tone(500, 900, 0.15, "square", 0.08),
  fan: () => {
    tone(400, 800, 0.15, "square", 0.08);
    tone(500, 900, 0.15, "square", 0.08, 0.05);
    tone(600, 1000, 0.15, "square", 0.08, 0.1);
  },
  beam: () => {
    const n = performance.now();
    if (n - lastBeam > 120) {
      lastBeam = n;
      tone(300, 320, 0.15, "sawtooth", 0.05);
    }
  },
  freeze: () => tone(1200, 200, 0.6, "triangle", 0.15),
  hit: () => tone(300, 80, 0.2, "sawtooth", 0.15),
  over: () => {
    tone(400, 300, 0.3, "triangle", 0.15);
    tone(300, 200, 0.3, "triangle", 0.15, 0.3);
    tone(200, 100, 0.5, "triangle", 0.15, 0.6);
  },
};