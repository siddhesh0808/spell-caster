export const SPELLS = [
  {
    id: "fireball",
    name: "Fireball",
    icon: "🔥",
    color: "#ff8800",
    how: [
      "Point your finger and hold still to charge.",
      "Move your finger toward a target.",
      "Close your finger to shoot.",
    ],
  },
];

export function showMenu() {
  return new Promise((resolve) => {
    const o = document.createElement("div");
    o.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:#0a0a1a;z-index:1000;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif;color:white";
    document.body.appendChild(o);

    function pickScreen() {
      o.innerHTML = "<div style='font-size:40px;font-weight:bold;margin-bottom:30px'>Choose your spell</div>";
      const row = document.createElement("div");
      row.style.cssText = "display:flex;gap:20px;flex-wrap:wrap;justify-content:center";
      for (const s of SPELLS) {
        const c = document.createElement("div");
        c.style.cssText = "width:180px;padding:24px 12px;text-align:center;background:#14142a;border:2px solid " + s.color + ";border-radius:12px;cursor:pointer";
        c.innerHTML = "<div style='font-size:56px'>" + s.icon + "</div><div style='font-size:24px;font-weight:bold;margin-top:8px'>" + s.name + "</div>";
        c.onmouseenter = () => (c.style.background = "#222244");
        c.onmouseleave = () => (c.style.background = "#14142a");
        c.onclick = () => infoScreen(s);
        row.appendChild(c);
      }
      o.appendChild(row);
    }

    function infoScreen(s) {
      o.innerHTML =
        "<div style='font-size:64px'>" + s.icon + "</div>" +
        "<div style='font-size:36px;font-weight:bold;margin:10px 0 20px;color:" + s.color + "'>" + s.name + "</div>" +
        "<div style='font-size:22px;line-height:1.8;text-align:center;margin-bottom:30px'>" +
        s.how.map((t, i) => (i + 1) + ". " + t).join("<br>") +
        "</div>" +
        "<div style='font-size:16px;line-height:1.7;text-align:center;margin-bottom:26px;padding:12px 20px;background:#14142a;border-radius:10px;color:#bbb'>" +
        "💡 Keep your <b>whole hand</b> inside the webcam view.<br>" +
        "💡 Sit in <b>good light</b>, with the light in front of you, not behind you." +
        "</div>";
      const go = document.createElement("button");
      go.textContent = "GO";
      go.style.cssText = "font-size:28px;padding:12px 60px;border:none;border-radius:8px;background:" + s.color + ";color:#000;cursor:pointer;margin-bottom:12px";
      go.onclick = () => {
        o.remove();
        resolve(s.id);
      };
      const back = document.createElement("button");
      back.textContent = "Back";
      back.style.cssText = "font-size:16px;padding:6px 20px;border:1px solid #555;border-radius:6px;background:transparent;color:#aaa;cursor:pointer";
      back.onclick = pickScreen;
      o.append(go, back);
    }

    pickScreen();
  });
}