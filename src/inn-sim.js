// The inn simulation is the beating heart of Gloam's isometric slice.
//
// The world is split into three areas that are wired together by portals:
//   AREA.EXTERIOR - the yard, garden, woodpile and road the haunts drift in from.
//   AREA.GROUND   - the common room: hearth, pantry, oil, bar and the front door.
//   AREA.UPPER    - the guest floor: the beds your guests sleep in.
//
// The front door links the yard and the common room. The stairs link the common
// room and the guest floor. Everything that walks (you, your helpers, the haunts)
// follows the same route planner: walk to a portal, cross it, keep walking.
//
// A day runs Day -> Dusk -> Night -> Morning, then rolls into the next day:
//   Day     - climb the stairs and settle your guests before the light goes.
//   Dusk    - build preparations and feed the hearth.
//   Night   - haunts drift in from the road. Stand in the light to banish them;
//             a dark inn cannot drive anything back.
//   Morning - restock, harvest, fetch oil, split wood and repair the shutter.
// Everything here is plain data so it can be tested without a browser.

export const ROOM_SIZE = 8;

export const AREA = { EXTERIOR: 0, GROUND: 1, UPPER: 2 };
export const AREA_NAME = {
  [AREA.EXTERIOR]: "the yard",
  [AREA.GROUND]: "the common room",
  [AREA.UPPER]: "the guest floor",
};

export const AREA_BOUNDS = {
  [AREA.EXTERIOR]: { x0: -3, y0: 8.35, x1: 8.8, y1: 11.55 },
  [AREA.GROUND]: { x0: 0.3, y0: 0.4, x1: 7.7, y1: 7.7 },
  [AREA.UPPER]: { x0: 0.3, y0: 0.4, x1: 7.7, y1: 7.7 },
};

export const FIRE = { x: 0.7, y: 5.15, area: AREA.GROUND };
export const LAMP = FIRE;

export const STATIONS = [
  { id: "pantry", name: "Restock pantry", place: "the pantry", x: 6.4, y: 5.9, area: AREA.GROUND },
  { id: "garden", name: "Harvest the garden", place: "the garden", x: -1.8, y: 8.8, area: AREA.EXTERIOR },
  { id: "oil", name: "Fetch oil", place: "the oil cask", x: 0.7, y: 6.3, area: AREA.GROUND },
  { id: "woodpile", name: "Split firewood", place: "the woodpile", x: 6.5, y: 9.4, area: AREA.EXTERIOR },
  { id: "shutter", name: "Repair shutter", place: "the shutter", x: 3.15, y: 0.7, area: AREA.GROUND },
];

export const UPGRADES = {
  ward: {
    name: "Hang a ward",
    cost: { supplies: 2 },
    detail: "Haunts drift slower through the night.",
  },
  lanterns: {
    name: "Light the path",
    cost: { oil: 1 },
    detail: "The fire keeps its light for longer.",
  },
  cozy: {
    name: "Make a cozy room",
    cost: { supplies: 2 },
    detail: "Frightened guests settle as the night wears on.",
  },
};

const GUESTS = [
  { name: "Mabel", x: 1.9, y: 1.6, area: AREA.UPPER },
  { name: "Finn", x: 5.1, y: 1.6, area: AREA.UPPER },
  { name: "Elowen", x: 5.2, y: 5.2, area: AREA.UPPER },
];

// The portals stitch the areas together. `from` is where a walker stands before
// crossing; `to` is where they arrive on the far side.
const LINKS = [
  { portal: "door", name: "the front door", from: { area: AREA.GROUND, x: 4, y: 7.35 }, to: { area: AREA.EXTERIOR, x: 4, y: 8.8 } },
  { portal: "door", name: "the front door", from: { area: AREA.EXTERIOR, x: 4, y: 8.8 }, to: { area: AREA.GROUND, x: 4, y: 7.3 } },
  { portal: "stairs", name: "the stairs", from: { area: AREA.GROUND, x: 0.55, y: 2.1 }, to: { area: AREA.UPPER, x: 0.55, y: 1.1 } },
  { portal: "stairs", name: "the stairs", from: { area: AREA.UPPER, x: 0.55, y: 2.1 }, to: { area: AREA.GROUND, x: 0.55, y: 3.4 } },
];

