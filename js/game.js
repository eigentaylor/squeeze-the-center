// Squeeze the Center: the game page. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// A variant of Squeezed!, copyright (C) 2026 Rob Lanphier. Keep the credit to Rob Lanphier: see README.md.
'use strict';
const $ = id => document.getElementById(id);
// The standard rules. Other rules can be tried in the Lab.
const RULES = { N: 9, S: 1, H: 6, K: 8, J: 2, W: 1, C: 1, cs: 'discard', order: 'snake', mode: 'turns', tie: 'royal' };
const YOU = 0, AI = 1;
const nameOf = t => t === 4 ? 'joker' : KINDS[t];

const some = (n, word) => `${n || 'no'} ${word}${n === 1 ? '' : 's'}`;

let g, level, matches = 0, done, result;
// The legislature: how many seats it has, and each one filled so far as {o, squeeze}. o is the outcome from your side (see
// outcome() in the engine), and squeeze says whether it came from a center squeeze. Once the match is decided, more says
// whether you play the seats that are left.
let size = 7, seats = [], more = false;
const tallySeats = list => [0, 1, 2, 3].map(o => list.filter(x => x.o === o).length), score = () => tallySeats(seats);
// An online match, or null: see js/online.js. The friend takes the AI's place as player 1.
let online = null;
const THEM = { ai: { The: 'The AI', the: 'the AI', short: 'AI' }, friend: { The: 'Your friend', the: 'your friend', short: 'Friend' } };
const foe = () => online ? THEM.friend : THEM.ai;
// What you are in the middle of: a selected hand position, an action ('place', 'swap', 'camp' or 'rebuild') that needs
// another click, a voter to cover with a joker, and cards to discard.
let chosen = null, mode = null, covering = null, discarding = new Set();
// The log has one entry per district, newest first: {n, lines, end}. end sums up a finished district.
// Each text in it is a pair: as you read it, and as the other player would.
let changed = new Set(), log = [], stopCoach = null, coachKey = '';
// Where the animated count is: null for the normal table, or one of the steps in bar.js.
const PAUSE = [900, 1500, 1900, 1300];
let stage = null, countTimer = 0;
const counting = () => stage !== null && stage < lastStage();
const lastStage = () => result.out === null ? FIRST : MOVED;

function button(text, run, cls) { const e = el('button', cls, text); e.onclick = run; return e; }

// The start screen. A match in progress waits behind it, until you pick a color.
function showStart() {
  showScreen('start');
  $('back').hidden = !g || finished();
}
function showGame() { showScreen('game'); scrollTo({ top: 0 }); }
function showScreen(name) { for (const id of ['start', 'meet', 'game']) $(id).hidden = id !== name; $('new').hidden = name !== 'game'; }
// color is 0 for Black, 1 for Red, or null for a random color.
function newMatch(color = null) {
  leave();
  size = +$('size').value; level = $('level').value;
  startMatch(color);
}
function startMatch(color) {
  seats = []; more = false; matches++; log = [];
  g = newGame(RULES, matches % 2);
  if (color !== null) g.color = [color, 1 - color];
  showGame(); startDistrict([0, 0]);
}
const played = () => seats.length;
function nextDistrict() { const had = g.hands.map(h => h.length); g = nextGame(g, (played() + matches) % 2); startDistrict(had); }
// Forgets the match on the table, and stops everything that is working on it.
function dropMatch() {
  hold(false); settle();
  clearTimeout(countTimer); stopCoach?.(); stopCoach = null; coachKey = '';
  g = null; log = []; stage = null;
}
// had is how many cards each player kept from the district before.
function startDistrict(had) {
  clearTimeout(countTimer); stage = null;
  done = false; result = null; changed = new Set(); clearChoice();
  log.unshift({ n: played() + 1, lines: [], end: ['', ''] });
  note(v => `The district began with a ${nameOf(g.board[0])} voter. ${g.turn === v ? 'You open' : `${foe().The} opens`}.`);
  if (online) online.ready = [false, false];
  lineUp(); share(); deal(had); step();
}
// Calls text for each player's point of view.
const both = text => [text(YOU), text(AI)];
const note = text => log[0].lines.unshift(both(text));
const who = (q, view) => q === view ? 'You' : foe().The;
function clearChoice() { chosen = mode = covering = null; discarding = new Set(); }
// Who has won the match, whatever happens in the seats still to come, or -1.
const winnerOf = list => [-1, YOU, AI].at(decided(tallySeats(list), size)), champion = () => winnerOf(seats);
// Whether the match is over, and nobody is playing the seats that are left.
const finished = () => champion() >= 0 && !(more && played() < size);
// The color an outcome leans to, or the color that wins it.
const colorOf = o => g.color[o < 2 ? YOU : AI];

// Marks the voters that are not as they were before the other player's move.
function mark(before) { g.board.forEach((t, i) => { if (t !== before[i]) changed.add(i); }); }
// Keeps the voters in order from left to right, for everyone who sees this match.
function lineUp() { g.line = arrange(g.board, g.line); }
// Applies a move, records it, and marks the voters the other player changed since your last turn.
function act(mv) {
  if (mv.camp && mv.at == null) mv = { ...mv, at: edgeVoter(g.board, g.line, mv) };
  if (online && !online.host) return ask(mv);
  settle();
  const q = g.turn, before = g.board.slice(), picked = chosen;
  apply(g, mv); lineUp();
  note(v => mv.swap ? `${who(q, v)} swapped a card.` :
    mv.camp ? `${who(q, v)} campaigned: a ${nameOf(mv.t)} voter became ${nameOf(mv.to)}${mv.use === 4 ? ', using a joker' : ''}.` :
      `${who(q, v)} placed ${mv.t === 4 ? `a joker as ${nameOf(mv.as)}` : `a ${nameOf(mv.t)} voter`}.`);
  if (q === YOU) changed = new Set();
  else mark(before);
  clearChoice();
  if (over(g)) {
    result = tally(g.board, RULES.tie, g.deck); share(q, mv);
    // People who ask for less motion go straight to the result.
    if (lessMotion()) return finishCount();
    return showThenCount(mv, q, picked);
  }
  share(q, mv); show(mv, q, picked); step();
}
function endDistrict(o, text, end) { done = true; seats.push({ o, squeeze: result.out === 2 }); result.o = o; note(text); log[0].end = both(end); }

