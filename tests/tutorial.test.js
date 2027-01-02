// Squeeze the Center: checks that what the tutorial teaches is true. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// Run with: node --test
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../js',f),'utf8'),run=code=>vm.runInThisContext(code);
run(read('engine.js'));run(read('bar.js'));
// The page's own rules, and just enough of the page to load the tutorial.
run(`${read('game.js').match(/^const RULES = .*$/m)[0]} const YOU=0,AI=1;let g,tour=null;var $=()=>({});`);
run(read('tutorial.js'));
run('globalThis.T={BASICS,STEPS,KEY,tourDeal,addVoter};');
const{BASICS,STEPS,KEY,tourDeal,addVoter}=T;
const redWins=s=>tally(s.board,'royal').w===1,play=(s,...mvs)=>{for(const mv of mvs){assert(moves(s).some(m=>['t','to','use'].every(k=>m[k]===mv[k])&&!m.swap===!mv.swap&&!m.camp===!mv.camp),`illegal: ${JSON.stringify(mv)}`);apply(s,mv);}return s;};
// Each step's move, up to the step `end`. At the key step, mv is your move.
function upTo(end,mv){
  const s=tourDeal(BASICS);
  for(const x of STEPS.slice(0,end)){if(over(s))break;if(x.ai!==undefined){assert.equal(s.turn,1);play(s,addVoter(x.ai));}else if(x.want||x.key){assert.equal(s.turn,0);play(s,x.key?mv:x.want);}}
  return s;
}
const finals=s=>over(s)?[s]:moves(s).map(mv=>play(clone(s),mv));

test('the tutorial deals a whole deck, and the swap draws the joker',()=>{
  const s=tourDeal(BASICS);
  assert.equal([...s.deck,...s.board,...s.hands.flat()].sort().join(''),fullDeck(8,2).sort().join(''));
  assert.deepEqual(upTo(KEY).hands[0].slice().sort(),[0,0,3,4]);
});
test('only the campaign from Center-Black to Center-Red can win it',()=>{
  const tries=moves(upTo(KEY)).map(mv=>[mv,finals(upTo(STEPS.length,mv)).some(redWins)]);
  assert(tries.length>5);
  for(const[mv,wins]of tries)assert.equal(wins,!!mv.camp&&mv.t===1&&mv.to===3,JSON.stringify(mv));
});
test('placing Center-Red loses 5-4 to Black, and campaigning wins 5-4',()=>{
  const placed=upTo(STEPS.length,addVoter(3));
  assert.deepEqual(tally(placed.board,'royal'),{w:0,f:[4,3,2],out:2,fin:[5,4]});
  const s=play(upTo(STEPS.length,BASICS.campaign),{t:4,as:2,swap:false});
  assert.deepEqual(tally(s.board,'royal'),{w:1,f:[4,4,1],out:2,fin:[4,5]});
});
// It could still get lucky: swap its Red voter for a Center-Black or a joker, and campaign back. The Simple AI never does.
test('after the campaign, nothing the AI can do with the cards it holds stops you',()=>{
  const force=s=>over(s)?redWins(s):s.turn?moves(s).filter(mv=>!mv.swap).every(mv=>force(play(clone(s),mv))):moves(s).some(mv=>force(play(clone(s),mv)));
  assert(force(upTo(KEY+1,BASICS.campaign)));
});
test('the Simple AI could pick each of the AI\'s moves',()=>{
  const s=tourDeal(BASICS);
  for(const x of STEPS){
    if(over(s))break;
    if(x.ai!==undefined){assert(Array.from({length:200},()=>greedyMove(s.board,s.hands[1],0,'royal',0).t).includes(x.ai));play(s,addVoter(x.ai));}
    else if(x.want||x.key)play(s,x.key?BASICS.campaign:x.want);
  }
});