// Haunts slip in from the fog at these thresholds around the yard.
const GATES = [
  { x: 4, y: 11.2, name: "the road" },
  { x: -2.5, y: 9.8, name: "the garden gate" },
  { x: 8.3, y: 9.2, name: "the shore path" },
];

const REACH = 1.15;
const BANISH_REACH = 1.05;
const BANISH_TIME = 0.7;
const HAUNT_SPEED = 0.62;
const FIRE_TARGET = -1;
const NIGHT = { duration: 45, spawnEvery: 7.5, nextSpawn: 3.5, maxSpawns: 9, fireEvery: 12 };

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function message(state, text) {
  state.message = text;
}

function costLabel(cost) {
  return Object.entries(cost)
    .map(([resource, amount]) => `${amount} ${resource}`)
    .join(" + ");
}

function clampToArea(area, x, y) {
  const bounds = AREA_BOUNDS[area];
  return {
    x: Math.max(bounds.x0, Math.min(bounds.x1, x)),
    y: Math.max(bounds.y0, Math.min(bounds.y1, y)),
  };
}

function linkFrom(area, portal) {
  return LINKS.find((link) => link.portal === portal && link.from.area === area);
}

function portalPath(fromArea, toArea) {
  if (fromArea === toArea) return [];
  if (
    (fromArea === AREA.GROUND && toArea === AREA.EXTERIOR)
    || (fromArea === AREA.EXTERIOR && toArea === AREA.GROUND)
  ) return ["door"];
  if (
    (fromArea === AREA.GROUND && toArea === AREA.UPPER)
    || (fromArea === AREA.UPPER && toArea === AREA.GROUND)
  ) return ["stairs"];
  return fromArea === AREA.EXTERIOR ? ["door", "stairs"] : ["stairs", "door"];
}

function buildRoute(fromArea, goal) {
  const route = [];
  let area = fromArea;
  for (const portal of portalPath(fromArea, goal.area)) {
    const link = linkFrom(area, portal);
    route.push({ area: link.from.area, x: link.from.x, y: link.from.y, link });
    area = link.to.area;
  }
  route.push({ area: goal.area, x: goal.x, y: goal.y });
  return route;
}

function moveToward(actor, target, amount) {
  const d = distance(actor, target);
  if (d <= amount || d === 0) {
    actor.x = target.x;
    actor.y = target.y;
    return true;
  }
  actor.x += (target.x - actor.x) * amount / d;
  actor.y += (target.y - actor.y) * amount / d;
  return false;
}

function advanceRoute(actor, speed, dt) {
  const route = actor.route;
  if (!route || !route.length) return true;
  while (route.length && route[0].area !== actor.area) route.shift();
  if (!route.length) return true;
  const waypoint = route[0];
  if (waypoint.link) {
    const gap = distance(actor, waypoint);
    if (gap > 0.1) {
      moveToward(actor, waypoint, Math.min(speed * dt, gap));
      return false;
    }
    actor.area = waypoint.link.to.area;
    actor.x = waypoint.link.to.x;
    actor.y = waypoint.link.to.y;
    route.shift();
    return false;
  }
  const gap = distance(actor, waypoint);
  if (gap <= 0.08) {
    actor.x = waypoint.x;
    actor.y = waypoint.y;
    route.shift();
    return route.length === 0;
  }
  moveToward(actor, waypoint, Math.min(speed * dt, gap));
  return false;
}

// Walk an actor toward a goal that may live on another floor. Same-area moves
// are a straight line; cross-area moves go through the right portals.
function moveActorTo(actor, goal, speed, dt) {
  if (actor.area === goal.area) {
    actor.route = null;
    actor.goalKey = null;
    const gap = distance(actor, goal);
    if (gap <= 0.08) {
      actor.x = goal.x;
      actor.y = goal.y;
      return true;
    }
    moveToward(actor, goal, Math.min(speed * dt, gap));
    return false;
  }
  const key = `${goal.area}:${goal.x.toFixed(2)}:${goal.y.toFixed(2)}`;
  if (actor.goalKey !== key || !actor.route) {
    actor.goalKey = key;
    actor.route = buildRoute(actor.area, goal);
  }
  return advanceRoute(actor, speed, dt);
}

