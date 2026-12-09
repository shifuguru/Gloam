import { FLOOR_Z, ORIGIN, VIEW_H, VIEW_W, project } from "./iso.js";
import {
  blit, createBuffer, drawBox, faceCorners, fillDiamond, fillEllipse, fillQuad, fillRect, fillTri,
  hash, hex, insetQuad, line, mix, outline, projector, shade,
} from "./pixels.js";

const GRASS = hex("#3f6b3c");
const GRASS_L = hex("#6d9a4e");
const GRASS_D = hex("#2a4a2c");
const GRASS_X = hex("#1b3420");
const DIRT = hex("#7a5a3c");
const DIRT_L = hex("#a07850");
const DIRT_D = hex("#4e3828");
const COBBLE = hex("#a3998c");
const COBBLE_L = hex("#cfc6b6");
const COBBLE_D = hex("#6e675c");
const SAND = hex("#c2aa78");
const SAND_D = hex("#8e7848");
const WATER = hex("#1a3a52");
const WATER_L = hex("#3d6e8c");
const WATER_D = hex("#0e2434");
const WOOD = hex("#a56b3c");
const WOOD_L = hex("#c4894e");
const WOOD_D = hex("#6b4328");
const WOOD_X = hex("#3e2818");
const PLASTER = hex("#e7d3ae");
const PLASTER_L = hex("#f3e6c8");
const PLASTER_D = hex("#c4ae86");
const TIMBER = hex("#5c3a24");
const TIMBER_D = hex("#3a2416");
const STONE = hex("#8e8880");
const STONE_L = hex("#c0bab0");
const STONE_D = hex("#5c574f");
const SLATE = hex("#4a596c");
const SLATE_L = hex("#73849a");
const SLATE_D = hex("#2c3848");
const FOG = hex("#8aa0b4");
const NIGHT = hex("#121820");

const ANCHOR = ORIGIN;
const P = projector(ANCHOR);

function depthFog(u, v, color) {
  const far = 1 - Math.max(0, Math.min(1, (u + v + 8) / 22));
  return mix(color, FOG, far * 0.42 + Math.max(0, -v) * 0.02);
}

function materialAt(u, v) {
  if (u >= -0.05 && u < 8.05 && v >= -0.05 && v < 8.05) return "floor";
  if (u >= 9.15 && v <= 7.55) return "water";
  if (u >= 8.2 && u < 9.2 && v <= 7.7) return "shore";
  if (v >= 7.75 && v <= 9.7 && u >= 0.3 && u <= 7.9) return "cobble";
  if (u >= 7.55 && u < 9.15 && v >= 4.3 && v <= 8.3) return "cobble";
  if (u >= 3.05 && u <= 5.15 && v >= 9.45 && v <= 12.2) return "dirt";
  if (u >= -3.2 && u <= -0.3 && v >= 7.1 && v <= 10.6) return "garden";
  return "grass";
}

