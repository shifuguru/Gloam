import { ORIGIN } from "./iso.js";
import {
  blit, createBuffer, drawBox, fillEllipse, fillQuad, fillRect, hex, insetQuad, line, outline, shade,
} from "./pixels.js";

const WOOD = hex("#a56b3c");
const WOOD_L = hex("#c4894e");
const WOOD_D = hex("#6e4528");
const WOOD_X = hex("#4a2e1c");
const STONE = hex("#8e8880");
const STONE_L = hex("#b7b1a8");
const STONE_D = hex("#5c574f");
const IRON = hex("#3e4550");
const IRON_L = hex("#6a7380");

function localAnchor(w, h, foot = 16) {
  return { x: Math.floor(w / 2), y: h - foot };
}

export function makeTable() {
  const buf = createBuffer(64, 58);
  const a = localAnchor(64, 58);
  drawBox(buf, a, -0.42, -0.32, 0.42, 0.32, 12, 15, WOOD_L, WOOD, WOOD_D);
  for (const [x, y] of [[-0.34, -0.24], [0.28, -0.24], [-0.34, 0.18], [0.28, 0.18]]) {
    drawBox(buf, a, x, y, x + 0.08, y + 0.08, 0, 12, WOOD_D, WOOD_X, WOOD_X);
  }
  fillEllipse(buf, a.x - 6, a.y - 20, 3, 2, hex("#f4efe4"));
  fillRect(buf, a.x + 4, a.y - 26, 2, 6, hex("#e6c878"));
  fillEllipse(buf, a.x + 5, a.y - 28, 2, 2, hex("#ffd080"));
  return buf.toCanvas();
}

export function makeStool() {
  const buf = createBuffer(32, 40);
  const a = localAnchor(32, 40);
  drawBox(buf, a, -0.16, -0.14, 0.16, 0.14, 9, 12, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.05, -0.05, 0.05, 0.05, 0, 9, WOOD_D, WOOD_X, WOOD_X);
  return buf.toCanvas();
}

export function makeChair() {
  const buf = createBuffer(36, 52);
  const a = localAnchor(36, 52);
  drawBox(buf, a, -0.18, -0.16, 0.18, 0.16, 9, 12, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.18, -0.16, 0.18, -0.08, 12, 24, WOOD, WOOD_D, WOOD_X);
  drawBox(buf, a, -0.05, -0.04, 0.05, 0.05, 0, 9, WOOD_D, WOOD_X, WOOD_X);
  return buf.toCanvas();
}

export function makeBar() {
  const buf = createBuffer(56, 52);
  const a = localAnchor(56, 52);
  drawBox(buf, a, -0.46, -0.08, 0.46, 0.28, 0, 16, hex("#8a5a34"), hex("#5c3a24"), hex("#3e2818"));
  drawBox(buf, a, -0.48, -0.12, 0.48, 0.3, 16, 18, WOOD_L, WOOD, WOOD_D);
  const bottles = ["#2f6b4a", "#8a3030", "#c4a050", "#3a4a6a", "#6a4030"];
  bottles.forEach((color, i) => {
    const x = a.x - 16 + i * 6;
    fillRect(buf, x, a.y - 28, 3, 8, hex(color));
    fillRect(buf, x, a.y - 30, 3, 2, shade(hex(color), 30));
  });
  return buf.toCanvas();
}

export function makeHearth() {
  const buf = createBuffer(72, 72);
  const a = localAnchor(72, 72);
  drawBox(buf, a, -0.5, -0.2, 0.46, 0.38, 0, 8, hex("#6e675c"), hex("#4e4840"), hex("#3a342e"));
  drawBox(buf, a, -0.42, -0.12, 0.08, 0.28, 8, 30, hex("#5c574f"), hex("#3e3a36"), hex("#2a2622"));
  drawBox(buf, a, 0.16, -0.12, 0.38, 0.28, 8, 30, hex("#5c574f"), hex("#3e3a36"), hex("#2a2622"));
  drawBox(buf, a, -0.44, -0.14, 0.4, 0.3, 28, 34, hex("#8a847c"), hex("#5c574f"), hex("#3e3a36"));
  fillRect(buf, a.x - 10, a.y - 26, 14, 14, hex("#140e0c"));
  fillRect(buf, a.x - 8, a.y - 16, 10, 4, hex("#3a2418"));
  fillRect(buf, a.x - 7, a.y - 22, 3, 6, hex("#e23a18"));
  fillRect(buf, a.x - 3, a.y - 26, 3, 8, hex("#ff8a28"));
  fillRect(buf, a.x - 5, a.y - 28, 2, 4, hex("#ffe08a"));
  line(buf, { x: a.x - 2, y: a.y - 44 }, { x: a.x - 2, y: a.y - 34 }, IRON, 2);
  fillEllipse(buf, a.x - 2, a.y - 46, 5, 4, IRON);
  fillEllipse(buf, a.x - 2, a.y - 46, 2, 2, hex("#ffc56a"));
  return buf.toCanvas();
}

