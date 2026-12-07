import { act, guestInfo, isContent, newGame } from "./game.js";

const root = document.querySelector("#game");
let state = newGame();

const button = (action, label, disabled = false, extra = "") =>
  `<button class="game-button ${extra}" data-action="${action}" ${disabled ? "disabled" : ""}>${label}</button>`;

function guestCard(guest, index) {
  const info = guestInfo[index];
  const content = isContent(guest, index);
  return `<article class="guest-card">
    <div class="guest-top"><span class="guest-avatar avatar-${index}">${info.icon}</span><span class="guest-status ${content ? "content" : ""}">${content ? "● CONTENT" : "○ NEEDS CARE"}</span></div>
    <p class="guest-type">${info.type}</p><h4>${info.name}</h4><p class="guest-detail">${info.detail}</p>
    <p class="guest-wish">WISHES FOR <strong>${info.wish}</strong></p>
    <div class="guest-actions">
      <button data-action="feed" data-index="${index}" ${guest.fed || state.supplies < 1 ? "disabled" : ""}>${guest.fed ? "Fed ✓" : "Feed · 1 supply"}</button>
      <button data-action="listen" data-index="${index}" ${guest.heard ? "disabled" : ""}>${guest.heard ? "Heard ✓" : "Listen"}</button>
    </div>
  </article>`;
}

function dayView() {
  return `<div class="game-title-row"><div><p class="game-overline">☼ &nbsp; DAY ${state.day} · THE INN IS OPEN</p><h3>A little kindness goes a long way.</h3><p>Get to know your guests. Each one has a wish; meeting it makes the night gentler.</p></div><span class="phase-symbol">☼</span></div>
    <div class="guest-grid">${state.guests.map(guestCard).join("")}</div>
    <div class="game-bottom"><p>Take your time. When you’re ready, prepare for dusk.</p>${button("advance", "Welcome the dusk <span>→</span>", false, "primary")}</div>`;
}

function duskView() {
  const upgrades = [
    ["ward", "✳", "Hang a ward", "A protective charm helps hold the fog at bay.", "2 supplies", state.supplies < 2],
    ["path", "✦", "Light the path", "Lanterns help keep the darkness at a distance.", "1 oil", state.oil < 1],
    ["room", "⌂", "Make a cozy room", "A warm room keeps guests from growing frightened.", "2 supplies", state.supplies < 2],
  ];
  return `<div class="game-title-row"><div><p class="game-overline">✳ &nbsp; DUSK · TIME TO PREPARE</p><h3>Make the inn feel like home.</h3><p>Choose your preparations wisely. Upgrades stay with the inn between nights.</p></div><span class="phase-symbol">✳</span></div>
    <div class="upgrade-grid">${upgrades.map(([key, icon, name, description, cost, unavailable]) => `<article class="upgrade-card"><span class="upgrade-icon">${icon}</span><h4>${name}</h4><p>${description}</p>${button(key, state.upgrades[key] ? "Built ✓" : `Build · ${cost}`, state.upgrades[key] || unavailable)}</article>`).join("")}</div>
    <div class="game-bottom"><p>The fog won’t wait forever.</p>${button("advance", "Night falls <span>→</span>", false, "primary")}</div>`;
}

function nightView() {
  return `<div class="game-title-row"><div><p class="game-overline">☾ &nbsp; NIGHT · MOMENT ${state.turn + 1} OF 3</p><h3>The fog is at the door.</h3><p>Choose one action each moment. The lamp dims after every choice; your preparations and cared-for guests help hold back the fog.</p></div><span class="phase-symbol">☾</span></div>
    <div class="night-panel"><div class="night-lamp"><span>✦</span><p>LAMP LIGHT</p><strong>${state.lamp} <small>/ 4</small></strong></div><div class="night-actions">
      <div><h4>Tend the lamp</h4><p>Spend 1 oil to add 2 light, up to 4.</p>${button("lamp", "Add oil", state.oil < 1)}</div>
      <div><h4>Comfort the guests</h4><p>Reduce everyone’s fear by one.</p>${button("calm", "Gather close")}</div>
      <div><h4>Hold the door</h4><p>Block more fog for this moment.</p>${button("door", "Hold fast")}</div>
    </div></div><p class="night-hint">The haunting grows stronger for each guest whose wish was missed. Elowen’s untold story adds extra unrest.</p>`;
}

function morningView() {
  const { losses, frightened, unhappy, ghost } = state.recap;
  return `<div class="morning-panel"><span class="morning-sun">☼</span><p class="game-overline">MORNING · YOU MADE IT</p><h3>The sun finds its way back.</h3><p>The kettle is on again. Whatever the night brought, there is always room to begin anew.</p>
    <div class="recap-grid"><div><strong>${losses}</strong><span>SUPPLIES LOST</span></div><div><strong>${frightened}</strong><span>GUESTS FRIGHTENED</span></div><div><strong>${3 - unhappy}/3</strong><span>WISHES MET</span></div></div>
    <p class="recap-story">${ghost ? "Elowen’s story was heard. Her memory brought a little peace to the night." : "Elowen’s story went unheard, and her restless memory stirred the fog."} ${losses ? "The pantry is a little lighter, but everyone is safe." : "The inn held fast and the pantry survived the night."}</p>
    ${button("advance", "Begin a new day <span>→</span>", false, "primary")}</div>`;
}

function render() {
  const phaseNames = { day: "DAY", dusk: "DUSK", night: "NIGHT", morning: "MORNING" };
  root.innerHTML = `<div class="game-topbar"><div><span class="game-top-icon">✳</span> THE LAST LIGHT INN <span class="topbar-muted">/ DAY ${state.day}</span></div><span class="phase-chip"><span></span> ${phaseNames[state.phase]}</span></div>
    <div class="game-body"><div class="resource-bar"><span><b>✿</b> ${state.supplies} SUPPLIES</span><span><b>✦</b> ${state.oil} OIL</span><span><b>☼</b> ${state.lamp} LIGHT</span></div>
    ${state.phase === "day" ? dayView() : state.phase === "dusk" ? duskView() : state.phase === "night" ? nightView() : morningView()}
    <div class="game-log"><span>✧ &nbsp; INN JOURNAL</span><p>${state.log[0]}</p></div></div>`;
}

root.addEventListener("click", (event) => {
  const target = event.target.closest("button[data-action]");
  if (!target || target.disabled) return;
  const next = act(state, target.dataset.action, target.dataset.index === undefined ? undefined : Number(target.dataset.index));
  if (next !== state) {
    state = next;
    render();
  }
});

render();
