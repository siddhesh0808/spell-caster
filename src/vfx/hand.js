// OUTPUT: createHand(scene) returns { update(dt, s), throwBall(dx, dy), palm() }.
// s = { x, y, dx, dy, charging, radius, seen }
import * as THREE from "three";

const SKIN = new THREE.Color(0xf0b08a);
const HOT = new THREE.Color(0xffb347);
const IDLE = [0.12, 0.3, 0.2]; // finger bend when empty
const HOLD = [0.6, 0.85, 0.6]; // finger bend when holding a fireball
const SWING = 0.16; // seconds, hand lunges forward
const RECOVER = 0.3; // seconds, hand returns

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function tiltFor(dx, dy) {
  let a = Math.atan2(dy, dx) - Math.PI / 2;
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a < -Math.PI) a += 2 * Math.PI;
  return clamp(a, -1.3, 1.3);
}

export function createHand(scene) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.position.z = 0.1;
  root.visible = false;
  scene.add(root);

  const skin = new THREE.MeshBasicMaterial({ color: SKIN });
  const edge = new THREE.MeshBasicMaterial({ color: 0x20120a, side: THREE.BackSide });

  function part(geo, parent, outline) {
    const m = new THREE.Mesh(geo, skin);
    const o = new THREE.Mesh(geo, edge);
    o.scale.setScalar(outline);
    m.add(o);
    parent.add(m);
    return m;
  }

  // Palm and wrist
  part(new THREE.BoxGeometry(0.2, 0.2, 0.05), body, 1.18);
  const wrist = part(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 12), body, 1.2);
  wrist.position.y = -0.16;

  // A finger is a chain of joints. Rotating a joint around x bends it toward the camera.
  function makeFinger(x, y, lens, r, rotZ) {
    const base = new THREE.Group();
    base.position.set(x, y, 0);
    base.rotation.z = rotZ;
    body.add(base);
    const joints = [];
    let parent = base;
    for (const len of lens) {
      part(new THREE.SphereGeometry(r * 1.05, 10, 8), parent, 1.35);
      const seg = part(new THREE.CylinderGeometry(r * 0.85, r, len, 10), parent, 1.35);
      seg.position.y = len / 2;
      joints.push(parent);
      const next = new THREE.Group();
      next.position.y = len;
      parent.add(next);
      parent = next;
    }
    part(new THREE.SphereGeometry(r * 0.9, 10, 8), parent, 1.35);
    return joints;
  }

  const allFingers = [
    makeFinger(-0.075, 0.1, [0.07, 0.055, 0.045], 0.021, 0),
    makeFinger(-0.025, 0.1, [0.08, 0.06, 0.05], 0.021, 0),
    makeFinger(0.025, 0.1, [0.075, 0.058, 0.047], 0.021, 0),
    makeFinger(0.075, 0.1, [0.06, 0.045, 0.038], 0.02, 0),
    makeFinger(0.1, -0.04, [0.07, 0.055], 0.026, -0.9), // thumb
  ];

  let px = 0, py = 0;
  let tilt = 0, offY = 0, scale = 1;
  let hold = 0, open = 0;
  let throwT = -1, throwFrom = 0, throwTilt = 0;
  let first = true;

  function throwBall(dx, dy) {
    throwT = 0;
    throwFrom = offY;
    throwTilt = tiltFor(dx, dy);
  }

  // Where the fireball sits (center of the palm, including the pull-back)
  function palm() {
    return {
      x: px - Math.sin(tilt) * offY * scale,
      y: py + Math.cos(tilt) * offY * scale,
    };
  }

  function update(dt, s) {
    const k = 1 - Math.exp(-16 * dt);
    const throwing = throwT >= 0;
    root.visible = s.seen || throwing;
    if (first && s.seen) {
      px = s.x;
      py = s.y;
      first = false;
    }
    if (!throwing) {
      px += (s.x - px) * k;
      py += (s.y - py) * k;
    }

    const frac = s.charging ? clamp((s.radius - 0.05) / 0.25, 0, 1) : 0;
    let tiltTarget = s.charging ? tiltFor(s.dx, s.dy) : 0;
    let scaleTarget = s.charging ? 1 + frac * 0.7 : 1;
    let holdTarget = s.charging ? 1 : 0;

    if (throwing) {
      throwT += dt;
      tiltTarget = throwTilt;
      holdTarget = 0;
      if (throwT < SWING) {
        const t = throwT / SWING;
        const e = 1 - (1 - t) * (1 - t) * (1 - t);
        offY = lerp(throwFrom, 0.16, e);
        open = e;
        scaleTarget = scale;
      } else if (throwT < SWING + RECOVER) {
        const t = (throwT - SWING) / RECOVER;
        offY = lerp(0.16, 0, t * t * (3 - 2 * t));
        open = 1 - t;
        scaleTarget = 1;
      } else {
        throwT = -1;
        open = 0;
        offY = 0;
      }
    } else {
      offY += (-0.07 * frac - offY) * k;
      open = 0;
    }

    tilt += (tiltTarget - tilt) * (1 - Math.exp(-20 * dt));
    scale += (scaleTarget - scale) * k;
    hold += (holdTarget - hold) * k;

    root.position.x = px;
    root.position.y = py;
    root.rotation.z = tilt;
    root.scale.setScalar(scale);
    const shake = frac > 0.8 ? (frac - 0.8) * 0.05 : 0;
    body.position.set((Math.random() - 0.5) * shake, offY, 0.1 * open);

    skin.color.lerpColors(SKIN, HOT, hold * 0.5);
    for (const joints of allFingers) {
      joints.forEach((j, i) => {
        j.rotation.x = lerp(lerp(IDLE[i], HOLD[i], hold), -0.1, open);
      });
    }
  }

  return { update, throwBall, palm };
}