function groundColor(u, v) {
  const kind = materialAt(u, v);
  if (kind === "floor") return null;
  let color;
  if (kind === "water") {
    const wave = Math.sin(u * 5.5 + v * 1.4) > 0.55;
    const ripple = hash(Math.floor(u * 8), Math.floor(v * 6), 4) > 0.86;
    color = wave || ripple ? mix(WATER, WATER_L, 0.55) : mix(WATER_D, WATER, hash(Math.floor(u * 3), Math.floor(v * 3)));
  } else if (kind === "shore") {
    const wet = u > 8.85;
    color = wet ? mix(SAND_D, WATER, 0.35) : mix(SAND, SAND_D, hash(Math.floor(u * 6), Math.floor(v * 6)) * 0.45);
  } else if (kind === "cobble") {
    const cell = 0.38;
    const j = (hash(Math.floor(v / cell), 2) - 0.5) * 0.1;
    const fu = ((u + j) / cell) % 1;
    const fv = (v / cell) % 1;
    const cu = Math.floor((u + j) / cell);
    const cv = Math.floor(v / cell);
    if (fu < 0.1 || fv < 0.1) color = COBBLE_D;
    else {
      color = mix(COBBLE, COBBLE_L, hash(cu, cv, 1));
      if (fu < 0.32 && fv < 0.32) color = mix(color, COBBLE_L, 0.55);
      if (fu > 0.72 && fv > 0.72) color = mix(color, COBBLE_D, 0.45);
    }
  } else if (kind === "dirt") {
    color = mix(DIRT, hash(Math.floor(u * 5), Math.floor(v * 5)) > 0.5 ? DIRT_L : DIRT_D, 0.45);
    if (hash(Math.floor(u * 14), Math.floor(v * 14), 6) > 0.93) color = hex("#6a6a64");
  } else {
    const n = hash(Math.floor(u * 6), Math.floor(v * 6), 7);
    color = mix(GRASS_D, n > 0.55 ? GRASS_L : GRASS, 0.35 + n * 0.4);
    if (hash(Math.floor(u * 10), Math.floor(v * 9), 8) > 0.9) color = shade(color, 22);
    if (kind === "garden" && hash(Math.floor(u * 8), Math.floor(v * 8), 11) > 0.72) {
      const flowers = [hex("#e07098"), hex("#f0d060"), hex("#f4f0e0"), hex("#c080d0")];
      color = flowers[Math.floor(hash(Math.floor(u * 8), Math.floor(v * 8), 12) * 4)];
    }
  }
  if (u >= -0.4 && u < 8.4 && v >= -0.4 && v < 8.4) color = mix(color, hex("#1a1612"), 0.45);
  return depthFog(u, v, color);
}

function woodColor(u, v) {
  const plank = Math.floor((u + v) * 4.5);
  const along = (u - v) * 3;
  let color = plank % 2 ? WOOD : mix(WOOD, WOOD_L, 0.35);
  color = mix(color, WOOD_D, hash(Math.floor(along * 4), plank, 3) * 0.28);
  if (Math.abs(((u + v) * 4.5) % 1) < 0.08) color = WOOD_X;
  if (hash(Math.floor(u * 3), Math.floor(v * 3), 9) > 0.96) color = WOOD_X;
  if (u >= 0 && u < 0.7) color = mix(color, WOOD_X, (0.7 - u) * 0.45);
  if (v >= 0 && v < 0.7) color = mix(color, WOOD_X, (0.7 - v) * 0.45);
  if (u > 2.55 && u < 5.45 && v > 3.55 && v < 6.25) {
    const border = u < 2.85 || u > 5.15 || v < 3.85 || v > 5.95;
    color = border ? hex("#6e3038") : hex("#8d3e48");
    if (!border && (Math.floor(u * 3) + Math.floor(v * 3)) % 4 === 0) color = hex("#c4a060");
  }
  const dx = u - 0.7;
  const dy = v - 5.2;
  const d = Math.hypot(dx, dy);
  if (d < 2.4) color = mix(color, hex("#e0a060"), (1 - d / 2.4) * 0.3);
  return color;
}

function drawSky(buf) {
  for (let y = 0; y < VIEW_H; y++) {
    const t = y / VIEW_H;
    const top = hex("#070b12");
    const mid = hex("#1a2c44");
    const horizon = hex("#6a5848");
    const lower = hex("#243028");
    let color = t < 0.45 ? mix(top, mid, t / 0.45) : mix(mid, horizon, (t - 0.45) / 0.35);
    if (t > 0.72) color = mix(color, lower, (t - 0.72) / 0.28);
    for (let x = 0; x < VIEW_W; x++) buf.set(x, y, color);
  }
  fillEllipse(buf, 168, 78, 16, 16, hex("#f0e2bc"));
  fillEllipse(buf, 174, 74, 13, 13, hex("#101820"));
  fillEllipse(buf, 162, 80, 4, 3, [232, 214, 176, 80]);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(hash(i, 1, 2) * VIEW_W);
    const y = Math.floor(hash(i, 4, 2) * 150);
    const bright = hash(i, 9, 2) > 0.8;
    buf.set(x, y, bright ? hex("#fff6d8") : hex("#c8d0dc"));
  }
}