function inPortalZone(actor) {
  if (actor.area === AREA.GROUND) {
    if (actor.x > 2.8 && actor.x < 5.2 && actor.y > 7.2) return true;
    if (actor.x < 1 && actor.y > 1 && actor.y < 3.6) return true;
  } else if (actor.area === AREA.EXTERIOR) {
    if (actor.x > 2.8 && actor.x < 5.2 && actor.y < 9.1) return true;
  } else if (actor.area === AREA.UPPER) {
    if (actor.x < 1 && actor.y > 1 && actor.y < 3.6) return true;
  }
  return false;
}

function crossPortal(state, actor, area, x, y, name) {
  actor.area = area;
  actor.x = x;
  actor.y = y;
  actor.target = null;
  actor.route = null;
  actor.goalKey = null;
  actor.portalLock = name;
  if (actor === state.player && state.phase === "night") {
    message(state, `You slip through ${name} in the dark.`);
  }
}

// Keyboard movement crosses a portal when you keep walking into it. The lock
// means you have to step clear of the threshold before it can trigger again.
function maybeCrossPortal(state, actor, dx, dy) {
  if (actor.portalLock) {
    if (!inPortalZone(actor)) actor.portalLock = null;
    return;
  }
  const area = actor.area;
  if (area === AREA.GROUND && dy > 0 && actor.y > 7.4 && actor.x > 3 && actor.x < 5.1) {
    crossPortal(state, actor, AREA.EXTERIOR, 4, 8.8, "the front door");
    return;
  }
  if (area === AREA.EXTERIOR && dy < 0 && actor.y < 8.85 && actor.x > 3 && actor.x < 5.1) {
    crossPortal(state, actor, AREA.GROUND, 4, 7.3, "the front door");
    return;
  }
  if (area === AREA.GROUND && dy < 0 && actor.x < 0.85 && actor.y > 1.2 && actor.y < 3.2) {
    crossPortal(state, actor, AREA.UPPER, 0.55, 1.1, "the stairs");
    return;
  }
  if (area === AREA.UPPER && dy > 0 && actor.x < 0.85 && actor.y > 1.2 && actor.y < 3.2) {
    crossPortal(state, actor, AREA.GROUND, 0.55, 3.4, "the stairs");
  }
}

export function createInn() {
  return {
    day: 1,
    phase: "day",
    turn: 0,
    supplies: 6,
    oil: 4,
    light: 2,
    player: {
      area: AREA.GROUND, x: 3.4, y: 6.4, target: null, route: null, goalKey: null, portalLock: null,
    },
    bots: ["Fern", "Moss", "Pip"].map((name, i) => ({
      name, area: AREA.GROUND, x: 2.4 + i, y: 5.8, guest: i, delay: 6, chore: null, route: null, goalKey: null,
    })),
    guests: GUESTS.map((guest) => ({ ...guest, cared: false, fear: 0 })),
    chores: [],
    upgrades: { ward: false, lanterns: false, cozy: false },
    haunts: [],
    night: null,
    shutterFixed: false,
    nextHauntId: 1,
    recap: null,
    message: "Daytime in the common room. Climb the stairs to your guests, then welcome the dusk.",
  };
}

export function setDestination(state, x, y, area = state.player.area) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const clamped = clampToArea(area, x, y);
  state.player.target = { area, x: clamped.x, y: clamped.y };
  state.player.goalKey = null;
  state.player.route = area === state.player.area ? null : buildRoute(state.player.area, state.player.target);
}

export function movePlayer(state, dx, dy, seconds) {
  const length = Math.hypot(dx, dy);
  if (!length || !Number.isFinite(length) || !Number.isFinite(seconds) || seconds <= 0) return;
  const player = state.player;
  player.target = null;
  player.route = null;
  player.goalKey = null;
  const step = seconds * 2;
  const clamped = clampToArea(player.area, player.x + dx / length * step, player.y + dy / length * step);
  player.x = clamped.x;
  player.y = clamped.y;
  maybeCrossPortal(state, player, dx, dy);
}