function flame(buf, ox, oy, h, frame) {
  const hot = hex("#ffe08a");
  const mid = hex("#ff8a28");
  const deep = hex("#e23a18");
  const sway = frame % 2 === 0 ? 0 : 1;
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const half = Math.max(1, Math.round((1 - t) * (3 + (frame === 1 || frame === 2 ? 1 : 0))));
    const x = ox + sway * (y % 3 === 0 ? 1 : 0);
    const color = t > 0.72 ? hot : t > 0.35 ? mid : deep;
    fillRect(buf, x - half, oy - y, half * 2, 1, color);
  }
  buf.set(ox, oy - h + 1, hex("#fff6d0"));
}

export function makeFireSheet(size) {
  const fw = 16;
  const fh = 28;
  const sheet = createBuffer(fw * 4, fh);
  for (let f = 0; f < 4; f++) {
    const frame = createBuffer(fw, fh);
    const h = size === 0 ? 6 : size === 1 ? 12 : 18;
    flame(frame, 8, fh - 4, h, f);
    if (size > 0) flame(frame, 6, fh - 4, Math.max(4, h - 5), (f + 1) % 4);
    if (size > 1) flame(frame, 10, fh - 5, h - 3, (f + 2) % 4);
    blit(sheet, frame, f * fw, 0);
  }
  return sheet.toCanvas();
}

export function makePantry(full) {
  const buf = createBuffer(48, 64);
  const a = localAnchor(48, 64);
  drawBox(buf, a, -0.28, -0.16, 0.28, 0.22, 0, 30, WOOD_L, WOOD, WOOD_D);
  const jars = full
    ? ["#c45a48", "#e6d090", "#6a8a48", "#d8d0c0", "#8a4030", "#c4a060"]
    : ["#c45a48", "#6a8a48", "#d8d0c0"];
  jars.forEach((color, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    fillRect(buf, a.x - 8 + col * 6, a.y - 26 + row * 10, 4, 6, hex(color));
  });
  fillRect(buf, a.x - 2, a.y - 12, 2, 2, hex("#e6c878"));
  return buf.toCanvas();
}

export function makeOilStores(full) {
  const buf = createBuffer(48, 48);
  const a = localAnchor(48, 48);
  drawBox(buf, a, -0.22, -0.16, 0.02, 0.12, 0, 14, hex("#4a4038"), hex("#3a322c"), hex("#241c16"));
  drawBox(buf, a, 0.06, -0.1, 0.28, 0.16, 0, 16, hex("#6a5438"), hex("#4a3828"), hex("#2e2218"));
  fillEllipse(buf, a.x + 8, a.y - 18, 6, 3, hex("#8a7048"));
  if (full) {
    fillRect(buf, a.x - 6, a.y - 20, 4, 6, hex("#d8a040"));
    fillRect(buf, a.x + 2, a.y - 22, 3, 5, hex("#e0b050"));
  }
  line(buf, { x: a.x + 2, y: a.y - 12 }, { x: a.x + 12, y: a.y - 12 }, IRON, 1);
  return buf.toCanvas();
}

export function makeBarrel() {
  const buf = createBuffer(24, 28);
  const cx = 12;
  const base = 26;
  for (let y = 0; y < 16; y++) {
    const bulge = y < 2 || y > 13 ? 5 : 7;
    fillRect(buf, cx - bulge, base - 16 + y, bulge * 2, 1, y % 2 ? WOOD : WOOD_D);
  }
  fillEllipse(buf, cx, base - 16, 6, 3, WOOD_L);
  fillRect(buf, cx - 7, base - 12, 14, 2, IRON_L);
  fillRect(buf, cx - 7, base - 6, 14, 2, IRON);
  outline(buf, hex("#2a1c12"));
  return buf.toCanvas();
}

