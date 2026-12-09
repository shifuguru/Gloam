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

In the isometric slice, start the inn. The gold ring is you, and the list under the room shows what still needs tending — tap a task to walk there, tap a floor tile, or focus the game and use arrow keys or WASD. Three bot helpers visit and care for guests during the day and guard them at night. Move close to a guest to help or comfort them, or to the lamp to spend oil and restore its light. Start the night when ready, then face three fog waves; the lamp dims after each wave. Morning adds three chores: restock the pantry, fetch oil, and repair the shutter. Helpers finish them if you wait, and the next day cannot begin until they are done.

The original choice-based prototype is available in the expandable section below the game. Both are single-player prototypes; online multiplayer, saving, freeform building, and additional hauntings are not implemented yet. The isometric inn, terrain, and characters are handcrafted pixel art.

## Test

```sh
node --test
```

An independent project by Shifuguru.
