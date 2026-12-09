import test from "node:test";
import assert from "node:assert/strict";
import { createInn, updateInn, setDestination, movePlayer, careForGuest, doChore, tendLamp, advanceInn } from "./inn-sim.js";

test("helpers travel to their assigned guests and spend supplies once", () => {
  const state = createInn();
  updateInn(state, 10);
  assert.deepEqual(state.guests.map((guest) => guest.cared), [true, true, true]);
  assert.equal(state.supplies, 2);
  updateInn(state, 10);
  assert.equal(state.supplies, 2);
  assert.match(state.message, /cared for/);
});

test("movement is bounded and guest care and lamp require proximity", () => {
  const state = createInn();
  careForGuest(state);
  assert.match(state.message, /closer/);
  tendLamp(state);
  assert.match(state.message, /closer/);
  setDestination(state, -100, 100);
  updateInn(state, 10);
  assert.equal(state.player.x, 0);
  assert.equal(state.player.y, 7);
  movePlayer(state, -1, 1, 10);
  assert.deepEqual([state.player.x, state.player.y], [0, 7]);
  state.player.x = 1;
  state.player.y = 5;
  tendLamp(state);
  assert.equal(state.oil, 2);
  assert.equal(state.light, 3);
  tendLamp(state);
  assert.equal(state.oil, 2);
});

test("light and nearby helpers protect cared-for guests across the night", () => {
  const state = createInn();
  updateInn(state, 10);
  advanceInn(state);
  advanceInn(state);
  advanceInn(state);
  assert.equal(state.light, 0);
  advanceInn(state);
  assert.equal(state.phase, "morning");
  assert.equal(state.recap.frightened, 3);
  assert.equal(state.supplies, 1);
  advanceInn(state);
  assert.equal(state.phase, "morning");
  updateInn(state, 20);
  assert.ok(state.chores.every((chore) => chore.done));
  advanceInn(state);
  assert.equal(state.day, 2);
  assert.equal(state.phase, "day");
  assert.equal(state.supplies, 4);
  assert.equal(state.oil, 5);
  assert.ok(state.guests.every((guest) => !guest.cared && !guest.fear));
  updateInn(state, 1);
  assert.ok(state.guests.every((guest) => !guest.cared));
});

test("player can care for a guest and restore light before a fog wave", () => {
  const state = createInn();
  state.player.x = 1;
  state.player.y = 1;
  careForGuest(state);
  assert.equal(state.guests[0].cared, true);
  assert.equal(state.supplies, 4);
  careForGuest(state);
  assert.equal(state.supplies, 4);
  updateInn(state, 10);
  advanceInn(state);
  state.player.x = 1;
  state.player.y = 5;
  tendLamp(state);
  for (let i = 0; i < 3; i++) advanceInn(state);
  assert.equal(state.recap.frightened, 0);
  assert.equal(state.chores.length, 3);
  state.player.x = 6;
  state.player.y = 6;
  doChore(state);
  assert.equal(state.supplies, 5);
  doChore(state);
  assert.equal(state.supplies, 5);
  assert.match(state.message, /closer/);
  updateInn(state, 20);
  assert.ok(state.chores.every((chore) => chore.done));
  assert.equal(state.supplies, 5);
});
