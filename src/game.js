export const guestInfo = [
  { name: "Mabel", type: "THE GARDENER", icon: "✿", detail: "A weary gardener who finds comfort in a warm meal.", wish: "a warm meal" },
  { name: "Finn", type: "THE TRAVELER", icon: "✦", detail: "A rain-soaked traveler in need of a friendly ear.", wish: "a friendly ear" },
  { name: "Elowen", type: "THE GHOST", icon: "☾", detail: "A quiet ghost hoping someone remembers her story.", wish: "someone to listen" },
];

export function newGame() {
  return {
    day: 1, phase: "day", supplies: 6, oil: 3, lamp: 2,
    guests: guestInfo.map(() => ({ fed: false, heard: false, fear: 0 })),
    upgrades: { ward: false, path: false, room: false },
    turn: 0, losses: 0, log: ["The kettle is on. Three guests have arrived at the inn."], recap: null,
  };
}

export function isContent(guest, index) {
  return index === 0 ? guest.fed : guest.heard;
}

function log(state, message) {
  state.log = [message, ...state.log].slice(0, 4);
}

// Return a fresh state so callers can render only after valid actions.
export function act(current, action, index) {
  const state = structuredClone(current);
  if (state.phase === "day") {
    const guest = state.guests[index];
    if (action === "feed" && guest && !guest.fed && state.supplies >= 1) {
      state.supplies--;
      guest.fed = true;
      log(state, `${guestInfo[index].name} enjoys a warm bowl of stew.`);
    } else if (action === "listen" && guest && !guest.heard) {
      guest.heard = true;
      log(state, index === 2 ? "Elowen shares a memory of the sea. The room feels a little warmer." : `You spend a quiet moment with ${guestInfo[index].name}.`);
    } else if (action === "advance") {
      state.phase = "dusk";
      log(state, "The sun sinks. There is still time to prepare.");
    } else return current;
  } else if (state.phase === "dusk") {
    const costs = { ward: ["supplies", 2], path: ["oil", 1], room: ["supplies", 2] };
    if (Object.hasOwn(costs, action) && !state.upgrades[action]) {
      const [resource, cost] = costs[action];
      if (state[resource] < cost) return current;
      state[resource] -= cost;
      state.upgrades[action] = true;
      log(state, { ward: "A protective ward hangs by the door.", path: "Lanterns light the path through the fog.", room: "Blankets and a fire make a room feel safe." }[action]);
    } else if (action === "advance") {
      state.phase = "night";
      state.turn = 0;
      log(state, "The fog gathers. Something is coming toward the inn.");
    } else return current;
  } else if (state.phase === "night") {
    if (action === "lamp" && state.oil > 0) {
      state.oil--;
      state.lamp = Math.min(4, state.lamp + 2);
      log(state, "You feed the lighthouse lamp. Its beam cuts through the fog.");
    } else if (action === "calm") {
      state.guests.forEach((guest) => { guest.fear = Math.max(0, guest.fear - 1); });
      log(state, "You gather the guests and remind them they are safe.");
    } else if (action === "door") {
      log(state, "You brace the door against the thing outside.");
    } else return current;

    const unhappy = state.guests.filter((guest, i) => !isContent(guest, i)).length;
    const pressure = 2 + unhappy + (state.guests[2].heard ? 0 : 1);
    const defense = state.lamp + Number(state.upgrades.ward) + Number(state.upgrades.path) + Number(action === "door") * 2;
    if (defense < pressure) {
      state.guests.forEach((guest) => { guest.fear += state.upgrades.room ? 0 : 1; });
      if (state.supplies > 0) {
        state.supplies--;
        state.losses++;
        log(state, "The fog slips inside. You lose a supply.");
      } else {
        log(state, "The fog slips inside, but there are no supplies left to lose.");
      }
    } else {
      log(state, "The inn holds. The light pushes the fog back.");
    }
    state.lamp = Math.max(0, state.lamp - 1);
    state.turn++;
    if (state.turn === 3) {
      state.phase = "morning";
      const frightened = state.guests.filter((guest) => guest.fear > 0).length;
      state.recap = { unhappy, frightened, losses: state.losses, ghost: state.guests[2].heard };
      log(state, "Morning arrives, soft and slow. Everyone made it through.");
    }
  } else if (state.phase === "morning" && action === "advance") {
    state.day++;
    state.phase = "day";
    state.supplies += 4;
    state.oil += 2;
    state.lamp = 2;
    state.guests = guestInfo.map(() => ({ fed: false, heard: false, fear: 0 }));
    state.turn = 0;
    state.losses = 0;
    state.recap = null;
    log(state, "A new day begins. Fresh supplies arrive at the inn.");
  } else return current;
  return state;
}