// ---- The animated count ----
// Shows the last move of a district, and then counts the votes.
function showThenCount(mv, q, picked) {
  const now = place();
  show(mv, q, picked).then(() => { if (g && now === place() && !done && stage === null) showStage(FULL); });
}
function showStage(s) {
  clearTimeout(countTimer);
  slide($('board'), () => { stage = s; render(); }, s === MOVED ? 150 : 0);
  countTimer = setTimeout(() => counting() ? showStage(stage + 1) : finishCount(), PAUSE[s]);
}
// Jumps to the end of the count. The first time, this is also when the seat is won.
function finishCount() {
  clearTimeout(countTimer);
  stage = lastStage();
  if (!done) {
    const o = outcome(g.board, RULES.tie, g.color[YOU]), by = result.out === 2 ? ' by center squeeze' : result.out === null ? ' with a majority' : '';
    const lean = result.w === 2 ? `, leaning ${SIDES[colorOf(o)]}` : '';
    endDistrict(o, () => `${Named[result.w]} won the district${by}${lean}.`, () => `${Named[result.w]} won${by}${lean}`);
    save();
  }
  render();
}
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Redraws the voters in box, then slides each one from where it was to where it is now, `gap` ms apart.
function slide(box, redraw, gap) {
  if (lessMotion()) return redraw();
  const at = () => new Map([...box.querySelectorAll('[data-voter]')].map(e => [e.dataset.voter, e]));
  const from = new Map([...at()].map(([i, e]) => [i, e.getBoundingClientRect()]));
  redraw();
  // Read every new position before animating any of them.
  const to = [...at()].map(([i, e]) => [i, e, e.getBoundingClientRect()]);
  let late = 0;
  for (const [i, e, b] of to) {
    const a = from.get(i);
    if (!a) { e.animate([{ opacity: 0 }, { opacity: 1 }], 300); continue; }
    const x = a.left - b.left, y = a.top - b.top;
    if (Math.abs(x) + Math.abs(y) < 1) continue;
    e.animate([{ transformOrigin: '0 0', transform: `translate(${x}px,${y}px) scale(${a.width / b.width},${a.height / b.height})`, zIndex: 2 },
    { transformOrigin: '0 0', transform: 'none', zIndex: 2 }], { duration: 700, delay: gap * late++, easing: 'ease-in-out', fill: 'backwards' });
  }
}
// Player q gives up the seat and discards the chosen cards. The next district refills the hand.
function rebuild(q, cards) {
  if (online && !online.host) return ask({ rebuild: cards });
  settle();
  const h = g.hands[q];
  g.out.push(...cards.map(i => h[i])); g.hands[q] = h.filter((t, i) => !cards.includes(i));
  result = { quit: q }; stage = null; clearChoice();
  endDistrict(q === YOU ? 3 : 0, v => `${who(q, v)} rebuilt the party: gave up the seat and discarded ${some(cards.length, 'card')}.`,
    v => `${who(q, v)} rebuilt the party`);
    share(q, { rebuild: cards }); show({ rebuild: cards }, q);
}
function step() {
  if (online || done || result || g.turn !== AI) return;
  const game = g;
    shown.then(() => setTimeout(() => {
    if (game !== g || done || result) return;
    const mv = matchMove(g, level, 300, { size, score: score() });
    mv.rebuild ? rebuild(AI, mv.rebuild) : act(mv);
    }, 800));
}

