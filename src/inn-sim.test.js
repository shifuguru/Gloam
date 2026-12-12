import test from "node:test";
import assert from "node:assert/strict";
import {
  AREA, AREA_BOUNDS, FIRE, STATIONS, advanceInn, buildUpgrade, careForGuest, createInn, doChore,
  distance, innGuide, movePlayer, setDestination, tendLamp, updateInn,
} from "./inn-sim.js";

const station = (id) => STATIONS.find((item) => item.id === id);

function standAt(state, id) {
  const spot = station(id);
  state.player.area = spot.area;
  state.player.x = spot.x;
  state.player.y = spot.y;
}

function quietNight(light = 3) {
  const state = createInn();
  state.phase = "night";
  state.light = light;
  state.night = {
    time: 0, duration: 100, spawnEvery: 100, nextSpawn: 100, maxSpawns: 0, spawned: 0,
    fireEvery: 100, fireTimer: 0, cozyTimer: 0, banished: 0, escaped: 0,
  };
  return state;
}

test("helpers climb the stairs and settle every guest during the day, spending each supply once", () => {
  const state = createInn();
  updateInn(state, 30);
  assert.deepEqual(state.guests.map((guest) => guest.cared), [true, true, true]);
  assert.equal(state.supplies, 3);
  updateInn(state, 10);
  assert.equal(state.supplies, 3);
  assert.match(state.message, /cared for/);
  assert.ok(state.bots.every((bot) => bot.area === AREA.UPPER), "helpers follow their guests upstairs");
});

test("movement is bounded per area, and the hearth can only be tended in the common room", () => {
  const state = createInn();

  careForGuest(state);
  assert.match(state.message, /upstairs/);

  tendLamp(state);
  assert.match(state.message, /closer|hearth/);

  setDestination(state, -100, 100);
  updateInn(state, 10);
  const ground = AREA_BOUNDS[AREA.GROUND];
  assert.equal(state.player.area, AREA.GROUND);
  assert.equal(state.player.x, ground.x0);
  assert.equal(state.player.y, ground.y1);

  movePlayer(state, -1, 1, 10);
  assert.deepEqual([state.player.x, state.player.y], [ground.x0, ground.y1]);

  state.player.x = FIRE.x;
  state.player.y = FIRE.y;
  state.light = 2;
  tendLamp(state);
  assert.equal(state.oil, 3);
  assert.equal(state.light, 3);
  tendLamp(state);
  assert.equal(state.oil, 3);

  state.player.area = AREA.UPPER;
  state.player.x = 5;
  state.player.y = 5;
  tendLamp(state);
  assert.match(state.message, /common room|below/);
});

test("the day rolls into dusk, where preparations can be built once", () => {
  const state = createInn();
  buildUpgrade(state, "ward");
  assert.equal(state.upgrades.ward, false, "preparations wait for dusk");

  advanceInn(state);
  assert.equal(state.phase, "dusk");
  buildUpgrade(state, "ward");
  buildUpgrade(state, "lanterns");
  buildUpgrade(state, "cozy");
  assert.deepEqual(state.upgrades, { ward: true, lanterns: true, cozy: true });
  assert.equal(state.supplies, 2);
  assert.equal(state.oil, 3);

  buildUpgrade(state, "ward");
  assert.equal(state.supplies, 2, "a built preparation is not charged twice");

  advanceInn(state);
  assert.equal(state.phase, "night");
  assert.ok(state.night);
  assert.equal(state.light, 2);
});

test("standing in firelight banishes a haunt", () => {
  const state = quietNight();
  state.haunts = [{
    id: 1, area: AREA.GROUND, x: state.player.x + 0.3, y: state.player.y, target: 0, dwell: 0, route: null, goalKey: null,
  }];
  updateInn(state, 1);
  assert.equal(state.haunts.length, 0);
  assert.equal(state.night.banished, 1);
  assert.equal(state.night.escaped, 0);
});

test("without firelight a haunt reaches its guest and deepens their fear", () => {
  const state = quietNight(0);
  const guest = state.guests[0];
  state.haunts = [{
    id: 1, area: guest.area, x: guest.x + 0.2, y: guest.y, target: 0, dwell: 0, route: null, goalKey: null,
  }];
  updateInn(state, 1);
  assert.equal(state.haunts.length, 0);
  assert.equal(state.night.escaped, 1);
  assert.equal(guest.fear, 1);
});

test("a haunt drifts from the road, through the door and up the stairs to a guest", () => {
  const state = quietNight(0);
  const guest = state.guests[0];
  state.haunts = [{
    id: 1, area: AREA.EXTERIOR, x: 4, y: 11.2, target: 0, dwell: 0, route: null, goalKey: null,
  }];
  updateInn(state, 25);
  assert.equal(state.night.escaped, 1);
  assert.ok(guest.fear >= 1);
});