// Big time jumps are split into small ticks so haunts still arrive at believable
// moments even when callers (or tests) hand us a whole second at once.
export function updateInn(state, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  let remaining = Math.min(seconds, 120);
  while (remaining > 0) {
    const dt = Math.min(remaining, 0.1);
    tick(state, dt);
    remaining -= dt;
  }
}

function tick(state, dt) {
  const player = state.player;
  if (player.target) {
    const arrived = moveActorTo(player, player.target, 2, dt);
    if (arrived) {
      player.target = null;
      player.goalKey = null;
    }
  }
  updateBots(state, dt);
  if (state.phase === "night" && state.night) nightTick(state, dt);
}

function updateBots(state, dt) {
  for (const bot of state.bots) {
    if (state.phase === "morning") {
      const assigned = state.chores.find((chore) => chore.id === bot.chore && !chore.done);
      const chore = assigned || state.chores.find((item) => !item.done);
      if (!chore) continue;
      const arrived = moveActorTo(bot, { area: chore.area, x: chore.x, y: chore.y }, 1.15, dt);
      if (arrived) finishChore(state, chore, bot.name);
      continue;
    }

    const guest = state.guests[bot.guest];

    if (state.phase === "day") {
      if (bot.delay > 0) {
        bot.delay = Math.max(0, bot.delay - dt);
        continue;
      }
      const arrived = moveActorTo(bot, { area: guest.area, x: guest.x, y: guest.y }, 1.2, dt);
      if (arrived && !guest.cared && state.supplies > 0) {
        state.supplies--;
        guest.cared = true;
        message(state, `${bot.name} cared for ${guest.name}.`);
      }
      continue;
    }

    if (state.phase === "dusk") {
      const index = state.bots.indexOf(bot);
      const goal = { area: AREA.GROUND, x: 1.4 + index * 0.7, y: 6.2 };
      moveActorTo(bot, goal, 1.3, dt);
      continue;
    }

    if (state.phase === "night") {
      const threat = state.haunts
        .filter((haunt) => haunt.area === bot.area && (haunt.target === bot.guest || distance(haunt, guest) < 2.4))
        .sort((a, b) => distance(bot, a) - distance(bot, b))[0];
      bot.route = null;
      bot.goalKey = null;
      if (threat) {
        const gap = distance(bot, threat);
        if (gap > 0.65) moveToward(bot, threat, Math.min(dt * 1.15, gap - 0.65));
      } else {
        moveActorTo(bot, { area: guest.area, x: guest.x, y: guest.y }, 1.1, dt);
      }
    }
  }
}

function pickTarget(state, spawned) {
  if (spawned % 4 === 3) return FIRE_TARGET;
  const uncared = state.guests.map((guest, index) => (guest.cared ? -1 : index)).filter((index) => index >= 0);
  const pool = uncared.length ? uncared : [0, 1, 2];
  return pool[spawned % pool.length];
}

function hauntGoal(state, target) {
  if (target === FIRE_TARGET) return { area: FIRE.area, x: FIRE.x, y: FIRE.y };
  const guest = state.guests[target];
  return { area: guest.area, x: guest.x, y: guest.y };
}

function spawnHaunt(state) {
  const night = state.night;
  const gate = GATES[night.spawned % GATES.length];
  const target = pickTarget(state, night.spawned);
  const jitter = ((night.spawned % 3) - 1) * 0.3;
  const haunt = {
    id: state.nextHauntId++,
    area: AREA.EXTERIOR,
    x: gate.x + jitter,
    y: gate.y - jitter * 0.5,
    target,
    dwell: 0,
    route: null,
    goalKey: null,
  };
  state.haunts.push(haunt);
  const toward = target === FIRE_TARGET ? "the hearth" : state.guests[target].name;
  message(state, `Something drifts in from ${gate.name}, drawn toward ${toward}.`);
}