function drawTerrain(buf) {
  for (let y = -4; y <= 11; y++) {
    for (let x = -4; x <= 11; x++) fillDiamond(buf, ANCHOR, x, y, 0, groundColor);
  }
}

function drawFloor(buf) {
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) fillDiamond(buf, ANCHOR, x, y, FLOOR_Z, woodColor);
  }
  const skirt = (x0, y0, x1, y1) => drawBox(buf, ANCHOR, x0, y0, x1, y1, 0, FLOOR_Z, WOOD_D, WOOD_X, hex("#2a1c12"));
  skirt(0, 7.98, 8, 8.18, 0, FLOOR_Z);
  skirt(7.98, 0, 8.2, 8, 0, FLOOR_Z);
  drawBox(buf, ANCHOR, -0.28, 7.85, 2.5, 8.35, 0, 15, STONE_L, STONE, STONE_D);
  drawBox(buf, ANCHOR, 5.5, 7.85, 8.25, 8.35, 0, 15, STONE_L, STONE, STONE_D);
  drawBox(buf, ANCHOR, 7.85, -0.2, 8.32, 7.9, 0, 13, STONE_L, STONE_D, STONE);
}

function plasterNoise(base) {
  return (x, y) => {
    const n = hash(x, y, 5);
    return n > 0.92 ? shade(base, -18) : n > 0.84 ? shade(base, 16) : base;
  };
}

function drawWindow(buf, corners, kind) {
  fillQuad(buf, insetQuad(corners, 0.34), hex("#2a1a12"));
  const glow = kind === "broken" ? hex("#8a5a32") : hex("#ffb85c");
  fillQuad(buf, insetQuad(corners, 0.46), glow);
  fillQuad(buf, insetQuad(corners, 0.58), kind === "broken" ? hex("#5a3a28") : hex("#ffe0a4"));
  const [tl, tr, br, bl] = insetQuad(corners, 0.46);
  const midL = { x: (tl.x + bl.x) / 2, y: (tl.y + bl.y) / 2 };
  const midR = { x: (tr.x + br.x) / 2, y: (tr.y + br.y) / 2 };
  const midT = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 };
  const midB = { x: (bl.x + br.x) / 2, y: (bl.y + br.y) / 2 };
  line(buf, midL, midR, hex("#3a2a1c"), 1);
  line(buf, midT, midB, hex("#3a2a1c"), 1);
}

function drawTimber(buf, corners) {
  const [tl, tr, br, bl] = corners;
  line(buf, tl, bl, TIMBER, 2);
  line(buf, tr, br, TIMBER_D, 2);
  line(buf, tl, tr, TIMBER, 2);
  line(buf, bl, br, TIMBER_D, 2);
  const midL = { x: (tl.x + bl.x) / 2, y: (tl.y + bl.y) / 2 };
  const midR = { x: (tr.x + br.x) / 2, y: (tr.y + br.y) / 2 };
  line(buf, midL, midR, TIMBER, 2);
  line(buf, tl, br, TIMBER_D, 1);
}

