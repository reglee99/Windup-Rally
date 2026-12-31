# Windup Rally

A 3D kart racer with wind-up tin toys. It runs in the browser on phones, tablets and computers, with nothing to install or build.

![A race through the Lantern Market](docs/screenshot.png)

- Eight racers, three karts and four tracks
- A four-race cup, single races, and time trials against your own ghost
- Drifting, ramp tricks, slipstreaming and eight items
- Two-player split screen on a computer
- Touch, keyboard and gamepad controls

## Put it online with GitHub Pages

1. Create a new repository on GitHub. Pages needs a public one on the free plan.
2. Upload everything in this folder, keeping `index.html` at the top level.
3. Open **Settings > Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute or two the game is at `https://YOUR-NAME.github.io/YOUR-REPOSITORY/`. Open that on your phone.

To play on your own computer, open `index.html` in a browser.

## On a phone

The kart drives itself forward.

| Do this | To |
| --- | --- |
| Slide your left thumb sideways, anywhere on the lower left | Steer |
| Hold **Slide** while steering, then let go | Drift, then boost |
| Tap **Slide** in the air | Trick boost |
| Tap **Item** | Use what you are carrying |

Sideways gives the widest view, but upright works too. For full screen, use **Full screen** on the title screen, or add the page to your home screen (on iPhone: Share, then Add to Home Screen). Once it has loaded from the web, it also opens without a connection.

## On a keyboard

| | One player | Player 1 | Player 2 |
| --- | --- | --- | --- |
| Steer | A D or arrows | A D | Left Right |
| Go / brake | W S or arrows | W S | Up Down |
| Slide or trick | Space or Shift | Space | Right Shift or . |
| Use item | E, X or Enter | E | Enter or / |
| Look back | Q or C | Q | , |
| Pause | Esc or P | Esc or P | Esc or P |

## Changing the game

| File | What is in it |
| --- | --- |
| `js/world.js` | Tracks (`TRACKS`), scenery and shapes |
| `js/karts.js` | Racers (`DRIVERS`), karts (`BODIES`) and their stats |
| `js/race.js` | Driving physics, rivals, items and speeds |
| `js/audio.js` | Sound effects and music, all generated in code |
| `js/game.js` | Drawing, controls, menus and saving |
| `index.html` | Page layout and styles |
| `sw.js` | Offline support. Add any new file to its list |

Best times and ghosts are saved in each player's own browser.

## Credits

Uses [three.js](https://threejs.org) (MIT) and the fonts Shrikhand and Outfit (SIL Open Font License). Their licences are in `vendor/` and `fonts/`.
