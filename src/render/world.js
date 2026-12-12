// Baked pixel art for Gloam's headland inn.
//
// Everything here is drawn once into large RGBA buffers and handed to Phaser
// as textures. The scene owns the props, characters, glows and camera; this
// module only paints the environment so the two concerns stay separate.

import { FLOOR_Z, ORIGIN, WORLD_H, WORLD_W, project } from "./iso.js";
import {
  createBuffer, fillDiamond, fillEllipse, fillTri, hash, hex, mix, rgba, shade,
} from "./pixels.js";

const P = {
  grass: hex("#38452c"),
  grassDark: hex("#2b3523"),
  grassLit: hex("#47583a"),
  moss: hex("#556038"),
  leaf: hex("#645836"),
  soil: hex("#4a3a27"),
  soilDark: hex("#37291b"),
  cobble: hex("#6d6960"),
  cobbleLit: hex("#847e71"),
  cobbleDark: hex("#524e46"),
  path: hex("#7d6c52"),
  plank: hex("#6f5135"),
  plankLit: hex("#87663f"),
  plankDark: hex("#533b26"),
  plaster: hex("#c9b490"),
  plasterLit: hex("#ddc9a5"),
  plasterDark: hex("#a68f6c"),
  timber: hex("#483322"),
  timberLit: hex("#6a4b2f"),
  timberDark: hex("#2e2014"),
  stone: hex("#8b8478"),
  stoneLit: hex("#a69e90"),
  stoneDark: hex("#5f594f"),
  slate: hex("#3a4155"),
  slateLit: hex("#4e5770"),
  slateDark: hex("#272d3c"),
  iron: hex("#26272c"),
  warm: hex("#ffb861"),
  warmLit: hex("#ffe0a6"),
  warmDeep: hex("#c9762c"),
  moon: hex("#bcd0e6"),
  red: hex("#8d3e3a"),
  green: hex("#3f7d5a"),
  gold: hex("#e3c07a"),
  wood: hex("#5c4229"),
  woodLit: hex("#7a5836"),
};

const GZ = 132; // top of the ground-floor walls / base of the upper storey
const UZ = 244; // upper eaves, where the roof begins
const RIDGE = 310; // roof ridge
const ATTIC = 150; // interior wall height on the guest floor

function fillPoly(buf, pts, color) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  minY = Math.floor(minY);
  maxY = Math.ceil(maxY);
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
        const t = (y - a.y) / (b.y - a.y);
        xs.push(a.x + (b.x - a.x) * t);
      }
    }
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i]);
      const x1 = Math.round(xs[i + 1]);
      for (let x = x0; x <= x1; x++) buf.set(x, y, color);
    }
  }
}

function drawBox(buf, x0, y0, x1, y1, z0, z1, opt = {}) {
  const side = opt.side ?? P.plaster;
  const top = opt.top ?? shade(side, 12);
  const right = opt.right ?? shade(side, -16);
  const left = opt.left ?? shade(side, -34);
  const B = [project(x0, y0, z1), project(x1, y0, z1), project(x1, y1, z1), project(x0, y1, z1)];
  const T = [project(x0, y0, z0), project(x1, y0, z0), project(x1, y1, z0), project(x0, y1, z0)];
  fillPoly(buf, [B[1], B[2], T[2], T[1]], right);
  fillPoly(buf, [B[2], B[3], T[3], T[2]], left);
  fillPoly(buf, B, top);
}

function northQuad(buf, y, x0, x1, z0, z1, color) {
  fillPoly(buf, [project(x0, y, z0), project(x1, y, z0), project(x1, y, z1), project(x0, y, z1)], color);
}

function westQuad(buf, x, y0, y1, z0, z1, color) {
  fillPoly(buf, [project(x, y0, z0), project(x, y1, z0), project(x, y1, z1), project(x, y0, z1)], color);
}

function southQuad(buf, y, x0, x1, z0, z1, color) {
  fillPoly(buf, [project(x0, y, z0), project(x1, y, z0), project(x1, y, z1), project(x0, y, z1)], color);
}

function eastQuad(buf, x, y0, y1, z0, z1, color) {
  fillPoly(buf, [project(x, y0, z0), project(x, y1, z0), project(x, y1, z1), project(x, y0, z1)], color);
}

function groundTile(tx, ty) {
  const h = hash(tx * 3 + 1, ty * 5 + 2, 11);
  if (tx > -4.2 && tx < -1.1 && ty > 7.9 && ty < 11.9) return mix(P.soilDark, P.soil, h);
  if (tx > -2.2 && tx < 10.2 && ty > 7.4 && ty < 13.2) {
    let c = mix(P.cobbleDark, P.cobble, h);
    if (hash(tx * 9, ty * 7, 5) > 0.74) c = mix(c, P.cobbleLit, 0.55);
    if (hash(tx * 4, ty * 6, 6) > 0.87) c = mix(c, P.moss, 0.3);
    return c;
  }
  if (tx > 3.0 && tx < 5.0 && ty >= 8.0) return mix(P.path, P.cobbleLit, h * 0.5);
  let c = mix(P.grassDark, P.grass, h);
  const out = Math.max(Math.abs(tx - 3.5), Math.abs(ty - 4.5));
  if (out > 8.5) c = mix(c, hex("#1b2318"), Math.min(1, (out - 8.5) / 5));
  if (hash(tx * 2, ty * 2, 12) > 0.9) c = mix(c, P.leaf, 0.45);
  if (hash(tx * 5, ty * 5, 13) > 0.94) c = mix(c, P.moss, 0.55);
  return c;
}

function drawTerrain(buf) {
  for (let ty = -6; ty < 14; ty++) {
    for (let tx = -6; tx < 14; tx++) {
      const base = groundTile(tx, ty);
      const lit = mix(base, P.cobbleLit, 0.18);
      const dark = mix(base, hex("#10150f"), 0.18);
      fillDiamond(buf, ORIGIN, tx, ty, 0, (u, v, x, y) => {
        const n = hash(x, y, 31);
        if (n > 0.972) return lit;
        if (n < 0.028) return dark;
        return base;
      });
    }
  }
}

function drawSky(buf) {
  for (let y = 0; y < WORLD_H; y++) {
    let color;
    if (y < 260) color = mix(hex("#141b2b"), hex("#26303f"), y / 260);
    else if (y < 560) color = mix(hex("#26303f"), hex("#35403f"), (y - 260) / 300);
    else color = mix(hex("#252d24"), hex("#1a2118"), Math.min(1, (y - 560) / 720));
    for (let x = 0; x < WORLD_W; x++) buf.set(x, y, color);
  }
  for (let i = 0; i < 260; i++) {
    const x = hash(i, 1, 41) * WORLD_W;
    const y = hash(i, 2, 42) * 340;
    const c = hash(i, 3, 43) > 0.7 ? rgba("#dfe7f0", 0.5) : rgba("#9fb0c4", 0.32);
    buf.set(x, y, c);
  }
  const moonX = 318;
  const moonY = 158;
  for (let r = 64; r > 30; r -= 4) fillEllipse(buf, moonX, moonY, r, r * 0.9, rgba("#b9cbe0", 0.018));
  fillEllipse(buf, moonX, moonY, 30, 30, hex("#dfe8f2"));
  fillEllipse(buf, moonX + 9, moonY - 6, 24, 24, hex("#c4d6e6"));
}