function drawBackWalls(buf) {
  const z0 = FLOOR_Z;
  const z1 = 74;
  for (let x = 0; x < 8; x++) {
    drawBox(buf, ANCHOR, x, -0.28, x + 1, 0.02, z0, z1, TIMBER, PLASTER_L, PLASTER_D);
    const corners = faceCorners(ANCHOR, "y", x, -0.28, x + 1, 0.02, z0, z1);
    fillQuad(buf, corners, plasterNoise(PLASTER_L));
    drawTimber(buf, corners);
    const kind = x === 3 ? "broken" : x % 2 === 0 ? "open" : "shuttered";
    if (x !== 0 && x !== 7) drawWindow(buf, corners, kind);
  }
  for (let y = 0; y < 8; y++) {
    drawBox(buf, ANCHOR, -0.28, y, 0.02, y + 1, z0, z1, TIMBER, PLASTER_D, PLASTER);
    const corners = faceCorners(ANCHOR, "x", -0.28, y, 0.02, y + 1, z0, z1);
    fillQuad(buf, corners, plasterNoise(PLASTER));
    drawTimber(buf, corners);
    if (y > 0 && y < 7 && y !== 2 && y !== 3) drawWindow(buf, corners, y % 2 ? "open" : "shuttered");
  }
  drawBox(buf, ANCHOR, -0.28, -0.28, 0.02, 0.02, z0, z1 + 4, STONE_L, STONE, STONE_D);
}

function drawStairs(buf) {
  for (let i = 0; i < 8; i++) {
    const y0 = 3.15 - i * 0.28;
    const z = FLOOR_Z + i * 8;
    drawBox(buf, ANCHOR, 0.08, y0, 0.58, y0 + 0.26, z, z + 8, WOOD_L, WOOD, WOOD_D);
  }
}

function drawBed(buf, x, y, z, blanket) {
  drawBox(buf, ANCHOR, x, y, x + 1.35, y + 0.72, z, z + 7, hex("#efe6d4"), hex("#c8bba4"), hex("#a89880"));
  drawBox(buf, ANCHOR, x + 0.08, y + 0.08, x + 0.48, y + 0.62, z + 7, z + 12, hex("#f7f4ee"), hex("#e4dcd0"), hex("#c8c0b4"));
  drawBox(buf, ANCHOR, x + 0.5, y + 0.1, x + 1.22, y + 0.64, z + 7, z + 10, blanket, shade(blanket, -24), shade(blanket, -40));
  drawBox(buf, ANCHOR, x - 0.06, y - 0.04, x + 1.4, y + 0.76, z, z + 3, WOOD_L, WOOD, WOOD_D);
}

function drawLoft(buf) {
  const z = 68;
  for (let x = 2; x <= 6; x++) fillDiamond(buf, ANCHOR, x, 0, z, woodColor);
  drawBox(buf, ANCHOR, 2.05, -0.08, 6.9, 0.62, z - 8, z, WOOD_D, WOOD_X, WOOD);
  drawBed(buf, 2.25, -0.02, z, hex("#8d3e48"));
  drawBed(buf, 4.15, -0.02, z, hex("#3d5a78"));
  drawBox(buf, ANCHOR, 3.65, 0.08, 4.05, 0.42, z, z + 6, WOOD_L, WOOD, WOOD_D);
  fillEllipse(buf, P(3.85, 0.24, z + 9).x, P(3.85, 0.24, z + 9).y, 2, 2, hex("#ffd080"));
  for (let x = 2.2; x < 6.7; x += 0.7) {
    drawBox(buf, ANCHOR, x, 0.52, x + 0.08, 0.64, z, z + 10, WOOD_L, WOOD, WOOD_D);
  }
  line(buf, P(2.24, 0.58, z + 9), P(6.7, 0.58, z + 9), WOOD_D, 2);
}

function slateAt(x, y) {
  const row = Math.floor(y / 4);
  const shift = row % 2 ? 6 : 0;
  const edge = (x + shift) % 12 < 1 || y % 4 === 0;
  const base = hash(Math.floor(x / 3), row, 6) > 0.7 ? SLATE_L : SLATE;
  return edge ? SLATE_D : base;
}

function drawRoofPlane(buf, pts) {
  fillQuad(buf, pts, (x, y) => slateAt(x, y));
  line(buf, pts[0], pts[1], SLATE_L, 1);
  line(buf, pts[0], pts[3], SLATE_D, 1);
}

