# Squeeze the Center

A two-player card game about the center squeeze in ranked-choice voting (instant runoff voting). It is a variant of [*Squeezed!*](https://electorama.com/2026/squeezed/) by **Rob Lanphier**, who created the original game.

**[Play it here](https://eigentaylor.github.io/squeeze-the-center/)**

- **Game:** `index.html`, against an AI or a friend online, with an optional coach
- **Tutorial:** choose **Learn to play** on the start screen to play one guided district
- **Lab:** `lab.html`, for trying other rules and running simulations
- **Real deck:** `real-deck.html` explains how to play in person, and `companion.html` is the Phone Companion, which keeps track of the match
- **Rules:** [RULES.md](RULES.md), the full rules

## Run it

The site is plain HTML, CSS and JavaScript with no build step. With Node installed, run this and open the address it shows. There is nothing to install first.

```
npm start
```

Any other web server works too, such as `python -m http.server`.

Opening `index.html` directly also works, but the page may freeze briefly while the coach thinks.

Run the tests with `npm test` (Node 20 or later).

## Play a friend online

Choose **Play a friend online**, pick a color, and send the link. To try it alone, open the link in a second window.

- The player who sends the link is the host. Their browser deals, checks every move, and sends the other player only what that player may see. The host's browser holds both hands, so play with people you trust.
- There is no game server. [PeerJS](https://peerjs.com)'s free service introduces the two browsers, and then they connect directly (WebRTC). This lets each player find out the other's IP address.
- Some networks block direct connections. Switching one player to another network can help.
- Either player can reload the page and carry on, as long as the host keeps the tab.

## Files

| File | Contents |
|---|---|
| `js/engine.js` | Rules, count, AI and coach, shared by the game and the Lab |
| `js/game.js`, `css/game.css` | The game page |
| `js/tutorial.js` | The tutorial: a fixed district on the real table, and what it says at each step |
| `real-deck.html`, `css/deck.css` | How to play with a real deck |
| `companion.html`, `js/companion.js` | The Phone Companion: seats, swaps, campaigns and an animated count for a real-deck match |
| `js/count.js` | The steps of the count, its explanation and the Sankey diagram, shared by the game and the companion |
| `js/legislature.js` | The half circle and its headlines, shared by the game and the companion |
| `js/bar.js`, `css/bar.css` | The vote bar, which shows a district as one strip of votes |
| `js/motion.js` | Shows each move with flying cards |
| `css/fleur.woff2` | The ⚜ symbol, drawn for this game as a one-symbol font |
| `bars.html` | The looks of the vote bar side by side, to try out |
| `js/coach.js`, `js/coach-worker.js` | Run the coach in the background |
| `js/online.js`, `js/connect.js` | Matches against a friend, and the connection between the browsers |
| `js/vendor/` | PeerJS, unmodified, with its licenses. Loaded only for online play |
| `tests/engine.test.js` | Engine tests |
| `tests/tutorial.test.js` | Checks that what the tutorial teaches is true |
| `experiments/legislature.js` | Simulated matches, to check that the scoring is fair |
| `serve.js` | The server for `npm start` |

## Main changes from *Squeezed!*

- Players take turns placing voters face up, instead of choosing three in secret.
- Aces vote for the Independent first, and there are two jokers.
- Players can swap cards and campaign to change placed voters.
- The Independent loses ties for the fewest votes.
- Districts fill a legislature of 7 seats, and the most seats wins. Each Independent leans to one color, and that breaks ties.

[CHANGES.md](CHANGES.md) has the full comparison.

## License

Squeeze the Center is copyright © 2026 eigentaylor. It is a modified version of *Squeezed!*, copyright © 2026 Rob Lanphier.

It is free software, distributed without warranty under the [GNU Affero General Public License](LICENSE), version 3 or later.

Additional term under section 7(b) of the License, from *Squeezed!*: copies and modified versions must keep the credit to Rob Lanphier, both in the source and in the notice the game displays.