// ---- Drawing ----
function render() {
  const yours = !done && !result && g.turn === YOU && (!online || online.up && !online.sent), champ = champion();
  const legal = yours ? moves(g) : [];
  renderSeats(champ);
  $('district').textContent = `District ${done ? played() : played() + 1}`;
  $('foe').textContent = `${foe().short} has ${some(g.hands[AI].length, 'card')}, ${some(g.swaps[AI], 'swap')} and ${some(g.camp[AI], 'campaign')} left`;
  $('skillmenu').hidden = !!online; $('skill').value = level;
    const backs = g.hands[AI].length;
  if ($('foehand').children.length !== backs) $('foehand').replaceChildren(...Array.from({ length: backs }, back));
  $('foehand').setAttribute('aria-label', `${foe().The} holds ${some(backs, 'card')}`);
  renderBoard(legal);
  renderStatus(champ);
  renderEnding(champ);
  renderTally();
  renderHand(yours, legal);
  $('skip').hidden = !counting() && (done || !result);
  $('replay').hidden = !done || stage === null || counting();
  $('next').hidden = !done;
  // Once the match is decided, the seats that are left are optional.
  const over = finished(), left = size - played(), chose = online?.ready[YOU], waiting = `Waiting for ${foe().the}…`;
  $('next').textContent = chose === 'next' ? waiting : !over ? 'Next district' : online ? 'Rematch' : 'New match';
  $('more').hidden = !done || !over || !left;
  $('more').textContent = chose === 'more' ? waiting : left === 1 ? 'Play the last seat' : `Play the last ${left} seats`;
  $('next').disabled = $('more').disabled = !!online && (!online.up || !!chose);
  renderLine();
  renderLog();
  coach(yours);
}
// The legislature as a half circle: Red from the left and Black from the right, like the voters on the table, with the
// Independents next to the color they lean to and the empty seats between them. newest is a seat to mark, if any.
function chamber(list, newest = null) {
  const svg = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const [you, yours, theirs, they] = [0, 1, 2, 3].map(o => list.filter(x => x.o === o)), youRed = g.color[YOU] === 1;
  const red = youRed ? [you, yours] : [they, theirs], black = youRed ? [they, theirs] : [you, yours];
  const row = [...red.flat(), ...Array(size - list.length).fill(null), ...black[1], ...black[0]];
  const R = 104, X = 130, Y = 122, DOT = Math.min(19, 2.6 * R / (size - 1) / 2 + 1);
  const root = svg('svg', { viewBox: '0 -12 260 158', class: 'chamber', role: 'img' }, svg('line', { x1: X, x2: X, y1: Y - R - 30, y2: Y - R + 34, class: 'middle' }));
  row.forEach((seat, i) => {
    const a = Math.PI * (1 - i / (size - 1)), x = X + R * Math.cos(a), y = Y - R * Math.sin(a), at = { cx: x, cy: y, r: DOT };
    if (!seat) return root.append(svg('circle', { ...at, class: 'seat empty' }));
    const c = colorOf(seat.o), own = seat.o === 0 || seat.o === 3;
    root.append(svg('g', { class: `seat ${own ? 'won' : 'lean'}${c}${seat === newest ? ' newest' : ''}` },
      svg('title', {}, own ? `${SIDES[c]} seat` : `Independent, leans ${SIDES[c]}`), svg('circle', at),
      svg('text', { x, y: y + 1, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, SIGN[own ? c : 2])));
  });
  const say = (n, text) => n ? [`${text} ${n}`] : [];
  root.setAttribute('aria-label', [...say(red[0].length, 'Red'), ...say(red[1].length, 'Independents who lean Red'), ...say(black[1].length, 'Independents who lean Black'),
  ...say(black[0].length, 'Black'), ...say(size - list.length, 'still to come')].join(', '));
  return root;
}
const leanText = s => { const [red, black] = g.color[YOU] === 1 ? [s[1], s[2]] : [s[2], s[1]]; return [red && `${red} ${red === 1 ? 'leans' : 'lean'} Red`, black && `${black} ${black === 1 ? 'leans' : 'lean'} Black`].filter(Boolean).join(', '); };
function renderSeats(champ) {
  const s = score(), plate = c => {
    const q = g.color.indexOf(c), n = s[q === YOU ? 0 : 3];
    return el('div', `plate side${c}${champ === q ? ' champ' : ''}`, el('b', '', `${SIDES[c]} ${SIGN[c]}`), el('span', 'seats', String(n)), el('span', 'whose', q === YOU ? 'You' : foe().short));
  };
  const middle = s[1] + s[2], lines = [el('p', '', middle ? `${some(middle, 'Independent')}: ${leanText(s)}` : `No Independents${played() < size ? ' yet' : ''}`)];
  if (champ >= 0) lines.push(el('p', 'decided', `${champ === YOU ? 'You have' : `${foe().The} has`} won the match`));
  else lines.push(el('p', '', `Most seats wins. ${(size >> 1) + 1} is a majority.`));
  $('scores').replaceChildren(plate(1), el('div', 'house', chamber(seats, done ? seats.at(-1) : null), ...lines), plate(0));
}
// What the final legislature looks like, in a headline and a sentence or two.
function headline(champ) {
  const s = score(), [own, other] = champ === YOU ? [s[0], s[3]] : [s[3], s[0]], middle = s[1] + s[2], W = SIDES[g.color[champ]], L = SIDES[g.color[1 - champ]];
  const counts = `${W} has ${some(own, 'seat')}, ${L} has ${own === other ? 'the same' : other || 'none'}, and there ${middle === 1 ? 'is' : 'are'} ${some(middle, 'Independent')}.`;
  const tie = own === other ? ` More of the Independents lean ${W}, and that breaks the tie.` : '';
  if (middle === size) return ['Everyone is an Independent!', `Did you plan this? Nobody lost here: every voter got their first or second choice. If someone has to lead, it's ${W}, because more of the Independents lean that way.`];
  if (own > size / 2) return [`${W} controls the legislature`, counts];
  if (played() < size) return [`${W} can't be caught`, `${counts} Even with every seat still to come, ${L} would fall short.`];
  if (middle > size / 2) return [`The center holds, and ${W} leads`, counts + tie];
  return [tie ? `The Independents side with ${W}` : `${W} leads a divided legislature`, counts + tie];
}
// The same votes, with each center squeeze won by the Independent, who beat both colors one-on-one.
function recount(champ) {
  const n = seats.filter(x => x.squeeze).length, title = el('h3', '', 'What if it weren\'t ranked-choice voting?');
  const method = 'A Condorcet method elects whoever beats every rival one-on-one.';
  if (!n) return [title, el('p', '', `${method} With the same votes, it would have filled every seat the same way, because there were no center squeezes.`)];
  const list = seats.map(x => x.squeeze ? { o: x.o ? 2 : 1 } : x), now = winnerOf(list);
  const then = now < 0 ? 'The match would still be open.' : now === champ ? `${SIDES[g.color[champ]]} would still win the match.` : `${SIDES[g.color[now]]} would have won the match!`;
  return [title, el('p', '', `${method} With the same votes, ${n === 1 ? 'the seat won by a center squeeze goes' : `the ${n} seats won by center squeezes go`} to an Independent instead. ${then}`), chamber(list)];
}
function renderEnding(champ) {
  $('ending').hidden = !done || !finished();
  if ($('ending').hidden) return;
  const [head, text] = headline(champ), left = size - played();
  $('ending').replaceChildren(el('h2', '', head), el('p', '', el('b', '', champ === YOU ? 'You win the match! ' : `${foe().The} wins the match. `), text),
    ...left ? [el('p', 'hint', `You can still play the last ${left === 1 ? 'seat' : `${left} seats`} for the final tally. It won't change who won.${online ? ' That takes both of you: if either picks Rematch, a new match starts.' : ''}`)] : [], ...recount(champ));
}
// This district's events, with each earlier district folded up below.
function renderLog() {
  const now = log[0], old = log.slice(1);
  $('logtitle').textContent = `What happened in district ${now.n}`;
  $('log').replaceChildren(...now.lines.map(x => el('li', '', x[0])));
  // Redraw these only when a district is added, so that the ones you opened stay open.
  if ($('past').children.length !== old.length) $('past').replaceChildren(...old.map(d => {
    const list = el('ol', '', ...d.lines.map(x => el('li', '', x[0]))); list.reversed = true;
    return el('details', '', el('summary', '', el('b', '', `District ${d.n}: `), d.end[0]), list);
  }));
}
// The card for the voter at position i on the table.
function voter(i, click) {
  const e = card(g.board[i], click); e.dataset.voter = i;
  if (g.jk[i]) { const b = el('span', 'badge', '★'); b.title = 'Played as a joker'; e.append(b); }
  return e;
}
// The count with the cards themselves: a lane for each side, with a line where a majority starts.
// make(i) draws voter i, where[i] is its lane, and the voters in `late` go last. gone is a side that is out, if any.
function lanes({ make, where, late = new Set(), gone = null, goneText = 'eliminated', won = null }) {
  const all = [...where.keys()];
  return el('div', 'lanes', ...[1, 2, 0].map(side => {
    const here = all.filter(i => where[i] === side), cards = [...here.filter(i => !late.has(i)), ...here.filter(i => late.has(i))];
    const track = el('div', 'track', ...cards.map(make));
    while (track.children.length < RULES.N) track.append(el('span'));
    const n = String(cards.length);
    return el('div', `lane${side === gone ? ' gone' : ''}${side === won ? ' won' : ''}`,
      el('div', 'who', el('b', '', SIDES[side]), el('span', '', side === gone ? goneText : side === won ? `${n}, wins` : n)), track);
  }));
}
function countLanes() {
  const { out } = result, moves = t => stage === MOVED && first(t) === out;
  const late = new Set([...g.board.keys()].filter(i => moves(g.board[i])));
  return lanes({
    where: g.board.map(t => moves(t) ? second(t) : first(t)), late, gone: stage >= OUT ? out : null, won: done && !counting() ? result.w : null,
    make: i => { const e = voter(i); if (late.has(i)) e.classList.add('moved'); return e; }
  });
}
// The vote bar on the table, if that is the chosen view, and the district and look it was made for.
let bar = null, barKey = '';
function renderBar(pick) {
  const look = $('view').value, key = `${matches}/${log[0].n}/${look}`;
  if (key !== barKey) { bar = makeBar(look); barKey = key; }
  if (bar.root.parentElement !== $('board')) $('board').replaceChildren(bar.root);
  bar.update({ board: g.board, line: g.line, jk: g.jk, stage, out: result?.out ?? null, won: done && stage !== null && !counting() ? result.w : null, changed, pick, covering });
}
function renderBoard(legal) {
  const use = chosen === null ? null : g.hands[YOU][chosen];
  // What a click on voter i does in a campaign, or null if you can't cover it. Once you have picked a card that can only
  // do one thing here, this is the last click. Otherwise it narrows the choices.
  const pick = i => {
    const covers = mode === 'camp' ? campaigns(legal, use, g.board[i]) : [];
    if (!covers.length) return null;
    return () => {
      if (use !== null && covers.length === 1) return act({ ...covers[0], at: i });
      covering = covering === i ? null : i; render();
    };
  };
  if ($('view').value !== 'cards') return renderBar(pick);
  if (stage !== null && stage >= FIRST) return $('board').replaceChildren(countLanes());
  const groups = LINE.map(kind => {
    const group = el('div', 'group');
    arrange(g.board, g.line).forEach(i => {
      const t = g.board[i];
      if (t !== kind) return;
      const click = pick(i), e = voter(i, click);
      if (click) { e.classList.add('cover'); e.setAttribute('aria-label', `Campaign: cover ${e.getAttribute('aria-label')}`); }
      if (covering === i) e.classList.add('selected');
      if (changed.has(i)) e.classList.add('changed');
      group.append(e);
    });
    return group;
  }).filter(x => x.children.length);
  $('board').replaceChildren(...groups);
}
function renderStatus(champ) {
  let text; const { The, the } = foe();
  const out = result?.out;
  if (!done && result) text = [`All ${RULES.N} voters are in.`, 'Counting first choices…', `Nobody has a majority. ${Named[out]} is eliminated.`,
  out === 2 ? 'Independent voters move to the color they lean to…' : `${SIDES[out]} voters move to the Independent…`][stage ?? 0];
  else if (!done) text = `${g.turn === AI ? `${The} is thinking…` : 'Your turn.'} ${some(RULES.N - g.board.length, 'voter')} to come.`;
  else if (result.quit !== undefined) text = result.quit === YOU ? `You rebuilt the party. ${The} gets the seat.` : `${The} rebuilt the party. You get the seat!`;
  else if (result.w === 2) text = `An Independent wins the seat, leaning ${SIDES[colorOf(result.o)]}.`;
  else text = `${SIDES[result.w]} wins the district. ${result.o ? `${The} gets the seat.` : 'You get the seat!'}`;
  if (champ >= 0 && finished()) text += champ === YOU ? ' You win the match!' : ` ${The} wins the match.`;
  if (done && online?.up && online.ready[AI] && !online.ready[YOU]) text += ` ${The} ${!finished() ? 'is ready to go on' : online.ready[AI] === 'more' ? 'wants to play the seats that are left' : 'wants a rematch'}.`;
  $('status').textContent = text;
  $('result').hidden = !done || result.quit !== undefined;
  if (!$('result').hidden) $('result').replaceChildren(...explain());
  const learn = $('result').hidden || counting() ? [] : lessonButtons(g.board.slice());
  $('lessons').hidden = !learn.length; $('lessons').replaceChildren(...learn);
}
// Says how the count picked the winner.
function explain() {
  const { f, w, out } = result, n = RULES.N;
  const leaning = () => { const red = g.board.filter(col).length, more = Math.max(red, n - red); return `They lean ${SIDES[+(red > n - red)]}, which ${more} of the ${n} voters prefer to ${SIDES[+(red < n - red)]}.`; };
  if (out === null) return [el('p', '', `${Named[w]} has ${f[w]} of ${n} first choices, a majority.${w === 2 ? ` ${leaning()}` : ''}`)];
  const tied = f.filter(x => x === f[out]).length > 1;
  if (out !== 2) return [el('p', '', `Nobody has a majority. ${SIDES[out]} has the fewest first choices, so its voters move to the Independent, who beats ${SIDES[1 - out]} ${n - f[1 - out]}–${f[1 - out]}. ${leaning()}`)];
  return [
    el('p', '', `Nobody has a majority. The Independent ${tied ? 'ties for' : 'has'} the fewest first choices and is eliminated. Independent voters move to the color they lean to, and ${SIDES[w]} beats ${SIDES[1 - w]} ${result.fin[w]}–${result.fin[1 - w]}.`),
    // Without a majority, each color has at most 4 first choices, and everyone else prefers the Independent to it.
    el('p', 'squeeze', el('b', '', 'Center squeeze! '), `One-on-one, the Independent would have beaten Black ${n - f[0]}–${f[0]} and Red ${n - f[1]}–${f[1]}, but was eliminated before that support could be counted.`)];
}
function count(title) {
  const box = el('div', 'count', el('h3', '', title));
  for (const side of [1, 2, 0]) {
    const all = g.board.filter(t => first(t) === side);
    const track = el('div', 'track'); track.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < RULES.N; i++)track.append(i < all.length ? el('span', `v${all[i]}`, sign(first(all[i]))) : el('span'));
    box.append(el('div', 'votes', el('span', '', SIDES[side]), el('b', '', String(all.length)), track));
  }
  return box;
}
function renderTally() {
  const parts = [count(`First choices (${(RULES.N >> 1) + 1} is a majority)`)];
  if (done) { if (result.quit === undefined) parts.push(el('div', 'preview', el('h3', '', 'Where the votes went'), ...rounds(result))); }
  else if (!result && $('preview').checked) parts.push(preview());
  $('tally').replaceChildren(...parts);
}
// Draws each vote as a strand from its first choice to where it ends up once `out` is eliminated.
// Strands keep the order of the line (Red to Black) on both sides, so they never cross.
function sankey(cards, out, winner) {
  const W = 330, THICK = 13, STEP = 15, GAP = 16, LEFT = 98, RIGHT = W - 98, BAR = 5, H = RULES.N * STEP + 2 * GAP;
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
// The count as it would go with only the voters placed so far.
function preview() {
  const { f, w, out } = countNow(g.board), n = g.board.length;
  const wins = w < 0 ? 'Dead heat' : `${Named[w]} wins`;
  const why = out === null ? `${f[w]} of ${n} first choices, a majority.` :
    out < 0 ? 'Black and Red tie for fewest, and the Independent beats either one.' :
      `${Named[out]} is eliminated${f[out] ? '' : ' with no votes'}.`;
  return el('div', 'preview', el('h3', '', 'If the count were held now'), el('p', '', el('b', '', `${wins}: `), why), ...rounds({ f, w, out }));
}
// The diagram of both rounds. After a majority there is no second round, so it shows how one would have gone.
// The winner is always the same: nobody can catch up with a majority.
function rounds({ f, w, out }) {
  const gone = out ?? nextOut(f), extra = out === null && gone >= 0 && f[gone] > 0;
  return [sankey(g.board, gone, w), ...extra ? [el('p', 'hint', `The count stops at a majority. This is how a second round would go, without ${named[gone]}.`)] : []];
}
function renderHand(yours, legal) {
  const hand = g.hands[YOU], rebuilding = mode === 'rebuild';
  const canCamp = t => legal.some(m => m.camp && m.use === t);
  $('handtitle').textContent = `Your hand: you are ${SIDES[g.color[YOU]]} ${SIGN[g.color[YOU]]}`;
  $('hand').replaceChildren(...hand.map((t, i) => {
    const e = card(t, yours ? () => {
      if (rebuilding) discarding.has(i) ? discarding.delete(i) : discarding.add(i);
      else { chosen = chosen === i ? null : i; covering = null; if (mode === 'place') mode = null; }
      render(); $('hand').children[i].focus({ preventScroll: true });
    } : null);
    if (yours) e.setAttribute('aria-pressed', String(rebuilding ? discarding.has(i) : chosen === i));
    if (yours && mode === 'camp' && !canCamp(t)) e.disabled = true;
    if (chosen === i) e.classList.add('selected');
    if (discarding.has(i)) e.classList.add('discarding');
    return e;
  }));
  $('hint').textContent = yours ? hintFor(hand) : done && !finished() ? 'You keep these cards for the next district.' : '';
  $('actions').replaceChildren(...yours ? actionsFor(hand, legal, canCamp) : []);
}
// The campaigns that use this card on this type of voter. Either can be null, for any.
// With no card picked, a joker is offered only for what your other cards can't do.
function campaigns(legal, use, t) {
  const all = legal.filter(m => m.camp && (t === null || m.t === t));
  return all.filter(m => use === null ? m.use !== 4 || !all.some(x => x.use !== 4 && x.t === m.t && x.to === m.to) : m.use === use);
}
function hintFor(hand) {
  const card = chosen === null ? null : nameOf(hand[chosen]);
  if (mode === 'rebuild') return `Click the cards to discard. ${foe().The} gets this seat, and you draw back to 6.`;
  if (mode === 'place') return 'What does your joker become?';
  if (mode === 'swap') return card ? `Swap your ${card} for a new card?` : 'Choose a card to swap. You can also click it in your hand.';
  if (mode === 'camp') return covering !== null ? `What should the ${nameOf(g.board[covering])} voter become?` :
    card ? `Choose what to do with your ${card}, or click an outlined voter.` : 'Choose a campaign. You can also click a card or an outlined voter to narrow these down.';
  return card ? `You picked your ${card}. Choose what to do with it.` : 'Click a card, then choose what to do with it.';
}
// A button that says what it does. Without run, it is unavailable.
function action(title, text, run, cls = '') {
  const b = button('', run, `action ${cls}`.trim());
  b.append(el('b', '', title), el('span', '', text)); b.disabled = !run;
  return b;
}
// Nothing happens on the first click: every move takes a card and then an action, or an action and then a card.
function actionsFor(hand, legal, canCamp) {
  const t = chosen === null ? null : hand[chosen], cancel = button('Cancel', () => { clearChoice(); render(); });
  const start = m => () => { mode = m; covering = null; render(); };
  const swap = () => act({ t, swap: true });
  if (mode === 'rebuild') return [button(`Give up the seat and discard ${discarding.size}`, () => rebuild(YOU, [...discarding]), 'main'), cancel];
  if (mode === 'place') return [...LINE.map(as => button(KINDS[as], () => act({ t: 4, as, swap: false }), 'main')), cancel];
  if (mode === 'swap') return [...[...LINE, 4].filter(x => t === null ? hand.includes(x) : x === t).map(x => {
    const n = hand.filter(y => y === x).length;
    return action(`Swap ${KINDS[x]}`, `Discard ${n > 1 ? `1 of your ${n}` : 'it'} and draw a new card.`, () => act({ t: x, swap: true }));
  }), cancel];
  if (mode === 'camp') return [...campaigns(legal, t, covering === null ? null : g.board[covering])
    .sort((a, b) => LINE.indexOf(a.t) - LINE.indexOf(b.t) || LINE.indexOf(a.to) - LINE.indexOf(b.to))
    .map(m => action(`${KINDS[m.t]} → ${KINDS[m.to]}`, `Cover ${covering === null ? 'a' : 'this'} ${nameOf(m.t)} voter with your ${nameOf(m.use)}.`, () => act({ ...m, at: covering }))), cancel];
  const campable = t === null ? legal.some(m => m.camp) : canCamp(t);
  return [
    action('Place', t === null ? 'Add a voter to the district. Click a card first.' : t === 4 ? 'Add your joker to the district as any voter.' : `Add your ${nameOf(t)} to the district.`,
      t === null ? null : t === 4 ? start('place') : () => act({ t, swap: false }), t === null ? '' : 'main'),
    action('Swap', !g.swaps[YOU] ? 'Already used in this district.' : !g.deck.length ? 'The draw pile is empty.' :
      'Discard a card and draw a new one. Once per district.', g.swaps[YOU] && g.deck.length ? t === null ? start('swap') : swap : null),
    action('Campaign', !g.camp[YOU] ? 'Already used in this district.' : !campable ? `${t === null ? 'None of your cards' : `Your ${nameOf(t)}`} can${t === null ? '' : '\'t'} cover a voter here.` :
      'Turn a placed voter into its neighbor by covering it with a card from your hand. Once per district.', campable ? start('camp') : null),
    action('Rebuild the party', `Give ${foe().the} this seat and end the district. Discard any cards you like.`, () => { clearChoice(); mode = 'rebuild'; render(); })];
}

// ---- Voting theory ----
const WORDS = ['No', 'One', 'Two', 'Three'], people = (n, side) => `${WORDS[n]} ${SIDES[side]} voter${n === 1 ? '' : 's'}`;
const midText = text => text[0].toLowerCase() + text.slice(1);
// What can be learned from this full district, as buttons.
function lessonButtons(board) {
  const x = squeezeLessons(board);
  if (!x) return [];
  const W = SIDES[x.w], out = [action('Why did the Independent lose?', `See their hidden support, and how ${midText(people(x.swing, x.l))} could have changed the winner.`, () => openLesson('Why did the Independent lose?', hiddenSupport(board, x)))];
  if (x.backfire) out.push(action(`How a vote for ${W} can hurt ${W}`, `See how ${W} can lose this election by getting more votes.`, () => openLesson(`How a vote for ${W} can hurt ${W}`, backfire(board, x))));
  return out;
}
// A link that opens in a new tab, so that the match stays open.
const link = (text, url) => { const a = el('a', '', text); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return a; };
// Each step is a scene for lanes(), with a heading and text. ballots are the voters, and switched marks those who changed.
// mark is the voters to outline, if not the ones that just moved.
function hiddenSupport(board, { w, l, swing }) {
  const { f, fin } = tally(board, 'royal'), n = board.length, W = SIDES[w], L = SIDES[l], after = switchVoters(board, 2 * l, 2 * l + 1, swing);
  const switched = new Set([...board.keys()].filter(i => board[i] !== after[i])), left = f[l] - swing;
  // Head to head, a color keeps only the voters who rank it first. Everyone else prefers the Independent.
  const duel = (c, head, text) => ({ ballots: board, where: board.map(t => t === 2 * c ? c : 2), gone: 1 - c, goneText: 'left out', won: 2, head, text });
  return [
    {
      ballots: board, where: board.map(first), gone: 2, head: 'What the count saw',
      text: `Ranked-choice voting only looks at your top choice in each round. ${f[2] === f[l] ? `The Independent tied for the fewest, with ${f[2]} of ${n}` : `Only ${f[2]} of ${n} voters put the Independent first`}, so the Independent was eliminated, and ${W} went on to beat ${L} ${fin[w]}–${fin[l]}. But look at the small symbols: all ${n - f[2]} other voters put the Independent second. Ranked-choice voting does not look at any other part of your ballot unless your top choice is eliminated.`
    },
    duel(w, `The Independent against ${W}`, `Leave ${L} out, and each voter goes to whichever of the two they prefer. Every ${L} voter prefers the Independent to ${W}, so the Independent wins ${n - f[w]}–${f[w]}.`),
    duel(l, `The Independent against ${L}`, `The Independent also beats ${L}, ${n - f[l]}–${f[l]}. A candidate who beats every rival one-on-one is called the Condorcet winner. Here that's the Independent, who was the first one eliminated.`),
    {
      ballots: board, where: board.map(col), late: new Set([...board.keys()].filter(i => roy(board[i]))), mark: new Set([...board.keys()].filter(i => board[i] === 2 * l)),
      gone: 2, won: w, head: `Why didn't the ${L} votes move?`,
      text: ['Advocates for ranked-choice voting promise that “If your first choice can’t win, your vote counts for your next choice.” (source: ', link('FairVote', 'https://fairvote.org/ranked-choice-voting-faq/?section=in-a-ranked-choice-voting-election-should-i-vote-for-the-most-electable-candidate-or-the-candidate-i-really-want'), `) But that didn't happen here! ${L} couldn't win, since it loses to both ${W} and the Independent. But the ${f[l]} outlined ballots never moved to their second choice, the Independent, who could have won. ${L} was still in the final round, so the count never looked at their second choices.`]
    },
    {
      ballots: after, where: after.map(first), switched, gone: l, head: `What if ${midText(people(swing, l))} had switched?`,
      text: `${W} is their last choice. Suppose they rank the Independent first, ahead of ${L}. Now ${L} has the fewest first choices, so ${L} is eliminated instead.`
    },
    {
      ballots: after, where: after.map(t => first(t) === l ? 2 : first(t)), switched, late: new Set([...after.keys()].filter(i => first(after[i]) === l || switched.has(i))), gone: l, won: 2, head: 'The Independent wins',
      text: `The other ${left} ${L} voter${left === 1 ? ' moves' : 's move'} to the Independent too, and the Independent beats ${W} ${n - f[w]}–${f[w]}. By not voting for their favorite, ${swing === 1 ? 'that voter gets their' : 'those voters get their'} second choice instead of their last. Voting theorists call this favorite betrayal.`
    }];
}
function backfire(board, { w, l }) {
  const { f, fin } = tally(board, 'royal'), n = board.length, W = SIDES[w], L = SIDES[l], after = switchVoters(board, 2 * l, 2 * w, 1);
  const switched = new Set([...board.keys()].filter(i => board[i] !== after[i]));
  const now = tally(after, 'royal').f;
  return [
    {
      ballots: board, where: board.map(first), gone: 2, head: 'A three-way tie',
      text: `Each side has ${f[2]} first choices. Ties go against the Independent in this game, so they are eliminated, and ${W} beats ${L} ${fin[w]}–${fin[l]}.`
    },
    {
      ballots: after, where: after.map(first), switched, gone: l, head: `One ${L} voter moves ${W} to first place`,
      text: `Nobody else changes. ${W} now has ${now[w]} first choices, which is more than before. But ${L} is down to ${now[l]}, so ${L} is eliminated instead of the Independent.`
    },
    {
      ballots: after, where: after.map(t => first(t) === l ? 2 : first(t)), switched, late: new Set([...after.keys()].filter(i => first(after[i]) === l || switched.has(i))), gone: l, won: 2, head: `${W} loses`,
      text: [`The other ${L} voters move to the Independent, who beats ${W} ${n - now[w]}–${now[w]}. ${W} won before, and lost only because a voter ranked it higher. How chaotic! This is called a monotonicity failure, and ranked-choice voting is one of only a few voting systems that can exhibit this problem. `, link('Approval voting', 'https://www.equalvote.org/approval'), ', most ', link('Condorcet methods', 'https://www.equalvote.org/ranked_robin'), ', and even choose-one voting do not suffer from this issue.']
    }];
}
let lesson = null, lessonAt = 0;
function openLesson(title, steps) {
  lesson = steps; $('lessontitle').textContent = title; $('scene').replaceChildren();
  showLesson(0); $('lesson').showModal(); $('lessonnext').focus();
}
function showLesson(k) {
  lessonAt = k;
  const scene = lesson[k], { ballots, switched = new Set(), late = switched, mark = scene.late, head, text } = scene;
  const make = i => {
    const e = card(ballots[i]); e.dataset.voter = i;
    if (switched.has(i)) {
      e.classList.add('switched'); e.append(el('span', 'badge', '⇄'));
      // A voter who moved the rival color up still prefers their old favorite to the Independent.
      if (!roy(ballots[i])) { const s = 1 - col(ballots[i]); e.querySelector('.second').replaceChildren('→ ', sign(s)); e.setAttribute('aria-label', `Switched: votes ${named[1 - s]}, then ${named[s]}`); }
    } else if (mark?.has(i)) e.classList.add('moved');
    return e;
  };
  slide($('scene'), () => $('scene').replaceChildren(lanes({ ...scene, late, make })), 60);
  $('lessonstep').textContent = `${k + 1} of ${lesson.length}`;
  $('lessontext').replaceChildren(el('h3', '', head), el('p', '', ...[text].flat()));
  $('lessonback').disabled = k === 0;
  $('lessonnext').textContent = k === lesson.length - 1 ? 'Start over' : 'Next';
}

// ---- Coach ----
function coach(yours) {
  // Online, the host decides whether both players may use the coach.
  const allowed = !online || online.coach, active = allowed && $('coach').checked && yours;
  $('coach').parentElement.hidden = !allowed;
  $('advice').hidden = !active;
  // Once the match is decided, there is nothing left to plan for.
  const over = champion() >= 0;
  const key = active ? JSON.stringify([over, g.board, g.jk, g.hands[YOU], g.ply, played(), matches, level]) : '';
  if (key === coachKey) return;
  coachKey = key;
  if (stopCoach) { stopCoach(); stopCoach = null; }
  if (!active) return;
  if (over) { $('advice').textContent = 'The match is already decided, so play these seats any way you like.'; return; }
  $('advice').textContent = 'The coach is thinking…';
  stopCoach = runCoach(g, YOU, showAdvice, () => { $('advice').textContent = 'The coach could not run in this browser.'; }, { size, score: score(), level });
}
// "2 Black and 1 Center-Red", for a list of card types.
function listCards(types) {
  const parts = [...LINE, 4].map(t => [t, types.filter(x => x === t).length]).filter(x => x[1]).map(([t, n]) => `${n} ${KINDS[t]}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
}
function describe(mv) {
  if (mv.rebuild) return `Rebuild the party, ${mv.rebuild.length ? `discarding ${listCards(mv.rebuild.map(i => g.hands[YOU][i]))}` : 'keeping every card'}`;
  if (mv.camp) return `Campaign: ${nameOf(mv.t)} becomes ${nameOf(mv.to)}${mv.use === 4 ? ', with a joker' : ''}`;
  if (mv.swap) return `Swap your ${nameOf(mv.t)}`;
  return `Place ${mv.t === 4 ? `a joker as ${nameOf(mv.as)}` : nameOf(mv.t)}`;
}
// The same as describe, to go inside a sentence.
function doing(mv) {
  if (mv.camp) return `campaigning (${nameOf(mv.t)} becomes ${nameOf(mv.to)}${mv.use === 4 ? ', with a joker' : ''})`;
  if (mv.swap) return `swapping your ${nameOf(mv.t)}`;
  return `placing a ${mv.t === 4 ? `joker as ${nameOf(mv.as)}` : nameOf(mv.t)}`;
}
const pct = x => Math.round(x) + '%', capital = s => s[0].toUpperCase() + s.slice(1);
// How this district looks, and why the coach picks this move. explain() in the engine says what each part of why means.
function reasons({ best, verdict, why }) {
  const { the } = foe(), { kind, rival, parts, close, chance, wins, loses } = why, looks = [], out = [], mine = SIDES[g.color[YOU]];
  const versus = (a, b) => `${pct(a)} of the time, not ${pct(b)}`;
  if (kind === 'locked') return [`You can force a win in this district, whatever ${the} holds.`, wins ? 'This move keeps that certain, and it wins you the match.' : 'This move keeps that certain.'];
  // How this district looks, and what is at stake when it can settle the match.
  if (verdict === 'doomed') looks.push(`You can't win this district unless ${the} slips up${chance >= 1 ? `, and your best chance of that is about ${pct(chance)}` : ''}.`);
  else if (chance < 25) looks.push(`You probably won't win this district: your best chance is about ${pct(chance)}.`);
  if (wins + loses === 4) looks.push(`It decides the match: ${['', 'if you don\'t win it, you lose', `you need to win it, or an Independent who leans ${mine}`, `you win unless ${the} takes this seat`][wins]}.`);
  else {
    if (loses) looks.push(['', `Don't let ${the} take this seat, or you lose the match.`, `You lose the match unless you win this seat, or it goes to an Independent who leans ${mine}.`, 'If you don\'t win it, you lose the match.'][loses]);
    if (wins > 1 || wins && chance >= 25) looks.push(['', 'Winning it wins you the match.', `An Independent who leans ${mine} is enough to win you the match.`, `You win the match unless ${the} takes this seat.`][wins]);
  }
  // Whether you get another turn in this district after placing a voter now, if everyone just places.
  const again = Array.from({ length: g.cfg.N - g.board.length - 1 }, (x, i) => turnAt(g, g.ply + 1 + i)).includes(YOU);
  const reason = {
    center: () => `${the} wins less often (${versus(best.p[2], rival.p[2])}), because Independents take more of those seats`,
    lean: () => `when an Independent wins, they lean ${mine} more often (${versus(...[best, rival].map(r => 100 * r.q[1] / r.p[1]))})`,
    win: () => `it wins this district more often (${versus(best.p[0], rival.p[0])})`,
    cards({ card, now, then }) {
      const c = g.color[card < 4 ? YOU : AI], name = [SIDES[c], 'Independent', SIDES[1 - c], 'joker'][card % 4], n = x => +x.toFixed(1);
      // Too small a difference to point at one kind of card.
      if (Math.abs(now - then) < .3) return 'it leaves you slightly better off for later districts';
      return `it leaves ${card < 4 ? 'you' : the} with ${now < then ? 'fewer' : 'more'} ${name}s for later districts (about ${n(now)}, not ${n(then)})`;
    }
  };
  const because = parts.map(x => typeof x === 'string' ? reason[x]() : reason.cards(x)).join(', and ');
  if (kind === 'guard') out.push(`This move makes sure ${the} doesn't get the seat either.`);
  if (kind === 'rebuild') out.push(`Fighting for it isn't worth your cards. Giving up this seat for a better hand leaves you about ${pct(best.m)} to win the match, and the best other move ${pct(rival.m)}.`);
  if (kind === 'only') out.push('It\'s your only move.');
  if (kind === 'flat') out.push(`Your choice hardly matters here: every move leaves you about ${pct(best.m)} to win the match.`);
  if (kind === 'save') out.push(`${capital(doing(rival.mv))} looks about as good, but ${again ? `this keeps your ${rival.mv.swap ? 'swap' : 'campaign'} for later in the district` : 'not clearly better'}.`);
  if (kind === 'wins') out.push(`This move wins the district most often: ${pct(best.p[0])} of the time.`);
  if (kind === 'trade') out.push(`${capital(doing(rival.mv))} wins this district more often (${versus(rival.p[0], best.p[0])}), but this move is better for the match: ${because}.`);
  if (kind === 'edge') out.push(`Compared with ${doing(rival.mv)}, ${because}.`);
  if (kind === 'even' && !close) out.push(`It's a little better all round than ${doing(rival.mv)}.`);
  // Why an Independent is worth electing, when that is part of the reason.
  const middle = 100 * why.middle, loss = 100 * why.worth[3];
  if ((kind === 'guard' || parts.includes('center')) && !loses && middle - loss >= 1)
    out.push(`An Independent is better for you than a seat for ${the}: you'd win the match about ${pct(middle)} of the time, not ${pct(loss)}.`);
  if (close) out.push(close === rival && kind !== 'even' ? 'It\'s close, so either is fine.' : `It's close: ${doing(close.mv)} is about as good.`);
  return [looks.join(' '), out.join(' ')];
}
let numbersOpen = false;
function showAdvice(a) {
  const { best, rows, why } = a, { the, short } = foe(), [looks, reason] = reasons(a);
  const lines = [el('p', '', el('b', '', `Best move: ${describe(best.mv)}. `), looks), el('p', '', reason)];
  if (a.verdict === 'thinking') lines.push(el('p', 'hint', 'Checking whether this district is already decided…'));
  const body = el('tbody');
  for (const r of rows) body.append(el('tr', r === best ? 'best' : '', el('td', '', (r === best ? '★ ' : '') + describe(r.mv)), ...r.p.map(x => el('td', '', pct(x))), el('td', '', pct(r.m))));
  const group = el('th', '', 'Wins this district'), whole = el('th', '', 'You win the match'); group.colSpan = 3; whole.rowSpan = 2;
  const head = el('thead', '', el('tr', '', el('th'), group, whole), el('tr', '', ...['Move', 'You', 'Independent', short].map(x => el('th', '', x))));
  const notes = [];
  if (why.rebuildTop) notes.push('Rebuilding is at the top, but the coach only picks it with a lead of at least 2 points: in simulated matches, smaller leads didn\'t pay off.');
  notes.push(`These are estimates against the ${level === 'mc' ? 'Strong' : 'Simple'} AI${online ? ', so your friend may play differently' : ''}. The match column counts the seats so far, which way an Independent would lean, and the cards you would keep. In close calls, the coach prefers placing a voter to using your swap, your campaign or a rebuild.`);
  const numbers = el('details', '', el('summary', '', 'Compare all moves'), el('table', '', head, body), ...notes.map(x => el('p', 'hint', x)));
  numbers.open = numbersOpen; numbers.ontoggle = () => { if (numbers.isConnected) numbersOpen = numbers.open; };
  $('advice').replaceChildren(...lines, numbers);
}

$('coach').onchange = $('preview').onchange = () => render();
// The AI can be changed at any time, here or on the start screen. It plays the new way from its next move.
$('skill').append(...$('level').cloneNode(true).options);
$('level').onchange = $('skill').onchange = e => {
  $('level').value = e.target.value;
  if (!g || online) return;
  level = $('skill').value = e.target.value;
  // The coach's estimates depend on it.
  shown.then(() => { if (g && !done && !result) render(); });
};
$('view').prepend(...BARS.map(([look, name]) => new Option(name, look)));
// Remembered for next time, if the browser allows it.
try { $('view').value = localStorage.getItem('squeeze-view'); } catch {/* Use the first bar. */ }
if (!$('view').value) $('view').value = 'on';
$('view').onchange = () => { try { localStorage.setItem('squeeze-view', $('view').value); } catch {/* Just use it now. */ } render(); };
// Whether picking a color invites a friend or starts a match against the AI.
let inviting = false;
$('colors').replaceChildren(...[[0, SIGN[0], 'Black'], [1, SIGN[1], 'Red'], [null, '?', 'Random']].map(([color, symbol, name]) => {
  const b = button('', () => inviting ? hostMatch(color) : newMatch(color), `pick${color === null ? '' : ` s${color}`}`);
  const mark = el('span', '', symbol); mark.setAttribute('aria-hidden', 'true'); b.append(mark, el('b', '', name));
  return b;
}));
$('new').onclick = () => { showStart(); $('colors').firstChild.focus(); };
$('back').onclick = showGame;
$('friend').onclick = () => {
  inviting = !inviting;
  $('ai').hidden = inviting; $('allowcoach').hidden = $('friendnote').hidden = !inviting;
  $('starttitle').textContent = inviting ? 'Choose your color to invite a friend' : 'Choose your color';
  $('rival').textContent = (inviting ? THEM.friend : THEM.ai).the;
  $('friend').textContent = inviting ? 'Play the AI instead' : 'Play a friend online'; $('friend').classList.toggle('main', !inviting);
};
$('next').onclick = () => online ? setReady('next') : finished() ? $('new').onclick() : nextDistrict();
$('more').onclick = () => { if (online) return setReady('more'); more = true; nextDistrict(); };
document.querySelector('a[href="#rules"]').onclick = () => { $('rules').open = true; };
$('lessonback').onclick = () => showLesson(lessonAt - 1);
$('lessonnext').onclick = () => showLesson((lessonAt + 1) % lesson.length);
$('lessonclose').onclick = () => $('lesson').close();
// A click outside the box closes it.
$('lesson').onclick = e => { const b = $('lesson').getBoundingClientRect(); if (e.target === $('lesson') && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) $('lesson').close(); };
$('examples').replaceChildren(lessonButtons([2, 2, 2, 1, 1, 0, 0, 0, 0])[0], lessonButtons([2, 2, 2, 1, 3, 1, 0, 0, 0])[1]);
$('skip').onclick = finishCount;
$('replay').onclick = () => showStage(FULL);
$('key').replaceChildren(...[...LINE, 4].map(t => card(t)));
