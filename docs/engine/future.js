// Future.Bi — only screen coordinates and colours cross this boundary.
export function createFuture(cv, surface, statusGL, repaint) {
  const ctx = cv.getContext("2d");
  const vertexSource = `attribute vec2 pos;
attribute vec3 rgb;
uniform vec2 size;
varying mediump vec3 colour;
void main(){
 vec2 p=(pos+vec2(0.5))/size;
 gl_Position=vec4(2.0*p.x-1.0,1.0-2.0*p.y,0.0,1.0);
 gl_PointSize=1.0;
 colour=rgb;
}`;
  const fragmentSource = `precision mediump float;
varying mediump vec3 colour;
void main(){gl_FragColor=vec4(colour,1.0);}`;
  let device = null,
    preferGL = true;

  function initGL() {
    const gl = surface.getContext("webgl", {
      alpha: false,
      depth: false,
      stencil: false,
      antialias: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) throw Error("WebGL non disponibile");

    function shader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentSource));
    gl.bindAttribLocation(program, 0, "pos");
    gl.bindAttribLocation(program, 1, "rgb");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const size = gl.getUniformLocation(program, "size");
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.disable(gl.DITHER);
    gl.clearColor(0, 0, 0, 1);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    let bytes = new ArrayBuffer(32767 * 3 * 12),
      coords = new Float32Array(bytes),
      rgba = new Uint8Array(bytes);
    gl.bufferData(gl.ARRAY_BUFFER, bytes.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0);
    gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 12, 8);
    let n = 0,
      shape = gl.TRIANGLES;

    function point(x, y, c) {
      if (n >= coords.length) {
        const old = rgba;
        bytes = new ArrayBuffer(bytes.byteLength * 2);
        rgba = new Uint8Array(bytes);
        rgba.set(old);
        coords = new Float32Array(bytes);
        gl.bufferData(gl.ARRAY_BUFFER, bytes.byteLength, gl.DYNAMIC_DRAW);
      }
      coords[n] = x;
      coords[n + 1] = y;
      const k = 4 * n + 8;
      rgba[k] = c >>> 16;
      rgba[k + 1] = c >>> 8;
      rgba[k + 2] = c;
      n += 3;
    }
    return {
      begin() {
        n = 0;
        shape = gl.TRIANGLES;
      },
      point,

      // A frame is made of triangles, unless points or lines are drawn.
      pset(x, y, c) {
        shape = gl.POINTS;
        point(x, y, c);
      },
      line(x, y, u, v, c) {
        shape = gl.LINES;
        point(x, y, c);
        point(u, v, c);
      },
      flush(x, y, w, h) {
        if (surface.width !== cv.width) surface.width = cv.width;
        if (surface.height !== cv.height) surface.height = cv.height;
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.viewport(x, cv.height - y - h, w, h);
        gl.uniform2f(size, w, h);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, rgba.subarray(0, n * 4));
        gl.drawArrays(shape, 0, n / 3);
      },
    };
  }

  function showRenderer() {
    statusGL.textContent = !device
      ? "Canvas software · WebGL non disponibile"
      : preferGL
        ? "WebGL"
        : "Canvas software";
  }

  function bootGL() {
    try {
      device = initGL();
    } catch (e) {
      device = null;
    }
    showRenderer();
  }
  bootGL();
  surface.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    device = null;
    surface.hidden = true;
    statusGL.textContent = "WebGL sospeso · rendering software";
    repaint();
  });
  surface.addEventListener("webglcontextrestored", () => {
    bootGL();
    repaint();
  });

  let gpu = false,
    w,
    h,
    img,
    words;
  const pal = [];

  function TRIGOUR(x, y, u, v, a, b, A, B, C) {
    if (gpu) {
      device.point(x, y, A);
      device.point(u, v, B);
      device.point(a, b, C);
    } else if (A === B && B === C) tri(x, y, u, v, a, b, A);
    else gradient(x, y, u, v, a, b, A, B, C);
  }

  // Software equivalent of the shader's linear RGB interpolation in screen space.
  function gradient(x, y, u, v, a, b, A, B, C) {
    const area = (u - x) * (b - y) - (v - y) * (a - x);
    if (!area) return;
    const left = Math.max(0, Math.ceil(Math.min(x, u, a))),
      right = Math.min(w - 1, Math.max(x, u, a));
    const top = Math.max(0, Math.ceil(Math.min(y, v, b))),
      bottom = Math.min(h - 1, Math.max(y, v, b));
    const pixels = img.data;
    for (let j = top; j <= bottom; j++) {
      for (let i = left; i <= right; i++) {
        const beta = ((i - x) * (b - y) - (j - y) * (a - x)) / area;
        const gamma = ((u - x) * (j - y) - (v - y) * (i - x)) / area;
        const alpha = 1 - beta - gamma;
        if (Math.min(alpha, beta, gamma) < -1e-9) continue;
        const k = 4 * (j * w + i);
        pixels[k] = alpha * (A >> 16) + beta * (B >> 16) + gamma * (C >> 16);
        pixels[k + 1] =
          alpha * ((A >> 8) & 255) +
          beta * ((B >> 8) & 255) +
          gamma * ((C >> 8) & 255);
        pixels[k + 2] =
          alpha * (A & 255) + beta * (B & 255) + gamma * (C & 255);
      }
    }
  }
  const pack = (r, g, b) => (r << 16) | (g << 8) | b;
  const little = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

  // A colour as a pixel of the canvas.
  const word = (C) =>
    !little
      ? ((C << 8) | 255) >>> 0
      : (0xff000000 | ((C & 255) << 16) | (C & 65280) | (C >>> 16)) >>> 0;

  function tri(x, y, u, v, a, b, C) {
    const bot = Math.min(h - 1, Math.max(y, v, b));
    const det = (u - x) * (b - y) - (v - y) * (a - x);
    if (!det) return;

    // Sample integer pixel centres without snapping the projected edges.
    if (y > v) {
      let t = x;
      x = u;
      u = t;
      t = y;
      y = v;
      v = t;
    }
    if (v > b) {
      let t = u;
      u = a;
      a = t;
      t = v;
      v = b;
      b = t;
    }
    if (y > v) {
      let t = x;
      x = u;
      u = t;
      t = y;
      y = v;
      v = t;
    }
    const color = word(C);
    for (let j = Math.max(Math.ceil(y), 0); j <= bot; j++) {
      const p = (x * (b - j) + a * (j - y)) / (b - y);
      const q =
        j < v || v === b
          ? (x * (v - j) + u * (j - y)) / (v - y)
          : (u * (b - j) + a * (j - v)) / (b - v);
      const left = Math.max(0, Math.ceil(Math.min(p, q))),
        right = Math.min(w - 1, Math.floor(Math.max(p, q)));
      if (right >= left) words.fill(color, j * w + left, j * w + right + 1);
    }
  }

  // Cut the line to the canvas, then step along its longer side.
  function segment(x, y, u, v, C) {
    const dx = u - x,
      dy = v - y;
    let from = 0,
      to = 1;
    for (const [d, room] of [
      [-dx, x],
      [dx, w - 1 - x],
      [-dy, y],
      [dy, h - 1 - y],
    ]) {
      if (d < 0) from = Math.max(from, room / d);
      else if (d > 0) to = Math.min(to, room / d);
      else if (room < 0) return;
    }
    if (from > to) return;
    const color = word(C),
      steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * (to - from));
    for (let i = 0; i <= steps; i++) {
      const t = steps ? from + ((to - from) * i) / steps : from;
      words[Math.round(y + t * dy) * w + Math.round(x + t * dx)] = color;
    }
  }
  return {
    toggleRenderer() {
      if (!device) return;
      preferGL = !preferGL;
      showRenderer();
      repaint();
    },
    video(width, height) {
      cv.width = w = width;
      cv.height = h = height;
      img = ctx.createImageData(w, h);
      words = new Uint32Array(img.data.buffer);
    },
    ChangePal(i, r, g, b) {
      pal[i] = pack(r * 4, g * 4, b * 4);
    },

    CLS() {
      gpu = preferGL && !!device;
      if (gpu) device.begin();
      else words.fill(little ? 0xff000000 : 255);
    },
    TRIGOUR,
    TRIFILL(x, y, u, v, a, b, index) {
      const color = pal[index];
      TRIGOUR(x, y, u, v, a, b, color, color, color);
    },
    PSET(x, y, index) {
      const color = pal[index];
      if (gpu) device.pset(x, y, color);
      else segment(x, y, x, y, color);
    },
    LINE(x, y, u, v, index) {
      const color = pal[index];
      if (gpu) device.line(x, y, u, v, color);
      else segment(x, y, u, v, color);
    },
    EMSPut() {
      surface.hidden = !gpu;
      if (gpu) {
        device.flush(0, 0, w, h);
        ctx.clearRect(0, 0, w, h);
      } else ctx.putImageData(img, 0, 0);
      ctx.strokeStyle = "#ff4c4c";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
    },
  };
}
