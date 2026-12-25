// The first entry is the default. IDs are stable links, independent of filenames.
export const worlds = [
  {
    id: "neravia",
    name: "Neravia",
    subtitle: "La città dell’eclissi",
    file: "NERAVIA.TXT?v=20",
    spawn: { x: 0, y: -1.7, z: 10.5, yaw: 0, pitch: 0.2 },
  },
  {
    id: "vespro",
    name: "Vespro",
    subtitle: "Il borgo dell’albero luminoso",
    file: "VESPRO.TXT?v=22",
    spawn: { x: 0, y: -1.706, z: -18, yaw: 0, pitch: 0.17 },
  },
  {
    id: "nuraxi",
    name: "Nuraxi",
    subtitle: "Il nuraghe delle ceneri",
    file: "NURAXI.TXT?v=48",
    spawn: { x: -1.65, y: -1.712, z: 9, yaw: 0.035, pitch: 0.16 },
  },
  {
    id: "aureval",
    name: "Auréval",
    subtitle: "La cattedrale del sole",
    file: "AUREVAL.TXT?v=26",
    spawn: { x: 0, y: -1.718, z: -68, yaw: 0, pitch: 0.37 },
  },
  {
    id: "umbra",
    name: "Umbra",
    subtitle: "L’orizzonte degli eventi",
    file: "UMBRA.TXT?v=8",
    spawn: { x: 0, y: 0, z: -16, yaw: 0, pitch: 0 },
  },
  {
    id: "ninfea",
    name: "Ninfea",
    subtitle: "Lo stagno delle lucciole",
    file: "NINFEA.TXT?v=10",
    spawn: { x: 0, y: -1.6676, z: -4, yaw: 0, pitch: -0.09 },
  },
  {
    id: "albaris",
    name: "Albaris",
    subtitle: "La città della luna d’argento",
    file: "ALBARIS.TXT?v=15",
    spawn: { x: 8, y: -1.7, z: 4, yaw: -0.1, pitch: 0.2 },
  },
  {
    id: "brumalia",
    name: "Brumalia",
    subtitle: "Il mercatino degli gnomi",
    file: "BRUMALIA.TXT?v=11",
    spawn: { x: 0, y: -1.7, z: -66, yaw: 0, pitch: 0.1 },
  },
  {
    id: "aryan",
    name: "Aryan",
    subtitle: "Persepoli all’ora blu",
    file: "ARYAN.TXT?v=58",
    spawn: { x: 35.6, y: -7.213, z: -13.1, yaw: 0, pitch: 0.13 },
  },
  {
    id: "flavia",
    name: "Flavia",
    subtitle: "L’anfiteatro dell’alba",
    file: "FLAVIA.TXT?v=6",
    spawn: { x: 0, y: -1.7, z: -168, yaw: 0, pitch: 0.15 },
  },
];

// Links published before a world was renamed keep working.
const renamed = { arvera: "nuraxi", notredame: "aureval" };

export function selectWorld(menu, load) {
  let current, pending;
  const fromURL = () => {
    const id = new URL(location.href).searchParams.get("world") ?? "";
    return worlds.find((w) => w.id === (renamed[id] ?? id)) ?? worlds[0];
  };
  const urlFor = (world) => {
    const url = new URL(location.href);
    url.searchParams.set("world", world.id);
    return url;
  };
  for (const w of worlds) menu.add(new Option(w.name, w.id));

  async function change(next, push) {
    pending?.abort();
    const request = (pending = new AbortController());
    menu.value = next.id;
    menu.blur();
    const status = document.getElementById("worldStatus");
    status.textContent = "";
    if (current === next) {
      pending = null;
      return;
    }
    status.textContent = "Caricamento…";
    try {
      await load(next, request.signal);
      if (request.signal.aborted) return;
      current = next;
      if (push) history.pushState(null, "", urlFor(next));
      document.title = next.name + " · " + next.subtitle;
      document.getElementById("subtitle").textContent = next.subtitle;
      status.textContent = "";
    } catch (error) {
      if (request.signal.aborted) return;
      if (current) {
        menu.value = current.id;
        if (!push) history.replaceState(null, "", urlFor(current));
      }
      status.textContent = "Errore caricamento · " + next.name;
      console.error(error);
    } finally {
      if (pending === request) pending = null;
    }
  }
  menu.onchange = () => change(worlds[menu.selectedIndex], true);
  window.addEventListener("popstate", () => change(fromURL(), false));
  change(fromURL(), false);
}
