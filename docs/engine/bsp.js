// Static world BSP. Each convex fragment retains the original material and face ID.
export function buildBSP(world, state) {
  const start = performance.now(),
    v = world.slice(),
    eps = 1e-6;
  let nodes = 0,
    total = 0,
    height = 0;

  function plane(a, b, c) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2],
      u = c[0] - a[0],
      w = c[1] - a[1],
      t = c[2] - a[2];
    const A = y * t - z * w,
      B = z * u - x * t,
      C = x * w - y * u,
      D = Math.hypot(A, B, C);
    return D > 1e-10
      ? [A / D, B / D, C / D, -(A * a[0] + B * a[1] + C * a[2]) / D]
      : null;
  }
  const dist = (p, a) => p[0] * a[0] + p[1] * a[1] + p[2] * a[2] + p[3];
  const polys = [];
  for (let i = 0; i < state.NPoligoni; i++) {
    const f = state.Poligoni[i],
      idx = [f.Punto1, f.Punto2, f.Punto3],
      p = plane(v[idx[0]], v[idx[1]], v[idx[2]]);
    if (p) polys.push({ idx, p, id: i });
  }

  function side(f, p) {
    if (f.p === p) return 0;
    let mask = 0;
    for (let k = 0; k < f.idx.length; k++) {
      const d = dist(p, v[f.idx[k]]);
      if (d > eps) mask |= 1;
      else if (d < -eps) mask |= 2;
      if (mask === 3) break;
    }
    return mask;
  }

  function build(group, level) {
    if (!group.length) return null;
    if (level > 200 || performance.now() - start > 30000)
      throw Error("Limite di costruzione BSP");
    nodes++;
    height = Math.max(height, level);
    let best = Infinity,
      p;
    const count = Math.min(group.length, 20);

    // Include planes between clusters, even if no face lies on that plane.
    const planes = [];
    if (group.length > 28) {
      for (let axis = 0; axis < 3; axis++) {
        const samples = [];
        for (let i = 0; i < 23; i++)
          samples.push(
            v[group[Math.floor(((i + 0.5) * group.length) / 23)].idx[0]][axis],
          );
        samples.sort((a, b) => a - b);
        for (const k of [5, 11, 17]) {
          const p = [0, 0, 0, -samples[k]];
          p[axis] = 1;
          planes.push(p);
        }
      }
    }
    for (let i = 0; i < count + planes.length; i++) {
      const candidate =
        i >= count
          ? planes[i - count]
          : group[Math.floor(((i + 0.5) * group.length) / count)].p;
      let front = 0,
        back = 0,
        splits = 0;
      for (const f of group) {
        const mask = side(f, candidate);
        if (mask === 3) splits++;
        else if (mask === 1) front++;
        else if (mask === 2) back++;
      }
      if (i >= count && (!front || !back)) continue;
      const score =
        Math.max(front, back) +
        12 * splits +
        (Math.max(
          Math.abs(candidate[0]),
          Math.abs(candidate[1]),
          Math.abs(candidate[2]),
        ) < 0.999999
          ? group.length * 0.28
          : 0);
      if (score < best) {
        p = candidate;
        best = score;
      }
    }
    const plus = [],
      minus = [],
      here = [];
    for (const f of group) {
      const h = side(f, p);
      if (!h) {
        here.push(f);
        total += f.idx.length - 2;
        continue;
      }
      if (h !== 3) {
        (h === 1 ? plus : minus).push(f);
        continue;
      }
      const a = [],
        b = [];
      let prev = f.idx[f.idx.length - 1],
        d = dist(p, v[prev]);
      for (const id of f.idx) {
        const e = dist(p, v[id]);
        if ((d > eps && e < -eps) || (d < -eps && e > eps)) {
          const r = d / (d - e),
            A = v[prev],
            B = v[id],
            j = v.length;
          v.push([
            A[0] + r * (B[0] - A[0]),
            A[1] + r * (B[1] - A[1]),
            A[2] + r * (B[2] - A[2]),
          ]);
          a.push(j);
          b.push(j);
        }
        if (e >= -eps) a.push(id);
        if (e <= eps) b.push(id);
        prev = id;
        d = e;
      }
      plus.push({ idx: a, p: f.p, id: f.id });
      minus.push({ idx: b, p: f.p, id: f.id });
    }
    return {
      p,
      here,
      plus: build(plus, level + 1),
      minus: build(minus, level + 1),
    };
  }
  const root = build(polys, 1);

  // Pack the tree once for cache-friendly traversal. Only indices survive the build.
  const planes = new Float64Array(nodes * 4),
    index = new Int32Array(nodes * 4),
    tri = new Int32Array(total * 4),
    // The box round each subtree: min x, y, z, then max x, y, z.
    boxes = new Float64Array(nodes * 6);
  let cursor = 0,
    slot = 0;

  function pack(node) {
    if (!node) return -1;
    const k = slot;
    slot += 4;
    planes.set(node.p, k);
    index[k + 2] = cursor;
    for (const f of node.here)
      for (let i = 2; i < f.idx.length; i++) {
        tri[cursor++] = f.id;
        tri[cursor++] = f.idx[0];
        tri[cursor++] = f.idx[i - 1];
        tri[cursor++] = f.idx[i];
      }
    index[k + 3] = cursor;
    index[k] = pack(node.plus);
    index[k + 1] = pack(node.minus);
    const box = boxes.subarray(k * 1.5, k * 1.5 + 6);
    box.fill(Infinity, 0, 3).fill(-Infinity, 3);
    for (const f of node.here)
      for (const id of f.idx)
        for (let a = 0; a < 3; a++) {
          box[a] = Math.min(box[a], v[id][a]);
          box[a + 3] = Math.max(box[a + 3], v[id][a]);
        }
    for (const child of [index[k], index[k + 1]])
      if (child >= 0)
        for (let a = 0; a < 3; a++) {
          box[a] = Math.min(box[a], boxes[child * 1.5 + a]);
          box[a + 3] = Math.max(box[a + 3], boxes[child * 1.5 + a + 3]);
        }
    return k;
  }
  pack(root);
  const xyz = new Float64Array(v.length * 3);
  for (let i = world.length; i < v.length; i++) xyz.set(v[i], i * 3);
  return {
    planes,
    index,
    tri,
    boxes,
    xyz,
    total,
    nodes,
    height,
    ms: performance.now() - start,
    order: new Int32Array(total * 3),
    xy: new Float64Array(v.length * 2),
  };
}

function bspWorker({ data }) {
  const tree = buildBSP(data.world, data);
  const buffers = Object.values(tree)
    .filter(ArrayBuffer.isView)
    .map((value) => value.buffer);
  self.postMessage(tree, buffers);
}

// Register only when this module is the worker entry point.
if (
  typeof WorkerGlobalScope !== "undefined" &&
  self instanceof WorkerGlobalScope &&
  self.location.href === import.meta.url
) {
  self.onmessage = bspWorker;
}