function drawRidge(buf) {
  const line = [];
  for (let x = -40; x <= WORLD_W + 40; x += 40) {
    const y = 352 + Math.sin(x * 0.004) * 26 + Math.sin(x * 0.013) * 12;
    line.push({ x, y });
  }
  const far = line.map((p) => ({ x: p.x, y: p.y - 70 - hash(p.x, 1, 8) * 60 }));
  fillPoly(buf, [{ x: -40, y: 600 }, ...far, { x: WORLD_W + 40, y: 600 }], hex("#1d2730"));
  for (let i = 0; i < line.length; i += 2) {
    const p = line[i];
    fillTri(buf, p.x, p.y - 96, p.x - 22, p.y, p.x + 22, p.y, hex("#18212a"));
  }
}

function drawTree(buf, tx, ty, kind, s = 1) {
  const p = project(tx, ty, 0);
  const bx = p.x;
  const by = p.y;
  const h = (kind === "pine" ? 98 : 76) * s;
  const w = (kind === "pine" ? 48 : 66) * s;
  fillEllipse(buf, bx, by + 2, w * 0.5, w * 0.16, rgba("#0c110c", 0.34));
  fillPoly(buf, [
    { x: bx - w * 0.06, y: by + 2 }, { x: bx + w * 0.06, y: by + 2 },
    { x: bx + w * 0.045, y: by - h * 0.5 }, { x: bx - w * 0.045, y: by - h * 0.5 },
  ], hex("#37271a"));
  if (kind === "pine") {
    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      const yy = by - h * 0.3 - t * h * 0.6;
      const ww = w * (0.58 - t * 0.4);
      const hh = h * 0.36;
      const col = mix(hex("#1f3020"), hex("#365132"), hash(tx * 3 + i, ty * 5, 5));
      fillTri(buf, bx, yy - hh, bx - ww, yy, bx + ww, yy, col);
    }
  } else {
    const crowns = [[0, -0.64, 0.5], [-0.3, -0.5, 0.42], [0.3, -0.52, 0.42], [-0.12, -0.8, 0.36], [0.16, -0.78, 0.34]];
    for (const [ox, oy, r] of crowns) {
      const col = mix(hex("#26361f"), hex("#44592f"), hash(tx * 7 + ox * 10, ty * 7 + oy * 10, 6));
      fillEllipse(buf, bx + ox * w, by + oy * h, r * w, r * h * 0.56, col);
    }
    fillEllipse(buf, bx - w * 0.12, by - h * 0.76, w * 0.15, h * 0.11, rgba("#5f6d3b", 0.5));
  }
}

function drawBush(buf, tx, ty, s = 1) {
  const p = project(tx, ty, 0);
  fillEllipse(buf, p.x, p.y, 18 * s, 7 * s, rgba("#0c110c", 0.3));
  for (let i = 0; i < 3; i++) {
    const ox = (hash(tx + i, ty, 9) - 0.5) * 22 * s;
    const oy = -6 * s - hash(tx, ty + i, 10) * 10 * s;
    fillEllipse(buf, p.x + ox, p.y + oy, (11 + i * 2) * s, (8 + i) * s, mix(hex("#243019"), hex("#3c4d26"), hash(tx + i, ty, 4)));
  }
}

function drawRock(buf, tx, ty, s = 1) {
  const p = project(tx, ty, 0);
  fillEllipse(buf, p.x, p.y, 16 * s, 6 * s, rgba("#0c110c", 0.3));
  fillPoly(buf, [
    { x: p.x - 14 * s, y: p.y }, { x: p.x - 10 * s, y: p.y - 12 * s },
    { x: p.x + 2 * s, y: p.y - 15 * s }, { x: p.x + 13 * s, y: p.y - 4 * s },
    { x: p.x + 10 * s, y: p.y },
  ], P.stoneDark);
  fillPoly(buf, [
    { x: p.x - 10 * s, y: p.y - 12 * s }, { x: p.x + 2 * s, y: p.y - 15 * s },
    { x: p.x + 6 * s, y: p.y - 8 * s }, { x: p.x - 6 * s, y: p.y - 6 * s },
  ], P.stone);
}

function windowNorth(buf, y, cx, zc, w, h, glass = true) {
  northQuad(buf, y, cx - w / 2 - 3, cx + w / 2 + 3, zc - h / 2 - 3, zc + h / 2 + 3, P.timberDark);
  if (glass) {
    northQuad(buf, y, cx - w / 2, cx + w / 2, zc - h / 2, zc + h / 2, mix(P.warm, P.warmDeep, 0.3));
    northQuad(buf, y, cx - w / 2 + 2, cx + w / 2 - 2, zc - h / 2 + 4, zc + 4, P.warmLit);
  } else {
    northQuad(buf, y, cx - w / 2, cx + w / 2, zc - h / 2, zc + h / 2, hex("#2c3a46"));
  }
  northQuad(buf, y, cx - 1.5, cx + 1.5, zc - h / 2, zc + h / 2, P.timber);
  northQuad(buf, y, cx - w / 2, cx + w / 2, zc - 1.5, zc + 1.5, P.timber);
  fillPoly(buf, [
    project(cx - w / 2 - 5, y, zc - h / 2 - 5), project(cx + w / 2 + 5, y, zc - h / 2 - 5),
    project(cx + w / 2 + 5, y + 0.16, zc - h / 2 - 5), project(cx - w / 2 - 5, y + 0.16, zc - h / 2 - 5),
  ], P.stoneLit);
}

function windowWest(buf, x, cy, zc, w, h, glass = true) {
  westQuad(buf, x, cy - w / 2 - 3, cy + w / 2 + 3, zc - h / 2 - 3, zc + h / 2 + 3, P.timberDark);
  if (glass) {
    westQuad(buf, x, cy - w / 2, cy + w / 2, zc - h / 2, zc + h / 2, mix(P.warm, P.warmDeep, 0.3));
    westQuad(buf, x, cy - w / 2 + 2, cy + w / 2 - 2, zc - h / 2 + 4, zc + 4, P.warmLit);
  } else {
    westQuad(buf, x, cy - w / 2, cy + w / 2, zc - h / 2, zc + h / 2, hex("#2c3a46"));
  }
  westQuad(buf, x, cy - 1.5, cy + 1.5, zc - h / 2, zc + h / 2, P.timber);
  westQuad(buf, x, cy - w / 2, cy + w / 2, zc - 1.5, zc + 1.5, P.timber);
  fillPoly(buf, [
    project(x, cy - w / 2 - 5, zc - h / 2 - 5), project(x, cy + w / 2 + 5, zc - h / 2 - 5),
    project(x + 0.16, cy + w / 2 + 5, zc - h / 2 - 5), project(x + 0.16, cy - w / 2 - 5, zc - h / 2 - 5),
  ], P.stoneLit);
}

