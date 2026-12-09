import { blit, createBuffer, fillEllipse, fillRect, hex, outline, shade } from "./pixels.js";

export const FRAME_W = 48;
export const FRAME_H = 64;
export const FRAME_COLS = 7;

const MODES = ["walk0", "walk1", "walk2", "walk3", "idle", "blink", "act"];

function specOf(partial) {
  const skin = hex(partial.skin);
  return {
    legH: 8,
    torsoH: 12,
    headH: 11,
    wide: 0,
    ...partial,
    skin,
    skinShade: hex(partial.skinShade),
    hair: hex(partial.hair),
    hairLite: hex(partial.hairLite),
    shirt: hex(partial.shirt),
    shirtShade: hex(partial.shirtShade),
    sleeve: hex(partial.sleeve || partial.shirt),
    sleeveShade: hex(partial.sleeveShade || partial.shirtShade),
    pants: hex(partial.pants || partial.shirt),
    pantsShade: hex(partial.pantsShade || partial.shirtShade),
    boot: hex(partial.boot || "#2a1c14"),
    bootLite: hex(partial.bootLite || "#4a3426"),
    bootShade: hex(partial.bootShade || "#140e0a"),
    outline: hex(partial.outline || "#1c140f"),
    accent: partial.accent ? hex(partial.accent) : null,
    accentShade: partial.accentShade ? hex(partial.accentShade) : null,
    cloak: partial.cloak ? hex(partial.cloak) : null,
    cloakShade: partial.cloakShade ? hex(partial.cloakShade) : null,
    extra: partial.extra || null,
    flower: partial.flower ? hex(partial.flower) : null,
    scarf: partial.scarf ? hex(partial.scarf) : null,
    pack: partial.pack ? hex(partial.pack) : null,
    hat: partial.hat ? hex(partial.hat) : null,
    hatBand: partial.hatBand ? hex(partial.hatBand) : null,
    beard: partial.beard ? hex(partial.beard) : null,
    ghost: Boolean(partial.ghost),
  };
}

export const CAST = {
  keeper: specOf({
    skin: "#f0c2a4", skinShade: "#d39a78", hair: "#6b3422", hairLite: "#8d4c34", hairStyle: "bun",
    shirt: "#f4e7cf", shirtShade: "#dcc9a8", pants: "#3c322b", pantsShade: "#261e1a",
    accent: "#2f6b4c", accentShade: "#1e4632", extra: "apron",
  }),
  fern: specOf({
    skin: "#f3c6aa", skinShade: "#d7a488", hair: "#3a2a24", hairLite: "#5a4036", hairStyle: "long",
    shirt: "#e7f0d8", shirtShade: "#c5d4b4", pants: "#6a5344", pantsShade: "#4a382e",
    cloak: "#3f6b46", cloakShade: "#2a4a30", extra: "cloak", flower: "#e56b8a", dress: true,
  }),
  moss: specOf({
    skin: "#d7a27c", skinShade: "#b47c58", hair: "#c4a06a", hairLite: "#e0c48a", hairStyle: "short",
    shirt: "#e0a15a", shirtShade: "#b87a3c", pants: "#4a3a2e", pantsShade: "#2e241c",
    accent: "#6b4630", accentShade: "#4a2e1e", extra: "vest", beard: "#a8845c", wide: 2,
  }),
  pip: specOf({
    skin: "#f6c8ae", skinShade: "#e0a888", hair: "#e6b84a", hairLite: "#f6d878", hairStyle: "messy",
    shirt: "#f7f0dc", shirtShade: "#ddd0b4", pants: "#3d4e62", pantsShade: "#2a3848",
    accent: "#2f7f86", accentShade: "#1d555c", extra: "vest", hat: "#2a6e78", hatBand: "#f0d080",
    scarf: "#c44848", legH: 6, torsoH: 9, headH: 10,
  }),
  mabel: specOf({
    skin: "#e4b898", skinShade: "#c49274", hair: "#8a7060", hairLite: "#b09684", hairStyle: "bun",
    shirt: "#f0e2c8", shirtShade: "#d4c0a4", pants: "#7a5348", pantsShade: "#5a3a34",
    accent: "#7a3e62", accentShade: "#562844", extra: "shawl", hat: "#d8b45a", hatBand: "#8a3a48",
    flower: "#e8e0c0", dress: true, legH: 7,
  }),
  finn: specOf({
    skin: "#f0c0a0", skinShade: "#d4a080", hair: "#e2c070", hairLite: "#f4dea0", hairStyle: "side",
    shirt: "#d7c4a4", shirtShade: "#b8a484", pants: "#4a4038", pantsShade: "#2e2822",
    cloak: "#3d5168", cloakShade: "#2a3a4c", extra: "cloak", scarf: "#a85038",
    pack: "#6b4a30", legH: 9, torsoH: 13,
  }),
  elowen: specOf({
    skin: "#d5e6f4", skinShade: "#b4c8dc", hair: "#f4f7ff", hairLite: "#d0dcf0", hairStyle: "veil",
    shirt: "#c5d4ec", shirtShade: "#a8bdd8", pants: "#b7c6e0", pantsShade: "#93a6c4",
    cloak: "#d5e2f6", cloakShade: "#b4c6e0", extra: "robe", ghost: true,
    outline: "#7f96b4", boot: "#c5d4e8", bootLite: "#e4eef8", bootShade: "#9eb0c8",
  }),
};