function resolveHaunt(state, haunt) {
  const index = state.haunts.indexOf(haunt);
  if (index >= 0) state.haunts.splice(index, 1);
  state.night.escaped++;
  if (haunt.target === FIRE_TARGET) {
    state.light = Math.max(0, state.light - 1);
    message(state, "A haunt smothers the fire. The inn falls darker.");
    return;
  }
  const guest = state.guests[haunt.target];
  guest.fear = Math.min(6, guest.fear + 1);
  message(state, `A haunt reaches ${guest.name}. Their fear deepens.`);
}

function banishHaunt(state, haunt, who) {
  const index = state.haunts.indexOf(haunt);
  if (index >= 0) state.haunts.splice(index, 1);
  state.night.banished++;
  message(state, who === "You"
    ? "You stand in the light, and the haunt thins to mist."
    : `${who} drives a haunt back into the fog.`);
}

function nightTick(state, dt) {
  const night = state.night;
  night.time += dt;

  while (night.spawned < night.maxSpawns && night.time >= night.nextSpawn && state.haunts.length < 3) {
    spawnHaunt(state);
    night.spawned++;
    night.nextSpawn += night.spawnEvery;
  }

  const speed = HAUNT_SPEED
    * (state.upgrades.ward ? 0.75 : 1)
    * (state.light > 0 ? 1 : 1.6);
  for (const haunt of [...state.haunts]) {
    const goal = hauntGoal(state, haunt.target);
    if (haunt.area === goal.area) {
      const gap = distance(haunt, goal);
      if (gap <= 0.5) {
        resolveHaunt(state, haunt);
        continue;
      }
      moveToward(haunt, goal, Math.min(speed * dt, gap));
    } else {
      moveActorTo(haunt, goal, speed, dt);
    }
  }

  if (state.light > 0) {
    const keepers = [
      { actor: state.player, name: "You" },
      ...state.bots.map((bot) => ({ actor: bot, name: bot.name })),
    ];
    for (const haunt of [...state.haunts]) {
      const near = keepers.find((keeper) => keeper.actor.area === haunt.area && distance(keeper.actor, haunt) <= BANISH_REACH);
      if (near) {
        haunt.dwell += dt;
        if (haunt.dwell >= BANISH_TIME) banishHaunt(state, haunt, near.name);
      } else {
        haunt.dwell = 0;
      }
    }
  } else {
    for (const haunt of state.haunts) haunt.dwell = 0;
  }

  if (state.light > 0) {
    night.fireTimer += dt;
    if (night.fireTimer >= night.fireEvery) {
      night.fireTimer -= night.fireEvery;
      state.light--;
      message(state, state.light > 0
        ? "The hearth sinks lower. Feed it before it dies."
        : "The fire gutters out. In the dark, haunts cannot be driven back.");
    }
  }

  if (state.upgrades.cozy) {
    night.cozyTimer = (night.cozyTimer || 0) + dt;
    if (night.cozyTimer >= 5) {
      night.cozyTimer -= 5;
      const scared = state.guests.find((guest) => guest.fear > 0);
      if (scared) scared.fear--;
    }
  }

  if (night.time >= night.duration) dawn(state);
}

function startNight(state) {
  state.phase = "night";
  state.turn = 0;
  state.light = state.shutterFixed ? 3 : 2;
  state.haunts = [];
  state.night = {
    time: 0,
    duration: NIGHT.duration,
    spawnEvery: NIGHT.spawnEvery * (state.upgrades.ward ? 1.15 : 1),
    nextSpawn: NIGHT.nextSpawn,
    maxSpawns: NIGHT.maxSpawns,
    spawned: 0,
    fireEvery: NIGHT.fireEvery * (state.upgrades.lanterns ? 1.5 : 1),
    fireTimer: 0,
    cozyTimer: 0,
    banished: 0,
    escaped: 0,
  };
  message(state, "Night falls. Haunts are on the road. Keep the hearth burning and guard your guests.");
}

