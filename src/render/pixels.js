import { TILE_HH, TILE_HW, Z_SCALE } from "./iso.js";

export function hex(h) {
  const n = h.replace("#", "");
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

export function rgba(h, a) {
  return [...hex(h), a];
}

export function mix(a, b, t) {
  const u = Math.max(0, Math.min(1, t));
  const out = [
    Math.round(a[0] + (b[0] - a[0]) * u),
    Math.round(a[1] + (b[1] - a[1]) * u),
    Math.round(a[2] + (b[2] - a[2]) * u),
  ];
  if (a.length > 3 || b.length > 3) out.push(Math.round((a[3] ?? 255) + ((b[3] ?? 255) - (a[3] ?? 255)) * u));
  return out;
}

export function shade(color, amount) {
  const out = color.slice(0, 3).map((c) => Math.max(0, Math.min(255, Math.round(c + amount))));
  if (color.length > 3) out.push(color[3]);
  return out;
}

export function hash(x, y, n = 0) {
  let h = Math.imul((x | 0) * 374761393 + (y | 0) * 668265263 + (n | 0) * 1442695041, 1274126177) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return (h & 65535) / 65535;
}

export function createBuffer(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  return {
    w, h, data,
    set(x, y, color) {
      x |= 0;
      y |= 0;
      if (!color || x < 0 || y < 0 || x >= w || y >= h) return;
      const a = color.length > 3 ? color[3] : 255;
      const i = (y * w + x) * 4;
      if (a <= 0) {
        data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
        return;
      }
      if (a >= 254 || data[i + 3] === 0) {
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = a;
        return;
      }
      const sa = a / 255;
      const da = data[i + 3] / 255;
      const oa = sa + da * (1 - sa);
      data[i] = (color[0] * sa + data[i] * da * (1 - sa)) / oa;
      data[i + 1] = (color[1] * sa + data[i + 1] * da * (1 - sa)) / oa;
      data[i + 2] = (color[2] * sa + data[i + 2] * da * (1 - sa)) / oa;
      data[i + 3] = Math.round(oa * 255);
    },
    toCanvas() {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").putImageData(new ImageData(data, w, h), 0, 0);
      return canvas;
    },
  };
}

export function fillRect(buf, x, y, w, h, color) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) buf.set(x0 + i, y0 + j, color);
  }
}

export function fillEllipse(buf, cx, cy, rx, ry, color) {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) buf.set(x, y, color);
    }
  }
}

export function fillTri(buf, ax, ay, bx, by, cx, cy, color) {
  const minY = Math.floor(Math.min(ay, by, cy));
  const maxY = Math.ceil(Math.max(ay, by, cy));
  const minX = Math.floor(Math.min(ax, bx, cx));
  const maxX = Math.ceil(Math.max(ax, bx, cx));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
      const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
      const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) buf.set(x, y, color);
    }
  }
}

export function line(buf, a, b, color, width = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const r = Math.max(0, width - 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + dx * t;
    const y = a.y + dy * t;
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        if (ox * ox + oy * oy <= r * r + 0.01) buf.set(x + ox, y + oy, color);
      }
    }
  }
}

export function fillQuad(buf, pts, colorFn) {
  const minY = Math.floor(Math.min(...pts.map((p) => p.y)));
  const maxY = Math.ceil(Math.max(...pts.map((p) => p.y)));
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        const t = (y - a.y) / (b.y - a.y);
        xs.push(a.x + t * (b.x - a.x));
      }
    }
    if (xs.length < 2) continue;
    const left = Math.floor(Math.min(...xs));
    const right = Math.ceil(Math.max(...xs));
    for (let x = left; x <= right; x++) {
      const color = typeof colorFn === "function" ? colorFn(x, y) : colorFn;
      if (color) buf.set(x, y, color);
    }
  }
}

export function outline(buf, color) {
  const copy = buf.data.slice();
  const { w, h } = buf;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (copy[i + 3] > 40) continue;
      let touch = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (copy[(ny * w + nx) * 4 + 3] > 180) touch = true;
      }
      if (touch) buf.set(x, y, color);
    }
  }
}

export function blit(dest, src, ox, oy) {
  for (let y = 0; y < src.h; y++) {
    for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      if (src.data[i + 3] === 0) continue;
      dest.set(ox + x, oy + y, [src.data[i], src.data[i + 1], src.data[i + 2], src.data[i + 3]]);
    }
  }
}

export function stamp(buf, ox, oy, rows, pal, flip = false) {
  for (let y = 0; y < rows.length; y++) {
    const row = flip ? [...rows[y]].reverse().join("") : rows[y];
    for (let x = 0; x < row.length; x++) {
      const color = pal[row[x]];
      if (color) buf.set(ox + x, oy + y, color);
    }
  }
}

export function projector(anchor) {
  return (x, y, z = 0) => ({
    x: anchor.x + (x - y) * TILE_HW,
    y: anchor.y + (x + y) * TILE_HH - z * Z_SCALE,
  });
}

export function drawBox(buf, anchor, x0, y0, x1, y1, z0, z1, top, left, right) {
  const P = projector(anchor);
  const vary = (color, x, y, n) => shade(color, (hash(x, y, n) - 0.5) * 16);
  fillQuad(buf, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], (x, y) => vary(top, x, y, 1));
  fillQuad(buf, [P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1)], (x, y) => vary(right, x, y, 2));
  fillQuad(buf, [P(x0, y1, z1), P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1)], (x, y) => vary(left, x, y, 3));
  line(buf, P(x0, y0, z1), P(x1, y0, z1), shade(top, 26), 1);
  line(buf, P(x0, y0, z1), P(x0, y1, z1), shade(top, 12), 1);
}

export function faceCorners(anchor, face, x0, y0, x1, y1, z0, z1) {
  const P = projector(anchor);
  if (face === "y") return [P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)];
  return [P(x1, y1, z1), P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0)];
}

export function insetQuad(pts, t) {
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return pts.map((p) => ({ x: cx + (p.x - cx) * (1 - t), y: cy + (p.y - cy) * (1 - t) }));
}

export function fillDiamond(buf, anchor, tx, ty, z, colorFn) {
  const c = projector(anchor)(tx + 0.5, ty + 0.5, z);
  const limit = TILE_HW * TILE_HH + TILE_HH;
  const y0 = Math.floor(c.y - TILE_HH - 1);
  const y1 = Math.ceil(c.y + TILE_HH + 1);
  const x0 = Math.floor(c.x - TILE_HW - 1);
  const x1 = Math.ceil(c.x + TILE_HW + 1);
  for (let y = y0; y <= y1; y++) {
    const dy = Math.abs(y - c.y);
    if (dy * TILE_HW > limit) continue;
    for (let x = x0; x <= x1; x++) {
      if (Math.abs(x - c.x) * TILE_HH + dy * TILE_HW > limit) continue;
      const a = (x - anchor.x) / TILE_HW;
      const b = (y - anchor.y + z * Z_SCALE) / TILE_HH;
      const color = colorFn((a + b) / 2, (b - a) / 2, x, y);
      if (color) buf.set(x, y, color);
    }
  }
}