function layout(spec, bob) {
  const foot = 62 + bob;
  const bootTop = foot - 4;
  const pantTop = bootTop - spec.legH;
  const torsoBot = pantTop + 2;
  const torsoTop = torsoBot - spec.torsoH;
  const headBot = torsoTop + 2;
  const headTop = headBot - spec.headH;
  return { foot, bootTop, pantTop, torsoBot, torsoTop, headBot, headTop, cx: 24 };
}

function drawLeg(buf, x, L, shift, spec) {
  const lift = shift > 1 ? 2 : 0;
  const y = L.foot - lift;
  const bx = Math.round(x + shift);
  fillRect(buf, bx, y - 4, 5, 4, spec.boot);
  fillRect(buf, bx, y - 4, 5, 1, spec.bootLite);
  fillRect(buf, bx + 3, y - 3, 2, 3, spec.bootShade);
  if (spec.dress && !spec.ghost) return;
  const px = Math.round(x + shift * 0.4);
  fillRect(buf, px, L.bootTop - spec.legH - lift, 5, spec.legH, spec.pants);
  fillRect(buf, px + 3, L.bootTop - spec.legH - lift, 2, spec.legH, spec.pantsShade);
}

function drawArm(buf, x, y, dy, spec, raised) {
  const h = raised ? 8 : 9;
  const ay = y + (raised ? -7 : dy);
  fillRect(buf, x, ay, 4, h, spec.sleeve);
  fillRect(buf, x + 2, ay, 2, h - 2, spec.sleeveShade);
  fillRect(buf, x, ay + h - 3, 4, 3, spec.skin);
  fillRect(buf, x + 2, ay + h - 2, 2, 2, spec.skinShade);
}

function drawHair(buf, L, spec, back) {
  const x = L.cx - 6;
  const y = L.headTop;
  const hair = spec.hair;
  const lite = spec.hairLite;
  if (spec.hairStyle === "bun") {
    fillEllipse(buf, L.cx + 1, y - 4, 4, 3, hair);
    fillRect(buf, L.cx - 1, y - 5, 3, 2, lite);
    fillRect(buf, x + 1, y - 1, 10, 3, hair);
    fillRect(buf, x, y + 1, 2, 5, hair);
    fillRect(buf, x + 10, y + 1, 2, 4, spec.hairLite);
  } else if (spec.hairStyle === "long") {
    fillRect(buf, x, y - 2, 12, 5, hair);
    fillRect(buf, x + 2, y - 3, 8, 2, lite);
    fillRect(buf, x - 1, y + 2, 3, back ? 16 : 12, hair);
    fillRect(buf, x + 10, y + 2, 3, back ? 15 : 11, spec.hairLite);
    if (!back) fillRect(buf, x + 2, y + 1, 8, 2, hair);
  } else if (spec.hairStyle === "short") {
    fillRect(buf, x + 1, y - 2, 11, 4, hair);
    fillRect(buf, x + 2, y - 3, 6, 2, lite);
    fillRect(buf, x, y + 1, 2, 3, hair);
    fillRect(buf, x + 10, y + 1, 2, 2, spec.hairLite);
  } else if (spec.hairStyle === "messy") {
    fillRect(buf, x, y - 2, 12, 4, hair);
    fillRect(buf, x + 1, y - 4, 3, 2, lite);
    fillRect(buf, x + 7, y - 5, 3, 3, hair);
    fillRect(buf, x + 4, y - 3, 4, 2, lite);
    fillRect(buf, x - 1, y + 1, 2, 3, hair);
  } else if (spec.hairStyle === "side") {
    fillRect(buf, x + 1, y - 2, 11, 4, hair);
    fillRect(buf, x + 6, y - 3, 5, 2, lite);
    fillRect(buf, x + 10, y + 1, 3, 6, hair);
    fillRect(buf, x, y + 1, 2, 3, spec.hairLite);
  } else if (spec.hairStyle === "veil") {
    fillRect(buf, x - 1, y - 3, 14, 6, hair);
    fillRect(buf, x + 2, y - 4, 8, 2, lite);
    fillRect(buf, x - 2, y + 2, 3, 24, hair);
    fillRect(buf, x + 11, y + 2, 3, 22, lite);
    if (back) fillRect(buf, x + 1, y + 2, 10, 18, hair);
  }
}