function drawGroundFloor(buf) {
  for (let ty = 0; ty < 8; ty++) {
    for (let tx = 0; tx < 8; tx++) {
      const base = hash(tx, ty, 61) > 0.5 ? P.plank : P.plankLit;
      fillDiamond(buf, ORIGIN, tx, ty, FLOOR_Z, (u, v, x, y) => {
        const n = hash(x, y, 62);
        if (n > 0.975) return P.plankDark;
        return mix(base, P.plankDark, hash(x >> 1, y >> 1, 63) * 0.2);
      });
    }
  }
  for (let b = 0; b <= 8; b++) {
    fillPoly(buf, [
      project(0, b, FLOOR_Z + 0.4), project(8, b, FLOOR_Z + 0.4),
      project(8, b + 0.035, FLOOR_Z + 0.4), project(0, b + 0.035, FLOOR_Z + 0.4),
    ], rgba("#33220f", 0.55));
  }
  fillPoly(buf, [
    project(2.5, 3.2, FLOOR_Z + 1), project(5.6, 3.2, FLOOR_Z + 1),
    project(5.6, 5.6, FLOOR_Z + 1), project(2.5, 5.6, FLOOR_Z + 1),
  ], P.red);
  fillPoly(buf, [
    project(2.66, 3.36, FLOOR_Z + 1.2), project(5.44, 3.36, FLOOR_Z + 1.2),
    project(5.44, 5.44, FLOOR_Z + 1.2), project(2.66, 5.44, FLOOR_Z + 1.2),
  ], mix(P.red, P.gold, 0.18));
  for (let i = 0; i < 9; i++) {
    const x = 2.7 + (i / 8) * 2.7;
    fillPoly(buf, [
      project(x, 3.2, FLOOR_Z + 0.6), project(x + 0.05, 3.2, FLOOR_Z + 0.6),
      project(x + 0.05, 3.05, FLOOR_Z + 0.6), project(x, 3.05, FLOOR_Z + 0.6),
    ], P.gold);
  }
  fillPoly(buf, [
    project(0, 4.35, FLOOR_Z + 1), project(1.45, 4.35, FLOOR_Z + 1),
    project(1.45, 6.05, FLOOR_Z + 1), project(0, 6.05, FLOOR_Z + 1),
  ], P.stoneDark);
  fillPoly(buf, [
    project(0.1, 4.55, FLOOR_Z + 1.4), project(1.3, 4.55, FLOOR_Z + 1.4),
    project(1.3, 5.85, FLOOR_Z + 1.4), project(0.1, 5.85, FLOOR_Z + 1.4),
  ], P.stone);
}

function drawGroundWalls(buf) {  drawBox(buf, -0.28, -0.3, 8.18, 0.06, FLOOR_Z, GZ, {
    top: P.timberDark, right: P.plasterDark, left: P.plaster,
  });
  drawBox(buf, -0.3, -0.28, 0.06, 8.18, FLOOR_Z, GZ, {
    top: P.timberDark, right: P.plaster, left: P.plasterDark,
  });
  // wainscot + framing on the north inside face
  northQuad(buf, 0.06, 0, 8, FLOOR_Z, 46, P.timber);
  northQuad(buf, 0.06, 0, 8, 44, 47, P.timberLit);
  for (let x = 0; x <= 8; x += 2) northQuad(buf, 0.06, x - 0.09, x + 0.09, FLOOR_Z, GZ, P.timber);
  northQuad(buf, 0.06, 0, 8, 104, 107, P.timber);
  for (const cx of [1.4, 2.6, 4.0, 5.2, 6.4]) windowNorth(buf, 0.06, cx, 80, 0.72, 40);
  // west inside face
  westQuad(buf, 0.06, 0, 8, FLOOR_Z, 46, P.timber);
  westQuad(buf, 0.06, 0, 8, 44, 47, P.timberLit);
  for (let y = 0; y <= 8; y += 2) westQuad(buf, 0.06, y - 0.09, y + 0.09, FLOOR_Z, GZ, P.timber);
  westQuad(buf, 0.06, 0, 8, 104, 107, P.timber);
  for (const cy of [2.0, 6.6]) windowWest(buf, 0.06, cy, 80, 0.72, 40);
  // hearth chimney breast on the west wall
  fillPoly(buf, [
    project(0.05, 4.3, FLOOR_Z), project(0.95, 4.3, FLOOR_Z),
    project(0.95, 4.3, 120), project(0.05, 4.3, 120),
  ], P.stoneDark);
  fillPoly(buf, [
    project(0.05, 4.3, FLOOR_Z), project(0.95, 4.3, FLOOR_Z),
    project(0.95, 6.0, FLOOR_Z), project(0.05, 6.0, FLOOR_Z),
  ], P.stone);
  fillPoly(buf, [
    project(0.55, 4.42, 20), project(0.9, 4.42, 20),
    project(0.9, 4.42, 74), project(0.55, 4.42, 74),
  ], hex("#161009"));
  // a red banner and a set of shelves on the back wall
  northQuad(buf, 0.05, 3.35, 4.65, 74, 122, P.red);
  fillTri(buf, ...(function () {
    const a = project(3.35, 0.05, 74);
    const b = project(4.65, 0.05, 74);
    const c = project(4.0, 0.05, 54);
    return [a.x, a.y, b.x, b.y, c.x, c.y];
  })(), P.red);
  northQuad(buf, 0.05, 3.7, 4.3, 88, 108, P.gold);
  northQuad(buf, 0.05, 5.9, 7.6, 92, 96, P.timberLit);
  northQuad(buf, 0.05, 5.9, 7.6, 74, 78, P.timberLit);
  for (let i = 0; i < 4; i++) northQuad(buf, 0.05, 6.05 + i * 0.4, 6.35 + i * 0.4, 78, 92, i % 2 ? P.warmDeep : P.green);
}

function drawInteriorStairs(buf) {
  const x0 = 0.12;
  const x1 = 1.02;
  const yTop = 1.0;
  const yBase = 3.8;
  const steps = 10;
  const depth = (yBase - yTop) / steps;
  const rise = 7;
  const topZ = steps * rise;
  const tread = hex("#a07a48");
  const treadLip = hex("#c29a60");
  const riser = hex("#3a2918");
  const runner = hex("#6d2b26");
  const runnerLit = hex("#8c3b30");

  // soft shadow the staircase casts on the floor
  fillPoly(buf, [
    project(x0 + 0.1, yBase + 0.2, FLOOR_Z + 0.5), project(x1 + 0.45, yBase + 0.2, FLOOR_Z + 0.5),
    project(x1 + 0.45, yTop + 0.6, FLOOR_Z + 0.5), project(x0 + 0.1, yTop + 0.6, FLOOR_Z + 0.5),
  ], rgba("#0c0905", 0.28));

  for (let i = steps - 1; i >= 0; i--) {
    const yNear = yBase - i * depth;
    const yFar = yNear - depth;
    const zTop = (i + 1) * rise;
    drawBox(buf, x0, yFar, x1, yNear, zTop - rise, zTop, {
      top: tread, right: riser, left: mix(tread, riser, 0.35),
    });
    fillPoly(buf, [
      project(x0, yFar, zTop + 0.6), project(x1, yFar, zTop + 0.6),
      project(x1, yFar + 0.06, zTop + 0.6), project(x0, yFar + 0.06, zTop + 0.6),
    ], treadLip);
    fillPoly(buf, [
      project(x0 + 0.3, yFar + 0.03, zTop + 0.9), project(x1 - 0.24, yFar + 0.03, zTop + 0.9),
      project(x1 - 0.24, yNear - 0.03, zTop + 0.9), project(x0 + 0.3, yNear - 0.03, zTop + 0.9),
    ], i % 2 ? runner : runnerLit);
  }

  // closed stringer along the open side of the staircase
  fillPoly(buf, [
    project(x1 + 0.02, yBase, 8), project(x1 + 0.02, yTop, topZ + 2),
    project(x1 + 0.02, yTop, topZ - 10), project(x1 + 0.02, yBase, 0),
  ], hex("#332415"));

  // handrail posts and rail
  for (let i = 0; i <= steps; i += 2) {
    const y = yBase - i * depth;
    const z = i * rise;
    const foot = project(x1 + 0.02, y, z);
    const head = project(x1 + 0.02, y, z + 30);
    fillPoly(buf, [
      { x: foot.x - 1.6, y: foot.y }, { x: foot.x + 1.6, y: foot.y },
      { x: head.x + 1.6, y: head.y }, { x: head.x - 1.6, y: head.y },
    ], hex("#2a1d12"));
  }
  const railA = project(x1 + 0.02, yTop, topZ + 30);
  const railB = project(x1 + 0.02, yBase, 30);
  fillPoly(buf, [
    { x: railA.x, y: railA.y - 2.6 }, { x: railB.x, y: railB.y - 2.6 },
    { x: railB.x, y: railB.y + 2.6 }, { x: railA.x, y: railA.y + 2.6 },
  ], P.woodLit);

  // newel post at the foot of the stairs
  drawBox(buf, x1 - 0.08, yBase - 0.04, x1 + 0.1, yBase + 0.14, 0, 40, {
    top: P.timberLit, right: hex("#2a1d12"), left: P.wood,
  });
}

