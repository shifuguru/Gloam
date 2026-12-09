export const ROOM_SIZE = 8;
export const LAMP = { x: 1, y: 5 };
export const STATIONS = [
  { id: "pantry", name: "Restock pantry", x: 6, y: 6 },
  { id: "oil", name: "Fetch oil", x: 0, y: 6 },
  { id: "shutter", name: "Repair shutter", x: 3, y: 0 },
];
const GUESTS = [
  { name: "Mabel", x: 1, y: 1 },
  { name: "Finn", x: 5, y: 1 },
  { name: "Elowen", x: 5, y: 5 },
];
const REACH = 1.15;

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function message(state, text) {
  state.message = text;
}

export function createInn() {
  return {
    day: 1, phase: "day", turn: 0, supplies: 5, oil: 3, light: 2,
    player: { x: 3, y: 6, target: null },
    bots: ["Fern", "Moss", "Pip"].map((name, i) => ({ name, x: 2 + i, y: 4, guest: i, delay: 6 })),
    guests: GUESTS.map((guest) => ({ ...guest, cared: false, fear: 0 })),
    chores: [],
    recap: null,
    message: "The inn is open. Your helpers are checking on the guests.",
  };
}

export function setDestination(state, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  state.player.target = {
    x: Math.max(0, Math.min(ROOM_SIZE - 1, x)),
    y: Math.max(0, Math.min(ROOM_SIZE - 1, y)),
  };
}

function moveToward(actor, target, amount) {
  const d = distance(actor, target);
  if (d <= amount) {
    actor.x = target.x;
    actor.y = target.y;
    return true;
  }
  actor.x += (target.x - actor.x) * amount / d;
  actor.y += (target.y - actor.y) * amount / d;
  return false;
}

export function movePlayer(state, dx, dy, seconds) {
  const length = Math.hypot(dx, dy);
  if (!length || !Number.isFinite(length) || !Number.isFinite(seconds) || seconds <= 0) return;
  state.player.target = null;
  state.player.x = Math.max(0, Math.min(ROOM_SIZE - 1, state.player.x + dx / length * seconds * 2));
  state.player.y = Math.max(0, Math.min(ROOM_SIZE - 1, state.player.y + dy / length * seconds * 2));
}

export function updateInn(state, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  if (state.player.target && moveToward(state.player, state.player.target, seconds * 2)) {
    state.player.target = null;
  }
  for (const bot of state.bots) {
    if (state.phase === "morning") {
      const assigned = state.chores.find((chore) => chore.id === bot.chore && !chore.done);
      const chore = assigned || state.chores.find((item) => !item.done);
      if (chore && distance(bot, chore) > 0.8) moveToward(bot, chore, Math.min(seconds * 1.2, distance(bot, chore) - 0.8));
      if (chore && distance(bot, chore) <= 0.81) finishChore(state, chore, bot.name);
      continue;
    }
    const guest = state.guests[bot.guest];
    let travelTime = seconds;
    if (state.phase === "day" && bot.delay > 0) {
      travelTime = Math.max(0, seconds - bot.delay);
      bot.delay = Math.max(0, bot.delay - seconds);
    }
    if (distance(bot, guest) > 0.8) moveToward(bot, guest, Math.min(travelTime * 1.2, distance(bot, guest) - 0.8));
    if (state.phase === "day" && bot.delay <= 0 && distance(bot, guest) <= 0.81 && !guest.cared && state.supplies > 0) {
      state.supplies--;
      guest.cared = true;
      message(state, `${bot.name} cared for ${guest.name}.`);
    }
  }
}

export function careForGuest(state) {
  const nearby = state.guests
    .filter((guest) => distance(state.player, guest) <= REACH)
    .sort((a, b) => distance(state.player, a) - distance(state.player, b));
  const guest = nearby[0];
  if (!guest) return message(state, "Move closer to a guest to help them.");
  if (state.phase === "day") {
    if (guest.cared) return message(state, `${guest.name} has already been cared for.`);
    if (state.supplies < 1) return message(state, "There are no supplies left for guest care.");
    state.supplies--;
    guest.cared = true;
    message(state, `You cared for ${guest.name}.`);
  } else if (state.phase === "night") {
    if (!guest.fear) return message(state, `${guest.name} is feeling safe.`);
    guest.fear--;
    message(state, `You comforted ${guest.name}.`);
  } else {
    message(state, "The guests are resting. Begin a new day to care for them.");
  }
}

function finishChore(state, chore, who) {
  if (chore.done) return;
  chore.done = true;
  if (chore.id === "pantry") state.supplies += 3;
  if (chore.id === "oil") state.oil += 2;
  message(state, `${who} finished: ${chore.name}.`);
}

export function doChore(state) {
  if (state.phase !== "morning") return message(state, "Chores wait until morning.");
  const chore = state.chores
    .filter((item) => !item.done && distance(state.player, item) <= REACH)
    .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
  if (!chore) return message(state, "Move closer to an unfinished chore.");
  finishChore(state, chore, "You");
}

export function tendLamp(state) {
  if (state.phase === "morning") return message(state, "The lamp can be tended when the new day begins.");
  if (distance(state.player, LAMP) > REACH) return message(state, "Move closer to the lamp to tend it.");
  if (state.light >= 3) return message(state, "The lamp is already bright.");
  if (state.oil < 1) return message(state, "There is no oil left.");
  state.oil--;
  state.light = 3;
  message(state, "You tend the lamp. Its light pushes back the fog.");
}

export function advanceInn(state) {
  if (state.phase === "day") {
    state.phase = "night";
    state.turn = 0;
    message(state, "The sea fret rolls in. Keep the lamp lit and guests safe.");
  } else if (state.phase === "night") {
    let frightened = 0;
    for (const guest of state.guests) {
      const helpers = state.bots.filter((bot) => distance(bot, guest) <= REACH).length;
      const defense = Number(state.light > 0) + helpers + Number(distance(state.player, guest) <= REACH);
      if (defense < 2 + Number(!guest.cared)) {
        guest.fear++;
        frightened++;
      }
    }
    if (frightened && state.supplies > 0) state.supplies--;
    state.light = Math.max(0, state.light - 1);
    state.turn++;
    message(state, frightened
      ? `The fog frightens ${frightened} ${frightened === 1 ? "guest" : "guests"}.`
      : "The inn holds against the fog.");
    if (state.turn === 3) {
      state.phase = "morning";
      state.recap = { frightened: state.guests.filter((guest) => guest.fear > 0).length };
      state.chores = STATIONS.map((station) => ({ ...station, done: false }));
      state.bots.forEach((bot, index) => { bot.chore = state.chores[index].id; bot.delay = 0; });
      message(state, `Morning arrives. ${state.recap.frightened} of 3 guests are frightened. Restock and repair the inn.`);
    }
  } else if (state.chores.some((chore) => !chore.done)) {
    message(state, "Finish restocking and repairs before the new day begins.");
  } else {
    state.day++;
    state.phase = "day";
    state.turn = 0;
    state.light = 2;
    state.chores = [];
    state.guests.forEach((guest) => { guest.cared = false; guest.fear = 0; });
    state.bots.forEach((bot) => { bot.delay = 6; });
    state.recap = null;
    message(state, "A new day begins. The inn is restocked and repaired.");
  }
}
