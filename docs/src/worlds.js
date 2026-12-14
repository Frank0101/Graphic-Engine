// The first entry is the default. IDs are stable links, independent of filenames.
export const worlds = [
  {
    id: "neravia",
    name: "Neravia",
    subtitle: "La città dell’eclissi",
    file: "NERAVIA.TXT",
    spawn: { x: 0, y: 0.4, z: 35, yaw: 0, pitch: 0.2 },
  },
  {
    id: "vespro",
    name: "Vespro",
    subtitle: "Il borgo dell’albero luminoso",
    file: "VESPRO.TXT?v=2",
    spawn: { x: 0, y: -4, z: -60, yaw: 0, pitch: 0.17 },
  },
];

export function selectWorld(menu) {
  const url = new URL(location.href);
  const id = url.searchParams.get("world");
  const selected = worlds.find((world) => world.id === id) ?? worlds[0];
  for (const world of worlds) {
    menu.add(
      new Option(world.name, world.id, world === selected, world === selected),
    );
  }
  menu.onchange = () => {
    if (menu.value === selected.id) return;
    url.searchParams.set("world", menu.value);
    // A fresh page releases the previous BSP and resets camera and controls.
    location.assign(url.href);
  };
  window.addEventListener("pageshow", () => {
    menu.value = selected.id;
  });
  return selected;
}