function drawUpperStairwell(buf) {
  const x0 = 0.14;
  const x1 = 1.0;
  const yTop = 1.5;
  const yBase = 3.6;
  const steps = 8;

  fillPoly(buf, [
    project(x0, yTop, FLOOR_Z + 1.4), project(x1, yTop, FLOOR_Z + 1.4),
    project(x1, yBase, FLOOR_Z + 1.4), project(x0, yBase, FLOOR_Z + 1.4),
  ], hex("#0e0905"));

  for (let i = 0; i < steps; i++) {
    const t0 = i / steps;
    const t1 = (i + 1) / steps;
    const yA = yTop + t0 * (yBase - yTop);
    const yB = yTop + t1 * (yBase - yTop);
    const z = FLOOR_Z + 1.4 - t1 * 8;
    fillPoly(buf, [
      project(x0 + 0.04, yA, z), project(x1 - 0.04, yA, z),
      project(x1 - 0.04, yB, z), project(x0 + 0.04, yB, z),
    ], i % 2 ? hex("#8a6340") : hex("#46301e"));
    fillPoly(buf, [
      project(x0 + 0.3, yA, z + 0.4), project(x1 - 0.24, yA, z + 0.4),
      project(x1 - 0.24, yB, z + 0.4), project(x0 + 0.3, yB, z + 0.4),
    ], i % 2 ? hex("#8c3b30") : hex("#6d2b26"));
  }

  fillPoly(buf, [
    project(x0, yTop, FLOOR_Z + 2), project(x1, yTop, FLOOR_Z + 2),
    project(x1, yTop + 0.08, FLOOR_Z + 2), project(x0, yTop + 0.08, FLOOR_Z + 2),
  ], P.timberLit);

  // railings around the open sides of the well
  const rails = [
    [x0 - 0.04, yTop, x0 - 0.04, yBase],
    [x1 + 0.04, yTop, x1 + 0.04, yBase],
    [x0 - 0.04, yBase, x1 + 0.04, yBase],
  ];
  for (const [ax, ay, bx, by] of rails) {
    for (let i = 0; i <= 3; i++) {
      const t = i / 3;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const foot = project(x, y, FLOOR_Z + 1.4);
      const head = project(x, y, FLOOR_Z + 27);
      fillPoly(buf, [
        { x: foot.x - 1.5, y: foot.y }, { x: foot.x + 1.5, y: foot.y },
        { x: head.x + 1.5, y: head.y }, { x: head.x - 1.5, y: head.y },
      ], P.wood);
    }
    const a = project(ax, ay, FLOOR_Z + 28);
    const b = project(bx, by, FLOOR_Z + 28);
    fillPoly(buf, [
      { x: a.x, y: a.y - 2.4 }, { x: b.x, y: b.y - 2.4 },
      { x: b.x, y: b.y + 2.4 }, { x: a.x, y: a.y + 2.4 },
    ], P.woodLit);
  }
}

function drawUpperFacade(buf) {
  drawBox(buf, -0.34, -0.36, 8.24, -0.02, GZ, UZ, {
    top: P.timberDark, right: P.plasterLit, left: P.plaster,
  });
  drawBox(buf, -0.36, -0.34, -0.02, 8.24, GZ, UZ, {
    top: P.timberDark, right: P.plaster, left: P.plasterDark,
  });
  northQuad(buf, -0.02, -0.2, 8.2, GZ, GZ + 6, P.timberDark);
  westQuad(buf, -0.02, -0.2, 8.2, GZ, GZ + 6, P.timberDark);
  for (let x = 0; x <= 8; x += 2) northQuad(buf, -0.02, x - 0.1, x + 0.1, GZ, UZ, P.timber);
  for (let y = 0; y <= 8; y += 2) westQuad(buf, -0.02, y - 0.1, y + 0.1, GZ, UZ, P.timber);
  northQuad(buf, -0.02, -0.2, 8.2, UZ - 7, UZ, P.timberDark);
  westQuad(buf, -0.02, -0.2, 8.2, UZ - 7, UZ, P.timberDark);
  for (const cx of [1.6, 4.0, 6.4]) windowNorth(buf, -0.02, cx, 196, 0.78, 40, false);
  for (const cy of [2.4, 5.6]) windowWest(buf, -0.02, cy, 196, 0.78, 40, false);
  // diagonal braces
  for (const x of [0.2, 2.2, 4.2, 6.2]) {
    fillPoly(buf, [
      project(x + 0.05, -0.02, GZ + 8), project(x + 0.4, -0.02, GZ + 8),
      project(x + 1.6, -0.02, UZ - 18), project(x + 1.25, -0.02, UZ - 18),
    ], rgba("#483322", 0.85));
  }
  // flower boxes beneath the front-ish windows
  for (const cx of [1.6, 4.0, 6.4]) {
    northQuad(buf, -0.02, cx - 0.42, cx + 0.42, 172, 180, P.wood);
    for (let i = 0; i < 4; i++) {
      fillEllipse(buf, project(cx - 0.3 + i * 0.2, -0.02, 182).x, project(cx - 0.3 + i * 0.2, -0.02, 182).y, 5, 4, i % 2 ? P.green : mix(P.red, P.warmDeep, 0.4));
    }
  }
}

function roofQuad(buf, a, b, c, d, color) {
  fillPoly(buf, [project(...a), project(...b), project(...c), project(...d)], color);
}

function drawRoof(buf) {
  // north slope
  roofQuad(buf, [-0.34, -0.36, UZ], [8.24, -0.36, UZ], [8.24, -3.0, RIDGE], [-0.34, -3.0, RIDGE], P.slate);
  // west slope
  roofQuad(buf, [-0.36, -0.34, UZ], [-3.0, -0.34, RIDGE], [-3.0, 8.24, RIDGE], [-0.36, 8.24, UZ], shade(P.slate, -10));
  // hip corner
  fillPoly(buf, [
    project(-0.34, -0.36, UZ), project(-3.0, -0.34, RIDGE), project(-0.34, -3.0, RIDGE),
  ], shade(P.slate, 6));
  // shingle courses
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const yy = -0.36 + (-3.0 + 0.36) * t;
    const zz = UZ + (RIDGE - UZ) * t;
    roofQuad(buf, [-0.34, yy, zz], [8.24, yy, zz], [8.24, yy - 0.06, zz + 2], [-0.34, yy - 0.06, zz + 2], rgba("#5b6480", 0.35));
  }
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const xx = -0.36 + (-3.0 + 0.36) * t;
    const zz = UZ + (RIDGE - UZ) * t;
    roofQuad(buf, [xx, -0.34, zz], [xx, 8.24, zz], [xx - 0.06, 8.24, zz + 2], [xx - 0.06, -0.34, zz + 2], rgba("#232936", 0.35));
  }
  // ridge caps
  roofQuad(buf, [-0.34, -3.0, RIDGE], [8.24, -3.0, RIDGE], [8.24, -3.18, RIDGE + 6], [-0.34, -3.18, RIDGE + 6], P.slateDark);
  roofQuad(buf, [-3.0, -0.34, RIDGE], [-3.0, 8.24, RIDGE], [-3.18, 8.24, RIDGE + 6], [-3.18, -0.34, RIDGE + 6], P.slateDark);
  // a warm dormer window peeking from the north slope
  drawBox(buf, 2.6, -1.7, 3.9, -0.9, RIDGE - 20, RIDGE + 10, { top: P.slateDark, right: P.plasterDark, left: P.plaster });
  fillTri(buf, ...(function () {
    const a = project(2.6, -1.7, RIDGE + 10);
    const b = project(3.9, -1.7, RIDGE + 10);
    const c = project(3.25, -2.5, RIDGE + 34);
    return [a.x, a.y, b.x, b.y, c.x, c.y];
  })(), P.slateDark);
  northQuad(buf, -0.9, 3.05, 3.45, RIDGE - 8, RIDGE + 2, P.warmLit);
}

