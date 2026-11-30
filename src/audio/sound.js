let ctx;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, endFreq, dur, type = "sine", vol = 0.2, delay = 0) {
  const c = ac();
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur);
}

const hitAudio = new Audio("/sounds/hit.mpeg");
hitAudio.preload = "auto";

function playHit() {
  const c = hitAudio.cloneNode();
  c.volume = 1;
  c.play().catch(() => tone(400, 80, 0.2, "triangle", 0.2));
}

export const sfx = {
  bolt: () => tone(900, 200, 0.15, "square", 0.12),
  fan: () => {
    tone(500, 150, 0.2, "sawtooth", 0.1);
    tone(600, 200, 0.2, "sawtooth", 0.1, 0.05);
    tone(700, 250, 0.2, "sawtooth", 0.1, 0.1);
  },
  beam: () => tone(300, 320, 0.08, "sawtooth", 0.06),
  freeze: () => {
    tone(1200, 400, 0.4, "sine", 0.15);
    tone(1600, 600, 0.4, "triangle", 0.08, 0.05);
  },
  hit: () => playHit(),
  over: () => {
    tone(400, 300, 0.3, "square", 0.15);
    tone(300, 200, 0.3, "square", 0.15, 0.3);
    tone(200, 100, 0.5, "square", 0.15, 0.6);
  },
};

const music = new Audio("/sounds/music.mpeg");
music.loop = true;
music.volume = 1;

export function startMusic() {
  music.currentTime = 0;
  music.play().catch(() => {});
}

export function stopMusic() {
  music.pause();
  music.currentTime = 0;
}