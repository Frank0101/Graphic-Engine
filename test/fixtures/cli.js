import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Each command receives its own temporary TXT files, independent of save().
export function command(t, name) {
  const dir = mkdtempSync(join(tmpdir(), "graphic-engine-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = (name) => join(dir, name);
  const script = fileURLToPath(
    new URL("../../tools/" + name + ".js", import.meta.url),
  );

  function model(points, faces, name = "input.txt") {
    const rows = [
      [3, 1024, 768, 520, 2],
      [points.length, faces.length],
      ...points,
      ...faces,
    ];
    writeFileSync(
      file(name),
      rows.map((row) => row.join(",")).join("\n") + "\n",
    );
    return file(name);
  }

  function run(...args) {
    return execFileSync(process.execPath, [script, ...args], {
      encoding: "utf8",
      cwd: dir,
      env: { ...process.env, NO_COLOR: "1" },
    });
  }
  return { file, model, run };
}
