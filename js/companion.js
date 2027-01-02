// Squeeze the Center: the phone companion, which keeps track of a match played with a real deck.
// Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
'use strict';
const $ = id => document.getElementById(id), SAVED = 'squeeze-table', VOTERS = 9, SIZES = [5, 7, 9];
// Colors are 0 for Black and 1 for Red, with Red on the left like everywhere else. Seats are voter kinds: see js/legislature.js.
// opener opened the first district. used[color] is whether that player's swap and campaign are spent in this district.
// picked is the winner to record, or null, and votes counts the voters of each kind for the helper.
const unused = () => [[false, false], [false, false]];
const fresh = (opener, size) => ({ size, opener, seats: [], used: unused(), picked: null, votes: [0, 0, 0, 0] });
let match = fresh(Math.random() < .5 ? 0 : 1, 7);
// Earlier states to go back to, as {label, match}.
let past = [];
// The animated count in the helper: the step it is at (see bar.js), or null while you enter votes. counted is set at the end.
// building is set if the count builds the diagram up from the first round, which it does in a replay.
let stage = null, counted = false, building = false, timer = 0;
const bar = makeBar('on'), flow = makeFlow();

// Whether x is a match that this page saved, and not something broken.
function valid(x) {
  const list = (a, n, ok) => Array.isArray(a) && a.length === n && a.every(ok), kind = k => [0, 1, 2, 3].includes(k);
  return !!x && SIZES.includes(x.size) && [0, 1].includes(x.opener) && Array.isArray(x.seats) && x.seats.length <= x.size && x.seats.every(kind) &&
    list(x.used, 2, u => list(u, 2, v => typeof v === 'boolean')) && (x.picked === null || kind(x.picked)) &&
    list(x.votes, 4, v => Number.isInteger(v) && v >= 0) && sum(x.votes) <= VOTERS;
}
function sum(list) { return list.reduce((a, b) => a + b, 0); }
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED));
    if (valid(saved?.match)) { match = saved.match; past = (saved.past || []).filter(p => typeof p.label === 'string' && valid(p.match)); }
  } catch {/* Start a new match. */ }
}
function save() { try { localStorage.setItem(SAVED, JSON.stringify({ match, past })); } catch {/* It still works until the page is closed. */ } }
function change(edit) { edit(); save(); render(); }
// Remembers the match as it is, so that what happens next can be undone.
function remember(label) { past.push({ label, match: structuredClone(match) }); past = past.slice(-20); }

const button = (cls, run, ...kids) => { const e = el('button', cls, ...kids); e.onclick = run; return e; };
const voters = votes => votes.flatMap((n, kind) => Array(n).fill(kind));
// Who wins with these votes, as the kind of seat.
const resultOf = votes => tally(voters(votes), 'royal'), lastStage = () => resultOf(match.votes).out === null ? FIRST : MOVED;
const seatFor = votes => [0, 1, 3, 2][outcome(voters(votes), 'royal', 0)];

function record() {
  if (match.picked === null || match.seats.length >= match.size) return;
  const text = `seat ${match.seats.length + 1} (${KINDS[match.picked]})`;
  remember(text); stopCount();
  change(() => { match.seats.push(match.picked); match.used = unused(); match.picked = null; match.votes = [0, 0, 0, 0]; });
  $('helper').open = false;
  $('said').textContent = `Recorded ${text}.`;
}
function undo() {
  const last = past.pop();
  if (!last) return;
  change(() => { match = last.match; recall(); });
  $('said').textContent = `Undid ${last.label}.`;
}
function newMatch() {
  remember('new match'); stopCount();
  change(() => { match = fresh(1 - match.opener, match.size); });
  $('said').textContent = 'Started a new match.';
  scrollTo({ top: 0 });
}
function vote(kind, by) { change(() => { match.votes[kind] += by; }); }