test("dawn ends the night and lays out the morning chores across both floors", () => {
  const state = createInn();
  advanceInn(state);
  advanceInn(state);
  assert.equal(state.phase, "night");
  updateInn(state, 46);
  assert.equal(state.phase, "morning");
  assert.equal(state.night, null);
  assert.equal(state.chores.length, 5);
  assert.ok(state.recap);
  assert.equal(state.shutterFixed, false);
});

test("morning chores refill supplies and oil, and repairing the shutter brightens the next night", () => {
  const state = createInn();
  state.phase = "morning";
  state.chores = STATIONS.map((item) => ({ ...item, done: false }));

  standAt(state, "pantry");
  const supplies = state.supplies;
  doChore(state);
  assert.equal(state.supplies, supplies + 4);

  standAt(state, "garden");
  doChore(state);
  assert.equal(state.supplies, supplies + 6);

  standAt(state, "oil");
  const oil = state.oil;
  doChore(state);
  assert.equal(state.oil, oil + 3);

  standAt(state, "woodpile");
  doChore(state);
  assert.equal(state.oil, oil + 5);

  standAt(state, "shutter");
  doChore(state);
  assert.equal(state.shutterFixed, true);

  state.player.area = AREA.GROUND;
  state.player.x = 4;
  state.player.y = 5;
  doChore(state);
  assert.match(state.message, /closer/);

  assert.equal(state.phase, "morning");
  advanceInn(state);
  assert.equal(state.phase, "day");
  assert.equal(state.day, 2);

  state.phase = "dusk";
  advanceInn(state);
  assert.equal(state.phase, "night");
  assert.equal(state.light, 3, "a repaired shutter keeps the draft out");
});

test("a new day cannot begin until the chores are done", () => {
  const state = createInn();
  state.phase = "morning";
  state.chores = STATIONS.map((item) => ({ ...item, done: false }));
  advanceInn(state);
  assert.equal(state.phase, "morning");
  assert.match(state.message, /Finish restocking/);
});

test("clicking a far-away goal walks the player across doors and stairs", () => {
  const state = createInn();
  const guest = state.guests[0];
  setDestination(state, guest.x, guest.y, guest.area);
  updateInn(state, 12);
  assert.equal(state.player.area, AREA.UPPER);
  assert.ok(distance(state.player, guest) <= 0.2);

  state.player.area = AREA.UPPER;
  state.player.x = 5.2;
  state.player.y = 5.2;
  const garden = station("garden");
  setDestination(state, garden.x, garden.y, garden.area);
  updateInn(state, 16);
  assert.equal(state.player.area, AREA.EXTERIOR);
  assert.ok(distance(state.player, garden) <= 0.2);
});

test("keyboard movement crosses the door and the stairs", () => {
  const state = createInn();
  state.player.area = AREA.GROUND;
  state.player.x = 4;
  state.player.y = 7.6;
  movePlayer(state, 0, 1, 0.5);
  assert.equal(state.player.area, AREA.EXTERIOR, "walking south through the doorway steps outside");

  state.player.area = AREA.GROUND;
  state.player.x = 0.55;
  state.player.y = 3.1;
  state.player.portalLock = null;
  movePlayer(state, -0.5, -1, 0.5);
  assert.equal(state.player.area, AREA.UPPER, "walking north at the stairs climbs to the guest floor");
});

test("the guide describes each phase, its areas and its tasks", () => {
  const state = createInn();
  const day = innGuide(state);
  assert.match(day.here, /common room/);
  assert.match(day.objective, /upstairs/);
  assert.equal(day.action, "Climb the stairs to a guest");
  assert.ok(day.tasks.some((task) => task.area === AREA.UPPER));

  advanceInn(state);
  const dusk = innGuide(state);
  assert.match(dusk.objective, /Prepare the inn/);
  assert.equal(dusk.tasks.filter((task) => task.action).length, 3);

  advanceInn(state);
  state.light = 0;
  const night = innGuide(state);
  assert.ok(night.tasks.some((task) => task.id === "fire" && task.urgent));
  assert.ok(night.tasks.every((task) => typeof task.label === "string"));

  state.player.area = AREA.GROUND;
  state.player.x = FIRE.x;
  state.player.y = FIRE.y;
  assert.match(innGuide(state).here, /hearth/);

  const morning = createInn();
  morning.phase = "morning";
  morning.chores = STATIONS.map((item) => ({ ...item, done: false }));
  const chores = innGuide(morning);
  assert.match(chores.objective, /5 morning chores/);
  assert.deepEqual(chores.tasks.map((task) => task.id), ["pantry", "garden", "oil", "woodpile", "shutter"]);
  assert.ok(chores.tasks.some((task) => task.area === AREA.EXTERIOR));
});
