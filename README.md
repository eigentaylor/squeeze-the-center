# Squeeze the Center

A two-player card game about the center squeeze in ranked-choice voting (instant runoff voting). It is a variant of [*Squeezed!*](https://electorama.com/2026/squeezed/) by **Rob Lanphier**, who created the original game.

**[Play it here](https://eigentaylor.github.io/squeeze-the-center/)**

- **Game:** `index.html`, against an AI, with an optional coach
- **Lab:** `lab.html`, for trying other rules and running simulations
- **Rules:** [RULES.md](RULES.md), for playing with a real deck

## Run it

The site is plain HTML, CSS and JavaScript with no build step. Serve the folder and open http://localhost:8000:

```
python -m http.server
```

Opening `index.html` directly also works, but the page may freeze briefly while the coach thinks.

Run the tests with `node --test` (Node 20 or later).

## Files

| File | Contents |
|---|---|
| `js/engine.js` | Rules, count, AI and coach, shared by the game and the Lab |
| `js/game.js`, `css/game.css` | The game page |
| `js/coach.js`, `js/coach-worker.js` | Run the coach in the background |
| `tests/engine.test.js` | Engine tests |

## Main changes from *Squeezed!*

- Players take turns placing voters face up, instead of choosing three in secret.
- Aces are royals, and there are two jokers.
- Players can swap cards and campaign to change placed voters.
- Royalty loses ties for the fewest votes.
- The first side to win a set number of seats wins the match. If that is Royalty, both players lose.

## License

Squeeze the Center is copyright © 2026 eigentaylor. It is a modified version of *Squeezed!*, copyright © 2026 Rob Lanphier.

It is free software, distributed without warranty under the [GNU Affero General Public License](LICENSE), version 3 or later.

Additional term under section 7(b) of the License, from *Squeezed!*: copies and modified versions must keep the credit to Rob Lanphier, both in the source and in the notice the game displays.
