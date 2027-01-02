// Squeeze the Center: the guided district for new players. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// It runs on the real table. Only the cards and the AI's moves are fixed, and tests/tutorial.test.js checks that the lesson they
// teach is true. game.js calls tourStep() after each move, renderTour() after each redraw, and dropTour() if the match goes away.
'use strict';
// Cards are types, as in the engine: 0 Black, 1 Center-Black, 2 Red, 3 Center-Red, 4 joker. You are Red, and the AI opens.
const BASICS = {
  first: 2, yours: [2, 2, 3, 0, 0, 0], theirs: [0, 0, 0, 0, 1, 2], drawn: 4,
  // The AI plays these in order, whatever you do. The Simple AI could pick each of them itself.
  ai: [0, 1, 0, 0, 0],
  campaign: { t: 1, to: 3, use: 3, camp: true }
};
const addVoter = t => ({ t, swap: false });
// A district with known cards. The swap draws from the end of the deck.
function tourDeal({ first, yours, theirs, drawn }) {
  const deck = fullDeck(RULES.K, RULES.J), known = [first, ...yours, ...theirs, drawn];
  for (const t of known) deck.splice(deck.indexOf(t), 1);
  return setup(RULES, AI, [first, ...yours, ...theirs, ...deck, drawn], [1, 0], [[], []], [[], []], []);
}
// Counts as the table shows them, from left to right: Red, Independent, Black.
const firstsOf = board => [1, 2, 0].map(s => board.filter(t => first(t) === s).length);
// How many voters prefer Red to Black, and the other way around.
const sidesOf = board => [1, 0].map(c => board.filter(t => col(t) === c).length);
const say = (...parts) => el('p', '', ...parts), strong = text => el('b', '', text);

// The steps of the tutorial. text() is what the panel says. Then one of these happens:
//   next: a button with this label goes on.  want: the only move you can make.
//   free: you can make any move.             ai: the AI places this voter.
const STEPS = [
  {
    title: 'Welcome!', next: 'Next', text: () => [
      say('You are ', strong('Red'), ' and the AI is ', strong('Black'), '. This district is an election with 9 voters, and the two of you take turns adding them.'),
      say('There is a third candidate too: the ', strong('Independent'), ', in the center.')]
  },
  {
    title: 'Cards are voters', next: 'Next', look: '#board', text: () => [
      say('The district starts with 1 voter. The large symbol is their first choice, and the small one is their second. This is a ', strong('Red'), ' voter: Red first, then the Independent.'),
      say('You hold some ', strong('Center-Red'), ' and ', strong('Black'), ' voters too. Center-Red votes for the Independent first, then Red.')]
  },
  {
    title: 'Taking turns', next: 'Let the AI open', text: () => [
      say('Whoever opens gets 1 turn. After that, you each take ', strong('2 turns in a row'), '. The AI opens this district.')]
  },
  { title: 'The AI opens', ai: BASICS.ai[0], text: () => [say('It adds one voter.')] },
  {
    title: 'Place a voter', want: addVoter(2), text: () => [
      say('You have 2 turns. Start by adding a Red voter: click a ', strong('Red'), ' card in your hand, then ', strong('Place'), '.')]
  },
  { title: 'And another', want: addVoter(2), text: () => [say('That was 1 turn. Use the other one to place your second ', strong('Red'), ' voter.')] },
  { title: 'The AI\'s 2 turns', ai: BASICS.ai[1], text: () => [say('Watch what it adds.')] },
  { title: 'The AI\'s 2 turns', ai: BASICS.ai[2], text: () => [say('One more.')] },
  {
    title: 'You\'re ahead, for now', next: 'Next', look: '#board', text: () => [
      say('First choices are Red 3, Independent 1, Black 2. But look at the ', strong('Center-Black'), ' voter. If the Independent is eliminated, that vote moves to its second choice: Black.')]
  },
  {
    title: 'Swap a card', want: { t: 0, swap: true }, text: () => [
      say('You don\'t want to add Black voters, and you have three. Once per district, you can use a turn to ', strong('swap'), ' a card for a new one.'),
      say('Click a ', strong('Black'), ' card, then ', strong('Swap'), '.')]
  },
  {
    title: 'You drew a joker!', next: 'Next', look: '#hand', text: () => [
      say('A ', strong('joker'), ' becomes any voter you like when you play it. (We stacked the deck. You won\'t always be this lucky.)')]
  },
  {
    title: 'Your choice', key: true, free: true, text: () => tour.help ? [
      say('Click your ', strong('Center-Red'), ' card, then ', strong('Campaign'), ', and turn the Center-Black voter into Center-Red.')] : [
      say('You have 1 turn left, and then the AI adds 2 voters. It will probably choose Black. You can place a card, or try the last kind of move, a ', strong('campaign'), '.'),
      say('Once per district, you can cover a voter with a card that is next to it on this line: ', strong('Red ↔ Center-Red ↔ Center-Black ↔ Black'), '. What will you do?')]
  },
  { title: 'The AI\'s 2 turns', ai: BASICS.ai[3], text: () => [say('It adds a Black voter…')] },
  { title: 'The AI\'s 2 turns', ai: BASICS.ai[4], text: () => [say('…and another.')] },
  {
    title: 'The last voter', last: true, free: true, text() {
      const [r, i, b] = firstsOf(g.board), now = `First choices are Red ${r}, Independent ${i}, Black ${b}, and you choose the last voter.`;
      return canWin() ? [say(now, ' Which of your cards wins it?')] :
        [say(now, ' But no card can win this for you now. You can play one to see how it ends, or go back and try something else.')];
    }
  }];