// Keeps the diagram where it is on the screen while what is above it changes.
function steady(run) {
  const top = () => $('flow').getBoundingClientRect().top, was = top();
  run(); scrollBy({ top: top() - was, behavior: 'instant' });
}
// Steps through the count like the game does, and picks the winner at the end.
function stopCount() { clearTimeout(timer); stage = null; counted = false; }
function startCount(replay) {
  stopCount(); match.picked = null; building = replay;
  steady(() => { if (lessMotion()) finishCount(); else showStage(FULL); });
  // Scrolls no more than it takes to see everything from the text to the bar.
  const top = $('verdict').getBoundingClientRect().top - 8, below = $('bar').getBoundingClientRect().bottom + 8 - innerHeight;
  scrollBy({ top: Math.min(top, Math.max(0, below)), behavior: lessMotion() ? 'auto' : 'smooth' });
}
function showStage(s) {
  stage = s; render();
  timer = setTimeout(() => stage < lastStage() ? showStage(stage + 1) : finishCount(), PAUSE[s]);
}
function finishCount() {
  const here = document.activeElement === $('count');
  clearTimeout(timer); stage = lastStage(); counted = true;
  change(() => { match.picked = seatFor(match.votes); });
  if (here) $('recordhere').focus({ preventScroll: true });
}
function editVotes(edit) { stopCount(); change(() => { match.picked = null; edit(); }); }
// Shows a finished count again after a reload or an undo.
function recall() {
  stopCount();
  if (sum(match.votes) === VOTERS && match.picked === seatFor(match.votes)) { counted = true; stage = lastStage(); $('helper').open = true; }
}