function drawHat(buf, L, spec) {
  if (!spec.hat) return;
  if (spec.extra === "shawl" || spec.hairStyle === "bun" && spec.hat) {
    fillEllipse(buf, L.cx + 1, L.headTop + 1, 12, 3, spec.hat);
    fillRect(buf, L.cx - 4, L.headTop - 6, 9, 6, shade(spec.hat, -18));
    fillRect(buf, L.cx - 4, L.headTop - 2, 9, 2, spec.hatBand);
    fillRect(buf, L.cx - 2, L.headTop - 5, 4, 1, shade(spec.hat, 30));
    return;
  }
  fillEllipse(buf, L.cx + 2, L.headTop + 1, 8, 3, spec.hat);
  fillRect(buf, L.cx - 4, L.headTop - 6, 9, 6, spec.hat);
  fillRect(buf, L.cx - 4, L.headTop - 2, 9, 2, spec.hatBand || shade(spec.hat, 24));
  fillRect(buf, L.cx - 2, L.headTop - 5, 3, 1, shade(spec.hat, 28));
}

function drawFront(buf, spec, mode) {
  const swing = { walk0: 2, walk1: 0, walk2: -2, walk3: 0 }[mode] || 0;
  const bob = mode === "walk1" || mode === "walk3" ? -1 : 0;
  const L = layout(spec, bob);
  const cx = L.cx + 1;
  const torsoW = 14 + spec.wide;
  const torsoX = cx - Math.floor(torsoW / 2);

  if (spec.cloak) {
    const sway = swing;
    for (let i = 0; i < L.foot - L.torsoTop - 2; i++) {
      const t = i / (L.foot - L.torsoTop);
      const half = 6 + Math.round(t * 5 + (i % 5 === 0 ? sway * 0.3 : 0));
      const y = L.torsoTop + i;
      fillRect(buf, cx - half, y, half * 2, 1, i % 2 ? spec.cloakShade : spec.cloak);
    }
  }

  if (!(spec.dress || spec.ghost)) {
    drawLeg(buf, cx - 6, L, -swing, spec);
    drawLeg(buf, cx + 1, L, swing, spec);
  } else {
    const skirtTop = L.torsoTop + 4;
    for (let y = skirtTop; y < L.foot - 3; y++) {
      const t = (y - skirtTop) / (L.foot - skirtTop);
      const half = 6 + Math.round(t * 4);
      const color = y % 2 ? spec.accentShade || spec.pantsShade : spec.accent || spec.pants;
      fillRect(buf, cx - half, y, half * 2, 1, color);
    }
    drawLeg(buf, cx - 5, L, -swing, spec);
    drawLeg(buf, cx + 1, L, swing, spec);
    if (spec.ghost) {
      fillRect(buf, cx - 8, L.torsoTop + 2, 16, L.foot - L.torsoTop - 4, spec.cloak);
    }
  }

  fillRect(buf, torsoX, L.torsoTop, torsoW, spec.torsoH, spec.shirt);
  fillRect(buf, torsoX + torsoW - 4, L.torsoTop, 4, spec.torsoH, spec.shirtShade);
  fillRect(buf, cx - 1, L.torsoTop, 2, 3, shade(spec.shirt, 18));

  if (spec.extra === "apron" && spec.accent) {
    fillRect(buf, cx - 5, L.torsoTop + 2, 10, spec.torsoH + 4, spec.accent);
    fillRect(buf, cx + 2, L.torsoTop + 2, 3, spec.torsoH + 4, spec.accentShade);
    fillRect(buf, cx - 4, L.torsoTop + spec.torsoH - 1, 5, 4, shade(spec.accent, -12));
    fillRect(buf, cx - 3, L.torsoTop + spec.torsoH, 3, 2, shade(spec.accent, 20));
  } else if (spec.extra === "vest" && spec.accent) {
    fillRect(buf, cx - 4, L.torsoTop + 2, 9, spec.torsoH - 2, spec.accent);
    fillRect(buf, cx + 2, L.torsoTop + 2, 3, spec.torsoH - 2, spec.accentShade);
    fillRect(buf, cx - 1, L.torsoTop + 3, 1, spec.torsoH - 4, spec.shirt);
  } else if (spec.extra === "shawl" && spec.accent) {
    fillRect(buf, cx - 7, L.torsoTop + 1, 14, 4, spec.accent);
    fillRect(buf, cx + 3, L.torsoTop + 1, 4, 4, spec.accentShade);
    fillRect(buf, cx - 2, L.torsoTop + 4, 4, spec.torsoH, spec.accent);
  }

  const armY = L.torsoTop + 1;
  const armDy = mode === "act" ? 0 : Math.round(swing * 0.8);
  drawArm(buf, torsoX - 4, armY, -armDy, spec, mode === "act");
  drawArm(buf, torsoX + torsoW, armY, armDy, spec, false);

  if (spec.scarf) {
    fillRect(buf, cx - 3, L.headBot - 1, 8, 3, spec.scarf);
    fillRect(buf, cx + 4 + swing, L.headBot + 1, 3, 7, shade(spec.scarf, -20));
  }

  fillRect(buf, cx - 2, L.headBot - 2, 4, 3, spec.skinShade);
  fillRect(buf, cx - 6, L.headTop, 12, spec.headH, spec.skin);
  buf.set(cx - 6, L.headTop, [0, 0, 0, 0]);
  buf.set(cx + 5, L.headTop, [0, 0, 0, 0]);
  buf.set(cx - 6, L.headTop + 1, [0, 0, 0, 0]);
  buf.set(cx + 5, L.headTop + 1, [0, 0, 0, 0]);
  fillRect(buf, cx + 2, L.headTop + 2, 3, spec.headH - 3, spec.skinShade);
  fillRect(buf, cx - 5, L.torsoTop + spec.torsoH - 2, 10, 2, shade(spec.shirt, -28));

  if (spec.beard) {
    fillRect(buf, cx - 4, L.headTop + spec.headH - 3, 8, 3, spec.beard);
    fillRect(buf, cx - 2, L.headTop + spec.headH, 4, 2, shade(spec.beard, -16));
  }

  drawHair(buf, { ...L, cx }, spec, false);
  drawHat(buf, { ...L, cx }, spec);

  if (spec.pack) {
    fillRect(buf, cx + 5, L.torsoTop + 2, 2, spec.torsoH - 2, spec.pack);
  }
  if (spec.flower && spec.hairStyle === "long") {
    fillRect(buf, cx + 4, L.headTop - 1, 2, 2, spec.flower);
    buf.set(cx + 5, L.headTop - 2, shade(spec.flower, 30));
  }
}