function drawRoof(buf) {
  const near = 96;
  const far = 136;
  drawRoofPlane(buf, [P(-0.05, -0.2, near), P(8.15, -0.2, near), P(8.15, -2.45, far), P(-0.05, -2.45, far)]);
  drawRoofPlane(buf, [P(-0.2, -0.05, near), P(-0.2, 8.15, near), P(-2.45, 8.15, far), P(-2.45, -0.05, far)]);
  const hip = [P(-0.15, -0.15, near), P(-0.05, -2.45, far), P(-2.45, -0.05, far)];
  fillTri(buf, hip[0].x, hip[0].y, hip[1].x, hip[1].y, hip[2].x, hip[2].y, SLATE);
  line(buf, hip[0], hip[1], SLATE_L, 1);
  line(buf, hip[0], hip[2], SLATE_D, 1);
  drawBox(buf, ANCHOR, 6.2, -1.15, 6.72, -0.7, 74, 154, STONE_L, STONE, STONE_D);
  fillRect(buf, P(6.46, -0.92, 154).x - 3, P(6.46, -0.92, 154).y - 2, 7, 3, hex("#2a2420"));
}

function drawDoor(buf) {
  drawBox(buf, ANCHOR, 2.55, 7.55, 2.85, 8.05, FLOOR_Z, 46, WOOD_L, TIMBER, TIMBER_D);
  drawBox(buf, ANCHOR, 5.15, 7.55, 5.45, 8.05, FLOOR_Z, 46, WOOD_L, TIMBER, TIMBER_D);
  line(buf, P(2.7, 7.8, 46), P(5.3, 7.8, 46), TIMBER, 2);
  line(buf, P(2.7, 7.8, 44), P(4.0, 7.8, 50), TIMBER_D, 2);
  line(buf, P(5.3, 7.8, 44), P(4.0, 7.8, 50), TIMBER_D, 2);
  drawBox(buf, ANCHOR, 2.15, 7.62, 2.55, 7.95, FLOOR_Z, 40, WOOD_L, WOOD, WOOD_D);
  for (const [y, z] of [[7.62, 10], [8.02, 6], [8.4, 3]]) {
    drawBox(buf, ANCHOR, 2.7, y, 5.3, y + 0.36, 0, z, STONE_L, STONE, STONE_D);
  }
  drawBox(buf, ANCHOR, 2.35, 8.15, 2.6, 8.4, 0, 22, TIMBER, TIMBER_D, hex("#2a1c12"));
  drawBox(buf, ANCHOR, 5.15, 8.15, 5.4, 8.4, 0, 22, TIMBER, TIMBER_D, hex("#2a1c12"));
  fillEllipse(buf, P(2.48, 8.28, 16).x, P(2.48, 8.28, 16).y, 3, 3, hex("#ffd080"));
  fillEllipse(buf, P(5.28, 8.28, 16).x, P(5.28, 8.28, 16).y, 3, 3, hex("#ffd080"));
}

function drawBanner(buf) {
  const c = P(1.15, 0.05, 58);
  fillRect(buf, c.x - 2, c.y, 16, 18, hex("#6e3038"));
  fillRect(buf, c.x, c.y + 2, 12, 3, hex("#e6c878"));
  fillRect(buf, c.x + 4, c.y + 7, 4, 6, hex("#ffd080"));
  fillTri(buf, c.x - 2, c.y + 18, c.x + 6, c.y + 24, c.x + 14, c.y + 18, hex("#6e3038"));
}

function drawLighthouse(buf) {
  const x = 914;
  const y = 168;
  fillEllipse(buf, x, y + 28, 16, 5, [20, 28, 36, 140]);
  fillRect(buf, x - 5, y - 8, 10, 36, hex("#d9d3c0"));
  fillRect(buf, x - 4, y - 6, 3, 32, hex("#f4f0e4"));
  fillRect(buf, x + 2, y - 6, 3, 32, hex("#b7b1a2"));
  fillRect(buf, x - 6, y + 4, 12, 3, hex("#8a4038"));
  fillRect(buf, x - 6, y + 16, 12, 3, hex("#8a4038"));
  fillRect(buf, x - 7, y - 16, 14, 8, hex("#f0d48a"));
  fillRect(buf, x - 8, y - 18, 16, 3, hex("#3a4450"));
  fillTri(buf, x, y - 30, x - 8, y - 16, x + 8, y - 16, hex("#2e3844"));
  fillRect(buf, x - 1, y - 12, 2, 4, hex("#fff4c8"));
}