function dawn(state) {
  const night = state.night;
  state.haunts = [];
  state.night = null;
  state.phase = "morning";
  state.shutterFixed = false;
  state.chores = STATIONS.map((station) => ({ ...station, done: false }));
  state.bots.forEach((bot, index) => {
    bot.chore = STATIONS[index].id;
    bot.delay = 0;
    bot.route = null;
    bot.goalKey = null;
  });
  const frightened = state.guests.filter((guest) => guest.fear > 0).length;
  state.recap = { banished: night.banished, escaped: night.escaped, frightened, day: state.day };
  const held = night.banished === 1 ? "1 haunt" : `${night.banished} haunts`;
  const slipped = night.escaped ? `, but ${night.escaped} got through` : "";
  message(state, `Dawn. You drove back ${held}${slipped}. Restock, harvest, split wood and repair the inn.`);
}

export function careForGuest(state) {
  const nearby = state.guests
    .filter((guest) => guest.area === state.player.area && distance(state.player, guest) <= REACH)
    .sort((a, b) => distance(state.player, a) - distance(state.player, b));
  const guest = nearby[0];

  if (state.phase === "night") {
    if (!guest) {
      const haunt = state.haunts.find((item) => item.area === state.player.area && distance(state.player, item) <= REACH);
      if (haunt) return message(state, "You hold your nerve in the light. Keep close to drive it back.");
      return message(state, state.player.area === AREA.UPPER ? "Move closer to a guest to comfort them." : "Your guests are upstairs. Climb the stairs to reach them.");
    }
    if (!guest.fear) return message(state, `${guest.name} is holding up well.`);
    guest.fear--;
    message(state, `You comfort ${guest.name}.`);
    return;
  }

  if (state.phase === "morning") {
    return message(state, "The guests are resting. See to the chores.");
  }

  if (!guest) {
    return message(state, state.player.area === AREA.UPPER ? "Move closer to a guest to help them." : "Your guests are upstairs. Climb the stairs to reach them.");
  }
  if (guest.cared) return message(state, `${guest.name} is already settled.`);
  if (state.supplies < 1) return message(state, "The pantry is empty. No more guest care until morning.");
  state.supplies--;
  guest.cared = true;
  message(state, `You care for ${guest.name}.`);
}

function finishChore(state, chore, who) {
  if (chore.done) return;
  chore.done = true;
  if (chore.id === "pantry") state.supplies += 4;
  if (chore.id === "garden") state.supplies += 2;
  if (chore.id === "oil") state.oil += 3;
  if (chore.id === "woodpile") state.oil += 2;
  if (chore.id === "shutter") {
    state.shutterFixed = true;
    message(state, `${who} repaired the shutter. The next night will start brighter.`);
    return;
  }
  message(state, `${who} finished: ${chore.name}.`);
}

export function doChore(state) {
  if (state.phase !== "morning") return message(state, "Chores wait until morning.");
  const chore = state.chores
    .filter((item) => !item.done && item.area === state.player.area && distance(state.player, item) <= REACH)
    .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
  if (!chore) return message(state, "Move closer to an unfinished chore.");
  finishChore(state, chore, "You");
}

export function tendLamp(state) {
  if (state.player.area !== FIRE.area) return message(state, "The hearth is down in the common room. Climb the stairs and head below.");
  if (distance(state.player, FIRE) > REACH) return message(state, "Move closer to the hearth to tend the fire.");
  if (state.light >= 3) return message(state, "The fire is already roaring.");
  if (state.oil < 1) return message(state, "There is no oil left to feed the fire.");
  state.oil--;
  state.light = 3;
  message(state, "You feed the fire. Its light pushes back the dark.");
}

export function buildUpgrade(state, id) {
  const upgrade = UPGRADES[id];
  if (!upgrade) return message(state, "That preparation is unknown.");
  if (state.phase !== "dusk") return message(state, "Preparations are made at dusk.");
  if (state.upgrades[id]) return message(state, `${upgrade.name} is already in place.`);
  for (const [resource, amount] of Object.entries(upgrade.cost)) {
    if (state[resource] < amount) return message(state, `Not enough ${resource} for ${upgrade.name}.`);
  }
  for (const [resource, amount] of Object.entries(upgrade.cost)) state[resource] -= amount;
  state.upgrades[id] = true;
  message(state, `${upgrade.name} — ready for the night.`);
}