function drawChimney(buf, x, y, s = 1) {
  drawBox(buf, x - 0.32 * s, y - 0.32 * s, x + 0.32 * s, y + 0.32 * s, UZ + 14, RIDGE + 26, {
    top: P.stoneDark, right: P.stoneDark, left: P.stone,
  });
  drawBox(buf, x - 0.4 * s, y - 0.4 * s, x + 0.4 * s, y + 0.4 * s, RIDGE + 26, RIDGE + 34, {
    top: P.stoneLit, right: P.stone, left: P.stoneDark,
  });
  const top = project(x, y, RIDGE + 42);
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    fillEllipse(buf, top.x + Math.sin(i * 1.7 + x) * 10, top.y - i * 16, 10 + i * 3, 8 + i * 2.5, rgba("#c6c9c4", 0.16 - t * 0.025));
  }
}

function drawInnShell(buf) {
  drawBox(buf, -0.22, -0.22, 8.22, 8.22, 0, FLOOR_Z, {
    top: P.stone, right: P.stoneDark, left: shade(P.stoneDark, -10),
  });
  drawGroundFloor(buf);
  drawGroundWalls(buf);
  drawInteriorStairs(buf);
  drawUpperFacade(buf);
  drawRoof(buf);
  drawChimney(buf, 2.0, -1.1, 1.05);
  drawChimney(buf, 6.7, -0.7, 0.95);
}

function drawFenceRun(buf, x0, y0, x1, y1) {
  const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const b = project(x, y, 0);
    fillPoly(buf, [
      { x: b.x - 2, y: b.y }, { x: b.x + 2, y: b.y },
      { x: b.x + 2, y: b.y - 34 }, { x: b.x - 2, y: b.y - 34 },
    ], P.wood);
  }
  for (const z of [16, 30]) {
    fillPoly(buf, [project(x0, y0, z), project(x1, y1, z),
      project(x1, y1, z + 4), project(x0, y0, z + 4)], P.woodLit);
  }
}

function drawWell(buf, tx, ty) {
  const b = project(tx, ty, 0);
  const top = project(tx, ty, 28);
  fillEllipse(buf, b.x, b.y, 26, 12, rgba("#0c110c", 0.3));
  fillEllipse(buf, b.x, b.y - 10, 24, 14, P.stoneDark);
  fillEllipse(buf, b.x, b.y - 18, 22, 12, P.stone);
  fillEllipse(buf, b.x, b.y - 22, 16, 8, hex("#1a2a33"));
  fillEllipse(buf, b.x - 4, b.y - 24, 6, 3, rgba("#7c9aa2", 0.4));
  for (const dx of [-20, 20]) {
    fillPoly(buf, [
      { x: b.x + dx - 2, y: b.y - 16 }, { x: b.x + dx + 2, y: b.y - 16 },
      { x: b.x + dx + 2, y: b.y - 72 }, { x: b.x + dx - 2, y: b.y - 72 },
    ], P.wood);
  }
  fillPoly(buf, [{ x: b.x - 24, y: b.y - 70 }, { x: b.x + 24, y: b.y - 70 }, { x: b.x + 18, y: b.y - 82 }, { x: b.x - 18, y: b.y - 82 }], P.woodLit);
  fillTri(buf, b.x - 24, b.y - 70, b.x + 24, b.y - 70, b.x, b.y - 92, P.slate);
  fillPoly(buf, [{ x: b.x - 1, y: b.y - 68 }, { x: b.x + 1, y: b.y - 68 }, { x: b.x + 1, y: b.y - 44 }, { x: b.x - 1, y: b.y - 44 }], P.iron);
  fillEllipse(buf, b.x, b.y - 44, 5, 5, P.woodLit);
  buf.set(top.x, top.y, P.stoneLit);
}

function drawWoodpile(buf, tx, ty) {
  const b = project(tx, ty, 0);
  fillEllipse(buf, b.x, b.y, 30, 10, rgba("#0c110c", 0.3));
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 4 - row; i++) {
      const x = b.x - 18 + i * 12 + row * 6;
      const y = b.y - 6 - row * 9;
      fillEllipse(buf, x, y, 6, 6, P.wood);
      fillEllipse(buf, x, y, 3, 3, P.woodLit);
    }
  }
  fillPoly(buf, [
    { x: b.x + 22, y: b.y }, { x: b.x + 34, y: b.y },
    { x: b.x + 34, y: b.y - 14 }, { x: b.x + 22, y: b.y - 14 },
  ], P.wood);
  fillEllipse(buf, b.x + 28, b.y - 16, 8, 8, P.woodLit);
  fillPoly(buf, [{ x: b.x + 26, y: b.y - 22 }, { x: b.x + 30, y: b.y - 22 }, { x: b.x + 30, y: b.y - 34 }, { x: b.x + 26, y: b.y - 34 }], P.iron);
  fillPoly(buf, [{ x: b.x + 22, y: b.y - 34 }, { x: b.x + 36, y: b.y - 30 }, { x: b.x + 34, y: b.y - 26 }, { x: b.x + 20, y: b.y - 30 }], P.stoneLit);
}

function drawCart(buf, tx, ty) {
  const b = project(tx, ty, 0);
  fillEllipse(buf, b.x, b.y, 34, 12, rgba("#0c110c", 0.32));
  fillPoly(buf, [
    { x: b.x - 26, y: b.y - 10 }, { x: b.x + 20, y: b.y - 16 },
    { x: b.x + 20, y: b.y - 26 }, { x: b.x - 26, y: b.y - 22 },
  ], P.wood);
  fillPoly(buf, [
    { x: b.x - 24, y: b.y - 22 }, { x: b.x + 18, y: b.y - 18 },
    { x: b.x + 16, y: b.y - 30 }, { x: b.x - 22, y: b.y - 32 },
  ], P.woodLit);
  for (const dx of [-16, 14]) {
    fillEllipse(buf, b.x + dx, b.y - 2, 11, 11, P.iron);
    fillEllipse(buf, b.x + dx, b.y - 2, 5, 5, P.woodLit);
  }
  fillPoly(buf, [{ x: b.x + 20, y: b.y - 20 }, { x: b.x + 40, y: b.y - 12 }, { x: b.x + 40, y: b.y - 16 }, { x: b.x + 20, y: b.y - 24 }], P.wood);
}

function drawBarrel(buf, tx, ty) {
  const b = project(tx, ty, 0);
  fillEllipse(buf, b.x, b.y, 13, 6, rgba("#0c110c", 0.3));
  fillPoly(buf, [
    { x: b.x - 11, y: b.y - 2 }, { x: b.x + 11, y: b.y - 2 },
    { x: b.x + 9, y: b.y - 26 }, { x: b.x - 9, y: b.y - 26 },
  ], P.wood);
  fillEllipse(buf, b.x, b.y - 26, 9, 5, P.woodLit);
  for (const z of [8, 18]) fillPoly(buf, [
    { x: b.x - 11 + z * 0.05, y: b.y - z }, { x: b.x + 11 - z * 0.05, y: b.y - z },
    { x: b.x + 11 - z * 0.05, y: b.y - z - 2 }, { x: b.x - 11 + z * 0.05, y: b.y - z - 2 },
  ], P.iron);
}

