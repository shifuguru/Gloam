import * as Phaser from "../vendor/phaser.esm.min.js";
import {
  ROOM_SIZE, LAMP, STATIONS, createInn, setDestination, movePlayer, updateInn,
  careForGuest, doChore, tendLamp, advanceInn, innGuide,
} from "./inn-sim.js";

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

const TILE_W = 32;
const TILE_H = 16;
const origin = { x: 304, y: 112 };
const ART = "assets/inn";

function project(x, y) {
  return { x: origin.x + (x - y) * TILE_W, y: origin.y + (x + y) * TILE_H };
}

function diamond(x, y) {
  const p = project(x, y);
  return [
    { x: p.x, y: p.y - TILE_H },
    { x: p.x + TILE_W, y: p.y },
    { x: p.x, y: p.y + TILE_H },
    { x: p.x - TILE_W, y: p.y },
  ];
}

class InnScene extends Phaser.Scene {
  preload() {
    this.load.setPath(ART);
    this.load.json("layout", "layout.json");
    for (const name of [
      "room", "bed-mabel", "bed-finn", "bed-elowen", "cupboard", "barrel", "table", "plant",
      "hearth-0", "hearth-1", "shutter", "glass",
      "player-0", "player-1", "fern-0", "fern-1", "moss-0", "moss-1", "pip-0", "pip-1",
      "mabel-0", "mabel-1", "finn-0", "finn-1", "elowen-0", "elowen-1",
    ]) this.load.image(name, `${name}.png`);
  }

