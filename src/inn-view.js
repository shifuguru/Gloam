import * as Phaser from "../vendor/phaser.esm.min.js";
import {
  ROOM_SIZE, STATIONS, createInn, setDestination, movePlayer, updateInn,
  careForGuest, doChore, tendLamp, advanceInn, distance, innGuide,
} from "./inn-sim.js";
import { CAMERA_ZOOM, FLOOR_Z, VIEW_H, VIEW_W, project, unproject } from "./render/iso.js";
import { CAST, FRAME_H, FRAME_W, makeCharacterSheet, makeMark, makeShadow } from "./render/characters.js";
import {
  makeBar, makeBarrel, makeBasket, makeChair, makeCrate, makeFireSheet, makeGlow,
  makeHearth, makeMarker, makeOilStores, makePantry, makePlant, makePot, makeSack, makeSettle,
  makeShutter, makeStool, makeTable, makeVignette, makeCatSheet,
} from "./render/props.js";
import { CAT_AT, FURNITURE, GLOWS, LIGHTHOUSE, SHUTTER_AT, bakeWorld } from "./render/world.js";

const state = createInn();
const status = document.querySelector("#inn-status");
const journal = document.querySelector("#inn-journal");
const objectiveEl = document.querySelector("#inn-objective");
const hereEl = document.querySelector("#inn-here");
const taskList = document.querySelector("#inn-tasks");
const advance = document.querySelector("#inn-advance");
const care = document.querySelector("#inn-care");
const lamp = document.querySelector("#inn-lamp");
const start = document.querySelector("#inn-start");
let started = false;
let taskSignature = "";

function renderStatus() {
  const guide = innGuide(state);
  const remaining = state.chores.filter((chore) => !chore.done).length;
  const phase = state.phase === "night" ? `Night · fog ${state.turn + 1}/3`
    : state.phase === "morning" ? "Morning" : "Daytime";
  const summary = `${phase} · Day ${state.day} · Supplies ${state.supplies} · Oil ${state.oil} · Lamp ${state.light}/3`;
  if (status.textContent !== summary) status.textContent = summary;
  if (journal.textContent !== state.message) journal.textContent = state.message;
  objectiveEl.textContent = started ? guide.objective : "Start the inn. The list below the room is what needs you.";
  hereEl.textContent = started ? guide.here : "You begin on the front of the common-room floor. The gold ring is you.";
  advance.textContent = state.phase === "day" ? "Welcome the night"
    : state.phase === "night" ? "Face the fog" : "Begin a new day";
  care.textContent = started ? guide.action : "Care for guest";
  advance.disabled = !started;
  care.disabled = !started || (state.phase === "morning" && remaining === 0);
  lamp.disabled = !started || state.phase === "morning";
  const signature = `${started}|${guide.tasks.map((task) => `${task.id}:${task.done}:${task.urgent}:${task.label}:${task.detail}`).join("|")}`;
  if (signature === taskSignature) return;
  taskSignature = signature;
  taskList.replaceChildren(...guide.tasks.map((task) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = task.done ? "done" : task.urgent ? "urgent" : "";
    button.disabled = !started;
    const mark = document.createElement("span");
    mark.className = "task-mark";
    mark.textContent = task.done ? "✓" : task.urgent ? "!" : "○";
    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = task.label;
    const detail = document.createElement("small");
    detail.textContent = task.detail;
    copy.append(title, detail);
    button.append(mark, copy);
    button.addEventListener("click", () => setDestination(state, task.x, task.y));
    item.append(button);
    return item;
  }));
}

start.addEventListener("click", () => {
  started = true;
  start.hidden = true;
  taskSignature = "";
  renderStatus();
});
for (const [button, action] of [[advance, advanceInn], [care, () => state.phase === "morning" ? doChore(state) : careForGuest(state)], [lamp, tendLamp]]) {
  button.addEventListener("click", () => { action(state); renderStatus(); });
}
renderStatus();

const LABEL = {
  fontFamily: "Georgia, Palatino, serif",
  fontSize: "13px",
  color: "#f6edd8",
  stroke: "#1a120c",
  strokeThickness: 4,
};