function drawBack(buf, spec, mode) {
  const swing = { walk0: 2, walk1: 0, walk2: -2, walk3: 0 }[mode] || 0;
  const bob = mode === "walk1" || mode === "walk3" ? -1 : 0;
  const L = layout(spec, bob);
  const cx = L.cx;
  const torsoW = 14 + spec.wide;
  const torsoX = cx - Math.floor(torsoW / 2);

  if (spec.cloak) {
    for (let i = 0; i < L.foot - L.torsoTop - 1; i++) {
      const t = i / (L.foot - L.torsoTop);
      const half = 7 + Math.round(t * 5);
      fillRect(buf, cx - half, L.torsoTop + i, half * 2, 1, i % 2 ? spec.cloakShade : spec.cloak);
    }
  }
  if (spec.dress || spec.ghost) {
    for (let y = L.torsoTop + 3; y < L.foot - 2; y++) {
      const half = 6 + Math.round(((y - L.torsoTop) / 16) * 4);
      fillRect(buf, cx - half, y, half * 2, 1, spec.accent || spec.cloak || spec.pants);
    }
  }
  drawLeg(buf, cx - 6, L, -swing, spec);
  drawLeg(buf, cx + 1, L, swing, spec);
  fillRect(buf, torsoX, L.torsoTop, torsoW, spec.torsoH, spec.shirtShade);
  fillRect(buf, torsoX, L.torsoTop, 3, spec.torsoH, spec.shirt);
  if (spec.extra === "apron") {
    fillRect(buf, cx - 5, L.torsoTop + 1, 3, 3, spec.accent);
    fillRect(buf, cx + 2, L.torsoTop + 1, 3, 3, spec.accent);
    fillRect(buf, cx - 1, L.torsoTop + 3, 2, spec.torsoH, spec.accentShade);
  }
  if (spec.pack) {
    fillRect(buf, cx - 6, L.torsoTop + 1, 12, 10, spec.pack);
    fillRect(buf, cx - 5, L.torsoTop + 2, 10, 3, shade(spec.pack, 24));
    fillRect(buf, cx - 2, L.torsoTop + 6, 4, 3, shade(spec.pack, -20));
  }
  drawArm(buf, torsoX - 4, L.torsoTop + 1, Math.round(swing * 0.5), spec, false);
  drawArm(buf, torsoX + torsoW, L.torsoTop + 1, Math.round(-swing * 0.5), spec, mode === "act");
  fillRect(buf, cx - 6, L.headTop, 12, spec.headH, spec.hair);
  drawHair(buf, L, spec, true);
  drawHat(buf, L, spec);
  if (spec.scarf) fillRect(buf, cx - 2, L.headBot - 1, 6, 6, spec.scarf);
}

