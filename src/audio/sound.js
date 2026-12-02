let ctx = null;
let muted = false;

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
window.addEventListener("click", getCtx);
window.addEventListener("keydown", getCtx);

const music = new Audio("/audio/music.mp3");
music.loop = true;
music.volume = 0.3;

let desiredMode = null; // "menu" or "game"
let amb = null;

export function startMusic() {
  if (!muted) music.play().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (muted) {
    music.pause();
    stopAmbient();
  } else {
    music.play().catch(() => {});
    if (desiredMode) startAmbient(desiredMode);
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

export function stopAmbient() {
  if (!amb) return;
  const a = amb;
  amb = null;
  const c = getCtx();
  a.master.gain.cancelScheduledValues(c.currentTime);
  a.master.gain.setValueAtTime(a.master.gain.value, c.currentTime);
  a.master.gain.linearRampToValueAtTime(0, c.currentTime + 1);
  clearInterval(a.timer);
  setTimeout(() => {
    a.nodes.forEach((n) => {
      try { n.stop(); } catch (e) {}
    });
    a.master.disconnect();
  }, 1100);
}

export function startAmbient(mode) {
    console.log("ambient", mode, "muted:", muted, "ctx:", getCtx().state);
  desiredMode = mode;
  if (muted) return;
  if (amb && amb.mode === mode) return;
  stopAmbient();

  const c = getCtx();
  const nodes = [];
  const master = c.createGain();
  master.gain.setValueAtTime(0, c.currentTime);
  master.gain.linearRampToValueAtTime(mode === "menu" ? 0.1 : 0.12, c.currentTime + 2);
  master.connect(c.destination);

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = mode === "menu" ? 900 : 600;
  filter.connect(master);

  const swell = c.createGain();
  swell.gain.value = 0.6;
  swell.connect(filter);

  // slow swell (volume breathing)
  const lfo = c.createOscillator();
  const lfoDepth = c.createGain();
  lfo.frequency.value = mode === "menu" ? 0.12 : 0.2;
  lfoDepth.gain.value = 0.35;
  lfo.connect(lfoDepth);
  lfoDepth.connect(swell.gain);
  lfo.start();
  nodes.push(lfo);

  // slow filter movement
  const fl = c.createOscillator();
  const flDepth = c.createGain();
  fl.frequency.value = 0.07;
  flDepth.gain.value = 250;
  fl.connect(flDepth);
  flDepth.connect(filter.frequency);
  fl.start();
  nodes.push(fl);

  // pad chord
  const chord =
    mode === "menu"
      ? [110, 164.81, 220, 261.63]
      : [73.42, 110, 146.83, 174.61];
  chord.forEach((f, i) => {
    [-6, 6].forEach((det) => {
      const o = c.createOscillator();
      o.type = mode === "menu" ? "sine" : "triangle";
      o.frequency.value = f;
      o.detune.value = det + i;
      const g = c.createGain();
      g.gain.value = 0.18;
      o.connect(g);
      g.connect(swell);
      o.start();
      nodes.push(o);
    });
  });

  let timer;
  if (mode === "menu") {
    // soft sparkle notes
    const scale = [440, 523.25, 659.25, 783.99, 880];
    timer = setInterval(() => {
      const f = scale[Math.floor(Math.random() * scale.length)];
      tone(f, f, 1.6, "sine", 0.03);
    }, 2600);
  } else {
    // low heartbeat pulse
    let beat = 0;
    timer = setInterval(() => {
      beat++;
      tone(70, 40, 0.28, "sine", beat % 4 === 0 ? 0.22 : 0.12);
    }, 600);
  }

  amb = { mode, master, nodes, timer };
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