function addSheet(scene, key, canvas, frameWidth, frameHeight) {
  const tex = scene.textures.addCanvas(key, canvas);
  const cols = Math.round(canvas.width / frameWidth);
  const rows = Math.round(canvas.height / frameHeight);
  let index = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      tex.add(index, 0, col * frameWidth, row * frameHeight, frameWidth, frameHeight);
      index++;
    }
  }
  return tex;
}

function addImage(scene, key, canvas) {
  return scene.textures.addCanvas(key, canvas);
}

class InnScene extends Phaser.Scene {
  create() {
    addImage(this, "world", bakeWorld());
    this.add.image(0, 0, "world").setOrigin(0, 0).setDepth(0);

    const singles = {
      table: makeTable(), stool: makeStool(), chair: makeChair(), bar: makeBar(), hearth: makeHearth(),
      "pantry-full": makePantry(true), "pantry-low": makePantry(false),
      "oil-full": makeOilStores(true), "oil-low": makeOilStores(false),
      barrel: makeBarrel(), crate: makeCrate(), sack: makeSack(),
      "shutter-broken": makeShutter(true), "shutter-fixed": makeShutter(false),
      settle: makeSettle(), pot: makePot(), plant: makePlant(), basket: makeBasket(),
      glow: makeGlow(), marker: makeMarker(), shadow: makeShadow(),
      vignette: makeVignette(VIEW_W, VIEW_H),
    };
    for (const [key, canvas] of Object.entries(singles)) addImage(this, key, canvas);
    addSheet(this, "fire-0", makeFireSheet(0), 16, 28);
    addSheet(this, "fire-1", makeFireSheet(1), 16, 28);
    addSheet(this, "fire-2", makeFireSheet(2), 16, 28);
    addSheet(this, "cat", makeCatSheet(), 16, 16);
    addImage(this, "mark-fear", makeMark("fear"));
    addImage(this, "mark-cared", makeMark("cared"));
    addImage(this, "mark-need", makeMark("need"));

    for (const kind of Object.keys(CAST)) {
      addSheet(this, kind, makeCharacterSheet(kind), FRAME_W, FRAME_H);
      for (const [facing, startFrame] of [["front", 0], ["back", 7]]) {
        this.anims.create({
          key: `${kind}-walk-${facing}`,
          frames: this.anims.generateFrameNumbers(kind, { start: startFrame, end: startFrame + 3 }),
          frameRate: 8,
          repeat: -1,
        });
        this.anims.create({
          key: `${kind}-idle-${facing}`,
          frames: this.anims.generateFrameNumbers(kind, { frames: [startFrame + 4, startFrame + 4, startFrame + 4, startFrame + 5] }),
          frameRate: 3,
          repeat: -1,
        });
        this.anims.create({
          key: `${kind}-act-${facing}`,
          frames: this.anims.generateFrameNumbers(kind, { frames: [startFrame + 6, startFrame + 6, startFrame + 4] }),
          frameRate: 6,
          repeat: 0,
        });
      }
    }
    for (const size of [0, 1, 2]) {
      this.anims.create({
        key: `fire-${size}-burn`,
        frames: this.anims.generateFrameNumbers(`fire-${size}`, { start: 0, end: 3 }),
        frameRate: 8,
        repeat: -1,
      });
    }
    this.anims.create({
      key: "cat-idle",
      frames: this.anims.generateFrameNumbers("cat", { frames: [0, 1] }),
      frameRate: 2,
      repeat: -1,
    });

    this.props = FURNITURE.map((item) => {
      const key = item.kind === "pantry" ? "pantry-full" : item.kind === "oil" ? "oil-full" : item.kind;
      const sprite = this.add.image(0, 0, key).setOrigin(0.5, 1);
      return { ...item, sprite };
    });
    this.shutter = this.add.image(0, 0, "shutter-broken").setOrigin(0.5, 0.8).setDepth(2);
    const fireAt = project(0.62, 5.05, 22);
    this.fire = this.add.sprite(fireAt.x, fireAt.y, "fire-2", 0).setOrigin(0.5, 1).setDepth(fireAt.y + 4);
    this.fire.play("fire-2-burn");
    const catAt = project(CAT_AT.x, CAT_AT.y, FLOOR_Z);
    this.cat = this.add.sprite(catAt.x, catAt.y, "cat", 0).setOrigin(0.5, 1).setDepth(catAt.y);
    this.cat.play("cat-idle");

    this.glows = GLOWS.map((glow) => {
      const p = project(glow.x, glow.y, glow.z);
      const sprite = this.add.image(p.x, p.y, "glow").setBlendMode(Phaser.BlendModes.ADD).setDepth(5200).setScale(glow.scale).setAlpha(0.55);
      return { ...glow, sprite };
    });
    this.phaseTint = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0xfff0d0, 0.05)
      .setDepth(4500).setBlendMode(Phaser.BlendModes.ADD);
    this.beam = this.add.graphics().setDepth(6400).setBlendMode(Phaser.BlendModes.ADD);
    this.vignette = this.add.image(0, 0, "vignette").setOrigin(0, 0).setDepth(7200).setAlpha(0.8);
    this.marker = this.add.image(0, 0, "marker").setDepth(3).setVisible(false);
    this.youRing = this.add.ellipse(0, 0, 34, 14, 0xf0d48a, 0.34).setStrokeStyle(3, 0xf0d48a);

