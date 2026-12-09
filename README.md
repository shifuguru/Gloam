# Gloam

A small, browser-playable prototype of a lighthouse inn on a haunted coast.

## Run locally

From the project directory, start a static server:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). No dependencies or build step are required.

## GitHub Pages

The site deploys to [shifuguru.github.io/Gloam/](https://shifuguru.github.io/Gloam/) when changes are pushed to `main`. In repository settings, Pages must use **GitHub Actions** as its source. The workflow can also be started manually from the Actions tab.

## Play

Care for three guests during the day, prepare the inn at dusk, and make three choices to survive the night. Your preparations and the guests' moods affect the haunting; the morning recap explains what happened. Start another day to keep playing.

This is a single-player prototype. Multiplayer, voice chat, saving, freeform building, and additional hauntings are not implemented yet.

## Test

```sh
node --test
```