function treeBuffer(kind, variant) {
  const buf = createBuffer(54, 78);
  const cx = 27;
  const base = 74;
  if (kind === "pine") {
    fillRect(buf, cx - 2, base - 16, 4, 16, hex("#5a3a28"));
    fillRect(buf, cx - 1, base - 16, 1, 16, hex("#7a5340"));
    const greens = [hex("#1e3c28"), hex("#2a5234"), hex("#3d6a40")];
    for (let i = 0; i < 4; i++) {
      const by = base - 12 - i * 12;
      const half = 16 - i * 3;
      fillTri(buf, cx, by - 16, cx - half, by, cx + half, by, greens[variant % 3]);
      fillTri(buf, cx - 2, by - 14, cx - half + 2, by - 1, cx, by - 1, shade(greens[variant % 3], 28));
    }
  } else {
    fillRect(buf, cx - 2, base - 18, 5, 18, hex("#5c3e2c"));
    fillEllipse(buf, cx, base - 30, 16, 12, hex("#2f5a34"));
    fillEllipse(buf, cx - 8, base - 26, 10, 8, hex("#3e7040"));
    fillEllipse(buf, cx + 7, base - 24, 9, 8, hex("#254830"));
    fillEllipse(buf, cx - 2, base - 36, 8, 6, hex("#6d9a4e"));
    if (variant % 2 === 0) {
      buf.set(cx - 6, base - 32, hex("#e07090"));
      buf.set(cx + 4, base - 28, hex("#f0d060"));
      buf.set(cx - 1, base - 24, hex("#f4f0e0"));
    }
  }
  outline(buf, hex("#142016"));
  return buf;
}

const PINES = treeBuffer("pine", 0);
const PINES_B = treeBuffer("pine", 1);
const OAK = treeBuffer("oak", 0);
const OAK_B = treeBuffer("oak", 1);

function drawTree(buf, x, y, kind) {
  const p = project(x, y, 0);
  const src = kind === "oak" ? (hash(x * 3, y * 5) > 0.5 ? OAK : OAK_B) : (hash(x, y, 2) > 0.5 ? PINES : PINES_B);
  blit(buf, src, Math.round(p.x - 27), Math.round(p.y - 74));
}

function drawBush(buf, x, y) {
  const p = project(x, y, 0);
  fillEllipse(buf, p.x, p.y - 6, 9, 5, hex("#2f5a34"));
  fillEllipse(buf, p.x - 5, p.y - 4, 5, 3, hex("#3e7040"));
  if (hash(Math.floor(x * 4), Math.floor(y * 4), 4) > 0.4) {
    buf.set(p.x - 3, p.y - 8, hex("#e07090"));
    buf.set(p.x + 2, p.y - 7, hex("#f0d060"));
  }
}

function drawRock(buf, x, y, s = 1) {
  const p = project(x, y, 0);
  fillEllipse(buf, p.x, p.y - 3 * s, 7 * s, 4 * s, STONE_D);
  fillEllipse(buf, p.x - 2, p.y - 5 * s, 5 * s, 3 * s, STONE);
  fillEllipse(buf, p.x - 3, p.y - 6 * s, 2 * s, 1.5 * s, STONE_L);
}