function drawCrate(buf, tx, ty) {
  const b = project(tx, ty, 0);
  fillEllipse(buf, b.x, b.y, 14, 6, rgba("#0c110c", 0.3));
  fillPoly(buf, [
    { x: b.x - 12, y: b.y - 2 }, { x: b.x + 12, y: b.y - 2 },
    { x: b.x + 12, y: b.y - 24 }, { x: b.x - 12, y: b.y - 24 },
  ], P.wood);
  fillPoly(buf, [
    { x: b.x - 12, y: b.y - 24 }, { x: b.x + 12, y: b.y - 24 },
    { x: b.x + 6, y: b.y - 30 }, { x: b.x - 6, y: b.y - 30 },
  ], P.woodLit);
  fillPoly(buf, [{ x: b.x - 10, y: b.y - 4 }, { x: b.x + 10, y: b.y - 6 }, { x: b.x + 10, y: b.y - 8 }, { x: b.x - 10, y: b.y - 6 }], P.woodLit);
}

function drawLanternPost(buf, tx, ty) {
  const b = project(tx, ty, 0);
  fillEllipse(buf, b.x, b.y, 8, 4, rgba("#0c110c", 0.3));
  fillPoly(buf, [
    { x: b.x - 2, y: b.y }, { x: b.x + 2, y: b.y },
    { x: b.x + 2, y: b.y - 82 }, { x: b.x - 2, y: b.y - 82 },
  ], P.iron);
  fillPoly(buf, [{ x: b.x - 8, y: b.y - 82 }, { x: b.x + 8, y: b.y - 82 }, { x: b.x + 5, y: b.y - 92 }, { x: b.x - 5, y: b.y - 92 }], P.iron);
  fillPoly(buf, [{ x: b.x - 5, y: b.y - 92 }, { x: b.x + 5, y: b.y - 92 }, { x: b.x, y: b.y - 98 }], P.iron);
  fillEllipse(buf, b.x, b.y - 87, 6, 7, P.warm);
  fillEllipse(buf, b.x, b.y - 88, 3, 4, P.warmLit);
}

function drawSign(buf, tx, ty) {
  const b = project(tx, ty, 0);
  fillEllipse(buf, b.x, b.y, 12, 5, rgba("#0c110c", 0.3));
  fillPoly(buf, [{ x: b.x - 2, y: b.y }, { x: b.x + 2, y: b.y }, { x: b.x + 2, y: b.y - 54 }, { x: b.x - 2, y: b.y - 54 }], P.wood);
  fillPoly(buf, [{ x: b.x - 18, y: b.y - 54 }, { x: b.x + 18, y: b.y - 54 }, { x: b.x + 18, y: b.y - 74 }, { x: b.x - 18, y: b.y - 74 }], P.woodLit);
  fillPoly(buf, [{ x: b.x - 15, y: b.y - 57 }, { x: b.x + 15, y: b.y - 57 }, { x: b.x + 15, y: b.y - 71 }, { x: b.x - 15, y: b.y - 71 }], P.wood);
  for (let i = 0; i < 3; i++) fillPoly(buf, [{ x: b.x - 11, y: b.y - 62 - i * 4 }, { x: b.x + 11, y: b.y - 62 - i * 4 }, { x: b.x + 11, y: b.y - 63 - i * 4 }, { x: b.x - 11, y: b.y - 63 - i * 4 }], P.gold);
}

function drawGarden(buf) {
  for (let row = 0; row < 5; row++) {
    const ty = 8.4 + row * 0.7;
    for (let i = 0; i < 3; i++) {
      const tx = -3.5 + i * 0.8;
      const b = project(tx, ty, 0);
      fillEllipse(buf, b.x, b.y, 7, 3, rgba("#0c110c", 0.25));
      for (let k = 0; k < 3; k++) {
        fillEllipse(buf, b.x - 4 + k * 4, b.y - 4 - k, 4, 4, k % 2 ? P.green : mix(P.green, P.moss, 0.4));
      }
      if (row % 2 === 0) fillEllipse(buf, b.x, b.y - 2, 4, 4, mix(P.leaf, P.warmDeep, 0.4));
    }
  }
  drawFenceRun(buf, -4.0, 11.9, -1.1, 11.9);
}

function drawCourtyard(buf) {
  drawFenceRun(buf, 9.9, 7.4, 9.9, 12.6);
  drawFenceRun(buf, -2.0, 12.6, 3.0, 12.6);
  drawFenceRun(buf, 5.2, 12.6, 9.9, 12.6);
  drawGarden(buf);
  drawWell(buf, -1.5, 9.2);
  drawWoodpile(buf, 7.7, 9.6);
  drawCart(buf, 2.2, 10.9);
  drawBarrel(buf, 6.2, 10.2);
  drawBarrel(buf, 6.7, 10.7);
  drawCrate(buf, 5.6, 10.4);
  drawSign(buf, 5.0, 9.6);
  drawLanternPost(buf, 2.45, 8.45);
  drawLanternPost(buf, 5.55, 8.45);
  drawLanternPost(buf, -2.1, 10.5);
}

function drawLighthouse(buf) {
  const base = project(6.2, -7.2, 0);
  const bx = base.x;
  const by = base.y;
  fillEllipse(buf, bx, by + 8, 64, 26, rgba("#0c1116", 0.5));
  fillPoly(buf, [
    { x: bx - 54, y: by + 10 }, { x: bx + 54, y: by + 10 },
    { x: bx + 26, y: by - 30 }, { x: bx - 30, y: by - 30 },
  ], hex("#20272e"));
  const topY = by - 250;
  fillPoly(buf, [
    { x: bx - 15, y: by - 24 }, { x: bx + 15, y: by - 24 },
    { x: bx + 11, y: topY + 16 }, { x: bx - 11, y: topY + 16 },
  ], hex("#4b5260"));
  for (let i = 0; i < 5; i++) {
    fillPoly(buf, [
      { x: bx - 15 + i * 0.8, y: by - 70 + i * 48 }, { x: bx + 15 - i * 0.8, y: by - 70 + i * 48 },
      { x: bx + 15 - i * 0.8, y: by - 74 + i * 48 }, { x: bx - 15 + i * 0.8, y: by - 74 + i * 48 },
    ], hex("#6a7180"));
  }
  fillPoly(buf, [
    { x: bx - 13, y: topY + 16 }, { x: bx + 13, y: topY + 16 },
    { x: bx + 13, y: topY }, { x: bx - 13, y: topY },
  ], hex("#2a303a"));
  fillEllipse(buf, bx, topY + 6, 9, 9, P.warmLit);
  fillEllipse(buf, bx, topY + 8, 6, 6, P.warm);
  fillTri(buf, bx - 18, topY, bx + 18, topY, bx, topY - 22, hex("#2a303a"));
}

function drawFog(buf) {
  const banks = [
    [-4, 12, 260, 40, 0.08], [7, 12, 240, 34, 0.06], [12, 6, 200, 60, 0.05],
    [-5, 3, 220, 30, 0.05], [10, 11, 180, 26, 0.07],
  ];
  for (const [tx, ty, w, h, a] of banks) {
    const p = project(tx, ty, 30);
    fillEllipse(buf, p.x, p.y, w, h, rgba("#aeb9b8", a));
    fillEllipse(buf, p.x + w * 0.3, p.y + 8, w * 0.6, h * 0.8, rgba("#c3ccca", a * 0.7));
  }
}

