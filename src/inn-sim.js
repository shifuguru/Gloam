export const ROOM_SIZE = 8;
export const LAMP = { x: 1, y: 5 };
export const STATIONS = [
  { id: "pantry", name: "Restock pantry", place: "the pantry", x: 6, y: 6 },
  { id: "oil", name: "Fetch oil", place: "the oil cask", x: 0, y: 6 },
  { id: "shutter", name: "Repair shutter", place: "the shutter", x: 3, y: 0 },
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
    message: "Daytime in the common room. Walk to a bed and care for the guest, or wait for a helper.",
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

function nearest(state, spots) {
  return spots
    .map((spot, index) => ({ ...spot, index, d: distance(state.player, spot) }))
    .sort((a, b) => a.d - b.d || a.index - b.index)[0];
}

export function innGuide(state) {
  const places = [
    { id: "lamp", name: "the lamp", x: LAMP.x, y: LAMP.y },
    ...state.guests.map((guest) => ({ id: guest.name, name: `${guest.name}'s bed`, x: guest.x, y: guest.y })),
    ...STATIONS.map((station) => ({ id: station.id, name: station.place, x: station.x, y: station.y })),
  ];
  const closest = nearest(state, places);
  const at = places
    .map((spot) => ({ ...spot, d: distance(state.player, spot) }))
    .filter((spot) => spot.d <= REACH)
    .sort((a, b) => a.d - b.d)[0];
  const here = at
    ? `You are at ${at.name}.`
    : closest.d > 3
      ? "You are crossing the common room."
      : `You are on the inn floor, nearest ${closest.name}.`;

  const lampTask = {
    id: "lamp",
    label: `Lamp is ${state.light >= 2 ? "steady" : "dim"} · ${state.light}/3`,
    detail: state.light >= 3 ? "Already bright" : "Walk over and spend 1 oil",
    done: state.light >= 3,
    urgent: state.phase === "night" && state.light < 2,
    x: LAMP.x,
    y: LAMP.y,
  };
  const guestTasks = state.guests.map((guest) => {
    if (state.phase === "night") {
      return {
        id: guest.name,
        label: guest.fear ? `${guest.name} is frightened` : `${guest.name} is calm`,
        detail: guest.fear ? "Walk over, then comfort them" : "Calm for this wave",
        done: !guest.fear,
        urgent: guest.fear > 0,
        x: guest.x,
        y: guest.y,
      };
    }
    return {
      id: guest.name,
      label: guest.cared ? `${guest.name} is settled` : `${guest.name} needs care`,
      detail: guest.cared ? "Settled for the day" : state.supplies < 1 ? "No supplies left to spend" : "Walk to the bed, then care for them",
      done: guest.cared,
      urgent: !guest.cared,
      x: guest.x,
      y: guest.y,
    };
  });

  if (state.phase === "morning") {
    const chores = state.chores.length ? state.chores : STATIONS.map((station) => ({ ...station, done: false }));
    const tasks = chores.map((chore) => ({
      id: chore.id,
      label: chore.done ? `${chore.name} — done` : chore.name,
      detail: chore.done ? "Finished" : "Walk up and do it, or wait for a helper",
      done: Boolean(chore.done),
      urgent: !chore.done,
      x: chore.x,
      y: chore.y,
    }));
    const left = tasks.filter((task) => !task.done).length;
    const chore = chores
      .filter((item) => !item.done && distance(state.player, item) <= REACH)
      .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
    return {
      objective: left
        ? `${left} morning ${left === 1 ? "chore needs" : "chores need"} you before the next day.`
        : "The inn is restocked and repaired. Begin the new day when you are ready.",
      here,
      action: chore ? chore.name : left ? "Move to a chore" : "Chores are done",
      tasks,
    };
  }

  const waiting = guestTasks.filter((task) => !task.done).length;
  let objective;
  let action;
  const guest = state.guests
    .filter((item) => distance(state.player, item) <= REACH)
    .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
  if (state.phase === "night") {
    const afraid = state.guests.filter((item) => item.fear).length;
    if (afraid && state.light < 2) objective = "The lamp is dim and guests are afraid. Tend the light, then stand with them.";
    else if (afraid) objective = `${afraid} ${afraid === 1 ? "guest needs" : "guests need"} comforting before the next wave.`;
    else if (state.light < 2) objective = "The lamp is fading. Walk over and tend it before the next wave.";
    else objective = "The inn is holding. Face the next wave when you are ready.";
    action = !guest ? "Move closer to a guest" : guest.fear ? `Comfort ${guest.name}` : `${guest.name} is calm`;
    return { objective, here, action, tasks: [lampTask, ...guestTasks] };
  }

  if (!waiting) objective = "Everyone is settled. Tend the lamp, then welcome the night.";
  else if (state.supplies < 1) objective = "Supplies are gone, so no more guest care until morning.";
  else objective = `Care for ${waiting} ${waiting === 1 ? "guest" : "guests"} before the sea fret rolls in.`;
  action = !guest ? "Move closer to a guest" : guest.cared ? `${guest.name} is settled` : `Care for ${guest.name}`;
  return { objective, here, action, tasks: [...guestTasks, lampTask] };
}