    const people = [
      { actor: state.player, kind: "keeper", name: "You", facing: "front", flip: false },
      ...state.bots.map((bot) => ({ actor: bot, kind: bot.name.toLowerCase(), name: bot.name, facing: "front", flip: false })),
      ...state.guests.map((guest) => ({
        actor: guest,
        kind: guest.name.toLowerCase(),
        name: guest.name,
        guest,
        facing: "front",
        flip: guest.name === "Finn",
      })),
    ];
    this.characters = people.map((person) => {
      const sprite = this.add.sprite(0, 0, person.kind, 0).setOrigin(0.5, 1);
      const shadow = this.add.image(0, 0, "shadow").setOrigin(0.5, 0.5);
      const label = this.add.text(0, 0, person.name, LABEL).setOrigin(0.5, 1).setDepth(8000);
      const mark = this.add.image(0, 0, "mark-need").setDepth(8000).setVisible(false);
      sprite.setScale(person.kind === "pip" ? 1.15 : 1.28);
      if (person.kind === "elowen") sprite.setAlpha(0.8);
      sprite._facing = person.facing;
      sprite._flip = person.flip;
      return { ...person, sprite, shadow, label, mark };
    });
    this.choreLabels = STATIONS.map(() => this.add.text(0, 0, "", { ...LABEL, fontSize: "12px", color: "#ffe0a0" }).setOrigin(0.5, 1).setDepth(8000));
    this.lastMessage = state.message;
    this.playerEmote = 0;
    this.botEmote = [0, 0, 0];
    this.prevCared = state.guests.map((guest) => guest.cared);