function visibleTrees() {
  const trees = [];
  for (let i = 0; i < 150; i++) {
    const tx = -6 + hash(i, 1, 71) * 20;
    const ty = -6 + hash(i, 2, 72) * 20;
    if (tx > -4.6 && tx < 10.6 && ty > -3.4 && ty < 13.6) continue;
    const kind = hash(i, 3, 73) > 0.5 ? "pine" : "oak";
    trees.push({ tx, ty, kind, s: 0.78 + hash(i, 4, 74) * 0.5 });
  }
  trees.sort((a, b) => (a.tx + a.ty) - (b.tx + b.ty));
  return trees;
}

let treeCache = null;
function trees() {
  if (!treeCache) treeCache = visibleTrees();
  return treeCache;
}

export function bakeWorld() {
  const buf = createBuffer(WORLD_W, WORLD_H);
  drawSky(buf);
  drawTerrain(buf);
  drawRidge(buf);
  drawLighthouse(buf);
  const all = trees();
  for (const t of all) if (t.tx + t.ty < 4) drawTree(buf, t.tx, t.ty, t.kind, t.s);
  drawBush(buf, -5.2, 9.0, 1.1);
  drawBush(buf, 11.2, 6.4, 1.2);
  drawBush(buf, -4.4, 6.2, 0.9);
  drawRock(buf, 10.8, 11.6, 1.0);
  drawRock(buf, -4.6, 11.4, 0.8);
  drawInnShell(buf);
  drawCourtyard(buf);
  for (const t of all) if (t.tx + t.ty >= 4) drawTree(buf, t.tx, t.ty, t.kind, t.s);
  drawBush(buf, -3.0, 13.4, 1.1);
  drawBush(buf, 8.0, 13.6, 1.2);
  drawRock(buf, 9.6, 13.9, 1.0);
  drawFog(buf);
  return buf.toCanvas();
}

export function bakeUpper() {
  const buf = createBuffer(WORLD_W, WORLD_H);
  drawSky(buf);
  for (let ty = 0; ty < 8; ty++) {
    for (let tx = 0; tx < 8; tx++) {
      const base = hash(tx + 7, ty + 3, 81) > 0.5 ? mix(P.plank, P.plankDark, 0.2) : P.plank;
      fillDiamond(buf, ORIGIN, tx, ty, FLOOR_Z, (u, v, x, y) => (hash(x, y, 82) > 0.97 ? P.plankLit : base));
    }
  }
  drawBox(buf, -0.28, -0.3, 8.18, 0.06, FLOOR_Z, ATTIC, { top: P.timberDark, right: P.plasterDark, left: P.plasterLit });
  drawBox(buf, -0.3, -0.28, 0.06, 8.18, FLOOR_Z, ATTIC, { top: P.timberDark, right: P.plasterLit, left: P.plasterDark });
  northQuad(buf, 0.06, 0, 8, FLOOR_Z, FLOOR_Z + 34, P.timber);
  westQuad(buf, 0.06, 0, 8, FLOOR_Z, FLOOR_Z + 34, P.timber);
  for (let x = 0; x <= 8; x += 2) northQuad(buf, 0.06, x - 0.09, x + 0.09, FLOOR_Z, ATTIC, P.timber);
  for (let y = 0; y <= 8; y += 2) westQuad(buf, 0.06, y - 0.09, y + 0.09, FLOOR_Z, ATTIC, P.timber);
  for (const cx of [2.0, 4.0, 6.0]) windowNorth(buf, 0.06, cx, 92, 0.78, 38);
  for (const cy of [2.6, 5.4]) windowWest(buf, 0.06, cy, 92, 0.78, 38);
  drawUpperStairwell(buf);
  // sloping rafters over the attic
  for (const x of [1.2, 3.2, 5.2, 7.2]) {
    fillPoly(buf, [
      project(x, 0.1, ATTIC), project(x + 0.16, 0.1, ATTIC),
      project(x + 0.16, 7.9, ATTIC + 12), project(x, 7.9, ATTIC + 12),
    ], rgba("#2e2014", 0.7));
  }
  fillPoly(buf, [
    project(0, 3.6, ATTIC + 6), project(8, 3.6, ATTIC + 6),
    project(8, 3.9, ATTIC + 6), project(0, 3.9, ATTIC + 6),
  ], P.timberDark);
  // rug and a little reading corner
  fillPoly(buf, [
    project(2.8, 3.4, FLOOR_Z + 1), project(5.2, 3.4, FLOOR_Z + 1),
    project(5.2, 5.2, FLOOR_Z + 1), project(2.8, 5.2, FLOOR_Z + 1),
  ], mix(P.green, P.timber, 0.25));
  fillPoly(buf, [
    project(2.95, 3.55, FLOOR_Z + 1.2), project(5.05, 3.55, FLOOR_Z + 1.2),
    project(5.05, 5.05, FLOOR_Z + 1.2), project(2.95, 5.05, FLOOR_Z + 1.2),
  ], mix(P.green, P.gold, 0.16));
  drawFog(buf);
  return buf.toCanvas();
}

function drawFrontPanel(buf, side, top) {
  if (side === "south") {
    southQuad(buf, 8.02, -0.06, 8.06, 0, top, P.plaster);
    southQuad(buf, 8.02, -0.06, 8.06, 0, 10, P.stone);
    for (let x = 0; x <= 8; x += 2) southQuad(buf, 8.02, x - 0.1, x + 0.1, 0, top, P.timber);
    for (const z of [GZ - 4, GZ, 62, top - 6]) southQuad(buf, 8.02, -0.06, 8.06, z, z + 5, P.timber);
    // ground-floor door
    if (top >= UZ - 2) {
      southQuad(buf, 8.02, 3.05, 4.75, 0, 78, P.timberDark);
      southQuad(buf, 8.02, 3.18, 4.62, 0, 70, P.wood);
      for (const z of [18, 40, 62]) southQuad(buf, 8.02, 3.18, 4.62, z, z + 3, P.iron);
      fillEllipse(buf, project(4.45, 8.0, 34).x, project(4.45, 8.0, 34).y, 3, 3, P.gold);
      southQuad(buf, 8.02, 2.9, 4.9, 78, 86, P.timberDark);
    }
    // ground windows
    for (const cx of [1.5, 2.5, 5.4, 6.5]) {
      southQuad(buf, 8.02, cx - 0.42, cx + 0.42, 42, 96, P.timberDark);
      southQuad(buf, 8.02, cx - 0.34, cx + 0.34, 48, 90, P.warmLit);
      southQuad(buf, 8.02, cx - 0.03, cx + 0.03, 48, 90, P.timber);
      southQuad(buf, 8.02, cx - 0.34, cx + 0.34, 68, 72, P.timber);
    }
    if (top >= UZ - 2) {
      // upper storey: windows, balcony, cornice
      for (const cx of [1.6, 4.0, 6.4]) {
        southQuad(buf, 8.02, cx - 0.44, cx + 0.44, 164, 218, P.timberDark);
        southQuad(buf, 8.02, cx - 0.36, cx + 0.36, 170, 212, P.warmLit);
        southQuad(buf, 8.02, cx - 0.03, cx + 0.03, 170, 212, P.timber);
        southQuad(buf, 8.02, cx - 0.36, cx + 0.36, 190, 194, P.timber);
      }
      // balcony
      southQuad(buf, 8.02, 2.3, 5.7, 128, 136, P.wood);
      fillPoly(buf, [project(2.3, 8.02, 136), project(5.7, 8.02, 136), project(5.7, 8.7, 136), project(2.3, 8.7, 136)], P.woodLit);
      for (let x = 2.4; x <= 5.6; x += 0.4) {
        fillPoly(buf, [
          project(x, 8.62, 136), project(x + 0.06, 8.62, 136),
          project(x + 0.06, 8.62, 166), project(x, 8.62, 166),
        ], P.wood);
      }
      fillPoly(buf, [project(2.3, 8.65, 164), project(5.7, 8.65, 164), project(5.7, 8.65, 169), project(2.3, 8.65, 169)], P.woodLit);
      southQuad(buf, 8.02, 3.4, 4.6, 136, 196, P.timberDark);
      southQuad(buf, 8.02, 3.52, 4.48, 142, 192, P.warmLit);
      for (const cx of [2.6, 5.4]) {
        southQuad(buf, 8.02, cx - 0.3, cx + 0.3, 136, 144, P.wood);
        for (let i = 0; i < 3; i++) fillEllipse(buf, project(cx - 0.18 + i * 0.18, 8.04, 148).x, project(cx - 0.18 + i * 0.18, 8.04, 148).y, 4, 3, i % 2 ? P.green : P.warmDeep);
      }
      southQuad(buf, 8.02, -0.06, 8.06, top - 10, top, P.timberDark);
      southQuad(buf, 8.02, -0.06, 8.06, top, top + 5, P.slate);
    }
  } else {
    eastQuad(buf, 8.02, -0.06, 8.06, 0, top, P.plasterDark);
    eastQuad(buf, 8.02, -0.06, 8.06, 0, 10, P.stoneDark);
    for (let y = 0; y <= 8; y += 2) eastQuad(buf, 8.02, y - 0.1, y + 0.1, 0, top, P.timber);
    for (const z of [GZ - 4, GZ, 62, top - 6]) eastQuad(buf, 8.02, -0.06, 8.06, z, z + 5, P.timber);
    for (const cy of [2.3, 6.3]) {
      eastQuad(buf, 8.02, cy - 0.42, cy + 0.42, 42, 96, P.timberDark);
      eastQuad(buf, 8.02, cy - 0.34, cy + 0.34, 48, 90, P.warmLit);
      eastQuad(buf, 8.02, cy - 0.03, cy + 0.03, 48, 90, P.timber);
    }
    if (top >= UZ - 2) {
      for (const cy of [2.4, 5.6]) {
        eastQuad(buf, 8.02, cy - 0.44, cy + 0.44, 164, 218, P.timberDark);
        eastQuad(buf, 8.02, cy - 0.36, cy + 0.36, 170, 212, P.warmLit);
        eastQuad(buf, 8.02, cy - 0.03, cy + 0.03, 170, 212, P.timber);
      }
      eastQuad(buf, 8.02, 3.3, 4.7, 136, 196, P.timberDark);
      eastQuad(buf, 8.02, 3.42, 4.58, 142, 192, P.warmLit);
      eastQuad(buf, 8.02, -0.06, 8.06, top - 10, top, P.timberDark);
    }
  }
}