function drawFace(buf, spec, mode) {
  if (mode === "blink") return;
  const bob = mode === "walk1" || mode === "walk3" ? -1 : 0;
  const L = layout(spec, bob);
  const cx = L.cx + 1;
  const y = L.headTop;
  const pupil = hex("#1a120e");
  const white = hex("#fff8ee");
  if (mode === "blink") return;
  fillRect(buf, cx - 4, y + 4, 2, 2, pupil);
  fillRect(buf, cx + 2, y + 4, 2, 2, pupil);
  buf.set(cx - 4, y + 4, white);
  buf.set(cx + 2, y + 4, white);
  buf.set(cx - 4, y + 3, shade(spec.hair, 10));
  buf.set(cx - 3, y + 3, shade(spec.hair, 10));
  buf.set(cx + 2, y + 3, shade(spec.hair, 10));
  buf.set(cx + 3, y + 3, shade(spec.hair, 10));
  const mouth = mode === "act" ? hex("#a85048") : shade(spec.skinShade, -20);
  buf.set(cx - 1, y + 8, mouth);
  buf.set(cx, y + 8, mouth);
  if (mode === "act") buf.set(cx + 1, y + 8, mouth);
  buf.set(cx - 1, y + 6, spec.skinShade);
  if (!spec.ghost) {
    buf.set(cx - 4, y + 7, rgbaSoft("#e09090"));
    buf.set(cx + 3, y + 7, rgbaSoft("#e09090"));
  }
}

function rgbaSoft(h) {
  return [...hex(h), 180];
}

function drawCharacter(buf, spec, facing, mode) {
  if (facing === "front") drawFront(buf, spec, mode);
  else drawBack(buf, spec, mode);
  outline(buf, spec.outline);
  if (facing === "front") {
    const blink = mode === "blink";
    if (blink) {
      const bob = 0;
      const L = layout(spec, bob);
      const cx = L.cx + 1;
      fillRect(buf, cx - 4, L.headTop + 5, 3, 1, shade(spec.skinShade, -30));
      fillRect(buf, cx + 2, L.headTop + 5, 3, 1, shade(spec.skinShade, -30));
    } else drawFace(buf, spec, mode);
  }
}

export function makeCharacterSheet(kind) {
  const spec = CAST[kind];
  const sheet = createBuffer(FRAME_W * FRAME_COLS, FRAME_H * 2);
  for (const [row, facing] of ["front", "back"].entries()) {
    MODES.forEach((mode, col) => {
      const frame = createBuffer(FRAME_W, FRAME_H);
      drawCharacter(frame, spec, facing, mode);
      blit(sheet, frame, col * FRAME_W, row * FRAME_H);
    });
  }
  return sheet.toCanvas();
}

export function makeShadow() {
  const buf = createBuffer(28, 12);
  fillEllipse(buf, 14, 6, 11, 4, [20, 14, 10, 90]);
  return buf.toCanvas();
}

export function makeMark(kind) {
  const buf = createBuffer(10, 12);
  if (kind === "fear") {
    fillRect(buf, 4, 0, 2, 7, hex("#d7e6ff"));
    fillRect(buf, 4, 9, 2, 2, hex("#d7e6ff"));
    outline(buf, hex("#243044"));
  } else if (kind === "cared") {
    fillRect(buf, 2, 3, 2, 2, hex("#e07070"));
    fillRect(buf, 6, 3, 2, 2, hex("#e07070"));
    fillRect(buf, 1, 5, 8, 2, hex("#e07070"));
    fillRect(buf, 3, 7, 4, 2, hex("#c05050"));
    fillRect(buf, 4, 9, 2, 1, hex("#c05050"));
  } else {
    fillEllipse(buf, 5, 6, 3, 3, hex("#e6b15a"));
  }
  return buf.toCanvas();
}
