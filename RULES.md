# Squeeze the Center

A 2-player variant of [*Squeezed!*](https://electorama.com/2026/squeezed/) by Rob Lanphier, about the center squeeze in ranked-choice voting (instant runoff voting).

## Setup

- **Deck:** 52 cards plus 2 jokers. One player is Black (♠♣), the other Red (♥♦), for the whole match.
- **Voters:** cards 2–10 vote their color (Color > Royal), then Royalty. A, J, Q, K (royals) vote Royalty, then their color (Royal > Color).
- **Joker:** becomes any of the four voter kinds when you play it, and stays that way.
- **Deal:** 6 cards each, plus 1 card face up in the district (if it’s a joker, take another).

## A district

The opener takes 1 turn, then players take 2 turns at a time (ABBA order). Alternate who opens each district. On your turn, do one of these:

- **Place** a voter from your hand.
- **Swap** (once per district): discard a card and draw one.
- **Campaign** (once per district): change any placed voter into a *neighbor* on this line: **Red ↔ Royal Red ↔ Royal Black ↔ Black**. For example, a Royal Black can become a Black or a Royal Red, but not a Red. A Red can only become a Royal Red. **You must have a card of the new kind (or a joker) in your hand.** Cover the old voter with it, and discard the old card.
- **Rebuild the party:** your opponent takes the seat. Discard as many cards as you like. The district ends.

The district also ends when it has **9 voters**.

## Counting

1. Any side with **5 or more** first choices (a majority) wins.
2. Otherwise, if **Royalty has the fewest** (ties included), eliminate it. Royals transfer to their color, and the color with more voters wins (a **center squeeze**).
3. Otherwise **Royalty wins**. The color with the fewest first choices transfer to the royals.

**In short:** a color wins with 5 first choices, or when royals are fewest *and* its color is ahead counting royals.

## Match

- The winner of a district gets 1 seat. **First to 3 seats** wins. (Can adjust to any number to make a longer or shorter game)
- If **Royalty reaches 3 first, both players lose**.
- Keep your hand between districts. Discard the placed voters and draw back to 6. Swap and campaign reset.
- When the draw pile runs out, shuffle the discards.

## Strategy

From computer simulations (the AI is good, not perfect):

- **Block when you can’t win.** Add enough royals that Royalty isn’t fewest. An AI that never did this lost about 5 matches in 8.
- **Don’t block carelessly.** Watch Royalty’s seats. An AI that blocked too eagerly lost both players the match 1 time in 4.
- **Plan ahead.** Spend weak cards and keep strong ones for later districts.
- **Rebuild rarely.** Rebuilding early whenever a hand looked bad lost about 2 matches in 3.

---

© 2026 eigentaylor. A modified version of *Squeezed!*, © 2026 Rob Lanphier. Shared without warranty under the [GNU AGPL](LICENSE), version 3 or later. Keep the credit to Rob Lanphier.
