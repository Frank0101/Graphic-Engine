import { isLit } from "../engine/light.js";

// A narrow desktop window or a touchscreen laptop should keep the keyboard UI.
export function phoneControls(ReadKey, setPower) {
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
  const look = panel.querySelector("#look"),
    slider = panel.querySelector("#intensity input");
  const keys = ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"];
  const lamp = ["KeyI", "KeyJ", "KeyL", "KeyK"];

  function pad(id, codes) {
    const group = panel.querySelector("#" + id);
    codes.forEach((code, i) => {
      const button = document.createElement("button");
      button.textContent = ["↑", "←", "→", "↓"][i];
      button.setAttribute("aria-label", ["Su", "Sinistra", "Destra", "Giù"][i]);
      button.onpointerdown = (e) => {
        if (button.disabled || e.button !== 0) return;
        button.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, {
          button,
          code: aiming && group === look ? lamp[i] : code,
        });
        button.classList.add("held");
      };
      button.onlostpointercapture =
        button.onpointercancel =
        button.onpointerup =
          (e) => {
            pointers.delete(e.pointerId);
            if (![...pointers.values()].some((p) => p.button === button))
              button.classList.remove("held");
          };
      group.append(button);
    });
  }
  pad("move", ["KeyW", "KeyA", "KeyD", "KeyS"]);
  pad("look", keys);

  function clear() {
    for (const { button } of pointers.values()) button.classList.remove("held");
    pointers.clear();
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
  slider.oninput = () => setPower(slider.valueAsNumber);
  slider.ontouchstart = () => slider.classList.add("held");
  slider.ontouchend = slider.ontouchcancel = () =>
    slider.classList.remove("held");

  // The first world still has to load: sync() enables the controls.
  for (const b of panel.querySelectorAll("button, input")) b.disabled = true;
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
      panel.querySelector("#power").textContent = slider.value = light.LPow;
      slider.style.setProperty("--at", light.LPow / 2 + "%");
      slider.disabled = paused;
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
