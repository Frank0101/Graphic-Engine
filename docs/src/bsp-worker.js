import { buildBSP } from "./bsp.js";

self.onmessage = ({ data }) => {
  const tree = buildBSP(data.world, data);
  const buffers = Object.values(tree)
    .filter(ArrayBuffer.isView)
    .map((value) => value.buffer);
  self.postMessage(tree, buffers);
};
