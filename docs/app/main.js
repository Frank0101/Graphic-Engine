import { selectWorld } from "./worlds.js";
import { phoneControls } from "./touch.js";
import { isLit, RotateLight } from "../engine/light.js";
import { Engine, Depth } from "../engine/engine.js";
import { buildBSP } from "../engine/bsp.js";
import { createFuture } from "../engine/future.js";
const $ = (id) => document.getElementById(id),
  cv = $("cv"),
  surface = $("surface"),
  statusGL = $("glstatus");
let engine,
  future,
  walk,
  paused = false;
const held = new Set();
let touch;
const pressed = (code) => held.has(code) || !!touch?.has(code);

function updateWalk(now) {
  const w = walk,
    s = engine.state(),
    // Real time, whatever the frame rate. Only a stall, such as a hidden
    // tab, is cut short, so that the camera does not jump.
    dt = w.time ? Math.max(0, Math.min(0.25, (now - w.time) / 1000)) : 0;
  w.time = now;
  const axis = (a, b) => Number(pressed(a)) - Number(pressed(b));
  w.yaw += axis("ArrowRight", "ArrowLeft") * dt * 1.55;
  w.pitch = Math.max(
    -1.45,
    Math.min(1.45, w.pitch + axis("ArrowUp", "ArrowDown") * dt * 1.2),
  );
  const {
    horizontal: { cos: c, sin: t },
    vertical: { cos: u, sin: v },
  } = engine.cameraAngles();
  const f = axis("KeyW", "KeyS"),
    r = axis("KeyD", "KeyA"),
    step =
      (dt * (pressed("ShiftLeft") || pressed("ShiftRight") ? 15 : 7)) /
      Math.max(1, Math.hypot(f, r));
  w.x += (c * r + t * f) * step;
  w.z += (c * f - t * r) * step;
  const offset = Depth + s.TrsZ;
  for (let i = 0; i < s.NPunti; i++) {
    const p = s.Punti[i],
      a = w.world[i],
      x = a[0] - w.x,
      y = a[1] - w.y,
      z = a[2] - w.z,
      d = x * t + z * c;
    p.X3D = Math.fround(x * c - z * t);
    p.Y3D = Math.fround(y * u + d * v);
    p.Z3D = Math.fround(d * u - y * v - offset);
  }
  const LRotX = axis("KeyK", "KeyI"),
    LRotY = axis("KeyL", "KeyJ");
  if (isLit(engine.light) && (LRotX || LRotY)) {
    // RotateLight turns by whole degrees: carry the fraction to the next frame.
    w.lightTurn = (w.lightTurn ?? 0) + dt * 200;
    const angle = Math.min(45, Math.trunc(w.lightTurn));
    w.lightTurn -= angle;
    RotateLight(engine.light, angle * LRotX, angle * LRotY, 0);
  }
  engine.frame();
}

async function prepareTree(world, state, signal) {
  if (typeof Worker === "undefined") return buildBSP(world, state);
  let worker;
  try {
    worker = new Worker(new URL("../engine/bsp.js", import.meta.url), {
      type: "module",
    });
    return await new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
      worker.onmessage = ({ data }) => resolve(data);
      worker.onerror = (e) => reject(new Error(e.message));
      worker.postMessage({
        world,
        NPoligoni: state.NPoligoni,
        Poligoni: state.Poligoni,
      });
    });
  } catch (error) {
    if (signal.aborted) throw error;
    console.warn("Worker BSP non disponibile", error);
    return buildBSP(world, state);
  } finally {
    worker?.terminate();
  }
}

