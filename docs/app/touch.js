import { isLit } from "../engine/light.js";

// A narrow desktop window or a touchscreen laptop should keep the keyboard UI.
export function phoneControls(ReadKey) {
  const phone =
    navigator.userAgentData?.mobile ??
    /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent);

  // Some tablet browsers also advertise the mobile client hint.
  const tablet =
    /iPad|Tablet/i.test(navigator.userAgent) ||
    Math.min(screen.width, screen.height) >= 600;
  if (!navigator.maxTouchPoints || !phone || tablet) return null;

  const panel = document.getElementById("touch");
  const pointers = new Map();
  let running = false,
    aiming = false;
  const run = panel.querySelector("#run"),
    aim = panel.querySelector("#aim");
  const look = panel.querySelector("#look");
  const keys = ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"];
  const lamp = ["KeyI", "KeyJ", "KeyL", "KeyK"];

  function release(id) {
    const entry = pointers.get(id);
    if (!entry) return;
    clearInterval(entry.timer);
    pointers.delete(id);
    if (![...pointers.values()].some((p) => p.button === entry.button))
      entry.button.classList.remove("held");
  }

  // A button lit while it is held: press() gives what to keep of it, its code
  // or the timer that repeats it.
  function holdable(button, press) {
    button.onpointerdown = (e) => {
      if (button.disabled || e.button !== 0) return;
      button.setPointerCapture(e.pointerId);
      button.classList.add("held");
      pointers.set(e.pointerId, { button, ...press() });
    };
    button.onlostpointercapture =
      button.onpointercancel =
      button.onpointerup =
        (e) => release(e.pointerId);
  }

  function pad(id, codes) {
    const group = panel.querySelector("#" + id);
    codes.forEach((code, i) => {
      const button = document.createElement("button");
      button.textContent = ["↑", "←", "→", "↓"][i];
      button.setAttribute("aria-label", ["Su", "Sinistra", "Destra", "Giù"][i]);
      holdable(button, () => ({
        code: aiming && group === look ? lamp[i] : code,
      }));
      group.append(button);
    });
  }
  pad("move", ["KeyW", "KeyA", "KeyD", "KeyS"]);
  pad("look", keys);

  function clear() {
    for (const id of [...pointers.keys()]) release(id);
    running = false;
    run.setAttribute("aria-pressed", "false");
  }
  window.addEventListener("blur", clear);
  window.addEventListener("resize", clear);
  document.addEventListener("visibilitychange", clear);
  panel.oncontextmenu = (e) => e.preventDefault();
  run.onclick = () => {
    running = !running;
    run.setAttribute("aria-pressed", String(running));
  };

  function setAim(value) {
    aiming = value;
    aim.setAttribute("aria-pressed", String(value));
    document.getElementById("lookTitle").textContent = value
      ? "Ruota luce"
      : "Guarda";
  }
  aim.onclick = () => setAim(!aiming);
  for (const b of panel.querySelectorAll("[data-code]"))
    b.onclick = () => ReadKey(b.dataset.code);

  // The intensity goes on changing while its buttons are held, as a key
  // does: after a pause, ten times a second.
  for (const b of panel.querySelectorAll("[data-repeat]")) {
    const step = b.onclick;
    holdable(b, () => {
      let ticks = 0;
      step();
      return { timer: setInterval(() => ++ticks > 3 && step(), 100) };
    });

    // Only a click without a pointer, as from a screen reader, is left.
    b.onclick = (e) => !e.detail && step();
  }

  // The first world still has to load: sync() enables the buttons.
  for (const b of panel.querySelectorAll("button")) b.disabled = true;
  document.body.classList.add("phone");
  return {
    clear,
    has(code) {
      if (code === "ShiftLeft") return running;
      for (const entry of pointers.values())
        if (entry.code === code) return true;
      return false;
    },
    sync(light, paused, renderer) {
      if (paused) clear();
      if (!isLit(light)) setAim(false);
      panel.querySelector("#lighting").hidden = !isLit(light);
      panel.querySelector("#power").textContent = light.LPow;
      panel.querySelector("#stop").textContent = paused ? "Riprendi" : "Pausa";
      panel.querySelector("#renderer").textContent =
        renderer === "WebGL" ? "WebGL" : "Software";
      for (const b of panel.querySelectorAll("button")) {
        b.disabled = paused && !["Escape", "KeyN"].includes(b.dataset.code);
        if (b.dataset.mode)
          b.setAttribute("aria-pressed", String(b.dataset.mode === light.mode));
      }
    },
  };
}