export function makeCrate() {
  const buf = createBuffer(36, 36);
  const a = localAnchor(36, 36, 14);
  drawBox(buf, a, -0.22, -0.18, 0.2, 0.18, 0, 12, WOOD_L, WOOD, WOOD_D);
  const P = (x, y, z) => ({ x: a.x + (x - y) * 32, y: a.y + (x + y) * 16 - z });
  line(buf, P(0.2, -0.18, 12), P(0.2, 0.18, 0), WOOD_X, 1);
  line(buf, P(0.2, -0.18, 0), P(0.2, 0.18, 12), WOOD_X, 1);
  return buf.toCanvas();
}

export function makeSack() {
  const buf = createBuffer(20, 22);
  fillEllipse(buf, 10, 14, 7, 6, hex("#c2b090"));
  fillEllipse(buf, 10, 8, 4, 3, hex("#d8c8a4"));
  fillRect(buf, 8, 5, 4, 3, hex("#a89878"));
  outline(buf, hex("#4a3c28"));
  return buf.toCanvas();
}

export function makeShutter(broken) {
  const buf = createBuffer(22, 28);
  const wood = broken ? hex("#6a4a32") : hex("#7a5438");
  if (broken) {
    for (let i = 0; i < 6; i++) fillRect(buf, 4 + (i % 2), 4 + i * 3, 12, 2, i === 4 ? hex("#3a2a20") : wood);
    fillRect(buf, 14, 16, 4, 8, hex("#4a3424"));
  } else {
    fillRect(buf, 4, 3, 14, 22, wood);
    for (let i = 0; i < 5; i++) fillRect(buf, 5, 5 + i * 4, 12, 1, hex("#c4894e"));
  }
  outline(buf, hex("#2a1c12"));
  return buf.toCanvas();
}

export function makeSettle() {
  const buf = createBuffer(64, 50);
  const a = localAnchor(64, 50);
  drawBox(buf, a, -0.4, -0.16, 0.4, 0.2, 6, 10, hex("#8d3d48"), hex("#6a2e38"), hex("#4a2028"));
  drawBox(buf, a, -0.4, -0.18, 0.4, -0.08, 10, 22, hex("#7a3038"), hex("#5a242c"), hex("#3e1c22"));
  drawBox(buf, a, -0.42, -0.16, -0.32, 0.2, 0, 16, WOOD, WOOD_D, WOOD_X);
  drawBox(buf, a, 0.32, -0.16, 0.42, 0.2, 0, 16, WOOD, WOOD_D, WOOD_X);
  return buf.toCanvas();
}

export function makePot() {
  const buf = createBuffer(16, 16);
  fillEllipse(buf, 8, 11, 5, 3, hex("#6a6e74"));
  fillRect(buf, 4, 6, 8, 6, hex("#8a9098"));
  fillEllipse(buf, 8, 6, 5, 2, hex("#b0b6be"));
  fillRect(buf, 3, 8, 2, 4, hex("#5a5e64"));
  return buf.toCanvas();
}

export function makePlant() {
  const buf = createBuffer(22, 28);
  fillRect(buf, 8, 18, 6, 8, hex("#8a4030"));
  fillEllipse(buf, 11, 12, 7, 6, hex("#2f6a3c"));
  fillEllipse(buf, 7, 14, 4, 4, hex("#3e8048"));
  fillEllipse(buf, 15, 15, 4, 3, hex("#246036"));
  buf.set(6, 10, hex("#e07098"));
  buf.set(14, 9, hex("#f0d060"));
  buf.set(11, 8, hex("#f4f0e0"));
  outline(buf, hex("#1c2818"));
  return buf.toCanvas();
}

export function makeBasket() {
  const buf = createBuffer(18, 16);
  fillEllipse(buf, 9, 11, 7, 4, hex("#b08040"));
  fillRect(buf, 3, 8, 12, 4, hex("#c89850"));
  fillRect(buf, 4, 6, 2, 2, hex("#e07090"));
  fillRect(buf, 8, 5, 2, 2, hex("#f0d060"));
  fillRect(buf, 11, 6, 2, 2, hex("#e8e0c8"));
  outline(buf, hex("#4a3018"));
  return buf.toCanvas();
}