const KEY = STEPS.findIndex(s => s.key), LAST = STEPS.findIndex(s => s.last);
// Whether one of your moves wins the district right now.
const canWin = () => moves(g).some(mv => { const s = clone(g); apply(s, mv); return over(s) && tally(s.board, RULES.tie).w === 1; });

// tour is null, or {at, past, kept, help, busy, page}. at is the step, past has the table at the start of each step you can go
// back to, kept is the match that was on the table before, and page is which page of the ending is open.
let tours = 0;
function startTour() {
  const kept = tour ? tour.kept : g && { g, level, size, matches, seats, more, done, result, log, changed, stage };
  settle(); clearTimeout(countTimer);
  tour = { at: -1, past: [], kept, help: false, busy: true, page: 0 };
  document.body.classList.add('touring');
  level = 'greedy'; size = 7; seats = []; more = false; log = []; matches = `tour ${++tours}`;
  g = tourDeal(BASICS);
  showGame(); startDistrict([0, 0]);
}
// Forgets the tutorial. What is on the table is somebody else's job.
function dropTour() { tour = null; document.body.classList.remove('touring'); }
// Goes back to the start screen, and puts back the match that was on the table.
function leaveTour() {
  const { kept } = tour;
  settle(); clearTimeout(countTimer); dropTour();
  if (kept) {
    ({ g, level, size, matches, seats, more, done, result, log, changed, stage } = kept);
    clearChoice();
    if (result && !done) finishCount(); else { render(); step(); }
  } else dropMatch();
  showStart();
}

// Goes on once the latest move has been shown.
function tourStep() {
  const me = tour, from = tour.at;
  me.busy = true; renderTour();
  shown.then(() => { if (tour === me && me.at === from && me.busy) enter(from + 1); });
}
function enter(i) {
  const me = tour, s = STEPS[i];
  me.at = i;
  if (s.ai === undefined) {
    me.busy = false;
    me.past.push({ at: i, g: clone(g), lines: log[0].lines.slice(), changed: new Set(changed) });
    render();
    return lookAt(!s.next ? 'actions' : s.look === '#hand' ? 'hand' : 'table');
  }
  render(); lookAt('table');
  setTimeout(() => { if (tour === me && me.at === i) act(addVoter(s.ai)); }, 900);
}
// Scrolls to the table, or down to your hand or the buttons under it, if they don't fit on the screen.
function lookAt(part) {
  const behavior = lessMotion() ? 'auto' : 'smooth';
  if (part === 'table') scrollTo({ top: 0, behavior }); else $(part).scrollIntoView({ block: 'nearest', behavior });
}
// Puts the table back to how it was at the start of a step.
function returnTo(past) {
  settle(); clearTimeout(countTimer); clearChoice();
  tour.past = tour.past.slice(0, tour.past.indexOf(past));
  Object.assign(tour, { page: 0 });
  stage = null; result = null; done = false; seats = [];
  g = clone(past.g); log = [{ n: 1, lines: past.lines.slice(), end: ['', ''] }]; changed = new Set(past.changed);
  enter(past.at);
}
const before = i => tour.past.findLast(p => p.at === i);
function tourBack() {
  if (done && tour.page) { tour.page--; return renderTour(); }
  returnTo(result ? tour.past.at(-1) : tour.past.at(-2));
}
// Whether you can make a move now, and the move you have to make, if there is only one.
const tourOpen = () => !tour.busy && !result && !STEPS[tour.at]?.next;
const wanted = () => !tourOpen() ? null : STEPS[tour.at].want ?? (tour.help && STEPS[tour.at].key ? BASICS.campaign : null);
function tourAllows(mv) {
  if (g.turn === AI) return true;
  const want = wanted();
  return tourOpen() && !mv.rebuild && (!want || ['t', 'to', 'use'].every(k => want[k] === mv[k]) && !want.swap === !mv.swap && !want.camp === !mv.camp);
}