function drawFence(buf) {
  const posts = [[-3.1, 7.1], [-1.6, 7.1], [-0.3, 7.1], [-3.1, 8.8], [-3.1, 10.5], [-1.6, 10.5], [-0.3, 10.5]];
  for (const [x, y] of posts) {
    drawBox(buf, ANCHOR, x, y, x + 0.12, y + 0.12, 0, 16, WOOD_L, WOOD, WOOD_D);
  }
  line(buf, P(-3.05, 7.15, 10), P(-0.2, 7.15, 10), WOOD_D, 2);
  line(buf, P(-3.05, 7.15, 6), P(-0.2, 7.15, 6), WOOD, 1);
  line(buf, P(-3.05, 7.2, 10), P(-3.05, 10.5, 10), WOOD_D, 2);
  line(buf, P(-0.24, 7.2, 10), P(-0.24, 10.5, 10), WOOD_D, 2);
  line(buf, P(-3.05, 10.5, 10), P(-0.24, 10.5, 10), WOOD_D, 2);
}

function drawBridge(buf) {
  for (let i = 0; i < 4; i++) {
    drawBox(buf, ANCHOR, 8.55 + i * 0.28, 4.7, 8.8 + i * 0.28, 5.35, 1, 5, WOOD_L, WOOD, WOOD_D);
  }
  drawBox(buf, ANCHOR, 8.5, 4.65, 8.68, 4.85, 0, 12, TIMBER, TIMBER_D, WOOD_X);
  drawBox(buf, ANCHOR, 8.5, 5.2, 8.68, 5.4, 0, 12, TIMBER, TIMBER_D, WOOD_X);
  drawBox(buf, ANCHOR, 9.45, 4.65, 9.63, 4.85, 0, 12, TIMBER, TIMBER_D, WOOD_X);
  drawBox(buf, ANCHOR, 9.45, 5.2, 9.63, 5.4, 0, 12, TIMBER, TIMBER_D, WOOD_X);
  line(buf, P(8.58, 4.75, 10), P(9.5, 4.75, 10), TIMBER_D, 1);
  line(buf, P(8.58, 5.3, 10), P(9.5, 5.3, 10), TIMBER_D, 1);
}

function drawCart(buf) {
  const a = P(-1.3, 8.3, 0);
  fillEllipse(buf, a.x - 8, a.y - 2, 5, 5, hex("#3a4048"));
  fillEllipse(buf, a.x + 8, a.y - 2, 5, 5, hex("#3a4048"));
  fillEllipse(buf, a.x - 8, a.y - 2, 2, 2, hex("#8a9098"));
  fillEllipse(buf, a.x + 8, a.y - 2, 2, 2, hex("#8a9098"));
  fillRect(buf, a.x - 12, a.y - 14, 24, 10, WOOD);
  fillRect(buf, a.x - 12, a.y - 14, 24, 2, WOOD_L);
  fillRect(buf, a.x - 4, a.y - 20, 6, 6, hex("#c2b090"));
  fillRect(buf, a.x + 3, a.y - 18, 5, 4, hex("#a89878"));
}

function drawExteriorClutter(buf) {
  const barrels = [[6.5, 8.35], [1.5, 8.45], [7.4, 3.2]];
  for (const [x, y] of barrels) {
    const p = project(x, y, 0);
    fillEllipse(buf, p.x, p.y - 8, 6, 3, WOOD_L);
    fillRect(buf, p.x - 6, p.y - 8, 12, 10, WOOD);
    fillRect(buf, p.x - 6, p.y - 5, 12, 2, hex("#6a7380"));
    fillRect(buf, p.x - 6, p.y - 1, 12, 1, hex("#3e4550"));
  }
  drawRock(buf, 9.4, 1.2, 1.4);
  drawRock(buf, 10.2, 2.4, 1);
  drawRock(buf, -2.4, -1.6, 1.2);
  drawRock(buf, 8.6, -1.2, 0.8);
  drawBush(buf, -1.8, 6.4);
  drawBush(buf, 6.8, 9.4);
  drawBush(buf, -2.2, 2.4);
  drawBush(buf, 1.2, 10.4);
  drawBush(buf, 7.6, 1.4);
}