export function makeGlow() {
  const canvas = document.createElement("canvas");
  canvas.width = 180;
  canvas.height = 180;
  const g = canvas.getContext("2d");
  const grd = g.createRadialGradient(90, 90, 4, 90, 90, 88);
  grd.addColorStop(0, "rgba(255,214,140,0.55)");
  grd.addColorStop(0.35, "rgba(255,160,70,0.16)");
  grd.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 180, 180);
  return canvas;
}

export function makeFogBank() {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  const grd = g.createRadialGradient(210, 90, 20, 210, 80, 200);
  grd.addColorStop(0, "rgba(176,198,214,0.42)");
  grd.addColorStop(1, "rgba(176,198,214,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 420, 160);
  return canvas;
}

export function makeVignette(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  const grd = g.createRadialGradient(w / 2, h * 0.46, w * 0.18, w / 2, h * 0.5, w * 0.62);
  grd.addColorStop(0, "rgba(0,0,0,0)");
  grd.addColorStop(1, "rgba(5,8,14,0.78)");
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  return canvas;
}

export function makeMarker() {
  const buf = createBuffer(20, 12);
  const a = { x: 10, y: 6 };
  const P = (x, y) => ({ x: a.x + x * 8, y: a.y + y * 4 });
  const pts = [P(0, -1), P(1, 0), P(0, 1), P(-1, 0)];
  for (let i = 0; i < pts.length; i++) line(buf, pts[i], pts[(i + 1) % pts.length], hex("#ffd080"), 1);
  return buf.toCanvas();
}

export function makeCatSheet() {
  const sheet = createBuffer(32, 16);
  for (const [frame, tail] of [[0, 0], [1, 1]].entries()) {
    const buf = createBuffer(16, 16);
    fillEllipse(buf, 7, 11, 5, 3, hex("#c47a3a"));
    fillEllipse(buf, 5, 7, 3, 3, hex("#d4924a"));
    fillRect(buf, 3, 5, 1, 2, hex("#d4924a"));
    fillRect(buf, 7, 5, 1, 2, hex("#d4924a"));
    buf.set(4, 7, hex("#1a120e"));
    buf.set(6, 7, hex("#1a120e"));
    fillRect(buf, 11, 10 - tail, 3, 2, hex("#a06030"));
    blit(sheet, buf, frame * 16, 0);
  }
  return sheet.toCanvas();
}

export function makeHauntSheet() {
  const fw = 22;
  const fh = 30;
  const sheet = createBuffer(fw * 2, fh);
  for (let frame = 0; frame < 2; frame += 1) {
    const buf = createBuffer(fw, fh);
    const cx = 11;
    const base = fh - 2 - (frame ? 1 : 0);
    const robe = hex("#1a2233");
    const robeLite = hex("#2a3a56");
    const hood = hex("#101826");
    const eye = hex("#9fe0ff");
    for (let y = 0; y < 19; y += 1) {
      const t = y / 19;
      const half = Math.round(3 + t * 6);
      const sway = Math.round(Math.sin((y + frame * 2) / 2.6) * (1 - t));
      const yy = base - 19 + y;
      fillRect(buf, cx - half + sway, yy, half * 2, 1, y % 4 === 0 ? robeLite : robe);
    }
    fillRect(buf, cx - 6 + (frame ? 1 : -1), base - 1, 3, 2, robeLite);
    fillRect(buf, cx + 4 - (frame ? 1 : -1), base - 2, 3, 2, robeLite);
    fillEllipse(buf, cx, base - 21, 6, 7, robe);
    fillEllipse(buf, cx, base - 21, 4, 6, hood);
    buf.set(cx - 2, base - 21, eye);
    buf.set(cx + 2, base - 21, eye);
    buf.set(cx - 2, base - 22, [159, 224, 255, 120]);
    buf.set(cx + 2, base - 22, [159, 224, 255, 120]);
    outline(buf, hex("#070c14"));
    blit(sheet, buf, frame * fw, 0);
  }
  return sheet.toCanvas();
}

export function makeBed(blanket = "#8d3e48") {
  const buf = createBuffer(84, 64);
  const a = localAnchor(84, 64, 18);
  const cover = hex(blanket);
  drawBox(buf, a, -0.72, -0.42, 0.72, 0.42, 0, 7, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.66, -0.4, 0.66, 0.4, 7, 13, hex("#efe6d4"), hex("#cfc2aa"), hex("#b0a288"));
  drawBox(buf, a, -0.62, -0.36, -0.18, 0.36, 13, 17, hex("#f8f5ee"), hex("#e4dcd0"), hex("#cfc6b8"));
  drawBox(buf, a, -0.16, -0.4, 0.66, 0.4, 12, 16, cover, shade(cover, -22), shade(cover, -38));
  drawBox(buf, a, -0.18, -0.42, 0.7, -0.34, 12, 19, shade(cover, 20), cover, shade(cover, -30));
  drawBox(buf, a, -0.78, -0.46, 0.74, 0.46, 0, 4, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.78, -0.46, -0.62, 0.46, 4, 24, WOOD, WOOD_D, WOOD_X);
  outline(buf, hex("#2a1c12"));
  return buf.toCanvas();
}

export function makeDesk() {
  const buf = createBuffer(88, 70);
  const a = localAnchor(88, 70, 16);
  drawBox(buf, a, -0.8, -0.28, 0.8, 0.3, 0, 16, hex("#8a5a34"), hex("#5c3a24"), hex("#3e2818"));
  drawBox(buf, a, -0.84, -0.3, 0.84, 0.32, 16, 20, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.3, -0.06, 0.18, 0.16, 20, 23, hex("#f2ead2"), hex("#d8ccae"), hex("#b8ac8e"));
  fillEllipse(buf, a.x + 20, a.y - 26, 3, 3, hex("#c9a24a"));
  fillRect(buf, a.x + 19, a.y - 30, 2, 4, hex("#e6c878"));
  fillRect(buf, a.x - 24, a.y - 26, 3, 6, hex("#e6c878"));
  fillEllipse(buf, a.x - 23, a.y - 28, 2, 2, hex("#ffd080"));
  outline(buf, hex("#2a1c12"));
  return buf.toCanvas();
}

export function makeWardrobe() {
  const buf = createBuffer(62, 94);
  const a = localAnchor(62, 94, 18);
  drawBox(buf, a, -0.46, -0.26, 0.46, 0.28, 0, 50, WOOD, WOOD_D, WOOD_X);
  drawBox(buf, a, -0.48, -0.28, 0.48, 0.3, 50, 54, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.5, -0.3, 0.5, 0.32, 0, 4, WOOD_D, WOOD_X, WOOD_X);
  const P = (x, y, z) => ({ x: a.x + (x - y) * 32, y: a.y + (x + y) * 16 - z });
  line(buf, P(0, 0.3, 5), P(0, 0.3, 49), WOOD_X, 1);
  fillRect(buf, P(-0.06, 0.3, 26).x, P(-0.06, 0.3, 26).y, 2, 2, hex("#e6c878"));
  fillRect(buf, P(0.08, 0.3, 26).x, P(0.08, 0.3, 26).y, 2, 2, hex("#e6c878"));
  outline(buf, hex("#2a1c12"));
  return buf.toCanvas();
}

export function makeWell() {
  const buf = createBuffer(60, 72);
  const a = localAnchor(60, 72, 18);
  const P = (x, y, z) => ({ x: a.x + (x - y) * 32, y: a.y + (x + y) * 16 - z });
  drawBox(buf, a, -0.34, -0.34, 0.34, 0.34, 0, 10, STONE_L, STONE, STONE_D);
  fillEllipse(buf, P(0, 0, 10).x, P(0, 0, 10).y, 10, 5, STONE_D);
  fillEllipse(buf, P(0, 0, 10).x, P(0, 0, 10).y + 1, 7, 3, hex("#12242e"));
  drawBox(buf, a, -0.28, -0.28, -0.22, -0.22, 10, 30, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, 0.22, -0.28, 0.28, -0.22, 10, 30, WOOD_L, WOOD, WOOD_D);
  drawBox(buf, a, -0.34, -0.3, 0.34, -0.2, 28, 32, WOOD_L, WOOD, WOOD_D);
  fillTri(buf, P(-0.4, -0.25, 32).x, P(-0.4, -0.25, 32).y, P(0, -0.25, 46).x, P(0, -0.25, 46).y, P(0.4, -0.25, 32).x, P(0.4, -0.25, 32).y, hex("#4a596c"));
  fillTri(buf, P(-0.4, 0.1, 32).x, P(-0.4, 0.1, 32).y, P(0, 0.1, 46).x, P(0, 0.1, 46).y, P(0.4, 0.1, 32).x, P(0.4, 0.1, 32).y, hex("#2c3848"));
  outline(buf, hex("#20242a"));
  return buf.toCanvas();
}

export function makeWoodpile() {
  const buf = createBuffer(66, 58);
  const a = localAnchor(66, 58, 16);
  const P = (x, y, z) => ({ x: a.x + (x - y) * 32, y: a.y + (x + y) * 16 - z });
  drawBox(buf, a, -0.5, -0.26, 0.5, 0.26, 0, 3, WOOD_D, WOOD_X, WOOD_X);
  const rows = [
    [-0.32, 0, 6], [-0.08, 0, 6], [0.16, 0, 6], [0.36, 0, 6],
    [-0.22, 0, 12], [0.02, 0, 12], [0.26, 0, 12], [-0.08, 0, 18],
  ];
  for (const [x, y, z] of rows) {
    const p = P(x, y, z);
    fillEllipse(buf, p.x, p.y, 6, 5, hex("#8a5a34"));
    fillEllipse(buf, p.x, p.y, 4, 3, hex("#c4894e"));
    fillEllipse(buf, p.x, p.y, 2, 2, hex("#e0b070"));
  }
  drawBox(buf, a, -0.52, -0.28, -0.42, 0.28, 0, 34, WOOD, WOOD_D, WOOD_X);
  drawBox(buf, a, 0.42, -0.28, 0.52, 0.28, 0, 34, WOOD, WOOD_D, WOOD_X);
  fillQuad(buf, [P(-0.6, -0.32, 34), P(0.6, -0.32, 34), P(0.6, 0.34, 22), P(-0.6, 0.34, 22)], (x, y) => (Math.floor(y / 4) % 2 ? hex("#6b4328") : hex("#8a5a34")));
  outline(buf, hex("#2a1c12"));
  return buf.toCanvas();
}

export function makeLanternPost() {
  const buf = createBuffer(34, 84);
  const a = localAnchor(34, 84, 8);
  const P = (x, y, z) => ({ x: a.x + (x - y) * 32, y: a.y + (x + y) * 16 - z });
  drawBox(buf, a, -0.08, -0.08, 0.08, 0.08, 0, 54, WOOD, WOOD_D, WOOD_X);
  drawBox(buf, a, 0.06, -0.06, 0.34, 0.02, 50, 54, WOOD_D, WOOD_X, WOOD_X);
  const lamp = P(0.3, -0.02, 46);
  line(buf, { x: lamp.x, y: lamp.y - 12 }, lamp, IRON, 1);
  fillRect(buf, lamp.x - 5, lamp.y - 10, 10, 4, IRON);
  fillRect(buf, lamp.x - 4, lamp.y - 6, 8, 8, hex("#2a2018"));
  fillRect(buf, lamp.x - 3, lamp.y - 5, 6, 6, hex("#ffcf78"));
  fillRect(buf, lamp.x - 2, lamp.y - 4, 3, 4, hex("#fff0c8"));
  outline(buf, hex("#20160e"));
  return buf.toCanvas();
}

export function makeSign() {
  const buf = createBuffer(48, 66);
  const a = localAnchor(48, 66, 8);
  const P = (x, y, z) => ({ x: a.x + (x - y) * 32, y: a.y + (x + y) * 16 - z });
  drawBox(buf, a, -0.06, -0.06, 0.06, 0.06, 0, 40, WOOD, WOOD_D, WOOD_X);
  drawBox(buf, a, 0.05, -0.05, 0.4, 0.03, 34, 37, WOOD_D, WOOD_X, WOOD_X);
  const board = P(0.42, -0.01, 30);
  fillRect(buf, board.x - 12, board.y - 10, 18, 16, hex("#6e4a2c"));
  fillRect(buf, board.x - 11, board.y - 9, 16, 14, hex("#8a5f38"));
  fillRect(buf, board.x - 9, board.y - 7, 12, 2, hex("#e6c878"));
  fillEllipse(buf, board.x - 2, board.y - 1, 4, 3, hex("#cfc6b6"));
  fillRect(buf, board.x - 4, board.y - 2, 2, 3, hex("#cfc6b6"));
  fillRect(buf, board.x - 1, board.y - 2, 2, 3, hex("#cfc6b6"));
  outline(buf, hex("#20160e"));
  return buf.toCanvas();
}

export { ORIGIN };
