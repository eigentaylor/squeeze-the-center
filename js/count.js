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

const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// A diagram with a strand for each vote, from its first choice to where it ends up once one side is eliminated.
// Keep it and call update() for each change: the strands move to their new places.
// They keep the order of the line (Red to Black) on both sides, so they don't cross.
function makeFlow() {
  const W = 330, THICK = 13, STEP = 15, GAP = 16, LEFT = 98, RIGHT = W - 98, BAR = 5, H = 9 * STEP + 2 * GAP, TIME = 700, STUB = .2;
  const svg = (tag, attrs, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); set(e, attrs); e.append(...kids); return e; };
  const set = (e, attrs) => { for (const k in attrs) e.setAttribute(k, attrs[k]); };
  const x0 = LEFT + BAR + 1, x1 = RIGHT - BAR - 1, mid = (x0 + x1) / 2;
  const layer = svg('g', {}), root = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'sankey', role: 'img' }, layer), strands = new Map();

  // A part is anything that moves. `at` is the list of numbers it is drawn from, on their way from `from` to `to`.
  const moving = new Set();
  function aim(part, to) {
    if (part.to?.every((x, i) => x === to[i])) return;
    part.to = to;
    if (!part.at || lessMotion()) { moving.delete(part); part.at = to; return part.draw(to); }
    part.from = part.at; part.start = performance.now();
    if (!moving.size) requestAnimationFrame(tick);
    moving.add(part);
  }
  function tick() {
    for (const p of moving) {
      const t = Math.min(1, (performance.now() - p.start) / TIME), k = t * t * (3 - 2 * t);
      p.at = t < 1 ? p.from.map((x, i) => x + (p.to[i] - x) * k) : p.to;
      p.draw(p.at);
      if (t === 1) moving.delete(p);
    }
    if (moving.size) requestAnimationFrame(tick);
  }

  // The block and label for each side, in the left and the right column.
  const columns = [[LEFT, LEFT - 7, 'end'], [RIGHT - BAR, RIGHT + 7, 'start']].map(([x, labelX, anchor]) => [1, 2, 0].map(side => {
    const block = svg('rect', { x, width: BAR, rx: 2, class: `side${side}` }), label = svg('text', { x: labelX, 'text-anchor': anchor, 'dominant-baseline': 'central' });
    root.append(block, label);
    return { side, block, label, draw([y, h]) { set(block, { y: y + 1, height: Math.max(0, h - 2) }); set(label, { y: y + h / 2 }); } };
  }));
  function strand() {
    const title = svg('title', {}), path = svg('path', { 'stroke-width': THICK, pathLength: 1 }, title);
    layer.append(path);
    // a and b are its heights on the left and the right, grown is how much of it there is so far, and dashed is 0 or 1.
    return { path, title, draw([a, b, grown, dashed]) { set(path, { d: `M${x0} ${a}C${mid} ${a} ${mid} ${b} ${x1} ${b}`, 'stroke-dasharray': dashed > .5 ? `${'.06 .04 '.repeat(Math.round(grown * 10))}0 1` : grown < 1 ? `${grown} 1` : 'none' }); } };
  }

  // ids name the voters, so that each one keeps its own strand, and line is their order. out is the side that is eliminated,
  // if any. stage is a step of the animated count (see bar.js), or null if there is none. Each step highlights its part of
  // the diagram. With grow, the diagram shows only the first round until the votes move, and then the strands grow across.
  // stopped means that the count ended with a majority, so the votes that move are dashed: they never really did.
  function update({ board, ids = [...board.keys()], line, out = null, winner = null, stage = null, grow = false, stopped = false }) {
    const moved = stage === null || stage === MOVED, whole = moved || !grow, order = arrange(board, line);
    const ends = [first, t => whole && first(t) === out ? second(t) : first(t)], said = [];
    // Stacks each column. A side without votes closes up between its neighbors.
    const heights = columns.map((column, c) => {
      const size = s => board.filter(t => ends[c](t) === s).length, present = column.filter(p => size(p.side)).length, ys = [];
      const top = (H - board.length * STEP - (present - 1) * GAP) / 2, words = [];
      let y = top;
      for (const p of column) {
        const n = size(p.side), hidden = !n || c === 1 && !whole;
        for (const e of [p.block, p.label]) { e.classList.toggle('none', hidden); e.classList.toggle('later', c === 1 && (stage === FIRST || stage === OUT)); }
        p.label.classList.toggle('lit', c === 0 && stage === FIRST);
        p.label.classList.toggle('winner', c === 1 && p.side === winner);
        if (!n) { aim(p, [y > top ? y - GAP / 2 : y, 0]); continue; }
        // A label that fades out keeps its old number.
        if (!hidden) { p.label.textContent = `${SIDES[p.side]} ${n}`; words.push(p.label.textContent); }
        aim(p, [y, n * STEP]);
        order.filter(i => ends[c](board[i]) === p.side).forEach((i, k) => { ys[i] = y + (k + .5) * STEP; });
        y += n * STEP + GAP;
      }
      if (words.length) said.push(words.join(', '));
      return ys;
    });
    for (const [id, s] of strands) if (!ids.includes(id)) {
      strands.delete(id); s.path.classList.add('none');
      if (lessMotion()) s.path.remove(); else setTimeout(() => s.path.remove(), TIME);
    }
    board.forEach((t, i) => {
      const a = heights[0][i], b = heights[1][i], leaves = first(t) === out, dashed = +(stopped && whole && leaves);
      let s = strands.get(ids[i]);
      // A new strand grows from left to right.
      if (!s) { s = strand(); strands.set(ids[i], s); aim(s, [a, b, 0, dashed]); }
      aim(s, [a, b, whole ? 1 : STUB, dashed]);
      s.path.setAttribute('class', `strand line${first(t)}${!leaves ? '' : stage === OUT ? ' out' : whole && stage !== FIRST ? ' moves' : ''}`);
      s.title.textContent = `${KINDS[t]} voter: ${!whole ? `votes for ${named[first(t)]}` : leaves ? `${stopped ? 'would move' : 'moves'} from ${named[out]} to ${named[second(t)]}` : `stays with ${named[first(t)]}`}`;
    });
    root.setAttribute('aria-label', `Votes by side: ${said.join(stopped ? '. In a second round: ' : ', then ')}`);
  }
  return { root, update };
}

// The count as it would go with only the voters placed so far.
function preview({ f, w, out }) {
  const n = f[0] + f[1] + f[2], wins = w < 0 ? 'Dead heat' : `${Named[w]} wins`;
  const why = out === null ? `${f[w]} of ${n} first choices, a majority.` :
    out < 0 ? 'Black and Red tie for fewest, and the Independent beats either one.' :
      `${Named[out]} is eliminated${f[out] ? '' : ' with no votes'}.`;
  return el('p', '', el('b', '', `${wins}: `), why);
}

// What the diagram shows of a count: the side that is eliminated, and whether the count stopped before its votes moved. After
// a majority there is no second round, so it shows how one would have gone. The winner is always the same: nobody can catch
// up with a majority.
function secondRound({ f, out }) {
  const gone = out ?? nextOut(f);
  return { gone, stopped: out === null && gone >= 0 && f[gone] > 0 };
}
// Explains the dashed votes below a text that says who has the majority.
const dashedNote = (gone, verb) => el('p', 'hint', `The count ${verb} there. The dashed votes show how a second round would go, without ${named[gone]}.`);
