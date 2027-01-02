// Squeeze the Center: the legislature, as a half circle and in words. Copyright (C) 2026 eigentaylor.
// SPDX-License-Identifier: AGPL-3.0-or-later. Shared by the game (index.html) and the table companion (companion.html).
'use strict';
// A seat is the kind of voter it is named after (see KINDS): 0 Black, 1 Center-Black (an Independent who leans Black),
// 2 Red, 3 Center-Red. kinds lists the seats filled so far, and size is how many there will be.
const some = (n, word) => `${n || 'no'} ${word}${n === 1 ? '' : 's'}`;
const seatCounts = kinds => [0, 1, 2, 3].map(k => kinds.filter(x => x === k).length);
// The color that has won, whatever happens in the seats still to come, or -1.
function seatLeader(kinds, size) {
  const [black, toBlack, red, toRed] = seatCounts(kinds);
  return [-1, 0, 1].at(decided([black, toBlack, toRed, red], size));
}
function leanText(kinds) {
  const n = seatCounts(kinds), say = (n, color) => n ? [`${n} ${n === 1 ? 'leans' : 'lean'} ${color}`] : [];
  return [...say(n[3], 'Red'), ...say(n[1], 'Black')].join(', ');
}

// Red fills the half circle from the left and Black from the right, like the voters on the table, with the Independents
// next to the color they lean to and the empty seats between them. newest is the position of a seat to mark, if any.
function drawChamber(kinds, size, newest = -1) {
  const svg = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const at = [0, 1, 2, 3].map(k => [...kinds.keys()].filter(i => kinds[i] === k));
  const row = [...at[2], ...at[3], ...Array(size - kinds.length).fill(null), ...at[1], ...at[0]];
  const R = 104, X = 130, Y = 122, DOT = Math.min(19, 2.6 * R / (size - 1) / 2 + 1);
  const root = svg('svg', { viewBox: '0 -12 260 158', class: 'chamber', role: 'img' }, svg('line', { x1: X, x2: X, y1: Y - R - 30, y2: Y - R + 34, class: 'middle' }));
  row.forEach((seat, i) => {
    const a = Math.PI * (1 - i / (size - 1)), x = X + R * Math.cos(a), y = Y - R * Math.sin(a), spot = { cx: x, cy: y, r: DOT };
    if (seat === null) return root.append(svg('circle', { ...spot, class: 'seat empty' }));
    const c = col(kinds[seat]), own = !roy(kinds[seat]);
    root.append(svg('g', { class: `seat ${own ? 'won' : 'lean'}${c}${seat === newest ? ' newest' : ''}` },
      svg('title', {}, own ? `${SIDES[c]} seat` : `Independent, leans ${SIDES[c]}`), svg('circle', spot),
      svg('text', { x, y: y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, SIGN[own ? c : 2])));
  });
  const say = (n, text) => n ? [`${text} ${n}`] : [];
  root.setAttribute('aria-label', [...say(at[2].length, 'Red'), ...say(at[3].length, 'Independents who lean Red'), ...say(at[1].length, 'Independents who lean Black'),
  ...say(at[0].length, 'Black'), ...say(size - kinds.length, 'still to come')].join(', '));
  return root;
}

// What the legislature looks like once color champ has won, in a headline and a sentence or two.
function headline(kinds, size, champ) {
  const n = seatCounts(kinds), own = n[2 * champ], other = n[2 - 2 * champ], middle = n[1] + n[3], W = SIDES[champ], L = SIDES[1 - champ];
  const counts = `${W} has ${some(own, 'seat')}, ${L} has ${own === other ? 'the same' : other || 'none'}, and there ${middle === 1 ? 'is' : 'are'} ${some(middle, 'Independent')}.`;
  const tie = own === other ? ` More of the Independents lean ${W}, and that breaks the tie.` : '';
  if (middle === size) return ['Everyone is an Independent!', `Did you plan this? Nobody lost here: every voter got their first or second choice. If someone has to lead, it's ${W}, because more of the Independents lean that way.`];
  if (own > size / 2) return [`${W} controls the legislature`, counts];
  if (kinds.length < size) return [`${W} can't be caught`, `${counts} Even with every seat still to come, ${L} would fall short.`];
  if (middle > size / 2) return [`The center holds, and ${W} leads`, counts + tie];
  return [tie ? `The Independents side with ${W}` : `${W} leads a divided legislature`, counts + tie];
}
