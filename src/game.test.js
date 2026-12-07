import test from "node:test";
import assert from "node:assert/strict";
import { act, isContent, newGame } from "./game.js";

test("guest wishes have different needs and actions spend resources only once", () => {
  let state = newGame();
  state = act(state, "listen", 0);
  assert.equal(isContent(state.guests[0], 0), false);
  state = act(state, "feed", 0);
  assert.equal(isContent(state.guests[0], 0), true);
  assert.equal(state.supplies, 5);
  assert.strictEqual(act(state, "feed", 0), state);
  state = act(state, "listen", 1);
  state = act(state, "listen", 2);
  assert.equal(state.guests.filter(isContent).length, 3);
});

test("cared-for guests and preparations protect the inn through morning", () => {
  let state = newGame();
  state = act(state, "feed", 0);
  state = act(state, "listen", 1);
  state = act(state, "listen", 2);
  state = act(state, "advance");
  state = act(state, "ward");
  state = act(state, "path");
  state = act(state, "room");
  assert.deepEqual(state.upgrades, { ward: true, path: true, room: true });
  assert.strictEqual(act(state, "ward"), state);
  state = act(state, "advance");
  state = act(state, "door");
  state = act(state, "door");
  state = act(state, "door");
  assert.equal(state.phase, "morning");
  assert.deepEqual(state.recap, { unhappy: 0, frightened: 0, losses: 0, ghost: true });
  state = act(state, "advance");
  assert.equal(state.day, 2);
  assert.equal(state.phase, "day");
  assert.equal(state.supplies, 5);
  assert.equal(state.oil, 4);
  assert.equal(state.upgrades.room, true);
  assert.equal(state.guests[0].fed, false);
});

test("neglected guests and an unprepared inn make the haunting dangerous but recoverable", () => {
  let state = act(act(newGame(), "advance"), "advance");
  state = act(state, "calm");
  state = act(state, "calm");
  state = act(state, "calm");
  assert.equal(state.phase, "morning");
  assert.deepEqual(state.recap, { unhappy: 3, frightened: 3, losses: 3, ghost: false });
  state = act(state, "advance");
  assert.equal(state.supplies, 7);
  assert.equal(state.guests[0].fear, 0);
});

test("invalid or unaffordable actions do not change state", () => {
  let state = newGame();
  assert.strictEqual(act(state, "feed", 3), state);
  assert.strictEqual(act(state, "lamp"), state);
  state = act(state, "advance");
  assert.strictEqual(act(state, "__proto__"), state);
  state = act(state, "ward");
  state = act(state, "room");
  assert.strictEqual(act(state, "ward"), state);
  state = act(state, "advance");
  state = act(state, "lamp");
  state = act(state, "lamp");
  state = act(state, "lamp");
  assert.equal(state.phase, "morning");
});