function render() {
  const { size, seats, used, picked, votes } = match, champ = seatLeader(seats, size), full = seats.length === size;
  const opens = (match.opener + seats.length) % 2, n = seatCounts(seats), left = size - seats.length;
  const plate = c => el('div', `plate side${c}${champ === c ? ' champ' : ''}`, el('b', '', `${SIDES[c]} ${SIGN[c]}`), el('span', 'seats', String(n[2 * c])),
    el('span', 'whose', `+${n[2 * c + 1]} leaning`));
  const note = champ >= 0 ? el('p', 'decided', `${SIDES[champ]} has won the match`) : el('p', '', `Most seats wins. ${some(left, 'seat')} left.`);
  $('scores').replaceChildren(plate(1), el('div', 'house', drawChamber(seats, size, seats.length - 1), note), plate(0));

  $('ending').hidden = champ < 0;
  if (champ >= 0) {
    const [title, text] = headline(seats, size, champ);
    $('ending').replaceChildren(el('h2', '', title), el('p', '', el('b', '', `${SIDES[champ]} wins the match. `), text),
      ...left ? [el('p', 'hint', `You can still play the last ${left === 1 ? 'seat' : `${left} seats`} for the final tally. It won't change who won.`)] : []);
  }

  $('now').hidden = full;
  if (!full) {
    $('district').textContent = `District ${seats.length + 1}: ${SIDES[opens]} opens`;
    $('switch').textContent = `${SIDES[1 - opens]} opens instead`;
    $('used').replaceChildren(...[1, 0].map(c => el('div', `side side${c}`, el('b', '', `${SIDES[c]} ${SIGN[c]}`), ...['Swap', 'Campaign'].map((name, i) => {
      const e = button(`tool${used[c][i] ? ' spent' : ''}`, () => { change(() => { used[c][i] = !used[c][i]; }); $('used').querySelectorAll('button')[2 * (1 - c) + i].focus(); }, el('b', '', name), el('span', '', used[c][i] ? 'Used' : 'Ready'));
      e.setAttribute('aria-label', `${SIDES[c]}: ${name} used`); e.setAttribute('aria-pressed', used[c][i]);
      return e;
    }))));
    $('winners').replaceChildren(...LINE.map((k, i) => {
      const e = button(`winner k${k}${picked === k ? ' picked' : ''}`, () => { change(() => { match.picked = picked === k ? null : k; }); $('winners').children[i].focus(); }, el('span', 'dot', SIGN[first(k)]), KINDS[k]);
      e.setAttribute('aria-pressed', picked === k);
      return e;
    }));
    $('record').disabled = picked === null;
    $('record').textContent = $('recordhere').textContent = picked === null ? 'Tap who won' : `Record seat ${seats.length + 1} for ${KINDS[picked]}`;
    renderCount(votes);
  }

  $('undo').disabled = !past.length;
  $('undo').textContent = past.length ? `Undo ${past.at(-1).label}` : 'Undo';
  $('fresh').className = champ >= 0 ? 'main' : '';
  $('size').value = size;
  for (const o of $('size').options) o.disabled = +o.value < seats.length;
}
function renderCount(votes) {
  const total = sum(votes);
  $('counts').replaceChildren(...LINE.map((k, i) => {
    const step = (by, sign, name, off) => {
      const e = button('step', () => { vote(k, by); const again = $('counts').children[i].querySelectorAll('button')[by > 0 ? 1 : 0]; if (!again.disabled) again.focus(); }, sign);
      e.setAttribute('aria-label', `${name} ${KINDS[k]} voter`); e.disabled = off;
      return e;
    };
    return el('div', 'tallyrow', el('span', 'what', el('b', '', KINDS[k]), el('span', '', ['2–10 ♠♣', 'A J Q K ♠♣', '2–10 ♥♦', 'A J Q K ♥♦'][k].replace(/[♠♣♥♦]/g, '$&\uFE0E'))),
      step(-1, '−', 'Remove a', !votes[k]), el('b', 'num', String(votes[k])), step(1, '+', 'Add a', total >= VOTERS));
  }));
  const entering = stage === null, result = total === VOTERS ? resultOf(votes) : null, kind = result && seatFor(votes);
  $('entry').hidden = $('clear').hidden = !entering;
  $('clear').disabled = !total;
  const board = voters(votes), now = result ?? countNow(board);
  $('verdict').textContent = entering ? `${total} of ${VOTERS} voters.${!total ? '' : now.w < 0 ? ' Dead heat so far.' : ` ${Named[now.w]} would win.`}` : !counted ? stepText(stage, result.out) :
    roy(kind) ? `The Independent wins, leaning ${SIDES[col(kind)]}.` : `${SIDES[col(kind)]} wins!`;
  // Each voter keeps its own name, so that the bar can slide it to its new place.
  const ids = votes.flatMap((n, k) => Array.from({ length: n }, (_, i) => `${k}.${i}`));
  $('bar').hidden = !total;
  bar.update({ board, ids, stage, out: result?.out ?? null, won: counted ? result.w : null });
  $('count').hidden = counted;
  $('count').disabled = entering && !result;
  $('count').textContent = entering ? 'Start the count' : 'Skip the count';
  $('recordhere').hidden = $('replay').hidden = $('edit').hidden = !counted;
  $('recordhere').disabled = match.picked === null;
  // While you enter votes, the diagram shows how the count would go so far.
  const { gone, stopped } = secondRound(now), running = !entering && !counted;
  $('flow').hidden = !total;
  flow.update({ board, ids, out: gone, winner: running ? null : now.w, stage: running ? stage : null, grow: building, stopped });
  $('why').replaceChildren(...!total || running ? [] : entering ? [el('p', 'hint', 'If the count were held now'), preview(now), ...stopped ? [dashedNote(gone, 'would stop')] : []] : [...explainCount(board, result), ...stopped ? [dashedNote(gone, 'stopped')] : []]);
}
$('bar').append(bar.root);
$('flow').append(flow.root);
$('record').onclick = record;
$('recordhere').onclick = () => { record(); scrollTo({ top: 0, behavior: lessMotion() ? 'auto' : 'smooth' }); };
$('count').onclick = () => stage === null ? startCount(false) : finishCount();
$('replay').onclick = () => startCount(true);
$('edit').onclick = () => steady(() => editVotes(() => { }));
$('undo').onclick = undo;
$('fresh').onclick = newMatch;
$('switch').onclick = () => change(() => { match.opener = 1 - match.opener; });
$('clear').onclick = () => editVotes(() => { match.votes = [0, 0, 0, 0]; });
$('size').onchange = () => change(() => { match.size = +$('size').value; });
load(); recall(); render();
