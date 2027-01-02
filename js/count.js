// Squeeze the Center: explains a count, in words and as strands of votes. Copyright (C) 2026 eigentaylor.
// SPDX-License-Identifier: AGPL-3.0-or-later. Shared by the game (index.html) and the phone companion (companion.html).
'use strict';
// How long each step of the animated count stays, in milliseconds, and what it says. bar.js lists the steps.
const PAUSE = [900, 1500, 1900, 1300];
const stepText = (stage, out) => ['All 9 voters are in.', 'Counting first choices…', `Nobody has a majority. ${Named[out]} is eliminated.`,
  out === 2 ? 'Independent voters move to the color they lean to…' : `${SIDES[out]} voters move to the Independent…`][stage];

// Says how the count picked the winner.
function explainCount(board, { f, w, out, fin }) {
  const n = board.length;
  const leaning = () => { const red = board.filter(col).length, more = Math.max(red, n - red); return `They lean ${SIDES[+(red > n - red)]}, which ${more} of the ${n} voters prefer to ${SIDES[+(red < n - red)]}.`; };
  if (out === null) return [el('p', '', `${Named[w]} has ${f[w]} of ${n} first choices, a majority.${w === 2 ? ` ${leaning()}` : ''}`)];
  const tied = f.filter(x => x === f[out]).length > 1;
  if (out !== 2) return [el('p', '', `Nobody has a majority. ${SIDES[out]} has the fewest first choices, so its voters move to the Independent, who beats ${SIDES[1 - out]} ${n - f[1 - out]}–${f[1 - out]}. ${leaning()}`)];
  return [
    el('p', '', `Nobody has a majority. The Independent ${tied ? 'ties for' : 'has'} the fewest first choices and is eliminated. Independent voters move to the color they lean to, and ${SIDES[w]} beats ${SIDES[1 - w]} ${fin[w]}–${fin[1 - w]}.`),
    // Without a majority, each color has at most 4 first choices, and everyone else prefers the Independent to it.
    el('p', 'squeeze', el('b', '', 'Center squeeze! '), `One-on-one, the Independent would have beaten Black ${n - f[0]}–${f[0]} and Red ${n - f[1]}–${f[1]}, but was eliminated before that support could be counted.`)];
}

// Draws each vote as a strand from its first choice to where it ends up once `out` is eliminated.
// Strands keep the order of the line (Red to Black) on both sides, so they never cross.
function sankey(cards, out, winner) {
  const W = 330, THICK = 13, STEP = 15, GAP = 16, LEFT = 98, RIGHT = W - 98, BAR = 5, H = 9 * STEP + 2 * GAP;
  const svg = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const votes = cards.slice().sort((a, b) => LINE.indexOf(a) - LINE.indexOf(b)), last = t => first(t) === out ? second(t) : first(t);
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'sankey', role: 'img' }), said = [];
  // Stacks one column of sides and returns the height of every strand there.
  const column = (where, x, labelX, anchor, end) => {
    const sides = [1, 2, 0].filter(s => votes.some(t => where(t) === s)), ys = [];
    let y = (H - votes.length * STEP - (sides.length - 1) * GAP) / 2;
    for (const s of sides) {
      const top = y; let n = 0;
      votes.forEach((t, i) => { if (where(t) === s) { ys[i] = y + STEP / 2; y += STEP; n++; } });
      root.append(svg('rect', { x, y: top + 1, width: BAR, height: y - top - 2, rx: 2, class: `side${s}` }),
        svg('text', { x: labelX, y: (top + y) / 2, 'text-anchor': anchor, 'dominant-baseline': 'central', class: end && s === winner ? 'winner' : '' }, `${SIDES[s]} ${n}`));
      said.push(`${SIDES[s]} ${n}`);
      y += GAP;
    }
    if (!end) said.push('then');
    return ys;
  };
  const a = column(first, LEFT, LEFT - 7, 'end', false), b = column(last, RIGHT - BAR, RIGHT + 7, 'start', true);
  const x0 = LEFT + BAR + 1, x1 = RIGHT - BAR - 1, mid = (x0 + x1) / 2;
  votes.forEach((t, i) => {
    const moves = first(t) === out;
    root.append(svg('path', { d: `M${x0} ${a[i]}C${mid} ${a[i]} ${mid} ${b[i]} ${x1} ${b[i]}`, 'stroke-width': THICK, class: `strand line${first(t)}${moves ? ' moves' : ''}` },
      svg('title', {}, `${KINDS[t]} voter: ${moves ? `moves from ${named[out]} to ${named[second(t)]}` : `stays with ${named[first(t)]}`}`)));
  });
  root.setAttribute('aria-label', `Votes by side: ${said.join(', ').replace(', then,', ', then')}`);
  return root;
}

// The diagram of both rounds. After a majority there is no second round, so it shows how one would have gone.
// The winner is always the same: nobody can catch up with a majority.
function rounds(board, { f, w, out }) {
  const gone = out ?? nextOut(f), extra = out === null && gone >= 0 && f[gone] > 0;
  return [sankey(board, gone, w), ...extra ? [el('p', 'hint', `The count stops at a majority. This is how a second round would go, without ${named[gone]}.`)] : []];
}
