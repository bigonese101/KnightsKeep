# Knight's Keep

A single-player strategy game that mixes city building, tower defense and real-time strategy. Build a town by day, hold it by night, and survive twelve nights.

## Play

Open `index.html` in a browser on Mac or Windows. There is nothing to install and it works offline.

## Change the game

| File | What it holds |
| --- | --- |
| `src/sim.js` | All the rules: economy, raiders, towers, soldiers, balance tables |
| `src/art.js` | Every building and character, drawn in code |
| `src/saves.js` | Saved towns: this browser, the player's Claude storage, and files |
| `src/game.js` | Screen, controls, sound and panels |
| `src/index.template.html` | Page layout and styles |

After a change, rebuild `index.html` (needs Python 3):

    python3 build.py

## Tests

These need Node.js.

    node tests/walls.js        # walls stop everyone, gateways let your people through
    node tests/soldiers.js     # soldiers reach where they are sent on 200 maps
    node tests/bot.js normal   # simulated players, for tuning (easy, normal or hard)

## Fonts

Grenze Gotisch and Alegreya Sans are bundled. Their licences are in `fonts/`.