// ---- Drawing ----
// What the panel says during the count, one step at a time, and then about the result.
function countPanel() {
  const { f, out } = result, [r, i, b] = firstsOf(g.board), line = `Red ${r}, Independent ${i}, Black ${b}`;
  const on = label => [button(label, () => showStage(stage + 1), 'main')];
  if (stage === null) return { title: 'The election', text: [say('That\'s all 9 voters.')], buttons: [] };
  if (stage === FULL) return { title: 'The election', text: [say('That\'s all 9 voters, so it\'s time to count. A candidate with 5 first choices, a majority, wins right away.')], buttons: on('Count the votes') };
  if (out === null) return { title: 'A majority', text: [say(`${line}. ${Named[result.w]} has a majority.`)], buttons: [] };
  const tied = f.filter(x => x === f[out]).length > 1;
  if (stage === FIRST) return {
    title: 'Nobody has a majority', buttons: on('Next'),
    text: [say(`${line}. Nobody has 5, so the candidate with the fewest first choices is eliminated. That's ${named[out]}${tied ? ', who loses ties' : ''}.`)]
  };
  const go = g.board.filter(t => first(t) === out).map(second), to = [1, 2, 0].map(s => [s, go.filter(x => x === s).length]).filter(x => x[1]);
  return {
    title: `${Named[out]} is out`, buttons: counting() && stage < MOVED ? on('Move the votes') : [],
    text: [say(`The votes for ${named[out]} aren't thrown away. They move to those voters' second choices: ${to.map(([s, n]) => `${n} to ${named[s]}`).join(' and ')}.`)]
  };
}
function endPanel() {
  const play = button('Play a match', leaveTour, 'main');
  if (result.w !== 1) return lostPanel();
  const [r, b] = sidesOf(g.board);
  if (!tour.page) return {
    title: `You win, ${r}–${b}!`, buttons: [button('Next', () => { tour.page = 1; renderTour(); }, 'main')],
    text: [say('Your ', strong('campaign'), ' won this. Turning Center-Black into Center-Red didn\'t change the first choices at all. But when the Independent was eliminated, that vote moved to you instead of Black.'),
    say('This is a ', strong('center squeeze'), ': everyone else had the Independent as their second choice, but the Independent had too few first choices to stay in the race.')]
  };
  const list = el('ul', '', el('li', '', 'A match is 7 districts. Each one fills a seat, and the most seats wins.'),
    el('li', '', 'The Independent can win seats too, but loses any tie for fewest first choices. If you can\'t win a district, helping them is better than letting your opponent have it.'),
    el('li', '', 'You keep the cards you don\'t play. If your hand is hopeless, you can ', strong('rebuild the party'), ': give up the seat, and discard as many cards as you like.'));
  return { title: 'You\'re ready to play', text: [list], buttons: [play, button('Start over', startTour)] };
}
// Why you didn't win, and another try at the move that mattered.
function lostPanel() {
  const late = before(LAST), key = before(KEY), winner = result.w === 2 ? 'The Independent wins' : 'Black wins';
  if (late && canStillWin(late.g)) return {
    title: `${winner} this time`, buttons: [button('Try the last voter again', () => returnTo(late), 'main')],
    text: [say('So close! Your campaign was the right idea, but without a majority you need 5 of the 9 voters to prefer Red to Black. You had 4, so the last voter has to be on your side.')]
  };
  // The table after your move and before the AI's, which is also how it was before, plus that move.
  const was = sidesOf(key.g.board), then = sidesOf(tour.after), end = sidesOf([...tour.after, BASICS.ai[3], BASICS.ai[4]]);
  const gained = then[0] - then[1] - was[0] + was[1], text = [];
  text.push(result.out === 2 ? say(`With the Independent out, Black beat Red ${end[1]}–${end[0]}.`) : say(...explainCount(g.board, result)[0].childNodes));
  text.push(say(`Count who prefers Red to Black. It was ${was.join('–')} before your move and ${then.join('–')} after it. Then the AI's 2 Black voters made it ${end.join('–')}. `,
    gained === 1 ? 'Placing a card gained you 1, but you needed 2. ' : 'You needed to gain 2. ', 'Is there a move that gives you a voter ', el('i', '', 'and'), ' takes one from Black?'));
  return { title: winner, text, buttons: [button('Try again', () => returnTo(key), 'main'), button('Show me', () => { tour.help = true; returnTo(key); })] };
}
const canStillWin = now => { const real = g; g = now; try { return canWin(); } finally { g = real; } };

