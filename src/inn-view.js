import * as Phaser from "../vendor/phaser.esm.min.js";
import {
  AREA, AREA_BOUNDS, STATIONS, createInn, setDestination, movePlayer, updateInn,
  careForGuest, doChore, tendLamp, advanceInn, buildUpgrade, distance, innGuide,
} from "./inn-sim.js";
import { FLOOR_Z, VIEW_H, VIEW_W, WORLD_H, WORLD_W, project, unproject } from "./render/iso.js";
import { CAST, FRAME_H, FRAME_W, makeCharacterSheet, makeMark, makeShadow } from "./render/characters.js";
import {
  makeBar, makeBarrel, makeBasket, makeBed, makeChair, makeCrate, makeDesk, makeFireSheet,
  makeGlow, makeHearth, makeMarker, makeOilStores, makePantry, makePlant, makePot, makeSack,
  makeSettle, makeShutter, makeStool, makeTable, makeWardrobe, makeCatSheet,
  makeHauntSheet,
} from "./render/props.js";
import {
  CAT_AT, LIGHTHOUSE, LOWER_GLOWS, LOWER_PROPS, SHUTTER_AT, UPPER_GLOWS, UPPER_PROPS,
  bakeFrontWalls, bakeUpper, bakeWorld,
} from "./render/world.js";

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
const sceneTint = document.querySelector("#scene-tint");
const menu = document.querySelector("#game-menu");
const menuOpen = document.querySelector("#menu-open");
const menuClose = document.querySelector("#menu-close");
let started = false;
let taskSignature = "";

function renderStatus() {
  const guide = innGuide(state);
  const remaining = state.chores.filter((chore) => !chore.done).length;
  const dawnIn = Math.max(0, Math.ceil((state.night?.duration ?? 0) - (state.night?.time ?? 0)));
  const phase = state.phase === "night" ? `Night · ${dawnIn}s to dawn`
    : state.phase === "dusk" ? "Dusk"
      : state.phase === "morning" ? "Morning" : "Daytime";
  const hauntCount = state.phase === "night" ? ` · ${state.haunts.length} ${state.haunts.length === 1 ? "haunt" : "haunts"}` : "";
  const summary = `${phase} · Day ${state.day} · Supplies ${state.supplies} · Oil ${state.oil} · Fire ${state.light}/3${hauntCount}`;
  if (status.textContent !== summary) status.textContent = summary;
  if (journal.textContent !== state.message) journal.textContent = state.message;
  objectiveEl.textContent = started ? guide.objective : "Start the inn. The list below the room is what needs you.";
  hereEl.textContent = started ? guide.here : "You begin in the common room. The gold ring is you.";
  advance.textContent = state.phase === "day" ? "Welcome the dusk"
    : state.phase === "dusk" ? "Night falls"
      : state.phase === "night" ? "Hold until dawn" : "Begin a new day";
  care.textContent = started ? guide.action : "Care for guest";
  advance.disabled = !started || state.phase === "night" || (state.phase === "morning" && remaining === 0);
  care.disabled = !started || (state.phase === "morning" && remaining === 0);
  lamp.disabled = !started;
  const signature = `${started}|${guide.tasks.map((task) => `${task.id}:${task.done}:${task.urgent}:${task.label}:${task.detail}:${task.action ?? ""}`).join("|")}`;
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
    button.addEventListener("click", () => {
      if (!started) return;
      if (task.action) buildUpgrade(state, task.action);
      else setDestination(state, task.x, task.y, task.area);
      renderStatus();
    });
    item.append(button);
    return item;
  }));
}

start.addEventListener("click", () => {
  started = true;
  start.hidden = true;
  taskSignature = "";
  renderStatus();
  document.querySelector("#inn-canvas canvas")?.focus({ preventScroll: true });
});
if (menuOpen && menu) menuOpen.addEventListener("click", () => { menu.hidden = false; });
if (menuClose && menu) menuClose.addEventListener("click", () => { menu.hidden = true; });
if (new URLSearchParams(location.search).has("play")) {
  started = true;
  start.hidden = true;
}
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

