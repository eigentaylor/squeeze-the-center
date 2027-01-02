# Squeeze the Center

A 2-player variant of [*Squeezed!*](https://electorama.com/2026/squeezed/) by Rob Lanphier, about the center squeeze in ranked-choice voting (instant runoff voting).

For a shorter introduction to playing in person, see [Play with a real deck](https://eigentaylor.github.io/squeeze-the-center/real-deck.html).

## Setup

- **Deck:** 52 cards plus 2 jokers. One player is Black (♠♣), the other Red (♥♦), for the whole match.
- **Voters:** cards 2–10 vote for their color, then the Independent. A, J, Q, K are **Independent voters**: they vote for the Independent, then for the color they lean to. They are called **Center-Red** and **Center-Black**, and the game marks them with ⚜.
- **Joker:** becomes any of the four voter kinds when you play it, and stays that way.
- **Deal:** 6 cards each, plus 1 card face up in the district (if it’s a joker, take another).

## A district

The opener takes 1 turn, then players take 2 turns at a time (ABBA order). Alternate who opens each district. On your turn, do one of these:

- **Place** a voter from your hand.
- **Swap** (once per district): discard a card and draw one.
- **Campaign** (once per district): change any placed voter into a *neighbor* on this line: **Red ↔ Center-Red ↔ Center-Black ↔ Black**. For example, a Center-Black voter can become Black or Center-Red, but not Red. A Red voter can only become Center-Red. **You must have a card of the new kind (or a joker) in your hand.** Cover the old voter with it, and discard the old card.
- **Rebuild the party:** your opponent takes the seat. Discard as many cards as you like. The district ends.

The district also ends when it has **9 voters**.

## Counting

1. Any side with **5 or more** first choices (a majority) wins.
2. Otherwise, if **the Independent has the fewest** (ties included), eliminate them. Their voters move to the color they lean to, and the color with more voters wins (a **center squeeze**).
3. Otherwise **the Independent wins**. The voters of the color with the fewest first choices move to the Independent.

**In short:** a color wins with 5 first choices, or when the Independent has the fewest *and* the color is ahead counting the voters who lean to it.

A winning Independent **leans** to the color with more voters in the district, counting the voters who lean to it. With 9 voters, this is never a tie.

## Match

- Each district elects one seat in a **legislature of 7 seats**. (You can use 5 or 9 for a shorter or longer game, but keep it odd.)
- **The player with more seats wins**, even without a majority, and even if Independents hold most of the seats.
- If you have the same number of seats, **the color that more Independents lean to wins**. There is always a winner. To keep track, use the [table companion](https://eigentaylor.github.io/squeeze-the-center/companion.html) on a phone, or set aside a card of the color each Independent leans to.
- The match is decided once the seats still to come can't change who wins. Play them anyway if you both want to see the final legislature.
- Keep your hand between districts. Discard the placed voters and draw back to 6. Swap and campaign reset.
- When the draw pile runs out, shuffle the discards.

## Strategy

From computer simulations (the AI is good, not perfect):

- **Block when you can’t win.** Add enough Independent voters that the Independent isn’t fewest. An AI that never tried to won about 1 match in 4.
- **Don’t only block.** Independents aren’t your seats. An AI that was as happy with an Independent as with its own seat also won about 1 match in 4.
- **Leans are a tiebreaker.** They decide about 1 match in 7. An AI that valued them like seats won about 1 match in 4.
- **Plan ahead.** Spend weak cards and keep strong ones for later districts.
- **Rebuild with care.** It gives away a seat.

Opening the match is no advantage: whoever opened won 50% of 2,400 matches between strong AIs.

---

© 2026 eigentaylor. A modified version of *Squeezed!*, © 2026 Rob Lanphier. Shared without warranty under the [GNU AGPL](LICENSE), version 3 or later. Keep the credit to Rob Lanphier.