export function bakeFrontWalls(layer = "lower") {
  const top = layer === "upper" ? ATTIC : UZ;
  const south = createBuffer(WORLD_W, WORLD_H);
  const east = createBuffer(WORLD_W, WORLD_H);
  drawFrontPanel(south, "south", top);
  drawFrontPanel(east, "east", top);
  return { south: south.toCanvas(), east: east.toCanvas() };
}

export const LOWER_PROPS = [
  { kind: "hearth", x: 0.62, y: 5.15 },
  { kind: "desk", x: 1.45, y: 3.05 },
  { kind: "table", x: 3.15, y: 2.35 },
  { kind: "chair", x: 2.55, y: 2.55 },
  { kind: "chair", x: 3.7, y: 2.15 },
  { kind: "table", x: 4.55, y: 3.55 },
  { kind: "stool", x: 4.15, y: 3.75 },
  { kind: "stool", x: 5.05, y: 3.35 },
  { kind: "bar", x: 5.35, y: 0.42 },
  { kind: "bar", x: 6.35, y: 0.42 },
  { kind: "bar", x: 7.25, y: 0.42 },
  { kind: "stool", x: 5.15, y: 1.05 },
  { kind: "stool", x: 6.15, y: 1.05 },
  { kind: "pot", x: 7.45, y: 1.35 },
  { kind: "pot", x: 7.15, y: 1.55 },
  { kind: "pantry", x: 6.85, y: 5.85 },
  { kind: "oil", x: 0.38, y: 6.45 },
  { kind: "barrel", x: 0.55, y: 7.15 },
  { kind: "crate", x: 7.35, y: 3.55 },
  { kind: "crate", x: 7.55, y: 4.15 },
  { kind: "sack", x: 6.35, y: 6.55 },
  { kind: "sack", x: 7.15, y: 6.85 },
  { kind: "settle", x: 5.35, y: 6.55 },
  { kind: "plant", x: 0.4, y: 0.55 },
  { kind: "plant", x: 7.45, y: 7.15 },
  { kind: "basket", x: 1.15, y: 1.55 },
];

export const UPPER_PROPS = [
  { kind: "bed-rose", x: 1.9, y: 1.0 },
  { kind: "bed-blue", x: 5.1, y: 1.0 },
  { kind: "bed-teal", x: 5.2, y: 4.6 },
  { kind: "wardrobe", x: 7.15, y: 2.1 },
  { kind: "table", x: 3.7, y: 1.35 },
  { kind: "stool", x: 3.4, y: 1.95 },
  { kind: "plant", x: 7.25, y: 6.9 },
  { kind: "basket", x: 3.1, y: 6.6 },
];

export const FURNITURE = LOWER_PROPS;

export const LOWER_GLOWS = [
  { id: "hearth", x: 0.7, y: 5.0, z: 24, scale: 0.55 },
  { id: "window", x: 1.4, y: 0.05, z: 80, scale: 0.55 },
  { id: "window", x: 2.6, y: 0.05, z: 80, scale: 0.55 },
  { id: "window", x: 4.0, y: 0.05, z: 80, scale: 0.5 },
  { id: "window", x: 5.2, y: 0.05, z: 80, scale: 0.55 },
  { id: "window", x: 6.4, y: 0.05, z: 80, scale: 0.55 },
  { id: "window", x: 0.05, y: 2.0, z: 80, scale: 0.55 },
  { id: "window", x: 0.05, y: 6.6, z: 80, scale: 0.5 },
  { id: "lamp", x: 2.4, y: 2.6, z: 88, scale: 0.36 },
  { id: "lamp", x: 5.2, y: 3.4, z: 88, scale: 0.36 },
  { id: "door", x: 4.0, y: 7.85, z: 40, scale: 0.7 },
  { id: "post", x: 2.45, y: 8.45, z: 88, scale: 0.4 },
  { id: "post", x: 5.55, y: 8.45, z: 88, scale: 0.4 },
  { id: "post", x: -2.1, y: 10.5, z: 88, scale: 0.3 },
];

export const UPPER_GLOWS = [
  { id: "window", x: 1.0, y: 0.05, z: 96, scale: 0.5 },
  { id: "window", x: 2.0, y: 0.05, z: 92, scale: 0.55 },
  { id: "window", x: 4.0, y: 0.05, z: 92, scale: 0.5 },
  { id: "window", x: 6.0, y: 0.05, z: 92, scale: 0.55 },
  { id: "window", x: 0.05, y: 2.6, z: 92, scale: 0.5 },
  { id: "window", x: 0.05, y: 5.4, z: 92, scale: 0.55 },
  { id: "lamp", x: 2.6, y: 0.2, z: 96, scale: 0.35 },
  { id: "lamp", x: 5.4, y: 0.2, z: 96, scale: 0.35 },
];

export const GLOWS = LOWER_GLOWS;

export const LIGHTHOUSE = project(6.2, -7.2, 196);
export const SHUTTER_AT = { x: 3.15, y: 0.08, z: 52 };
export const CAT_AT = { x: 1.35, y: 5.35 };
export const DOORWAY = { x: 4.0, y: 8.0 };
export const STAIRWAY = { x: 0.6, y: 2.1 };