    const canvas = this.game.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Isometric inn. The gold ring is you. Tap a floor tile or a task to walk.");
    this.keys = new Set();
    canvas.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) {
        event.preventDefault();
        this.keys.add(key);
      }
    });
    canvas.addEventListener("keyup", (event) => this.keys.delete(event.key.toLowerCase()));
    canvas.addEventListener("blur", () => this.keys.clear());
    this.input.on("pointerdown", (pointer) => {
      canvas.focus({ preventScroll: true });
      const point = unproject(pointer.worldX, pointer.worldY, FLOOR_Z);
      if (started && point.x >= -0.5 && point.x <= ROOM_SIZE - 0.5 && point.y >= -0.5 && point.y <= ROOM_SIZE - 0.5) {
        setDestination(state, point.x, point.y);
      }
    });

    const cam = this.cameras.main;
    cam.setZoom(CAMERA_ZOOM);
    cam.roundPixels = true;
    const spawn = project(state.player.x, state.player.y, FLOOR_Z);
    cam.centerOn(spawn.x, spawn.y - 40);
    this.frameCamera(1);
  }

  frameCamera(delta) {
    const cam = this.cameras.main;
    const focus = project(state.player.x, state.player.y, FLOOR_Z);
    const targetX = focus.x - cam.width / 2;
    const targetY = focus.y - 40 - cam.height / 2;
    const glide = 1 - Math.exp(-delta / 140);
    cam.scrollX = Phaser.Math.Linear(cam.scrollX, targetX, glide);
    cam.scrollY = Phaser.Math.Linear(cam.scrollY, targetY, glide);
    const midX = cam.scrollX + cam.width / 2;
    const midY = cam.scrollY + cam.height / 2;
    const viewW = cam.width / cam.zoom;
    const viewH = cam.height / cam.zoom;
    this.phaseTint.setPosition(midX, midY).setScale(viewW / VIEW_W, viewH / VIEW_H);
    this.vignette.setPosition(midX - viewW / 2, midY - viewH / 2).setScale(viewW / VIEW_W, viewH / VIEW_H);
  }

  place(sprite, x, y, z = FLOOR_Z) {
    const p = project(x, y, z);
    sprite.setPosition(p.x, p.y).setDepth(p.y);
    return p;
  }

  update(_time, delta) {
    const seconds = Math.min(delta / 1000, 0.1);
    const horizontal = Number(this.keys.has("arrowright") || this.keys.has("d")) - Number(this.keys.has("arrowleft") || this.keys.has("a"));
    const vertical = Number(this.keys.has("arrowdown") || this.keys.has("s")) - Number(this.keys.has("arrowup") || this.keys.has("w"));
    if (started) {
      if (horizontal || vertical) movePlayer(state, horizontal + vertical, vertical - horizontal, seconds);
      updateInn(state, seconds);
    }
    if (state.message !== this.lastMessage) {
      if (/^You /.test(state.message)) this.playerEmote = this.time.now + 780;
      this.lastMessage = state.message;
    }
    state.guests.forEach((guest, index) => {
      if (guest.cared && !this.prevCared[index] && distance(state.bots[index], guest) <= 1.3) {
        this.botEmote[index] = this.time.now + 780;
      }
      this.prevCared[index] = guest.cared;
    });

    const now = this.time.now;
    for (const person of this.characters) {
      const { actor, sprite, shadow, label, mark, guest, kind } = person;
      const prev = sprite._prev || { x: actor.x, y: actor.y };
      const dx = actor.x - prev.x;
      const dy = actor.y - prev.y;
      sprite._prev = { x: actor.x, y: actor.y };
      if (Math.hypot(dx, dy) > 0.004) {
        if (Math.abs(dx) >= Math.abs(dy)) {
          sprite._facing = dx >= 0 ? "front" : "back";
          sprite._flip = false;
        } else {
          sprite._facing = dy >= 0 ? "front" : "back";
          sprite._flip = true;
        }
      }
      const moving = Math.hypot(dx, dy) > 0.004;
      const emote = kind === "keeper" ? this.playerEmote : kind === "fern" ? this.botEmote[0] : kind === "moss" ? this.botEmote[1] : kind === "pip" ? this.botEmote[2] : 0;
      const action = emote > now ? "act" : moving ? "walk" : "idle";
      const anim = `${kind}-${action}-${sprite._facing}`;
      if (sprite.anims.currentAnim?.key !== anim) sprite.play(anim, true);
      sprite.setFlipX(sprite._flip);
      const bob = kind === "elowen" ? -3 + Math.sin(now / 420) * 1.6 : moving ? 0 : Math.sin(now / 320 + actor.x) * 0.7;
      const p = project(actor.x, actor.y, FLOOR_Z);
      if (kind === "keeper") this.youRing.setPosition(p.x, p.y + 2).setDepth(p.y - 1);
      sprite.setPosition(p.x, p.y + bob).setDepth(p.y);
      shadow.setPosition(p.x, p.y + 2).setDepth(p.y - 2).setAlpha(kind === "elowen" ? 0.2 : 0.85);
      label.setPosition(p.x, p.y - 62);
      if (guest) {
        const feared = guest.fear > 0;
        mark.setVisible(feared || guest.cared || state.phase === "day");
        mark.setTexture(feared ? "mark-fear" : guest.cared ? "mark-cared" : "mark-need");
        mark.setPosition(p.x + 16, p.y - 66 + (feared ? Math.sin(now / 120) * 1.5 : 0));
      }
    }

    const pantryDone = !state.chores.some((chore) => chore.id === "pantry" && !chore.done);
    const oilDone = !state.chores.some((chore) => chore.id === "oil" && !chore.done);
    const shutterDone = !state.chores.some((chore) => chore.id === "shutter" && !chore.done);
    for (const prop of this.props) {
      const key = prop.kind === "pantry" ? (pantryDone ? "pantry-full" : "pantry-low")
        : prop.kind === "oil" ? (oilDone ? "oil-full" : "oil-low") : prop.kind;
      if (prop.sprite.texture.key !== key) prop.sprite.setTexture(key);
      this.place(prop.sprite, prop.x, prop.y);
    }
    const shutterPos = project(SHUTTER_AT.x, SHUTTER_AT.y, SHUTTER_AT.z);
    this.shutter.setTexture(shutterDone ? "shutter-fixed" : "shutter-broken").setPosition(shutterPos.x, shutterPos.y).setDepth(8);
    const fireKey = state.light <= 0 ? "fire-0" : state.light === 1 ? "fire-1" : "fire-2";
    if (this.fire.texture.key !== fireKey) this.fire.play(`${fireKey}-burn`);
    const hearth = this.props.find((prop) => prop.kind === "hearth");
    const flame = project(0.55, 5.22, 18);
    this.fire.setPosition(flame.x, flame.y).setDepth((hearth?.sprite.depth ?? flame.y) + 6);

    if (state.player.target) {
      const m = project(state.player.target.x, state.player.target.y, FLOOR_Z);
      this.marker.setPosition(m.x, m.y).setVisible(true).setAlpha(0.45 + Math.sin(now / 160) * 0.35);
    } else this.marker.setVisible(false);

    STATIONS.forEach((station, index) => {
      const chore = state.chores.find((item) => item.id === station.id);
      const label = this.choreLabels[index];
      const p = project(station.x, station.y, FLOOR_Z);
      label.setPosition(p.x, p.y - 30);
      label.setText(chore ? `${chore.done ? "✓" : "○"} ${station.name}` : "");
    });

    const night = state.phase === "night";
    const morning = state.phase === "morning";
    this.phaseTint.setFillStyle(night ? 0x071018 : 0xffe6bf, night ? 0.38 : morning ? 0.1 : 0.06);
    this.phaseTint.setBlendMode(night ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD);
    const hearthScale = [0.28, 0.42, 0.62, 0.78][state.light] ?? 0.5;
    for (const glow of this.glows) {
      const bright = glow.id === "hearth" ? hearthScale : night ? glow.scale * 1.15 : glow.scale * 0.75;
      glow.sprite.setScale(bright).setAlpha(glow.id === "hearth" ? 0.22 + state.light * 0.1 : night ? 0.42 : 0.24);
    }
    this.drawBeam(now, night ? 0.34 : 0.07);
    this.frameCamera(delta);
    renderStatus();
  }

  drawBeam(now, alpha) {
    this.beam.clear();
    const angle = -2.2 + Math.sin(now / 2200) * 0.7;
    const spread = 0.16;
    const len = 240;
    this.beam.fillStyle(0xffe3a8, alpha);
    this.beam.beginPath();
    this.beam.moveTo(LIGHTHOUSE.x, LIGHTHOUSE.y);
    this.beam.lineTo(LIGHTHOUSE.x + Math.cos(angle - spread) * len, LIGHTHOUSE.y + Math.sin(angle - spread) * len * 0.55);
    this.beam.lineTo(LIGHTHOUSE.x + Math.cos(angle + spread) * len, LIGHTHOUSE.y + Math.sin(angle + spread) * len * 0.55);
    this.beam.closePath();
    this.beam.fillPath();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "inn-canvas",
  width: VIEW_W,
  height: VIEW_H,
  backgroundColor: "#101820",
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  banner: false,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: InnScene,
});