export function advanceInn(state) {
  if (state.phase === "day") {
    state.phase = "dusk";
    message(state, "Dusk settles over the headland. Build your preparations, then welcome the night.");
  } else if (state.phase === "dusk") {
    startNight(state);
  } else if (state.phase === "night") {
    message(state, "The night has its hold on the inn. Keep the fire lit until dawn.");
  } else if (state.phase === "morning") {
    if (state.chores.some((chore) => !chore.done)) {
      message(state, "Finish restocking and repairs before the new day begins.");
      return;
    }
    state.day++;
    state.phase = "day";
    state.turn = 0;
    state.light = 2;
    state.chores = [];
    state.recap = null;
    state.guests.forEach((guest) => { guest.cared = false; guest.fear = 0; });
    state.bots.forEach((bot) => { bot.delay = 6; bot.route = null; bot.goalKey = null; });
    message(state, "A new day begins. The kettle is on.");
  }
}

function nearest(state, spots) {
  return spots
    .map((spot, index) => ({ ...spot, index, d: distance(state.player, spot) }))
    .sort((a, b) => a.d - b.d || a.index - b.index)[0];
}

function placeList(state) {
  return [
    { id: "fire", name: "the hearth", x: FIRE.x, y: FIRE.y, area: FIRE.area },
    ...state.guests.map((guest) => ({ id: guest.name, name: guest.name, x: guest.x, y: guest.y, area: guest.area })),
    ...STATIONS.map((station) => ({ id: station.id, name: station.place, x: station.x, y: station.y, area: station.area })),
  ];
}

function fireTask(state) {
  const label = state.light >= 2 ? "steady" : state.light > 0 ? "low" : "out";
  return {
    id: "fire",
    label: `Hearth fire is ${label} · ${state.light}/3`,
    detail: state.light >= 3
      ? "Already roaring"
      : state.oil < 1
        ? "No oil left to feed it"
        : "Walk to the hearth, then spend 1 oil",
    done: state.light >= 3,
    urgent: state.phase === "night" && state.light < 2,
    x: FIRE.x,
    y: FIRE.y,
    area: FIRE.area,
  };
}

function guestTask(state, guest) {
  if (state.phase === "night") {
    return {
      id: guest.name,
      label: guest.fear ? `${guest.name} is frightened` : `${guest.name} is calm`,
      detail: guest.fear ? "Walk over, then comfort them" : "Safe for now",
      done: !guest.fear,
      urgent: guest.fear > 0,
      x: guest.x,
      y: guest.y,
      area: guest.area,
    };
  }
  return {
    id: guest.name,
    label: guest.cared ? `${guest.name} is settled` : `${guest.name} needs care`,
    detail: guest.cared ? "Settled for now" : state.supplies < 1 ? "The pantry is empty" : "Climb the stairs, then care for them",
    done: guest.cared,
    urgent: !guest.cared,
    x: guest.x,
    y: guest.y,
    area: guest.area,
  };
}

function hauntTasks(state) {
  return state.haunts.map((haunt) => {
    const toward = haunt.target === FIRE_TARGET ? "the hearth" : state.guests[haunt.target].name;
    return {
      id: `haunt-${haunt.id}`,
      label: `A haunt creeps toward ${toward}`,
      detail: state.light > 0 ? "Stand beside it in the light" : "The fire is out — relight it first",
      done: false,
      urgent: true,
      x: haunt.x,
      y: haunt.y,
      area: haunt.area,
    };
  });
}

