import * as Phaser from "../vendor/phaser.esm.min.js";
import {
  ROOM_SIZE, LAMP, STATIONS, createInn, setDestination, movePlayer, updateInn,
  careForGuest, doChore, tendLamp, advanceInn,
} from "./inn-sim.js";

const state = createInn();
const status = document.querySelector("#inn-status");
const journal = document.querySelector("#inn-journal");
const advance = document.querySelector("#inn-advance");
const care = document.querySelector("#inn-care");
const lamp = document.querySelector("#inn-lamp");
const start = document.querySelector("#inn-start");
let started = false;

function renderStatus() {
  const remaining = state.chores.filter((chore) => !chore.done).length;
  const phase = state.phase === "night" ? `Night, wave ${state.turn + 1} of 3`
    : state.phase === "morning" ? `Morning · chores ${state.chores.length - remaining}/${state.chores.length}` : state.phase;
  const summary = `Day ${state.day} · ${phase} · Supplies ${state.supplies} · Oil ${state.oil} · Light ${state.light}/3`;
  if (status.textContent !== summary) status.textContent = summary;
  if (journal.textContent !== state.message) journal.textContent = state.message;
  advance.textContent = state.phase === "day" ? "Welcome the night"
    : state.phase === "night" ? "Face the fog" : "Begin a new day";
  care.textContent = state.phase === "night" ? "Comfort guest" : state.phase === "morning" ? "Do chore" : "Care for guest";
  advance.disabled = !started;
  care.disabled = !started || (state.phase === "morning" && remaining === 0);
  lamp.disabled = !started || state.phase === "morning";
}

start.addEventListener("click", () => {
  started = true;
  start.hidden = true;
  renderStatus();
});
for (const [button, action] of [[advance, advanceInn], [care, () => state.phase === "morning" ? doChore(state) : careForGuest(state)], [lamp, tendLamp]]) {
  button.addEventListener("click", () => { action(state); renderStatus(); });
}
renderStatus();

const origin = { x: 280, y: 70 };
function project(x, y) {
  return { x: origin.x + (x - y) * 32, y: origin.y + (x + y) * 16 };
}

class InnScene extends Phaser.Scene {
  create() {
    const floor = this.add.graphics();
    for (let x = 0; x < ROOM_SIZE; x++) {
      for (let y = 0; y < ROOM_SIZE; y++) {
        const p = project(x, y);
        floor.fillStyle((x + y) % 2 ? 0x9b8666 : 0xaa9675);
        floor.lineStyle(1, 0x756850, 0.6);
        floor.fillPoints([{ x: p.x, y: p.y - 16 }, { x: p.x + 32, y: p.y }, { x: p.x, y: p.y + 16 }, { x: p.x - 32, y: p.y }], true);
        floor.strokePoints([{ x: p.x, y: p.y - 16 }, { x: p.x + 32, y: p.y }, { x: p.x, y: p.y + 16 }, { x: p.x - 32, y: p.y }], true);
      }
    }

    this.makePerson("player", 0x45675a, 0x443630);
    this.makePerson("bot", 0xc98d72, 0x755443);
    this.makePerson("guest", 0xb9a7cd, 0xd7d4be);
    const lampPosition = project(LAMP.x, LAMP.y);
    this.add.ellipse(lampPosition.x, lampPosition.y + 3, 35, 18, 0x68533f).setDepth(lampPosition.y);
    this.add.text(lampPosition.x, lampPosition.y - 20, "✦", { fontSize: "30px", color: "#ffe8a4" }).setOrigin(0.5).setDepth(lampPosition.y + 1);
    this.add.text(lampPosition.x, lampPosition.y + 20, "LAMP", { fontSize: "15px", color: "#fff5ce", backgroundColor: "#34483a", padding: { x: 4, y: 2 } }).setOrigin(0.5).setDepth(1000);
    this.stations = STATIONS.map((station) => {
      const p = project(station.x, station.y);
      this.add.rectangle(p.x, p.y, 18, 10, 0x6d5840).setDepth(p.y);
      return { station, label: this.label(station.name.split(" ")[1].toUpperCase()) };
    });

    this.characters = [
      { actor: state.player, sprite: this.add.image(0, 0, "player"), label: this.label("YOU") },
      ...state.bots.map((bot) => ({ actor: bot, sprite: this.add.image(0, 0, "bot"), label: this.label(bot.name) })),
      ...state.guests.map((guest) => ({ actor: guest, sprite: this.add.image(0, 0, "guest"), label: this.label(guest.name), guest })),
    ];
    this.keys = new Set();
    const canvas = this.game.canvas;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Isometric inn. Tap a floor tile to move, or focus this area and use arrow keys or WASD.");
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
      const a = (pointer.x - origin.x) / 32;
      const b = (pointer.y - origin.y) / 16;
      const x = (a + b) / 2;
      const y = (b - a) / 2;
      if (started && x >= -0.5 && x <= ROOM_SIZE - 0.5 && y >= -0.5 && y <= ROOM_SIZE - 0.5) {
        setDestination(state, x, y);
      }
    });
  }

  label(text) {
    return this.add.text(0, 0, text, { fontSize: "15px", color: "#fff8e2", backgroundColor: "#34483a", padding: { x: 4, y: 2 } }).setOrigin(0.5).setDepth(1000);
  }

  makePerson(key, body, hair) {
    const art = this.make.graphics({ x: 0, y: 0, add: false });
    art.fillStyle(0x302a26, 0.25).fillEllipse(20, 54, 30, 9);
    art.fillStyle(body).fillRoundedRect(8, 29, 24, 21, 7);
    art.fillStyle(0xe4b99b).fillCircle(20, 21, 11);
    art.fillStyle(hair).fillRoundedRect(9, 8, 22, 10, 5);
    art.fillStyle(0x302a26).fillCircle(16, 22, 1).fillCircle(24, 22, 1);
    art.generateTexture(key, 40, 58);
    art.destroy();
  }

  update(_time, delta) {
    const seconds = Math.min(delta / 1000, 0.1);
    const horizontal = Number(this.keys.has("arrowright") || this.keys.has("d")) - Number(this.keys.has("arrowleft") || this.keys.has("a"));
    const vertical = Number(this.keys.has("arrowdown") || this.keys.has("s")) - Number(this.keys.has("arrowup") || this.keys.has("w"));
    if (started) {
      if (horizontal || vertical) movePlayer(state, horizontal + vertical, vertical - horizontal, seconds);
      updateInn(state, seconds);
    }
    for (const { actor, sprite, label, guest } of this.characters) {
      const p = project(actor.x, actor.y);
      sprite.setPosition(p.x, p.y - 25).setDepth(p.y);
      label.setPosition(p.x, p.y - 60);
      if (guest) label.setText(`${guest.name} ${guest.fear ? "!" : guest.cared ? "✓" : "○"}`);
    }
    for (const { station, label } of this.stations) {
      const p = project(station.x, station.y);
      const chore = state.chores.find((item) => item.id === station.id);
      label.setPosition(p.x, p.y - 28).setText(chore ? `${chore.done ? "✓" : "○"} ${station.name}` : station.name.split(" ").slice(1).join(" "));
    }
    renderStatus();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "inn-canvas",
  width: 560,
  height: 330,
  backgroundColor: "#2b3931",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: InnScene,
});