function inBounds(point, bounds) {
  return point.x >= bounds.x0 - 0.2 && point.x <= bounds.x1 + 0.2
    && point.y >= bounds.y0 - 0.2 && point.y <= bounds.y1 + 0.2;
}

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
    addImage(this, "world-upper", bakeUpper());
    const lowerWalls = bakeFrontWalls("lower");
    const upperWalls = bakeFrontWalls("upper");
    addImage(this, "walls-lower-south", lowerWalls.south);
    addImage(this, "walls-lower-east", lowerWalls.east);
    addImage(this, "walls-upper-south", upperWalls.south);
    addImage(this, "walls-upper-east", upperWalls.east);

    this.worldLower = this.add.image(0, 0, "world").setOrigin(0, 0).setDepth(0);
    this.worldUpper = this.add.image(0, 0, "world-upper").setOrigin(0, 0).setDepth(0).setVisible(false);
    this.wallSouth = this.add.image(0, 0, "walls-lower-south").setOrigin(0, 0).setDepth(4400);
    this.wallEast = this.add.image(0, 0, "walls-lower-east").setOrigin(0, 0).setDepth(4400);
    this.wallSouth.setAlpha(0.5);
    this.wallEast.setAlpha(0.5);
    this.wallAlpha = 0.5;
    this.floorKey = "lower";

    const singles = {
      table: makeTable(), stool: makeStool(), chair: makeChair(), bar: makeBar(), hearth: makeHearth(),
      desk: makeDesk(), wardrobe: makeWardrobe(),
      "bed-rose": makeBed("#8d3e48"), "bed-blue": makeBed("#3f5f8a"), "bed-teal": makeBed("#3f7d72"),
      "pantry-full": makePantry(true), "pantry-low": makePantry(false),
      "oil-full": makeOilStores(true), "oil-low": makeOilStores(false),
      barrel: makeBarrel(), crate: makeCrate(), sack: makeSack(),
      "shutter-broken": makeShutter(true), "shutter-fixed": makeShutter(false),
      settle: makeSettle(), pot: makePot(), plant: makePlant(), basket: makeBasket(),
      glow: makeGlow(), marker: makeMarker(), shadow: makeShadow(),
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
    addSheet(this, "haunt", makeHauntSheet(), 22, 30);
    this.anims.create({
      key: "haunt-drift",
      frames: this.anims.generateFrameNumbers("haunt", { start: 0, end: 1 }),
      frameRate: 2,
      repeat: -1,
    });
    this.hauntSprites = new Map();

    const makeProps = (list) => list.map((item) => {
      const key = item.kind === "pantry" ? "pantry-full" : item.kind === "oil" ? "oil-full" : item.kind;
      const sprite = this.add.image(0, 0, key).setOrigin(0.5, 1);
      return { ...item, sprite };
    });
    this.props = { lower: makeProps(LOWER_PROPS), upper: makeProps(UPPER_PROPS) };

    this.shutter = this.add.image(0, 0, "shutter-broken").setOrigin(0.5, 0.8).setDepth(8);
    const fireAt = project(0.62, 5.05, 22);
    this.fire = this.add.sprite(fireAt.x, fireAt.y, "fire-2", 0).setOrigin(0.5, 1).setDepth(fireAt.y + 4);
    this.fire.play("fire-2-burn");
    const catAt = project(CAT_AT.x, CAT_AT.y, FLOOR_Z);
    this.cat = this.add.sprite(catAt.x, catAt.y, "cat", 0).setOrigin(0.5, 1).setDepth(catAt.y);
    this.cat.play("cat-idle");

    const makeGlows = (list) => list.map((glow) => {
      const p = project(glow.x, glow.y, glow.z);
      const sprite = this.add.image(p.x, p.y, "glow").setBlendMode(Phaser.BlendModes.ADD).setDepth(5200).setScale(glow.scale).setAlpha(0.5);
      return { ...glow, sprite };
    });
    this.glows = { lower: makeGlows(LOWER_GLOWS), upper: makeGlows(UPPER_GLOWS) };

    this.beam = this.add.graphics().setDepth(6400).setBlendMode(Phaser.BlendModes.ADD);
    this.marker = this.add.image(0, 0, "marker").setDepth(480).setVisible(false);
    this.youRing = this.add.ellipse(0, 0, 42, 17, 0xf0d48a, 0.32).setStrokeStyle(3, 0xf0d48a);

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
      const shadow = this.add.image(0, 0, "shadow").setOrigin(0.5, 0.5).setScale(1.6);
      const label = this.add.text(0, 0, person.name, LABEL).setOrigin(0.5, 1).setDepth(8000);
      const mark = this.add.image(0, 0, "mark-need").setDepth(8000).setVisible(false);
      sprite.setScale(person.kind === "pip" ? 1.4 : 1.62);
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
    this.setFloor("lower");

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.setZoom(1.18);
    cam.roundPixels = true;
    this.camTarget = this.add.rectangle(0, 0, 2, 2, 0x000000, 0).setVisible(false);
    const startAt = project(state.player.x, state.player.y, FLOOR_Z);
    this.camTarget.setPosition(startAt.x, startAt.y);
    cam.startFollow(this.camTarget, true, 0.12, 0.12);
    cam.centerOn(startAt.x, startAt.y);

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
      if (!started || (menu && !menu.hidden)) return;
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const point = unproject(worldPoint.x, worldPoint.y, FLOOR_Z);
      if (state.player.area === AREA.UPPER) {
        if (point.x < 1.1 && point.y > 1.4 && point.y < 3.9) {
          setDestination(state, 0.55, 3.4, AREA.GROUND);
          return;
        }
        if (inBounds(point, AREA_BOUNDS[AREA.UPPER])) setDestination(state, point.x, point.y, AREA.UPPER);
        return;
      }
      if (point.x < 1.1 && point.y > 2.6 && point.y < 4.0 && inBounds(point, AREA_BOUNDS[AREA.GROUND])) {
        setDestination(state, 0.55, 1.1, AREA.UPPER);
        return;
      }
      if (point.y >= 8.3 && inBounds(point, AREA_BOUNDS[AREA.EXTERIOR])) {
        setDestination(state, point.x, point.y, AREA.EXTERIOR);
      } else if (point.y < 8.05 && inBounds(point, AREA_BOUNDS[AREA.GROUND])) {
        setDestination(state, point.x, point.y, AREA.GROUND);
      }
    });
  }

  setFloor(floor) {
    const upper = floor === "upper";
    this.worldLower.setVisible(!upper);
    this.worldUpper.setVisible(upper);
    this.wallSouth.setTexture(upper ? "walls-upper-south" : "walls-lower-south");
    this.wallEast.setTexture(upper ? "walls-upper-east" : "walls-lower-east");
    this.beam.setVisible(!upper);
    this.fire.setVisible(!upper);
    this.cat.setVisible(!upper);
    this.shutter.setVisible(!upper);
    for (const label of this.choreLabels) label.setVisible(!upper);
    for (const prop of this.props.lower) prop.sprite.setVisible(!upper);
    for (const prop of this.props.upper) prop.sprite.setVisible(upper);
    for (const glow of this.glows.lower) glow.sprite.setVisible(!upper);
    for (const glow of this.glows.upper) glow.sprite.setVisible(upper);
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
    const floor = state.player.area === AREA.UPPER ? "upper" : "lower";
    if (floor !== this.floorKey) {
      this.floorKey = floor;
      this.setFloor(floor);
    }
    const upper = floor === "upper";
    const camAt = project(state.player.x, state.player.y, FLOOR_Z);
    this.camTarget.setPosition(camAt.x, camAt.y);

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
      const onFloor = (actor.area === AREA.UPPER) === upper;
      sprite.setVisible(onFloor);
      shadow.setVisible(onFloor);
      label.setVisible(onFloor);
      if (!onFloor) { mark.setVisible(false); continue; }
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
      label.setPosition(p.x, p.y - 80);
      if (guest) {
        const feared = guest.fear > 0;
        mark.setVisible(feared || guest.cared || state.phase === "day");
        mark.setTexture(feared ? "mark-fear" : guest.cared ? "mark-cared" : "mark-need");
        mark.setPosition(p.x + 20, p.y - 86 + (feared ? Math.sin(now / 120) * 1.5 : 0));
      }
    }

    const pantryDone = !state.chores.some((chore) => chore.id === "pantry" && !chore.done);
    const oilDone = !state.chores.some((chore) => chore.id === "oil" && !chore.done);
    const shutterDone = !state.chores.some((chore) => chore.id === "shutter" && !chore.done);
    for (const prop of this.props[upper ? "upper" : "lower"]) {
      if (!upper) {
        const key = prop.kind === "pantry" ? (pantryDone ? "pantry-full" : "pantry-low")
          : prop.kind === "oil" ? (oilDone ? "oil-full" : "oil-low") : prop.kind;
        if (prop.sprite.texture.key !== key) prop.sprite.setTexture(key);
      }
      this.place(prop.sprite, prop.x, prop.y);
    }
    if (!upper) {
      const shutterPos = project(SHUTTER_AT.x, SHUTTER_AT.y, SHUTTER_AT.z);
      this.shutter.setTexture(shutterDone ? "shutter-fixed" : "shutter-broken").setPosition(shutterPos.x, shutterPos.y).setDepth(8);
      const fireKey = state.light <= 0 ? "fire-0" : state.light === 1 ? "fire-1" : "fire-2";
      if (this.fire.texture.key !== fireKey) this.fire.play(`${fireKey}-burn`);
      const hearth = this.props.lower.find((prop) => prop.kind === "hearth");
      const flame = project(0.55, 5.22, 18);
      this.fire.setPosition(flame.x, flame.y).setDepth((hearth?.sprite.depth ?? flame.y) + 6);
    }

    if (state.player.target && (state.player.target.area === AREA.UPPER) === upper) {
      const m = project(state.player.target.x, state.player.target.y, FLOOR_Z);
      this.marker.setPosition(m.x, m.y).setVisible(true).setAlpha(0.45 + Math.sin(now / 160) * 0.35);
    } else this.marker.setVisible(false);

    if (!upper) {
      STATIONS.forEach((station, index) => {
        const chore = state.chores.find((item) => item.id === station.id);
        const label = this.choreLabels[index];
        const p = project(station.x, station.y, FLOOR_Z);
        label.setPosition(p.x, p.y - 30);
        label.setText(chore ? `${chore.done ? "✓" : "○"} ${station.name}` : "");
      });
    }

    const night = state.phase === "night";
    const dusk = state.phase === "dusk";
    const morning = state.phase === "morning";
    if (state.phase !== this.lastPhase && sceneTint) {
      this.lastPhase = state.phase;
      if (night) {
        sceneTint.style.background = "#0a1424";
        sceneTint.style.mixBlendMode = "multiply";
      } else if (dusk) {
        sceneTint.style.background = "#ff7a3c";
        sceneTint.style.mixBlendMode = "soft-light";
      } else if (morning) {
        sceneTint.style.background = "#bfdcff";
        sceneTint.style.mixBlendMode = "soft-light";
      } else {
        sceneTint.style.background = "#ffe6bf";
        sceneTint.style.mixBlendMode = "soft-light";
      }
    }
    if (sceneTint) sceneTint.style.opacity = night ? (upper ? "0.42" : "0.5") : dusk ? "0.35" : morning ? "0.22" : "0.16";
    const hearthScale = [0.28, 0.42, 0.62, 0.78][state.light] ?? 0.5;
    for (const glow of this.glows[upper ? "upper" : "lower"]) {
      const bright = glow.id === "hearth" ? hearthScale : night ? glow.scale * 1.15 : glow.scale * 0.75;
      glow.sprite.setScale(bright).setAlpha(glow.id === "hearth" ? 0.22 + state.light * 0.1 : night ? 0.42 : 0.24);
    }

    const wallTarget = state.player.area === AREA.EXTERIOR ? 0.8 : 0.12;
    this.wallAlpha += (wallTarget - this.wallAlpha) * Math.min(1, delta / 140);
    this.wallSouth.setAlpha(this.wallAlpha);
    this.wallEast.setAlpha(this.wallAlpha);

    this.drawBeam(now, upper ? 0 : night ? 0.4 : dusk ? 0.18 : 0.07);
    this.syncHaunts(now, upper);
    renderStatus();
  }

  syncHaunts(now, upper) {
    const live = new Set(state.haunts.map((haunt) => haunt.id));
    for (const [id, sprite] of this.hauntSprites) {
      if (!live.has(id)) {
        sprite.destroy();
        this.hauntSprites.delete(id);
      }
    }
    for (const haunt of state.haunts) {
      let sprite = this.hauntSprites.get(haunt.id);
      if (!sprite) {
        sprite = this.add.sprite(0, 0, "haunt", 0).setOrigin(0.5, 1);
        sprite.play("haunt-drift");
        this.hauntSprites.set(haunt.id, sprite);
      }
      const onFloor = (haunt.area === AREA.UPPER) === upper;
      sprite.setVisible(onFloor);
      if (!onFloor) continue;
      const p = project(haunt.x, haunt.y, FLOOR_Z);
      const bob = Math.sin(now / 240 + haunt.id * 1.7) * 2.5;
      sprite.setPosition(p.x, p.y + bob).setDepth(4600);
      sprite.setAlpha(0.8 + Math.sin(now / 160 + haunt.id) * 0.14);
    }
  }

  drawBeam(now, alpha) {
    this.beam.clear();
    if (alpha <= 0) return;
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
  backgroundColor: "#0b1118",
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  banner: false,
  scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: InnScene,
});