export function innGuide(state) {
  const places = placeList(state);
  const sameArea = places.filter((spot) => spot.area === state.player.area);
  const pool = sameArea.length ? sameArea : places;
  const closest = nearest(state, pool);
  const at = pool
    .map((spot) => ({ ...spot, d: distance(state.player, spot) }))
    .filter((spot) => spot.d <= REACH)
    .sort((a, b) => a.d - b.d)[0];
  const where = state.player.area === AREA.UPPER ? "upstairs"
    : state.player.area === AREA.EXTERIOR ? "out in the yard"
      : "in the common room";
  const here = at
    ? `You are ${where}, at ${at.name}.`
    : closest ? `You are ${where}, nearest ${closest.name}.` : `You are ${where}.`;

  if (state.phase === "morning") {
    const chores = state.chores.length ? state.chores : STATIONS.map((station) => ({ ...station, done: false }));
    const tasks = chores.map((chore) => ({
      id: chore.id,
      label: chore.done ? `${chore.name} — done` : chore.name,
      detail: chore.done ? "Finished" : chore.area === state.player.area ? "Walk up and do it, or wait for a helper" : "Across the inn — walk there, or wait for a helper",
      done: Boolean(chore.done),
      urgent: !chore.done,
      x: chore.x,
      y: chore.y,
      area: chore.area,
    }));
    const left = tasks.filter((task) => !task.done).length;
    const chore = chores
      .filter((item) => !item.done && item.area === state.player.area && distance(state.player, item) <= REACH)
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

  if (state.phase === "night") {
    const afraid = state.guests.filter((guest) => guest.fear > 0).length;
    let objective;
    if (!state.light && state.haunts.length) {
      objective = "The fire is out. Relight the hearth, or the haunts cannot be driven back.";
    } else if (state.haunts.length) {
      const count = state.haunts.length === 1 ? "A haunt is" : `${state.haunts.length} haunts are`;
      objective = `${count} drifting in from the yard. Stand in the light to banish them.`;
    } else if (state.light < 2) {
      objective = "The fire is fading. Feed it before the next haunt.";
    } else if (afraid) {
      objective = `${afraid} ${afraid === 1 ? "guest needs" : "guests need"} comforting when the fog clears.`;
    } else {
      objective = "The inn is holding. Keep the fire lit until dawn.";
    }
    const nearGuest = state.guests
      .filter((guest) => guest.area === state.player.area && distance(state.player, guest) <= REACH)
      .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
    const nearHaunt = state.haunts.find((haunt) => haunt.area === state.player.area && distance(state.player, haunt) <= REACH);
    const action = nearGuest
      ? nearGuest.fear ? `Comfort ${nearGuest.name}` : `${nearGuest.name} is calm`
      : nearHaunt
        ? "Hold the light"
        : state.haunts.length ? "Move to a haunt" : "Keep watch";
    return {
      objective,
      here,
      action,
      tasks: [fireTask(state), ...hauntTasks(state), ...state.guests.map((guest) => guestTask(state, guest))],
    };
  }

  if (state.phase === "dusk") {
    const tasks = [
      ...Object.entries(UPGRADES).map(([id, upgrade]) => ({
        id,
        label: state.upgrades[id] ? `${upgrade.name} — built` : upgrade.name,
        detail: state.upgrades[id] ? upgrade.detail : `${upgrade.detail} · ${costLabel(upgrade.cost)}`,
        done: state.upgrades[id],
        urgent: !state.upgrades[id],
        action: id,
      })),
      fireTask(state),
    ];
    const built = Object.values(state.upgrades).filter(Boolean).length;
    const nearGuest = state.guests
      .filter((guest) => guest.area === state.player.area && distance(state.player, guest) <= REACH)
      .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
    const action = nearGuest
      ? nearGuest.cared ? `${nearGuest.name} is settled` : `Care for ${nearGuest.name}`
      : "Settle a guest";
    return {
      objective: built >= Object.keys(UPGRADES).length
        ? "Every preparation is in place. Welcome the night."
        : "Prepare the inn. Build what you can, then welcome the night.",
      here,
      action,
      tasks,
    };
  }

  const waiting = state.guests.filter((guest) => !guest.cared).length;
  let objective;
  if (!waiting) objective = "Everyone is settled. Welcome the dusk when you are ready.";
  else if (state.supplies < 1) objective = "The pantry is empty. Restock comes at dawn.";
  else objective = `Care for ${waiting} ${waiting === 1 ? "guest" : "guests"} upstairs before dusk.`;
  const nearGuest = state.guests
    .filter((guest) => guest.area === state.player.area && distance(state.player, guest) <= REACH)
    .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
  const action = nearGuest
    ? nearGuest.cared ? `${nearGuest.name} is settled` : `Care for ${nearGuest.name}`
    : waiting ? "Climb the stairs to a guest" : "Everyone is settled";
  return {
    objective,
    here,
    action,
    tasks: [...state.guests.map((guest) => guestTask(state, guest)), fireTask(state)],
  };
}