  create() {
    const layout = this.cache.json.get("layout");
    this.add.image(0, 0, "room").setOrigin(0).setDepth(-2);
    for (const [key, item] of Object.entries(layout.furniture)) {
      const p = project(item.x, item.y);
      this.add.image(p.x, p.y, key).setOrigin(item.ax / item.w, item.ay / item.h).setDepth(p.y - 6);
    }
    const hearth = layout.hearth;
    const hearthAt = project(hearth.x, hearth.y);
    this.hearth = this.add.image(hearthAt.x, hearthAt.y, "hearth-0")
      .setOrigin(hearth.ax / hearth.w, hearth.ay / hearth.h)
      .setDepth(hearthAt.y - 2);
    this.windowAt = layout.window;
    this.glass = this.add.image(this.windowAt.x, this.windowAt.y, "glass").setDepth(2);
    this.shutter = this.add.image(this.windowAt.x, this.windowAt.y + 4, "shutter").setDepth(3).setScale(1.4);

    this.placeLabel(6, 6, "Pantry", -10);
    this.placeLabel(0, 6, "Oil", -8);
    this.placeLabel(LAMP.x, LAMP.y, "Lamp", 18);

    const lampPosition = project(LAMP.x, LAMP.y);
    this.glow = this.add.ellipse(lampPosition.x + 6, lampPosition.y - 28, 90, 48, 0xffd27a, 0.28)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(lampPosition.y - 1);
    this.veil = this.add.rectangle(320, 200, 640, 400, 0x101c1c, 0).setDepth(28);
    this.mist = [0, 1, 2, 3].map((i) => this.add.ellipse(80 + i * 150, 372, 180, 28, 0xd5e2d6, 0.12).setDepth(32));

    this.markers = this.add.graphics();
    this.youRing = this.add.ellipse(0, 0, 34, 14, 0xf0d48a, 0.34).setStrokeStyle(4, 0xf0d48a);
    this.characters = [
      { actor: state.player, key: "player", sprite: this.person("player"), label: this.label("You", "#ffe7a8", "15px"), you: true },
      ...state.bots.map((bot) => ({
        actor: bot,
        key: bot.name.toLowerCase(),
        sprite: this.person(bot.name.toLowerCase()),
        label: this.label(bot.name, "#fff8e2", "13px"),
      })),
      ...state.guests.map((guest) => ({
        actor: guest,
        key: guest.name.toLowerCase(),
        sprite: this.person(guest.name.toLowerCase()),
        label: this.label(guest.name, "#fff8e2", "13px"),
        guest,
      })),
    ];
    this.stationBadges = STATIONS.map((station) => ({ station, badge: this.label("", "#fff4d2", "12px") }));
    this.add.text(14, 10, "COMMON ROOM", {
      fontFamily: "Georgia, serif", fontSize: "13px", color: "#efe6d2",
    }).setScrollFactor(0).setDepth(1000).setAlpha(0.9);
    this.cameras.main.setZoom(1.22);
    this.cameras.main.centerOn(312, 198);

    this.keys = new Set();
    const canvas = this.game.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Common room of the inn. The gold ring is you. Tap a floor tile or a task to walk.");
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
      const a = (pointer.worldX - origin.x) / TILE_W;
      const b = (pointer.worldY - origin.y) / TILE_H;
      const x = (a + b) / 2;
      const y = (b - a) / 2;
      if (started && x >= -0.5 && x <= ROOM_SIZE - 0.5 && y >= -0.5 && y <= ROOM_SIZE - 0.5) {
        setDestination(state, x, y);
      }
    });
  }

  label(text, color = "#fff8e2", fontSize = "15px") {
    return this.add.text(0, 0, text, {
      fontFamily: "Georgia, serif",
      fontSize,
      color,
      backgroundColor: "#24382c",
      padding: { x: 5, y: 2 },
    }).setOrigin(0.5).setDepth(1000);
  }

  placeLabel(x, y, text, lift) {
    const p = project(x, y);
    this.add.text(p.x, p.y + lift, text, {
      fontFamily: "Georgia, serif", fontSize: "13px", color: "#fff6df",
      backgroundColor: "#3d3228", padding: { x: 4, y: 1 },
    }).setOrigin(0.5).setDepth(p.y + 2);
  }

  person(key) {
    return this.add.image(0, 0, `${key}-0`).setOrigin(0.5, 0.92).setScale(1.15);
  }

  update(_time, delta) {
    const seconds = Math.min(delta / 1000, 0.1);
    const horizontal = Number(this.keys.has("arrowright") || this.keys.has("d")) - Number(this.keys.has("arrowleft") || this.keys.has("a"));
    const vertical = Number(this.keys.has("arrowdown") || this.keys.has("s")) - Number(this.keys.has("arrowup") || this.keys.has("w"));
    if (started) {
      if (horizontal || vertical) movePlayer(state, horizontal + vertical, vertical - horizontal, seconds);
      updateInn(state, seconds);
    }
    const night = state.phase === "night";
    this.cameras.main.setBackgroundColor("#1c2a28");
    this.veil.setFillStyle(night ? 0x0c1818 : 0xc4b48a, 1).setAlpha(night ? 0.34 : state.phase === "morning" ? 0.1 : 0);
    this.glow.setAlpha(0.1 + state.light * 0.14).setScale(0.7 + state.light * 0.18);
    this.hearth.setTexture(Math.floor(this.time.now / 280) % 2 ? "hearth-1" : "hearth-0");
    this.hearth.setTint(state.light ? 0xffffff : 0x7a736c);
    this.glass.setTint(night ? (state.light ? 0xf0d090 : 0x243038) : state.phase === "morning" ? 0xf3e2b8 : 0xc5d7ea);
    const shutter = state.chores.find((chore) => chore.id === "shutter");
    const boarded = Boolean(shutter && !shutter.done);
    this.shutter.setVisible(boarded).setDepth(4);
    this.glass.setVisible(!boarded);
    for (const puff of this.mist) puff.setAlpha(night ? 0.16 + (3 - state.light) * 0.06 : 0.07);

    this.markers.clear();
    if (started) {
      const tileX = Math.max(0, Math.min(ROOM_SIZE - 1, Math.round(state.player.x)));
      const tileY = Math.max(0, Math.min(ROOM_SIZE - 1, Math.round(state.player.y)));
      const feet = project(state.player.x, state.player.y);
      this.markers.setDepth(feet.y - 1);
      this.markers.lineStyle(2, 0xf0d48a, 1);
      this.markers.strokePoints(diamond(tileX, tileY), true);
      this.markers.fillStyle(0xf0d48a, 0.16);
      this.markers.fillPoints(diamond(tileX, tileY), true);
      if (state.player.target) {
        const target = project(state.player.target.x, state.player.target.y);
        this.markers.lineStyle(2, 0xf0d48a, 0.9);
        this.markers.strokeEllipse(target.x, target.y, 14, 8);
      }
    }

    const step = Math.floor(this.time.now / 160) % 2;
    const pulse = 0.65 + Math.sin(this.time.now / 220) * 0.35;
    for (const { actor, key, sprite, label, you } of this.characters) {
      const p = project(actor.x, actor.y);
      const previous = sprite.getData("sx");
      const moved = previous !== undefined && Math.abs(p.x - previous) + Math.abs(p.y - sprite.getData("sy")) > 0.35;
      sprite.setData("sx", p.x);
      sprite.setData("sy", p.y);
      sprite.setTexture(`${key}-${moved ? step : 0}`);
      if (previous !== undefined && Math.abs(p.x - previous) > 0.2) sprite.setFlipX(p.x < previous);
      sprite.setPosition(p.x, p.y).setDepth(you ? p.y + 12 : p.y + 8);
      const near = Math.hypot(actor.x - state.player.x, actor.y - state.player.y) <= 1.25;
      label.setVisible(Boolean(you || near)).setPosition(p.x, p.y - (you ? 62 : 54));
      if (you) this.youRing.setPosition(p.x, p.y + 1).setDepth(p.y + 1);
    }
    for (const { station, badge } of this.stationBadges) {
      const chore = state.chores.find((item) => item.id === station.id);
      const p = project(station.x, station.y);
      const lift = station.id === "pantry" ? 54 : station.id === "shutter" ? 36 : 36;
      badge.setText(chore && !chore.done ? "needs work" : "").setVisible(Boolean(chore && !chore.done)).setAlpha(pulse);
      badge.setPosition(station.id === "shutter" ? this.windowAt.x : p.x, station.id === "shutter" ? this.windowAt.y - 22 : p.y - lift);
    }
    renderStatus();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "inn-canvas",
  width: 640,
  height: 400,
  backgroundColor: "#1c2a28",
  pixelArt: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: InnScene,
});