let tourShown = '', tourMode = null;
function renderTour() {
  const s = STEPS[tour.at], ended = done && !counting();
  const { title, text, buttons } = ended ? endPanel() : result ? countPanel() :
    { title: s?.title ?? 'Welcome!', text: s?.text() ?? [], buttons: s?.next ? [button(s.next, () => { if (!tour.busy) enter(tour.at + 1); }, 'main')] : [] };
  if (!ended && !result && s?.last && !tour.busy && !canWin()) buttons.push(button('Try again', () => returnTo(before(KEY)), 'main'));
  // Redraw the panel only when it says something new, so that screen readers don't repeat it.
  const key = [tours, tour.at, tour.busy, tour.help, tour.page, stage, !!result, done, tour.past.length].join();
  if (key !== tourShown) {
    tourShown = key;
    const inside = $('tour').contains(document.activeElement);
    const back = button('Back', tourBack); back.id = 'tourback'; back.disabled = tour.busy && !result || result && stage === null || !result && tour.past.length < 2;
    for (const b of buttons) b.disabled = tour.busy && !result;
    $('tourtitle').textContent = title; $('tourtext').replaceChildren(...text);
    // After a loss, trying again is the way back.
    $('tourbuttons').replaceChildren(...buttons, ...ended && !tour.page ? [] : [back]);
    $('tourprogress').max = STEPS.length; $('tourprogress').value = ended ? STEPS.length : Math.max(tour.at, 0);
    if (result && stage === FULL) lookAt('table');
    if (inside) ($('tourbuttons').querySelector('.main:not(:disabled)') ?? $('tourtitle')).focus({ preventScroll: true });
  }
  point(s);
  // A card or a button can open more choices below.
  if (mode !== tourMode) { tourMode = mode; if (mode) lookAt('actions'); }
}
// Shows where to click next. When only one move will do, everything else is turned off.
function point(s) {
  for (const e of document.querySelectorAll('.look')) e.classList.remove('look');
  if (result || tour.busy) return;
  if (s.look) $(s.look.slice(1)).classList.add('look');
  const acts = [...$('actions').querySelectorAll('.action')], titled = text => acts.find(e => e.querySelector('b').textContent === text);
  // Giving up is for later.
  titled('Rebuild the party')?.remove();
  const mv = wanted();
  if (!mv) return;
  const cards = [...$('hand').children], uses = mv.use ?? mv.t;
  cards.forEach((e, i) => { if (g.hands[YOU][i] !== uses) e.disabled = true; });
  let next = [];
  if (chosen === null) next = cards.filter((e, i) => g.hands[YOU][i] === uses);
  else next = [titled(mode === 'camp' ? `${KINDS[mv.t]} → ${KINDS[mv.to]}` : mv.swap ? 'Swap' : mv.camp ? 'Campaign' : 'Place')];
  for (const e of acts) if (!next.includes(e)) e.disabled = true;
  for (const e of next) e?.classList.add('look');
}
$('learn').onclick = startTour;
$('tourleave').onclick = leaveTour;