async function loadWorld(selected, signal) {
  const response = await fetch(
    new URL("./worlds/" + selected.file, document.baseURI),
    { signal },
  );
  if (!response.ok) throw Error(selected.file + " · HTTP " + response.status);
  const input = (await response.text())
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  const nextWalk = { ...selected.spawn, time: 0 };

  // Stage video settings and palette without touching the visible frame.
  const palette = [];
  let size;
  const video = Object.create(future);
  video.video = (...args) => {
    size = args;
  };
  video.ChangePal = (...args) => palette.push(args);
  const next = Engine(input, video, nextWalk);
  const state = next.state();
  nextWalk.world = state.Punti.slice(0, state.NPunti).map((p) => [
    p.X3D,
    p.Y3D,
    p.Z3D,
  ]);
  nextWalk.tree = await prepareTree(nextWalk.world, state, signal);
  if (signal.aborted) return;

  // Commit in one turn. The canvases, renderer and animation loop survive.
  const first = !engine;
  if (first) future.video(...size);
  else Object.assign(next.light, engine.light);
  for (const args of palette) future.ChangePal(...args);
  delete video.video;
  delete video.ChangePal;
  walk = nextWalk;
  engine = next;
  held.clear();
  if (first) {
    touch = phoneControls(ReadKey);
    if (touch)
      new MutationObserver(syncTouch).observe(statusGL, { childList: true });
  } else touch?.clear();
  showLight();
  updateWalk(performance.now());
  if (first) requestAnimationFrame(frame);
}

window.onkeyup = (e) => held.delete(e.code);
window.onblur = () => held.clear();

let fpsStart = null,
  Frames = 0;

function resetFPS() {
  fpsStart = null;
  Frames = 0;
  $("fps").textContent = paused ? "0 FPS" : "— FPS";
}
document.addEventListener("visibilitychange", resetFPS);

function syncTouch() {
  touch?.sync(engine.light, paused, statusGL.textContent);
}

function pause() {
  paused = !paused;
  resetFPS();
  held.clear();
  walk.time = 0;
  syncTouch();
  $("pause").textContent = paused ? "In pausa · Esc per riprendere" : "";
}

// The keys of the 2003 engine.
const modes = {
  KeyZ: "VPoint",
  KeyX: "VWrFrm",
  KeyC: "VSolid",
  KeyV: "VLight",
  KeyB: "VShade",
};

function showLight() {
  syncTouch();
  const { mode, LPow } = engine.light;
  for (const name of Object.values(modes)) {
    const active = name === mode;
    $(name).textContent = active ? "☑" : "☐";
    $(name).setAttribute("aria-label", active ? "attiva" : "inattiva");
  }
  $("light").textContent = isLit(engine.light) ? " · " + LPow : "";
}

function ReadKey(Tasto, repeat = false) {
  if (Tasto === "KeyN") {
    if (!repeat) {
      future.toggleRenderer();
      resetFPS();
    }
  } else if (Tasto === "Escape") {
    if (!repeat) pause();
  } else if (!paused) {
    const light = engine.light;
    if (modes[Tasto]) light.mode = modes[Tasto];
    else if (isLit(light))
      light.LPow = Math.max(
        0,
        Math.min(200, light.LPow + (Tasto === "KeyO" ? 5 : -5)),
      );
    showLight();
  }
}
window.onkeydown = (e) => {
  if (e.target === $("world")) {
    if (e.key === "Escape") e.target.blur();
    return;
  }
  if (!walk?.tree || e.ctrlKey || e.altKey || e.metaKey) return;
  if (modes[e.code] || ["KeyN", "KeyU", "KeyO", "Escape"].includes(e.code)) {
    ReadKey(e.code, e.repeat);
    return;
  }
  if (
    [
      "KeyI",
      "KeyK",
      "KeyJ",
      "KeyL",
      "KeyW",
      "KeyA",
      "KeyS",
      "KeyD",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "ShiftLeft",
      "ShiftRight",
    ].includes(e.code)
  ) {
    e.preventDefault();
    if (!paused) held.add(e.code);
  }
};

// Frames per second, over half a second, and the triangles drawn.
function ShowInfo(now) {
  if (fpsStart === null) fpsStart = now;
  else Frames++;
  if (now - fpsStart >= 500) {
    $("fps").textContent =
      Math.round((1000 * Frames) / (now - fpsStart)) + " FPS";
    $("polys").textContent = engine.state().NPoliBuff.toLocaleString("it-IT");
    Frames = 0;
    fpsStart = now;
  }
}

function frame(now) {
  if (!paused) {
    updateWalk(now);
    ShowInfo(now);
  }
  requestAnimationFrame(frame);
}
future = createFuture(cv, surface, statusGL, () => engine?.repaint());
$("world").onfocus = () => held.clear();
selectWorld($("world"), loadWorld);
