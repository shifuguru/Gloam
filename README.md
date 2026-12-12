# Gloam

A browser-playable prototype of a lighthouse inn on a haunted coast.

Gloam is planned as a four-player online co-op cozy horror game. Players work together to keep the inn's guests safe from sea haunts through the night, then restock supplies and handle duties, maintenance, and repairs before the next night.

Play: https://shifuguru.github.io/Gloam/

## Run locally

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Open the local address printed by Vite. Build the production site with `npm run build`, and preview it with `npm run preview`.

## GitHub Pages

GitHub Pages serves the source files directly. The isometric game loads Phaser 3.90.0 (MIT) from `vendor/` so it can run without a build step. In repository settings, Pages must use **GitHub Actions** as its source.

## Play

In the isometric slice, the game fills the window. Choose **Enter the inn** to begin. The gold ring is you, and the list under the room shows what needs tending — tap a task to walk there or build it, or tap a floor tile. Focus the game and use arrow keys or WASD on a keyboard. Open the menu (top-left) any time to pause or to load the original choice-based prototype.

The inn is split across three connected areas: the foggy yard out front (garden, well, woodpile and road), the ground-floor common room (hearth, pantry, oil cask, bar and front door), and the guest floor upstairs. Walk through the front door to go in and out, and take the stairs at the corner to reach the beds. The front walls fade away as you move close so you can always see the room.

The day runs in a loop:

- **Day** — climb to the guest floor and settle your guests. Each guest you care for is one fewer the haunts can single out.
- **Dusk** — build preparations (a ward, lanterns along the path, a cozy room), then feed the hearth.
- **Night** — haunts drift in from the road and shore paths toward guests and the hearth. Stand in the firelight on whichever floor they reach to banish them; if the fire goes out, nothing can be driven back. Oil keeps the fire alive.
- **Morning** — restock the pantry, harvest the garden, fetch oil, split wood and repair the shutter before the next day begins. A repaired shutter keeps the sea draft from starting the next night dim. Helpers finish chores if you wait.

Your three helpers care for guests during the day and guard them at night. The original choice-based prototype is available from the in-game menu. Both are single-player prototypes; online multiplayer, saving, and freeform building are not implemented yet. The isometric inn, terrain, characters, and haunts are handcrafted pixel art.

## Test

```sh
node --test
```

An independent project by Shifuguru.