function drawHangingLamps(buf) {
  for (const [x, y] of [[2.4, 2.6], [5.2, 3.4]]) {
    const p = project(x, y, 48);
    line(buf, { x: p.x, y: p.y - 10 }, p, TIMBER_D, 1);
    fillEllipse(buf, p.x, p.y, 4, 3, hex("#6a5430"));
    fillEllipse(buf, p.x, p.y + 1, 2, 2, hex("#ffd080"));
  }
}

function drawSmoke(buf) {
  const p = P(6.46, -0.92, 158);
  fillEllipse(buf, p.x + 2, p.y - 8, 4, 3, [200, 206, 210, 90]);
  fillEllipse(buf, p.x + 6, p.y - 16, 5, 3, [200, 206, 210, 60]);
  fillEllipse(buf, p.x + 3, p.y - 24, 3, 2, [210, 216, 220, 40]);
}

function drawEdgeFog() {}

const TREES = [
  [-3.2, -2.4, "pine"], [-1.6, -3.2, "pine"], [0.4, -3.4, "oak"], [2.2, -3.1, "pine"],
  [4.4, -3.3, "pine"], [6.6, -2.8, "oak"], [-3.4, 0.6, "pine"], [-3.2, 3.2, "oak"],
  [-2.6, 5.4, "pine"], [-3.4, 11, "pine"], [-1.2, 11.2, "oak"], [1.4, 11.1, "pine"],
  [6.2, 10.8, "oak"], [8.4, 10.2, "pine"], [10.6, 8.6, "pine"], [10.8, 6.4, "oak"],
  [-2.8, -0.6, "pine"], [8.8, -2.6, "pine"], [5.5, -2.4, "pine"], [-3.6, 8.4, "oak"],
];

export function bakeWorld() {
  const buf = createBuffer(VIEW_W, VIEW_H);
  drawSky(buf);
  drawLighthouse(buf);
  drawTerrain(buf);
  for (const [x, y, kind] of TREES) {
    if (x + y < 1) drawTree(buf, x, y, kind);
  }
  drawFloor(buf);
  drawBackWalls(buf);
  drawStairs(buf);
  drawRoof(buf);
  drawLoft(buf);
  drawDoor(buf);
  drawBanner(buf);
  drawHangingLamps(buf);
  drawSmoke(buf);
  for (const [x, y, kind] of TREES) {
    if (x + y >= 1) drawTree(buf, x, y, kind);
  }
  drawFence(buf);
  drawBridge(buf);
  drawCart(buf);
  drawExteriorClutter(buf);
  drawEdgeFog(buf);
  return buf.toCanvas();
}

export const FURNITURE = [
  { kind: "hearth", x: 0.62, y: 5.15 },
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

export const GLOWS = [
  { id: "hearth", x: 0.7, y: 5.15, z: 22, scale: 0.55 },
  { id: "window", x: 1.2, y: 0.05, z: 42, scale: 0.55 },
  { id: "window", x: 2.2, y: 0.05, z: 42, scale: 0.55 },
  { id: "window", x: 4.2, y: 0.05, z: 42, scale: 0.5 },
  { id: "window", x: 5.2, y: 0.05, z: 42, scale: 0.55 },
  { id: "window", x: 6.2, y: 0.05, z: 42, scale: 0.55 },
  { id: "lamp", x: 2.4, y: 2.6, z: 46, scale: 0.4 },
  { id: "lamp", x: 5.2, y: 3.4, z: 46, scale: 0.4 },
  { id: "door", x: 4.0, y: 7.7, z: 18, scale: 0.7 },
  { id: "post", x: 2.48, y: 8.28, z: 16, scale: 0.35 },
  { id: "post", x: 5.28, y: 8.28, z: 16, scale: 0.35 },
];

export const LIGHTHOUSE = { x: 914, y: 148 };
export const SHUTTER_AT = { x: 3.15, y: 0.08, z: 40 };
export const CAT_AT = { x: 1.35, y: 5.35 };
