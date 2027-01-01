// Squeeze the Center: engine tests. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// Run with: node --test
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../js/engine.js'),'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../js/bar.js'),'utf8'));
const CFG={N:9,S:1,H:6,K:8,J:2,W:1,C:1,cs:'discard',order:'snake',mode:'turns',tie:'royal'};
const B=0,RB=1,R=2,RR=3,many=(...pairs)=>pairs.flatMap(([t,n])=>Array(n).fill(t));
const cards=g=>[...g.deck,...g.phys,...g.hands.flat(),...g.gone.flat(),...g.out].sort().join('');

test('counting follows the rules',()=>{
  const w=(...p)=>{const r=tally(many(...p),'royal');return[r.w,r.out];};
  assert.deepEqual(w([B,5],[RR,4]),[0,null]);           // majority
  assert.deepEqual(w([B,4],[R,3],[RR,2]),[1,2]);        // squeeze: red royals decide
  assert.deepEqual(w([B,3],[R,3],[RB,2],[RR,1]),[0,2]); // three-way tie: Royalty goes out
  assert.deepEqual(w([B,4],[R,2],[RR,3]),[2,1]);        // Red goes out, so Royalty wins
  assert.deepEqual(w([RB,5],[R,4]),[2,null]);
});
test('every full district has one clear winner, and a squeezed Royalty beats both colors',()=>{
  for(let b=0;b<=9;b++)for(let rb=0;b+rb<=9;rb++)for(let r=0;b+rb+r<=9;r++){
    const c=many([B,b],[RB,rb],[R,r],[RR,9-b-rb-r]),res=tally(c,'royal');
    assert.equal(winners(c,'royal'),1<<res.w);
    if(res.out===2){assert.ok(res.f[0]<=4&&res.f[1]<=4);assert.equal(res.w,b+rb>4?0:1);}
  }
});
test('a second round after a majority never changes the winner',()=>{
  for(let b=0;b<=9;b++)for(let r=0;b+r<=9;r++){
    const f=[b,r,9-b-r],w=f.findIndex(x=>x>4),out=nextOut(f);
    if(w<0)continue;
    assert.notEqual(out,w);
    if(out===-1)assert.equal(w,2);
  }
});
test('a campaign covers the voter at the edge, which then stays in place',()=>{
  // Two Royal Reds become Royal Black one after the other, from the right.
  const board=[RR,R,RR,B];let line=arrange(board);
  assert.deepEqual(line,[1,0,2,3]);
  const camp=(t,to)=>{const at=edgeVoter(board,line,{t,to});board[at]=to;line=arrange(board,line);return at;};
  assert.equal(camp(RR,RB),2);assert.deepEqual(line,[1,0,2,3]);
  assert.equal(camp(RR,RB),0);assert.deepEqual(line,[1,0,2,3]);
  // Back to the left, and a color to its royal, from every start.
  for(const[t,to]of[[R,RR],[RR,R],[RR,RB],[RB,RR],[RB,B],[B,RB]]){
    const b=many([t,3],[to,2],[3-t,1]);let l=arrange(b);const old=l.slice();
    b[edgeVoter(b,l,{t,to})]=to;l=arrange(b,l);assert.deepEqual(l,old);
  }
});
test('the running count matches the real one, and handles ties on a partial district',()=>{
  for(let b=0;b<=9;b++)for(let rb=0;b+rb<=9;rb++)for(let r=0;b+rb+r<=9;r++){
    const c=many([B,b],[RB,rb],[R,r],[RR,9-b-rb-r]),{f,w,out}=tally(c,'royal');
    assert.deepEqual(countNow(c),{f,w,out});
  }
  const now=(...p)=>{const r=countNow(many(...p));return[r.w,r.out];};
  assert.deepEqual(now([R,1]),[1,null]);
  assert.deepEqual(now([B,1],[R,1]),[-1,2]);          // dead heat
  assert.deepEqual(now([B,1],[R,1],[RR,2]),[2,-1]);   // the colors tie for fewest
});
test('after any center squeeze, Royalty wins if enough losing voters rank it first',()=>{
  let squeezes=0,backfires=0;
  for(let b=0;b<=9;b++)for(let rb=0;b+rb<=9;rb++)for(let r=0;b+rb+r<=9;r++){
    const c=many([B,b],[RB,rb],[R,r],[RR,9-b-rb-r]),t=tally(c,'royal'),x=squeezeLessons(c);
    assert.equal(x!==null,t.out===2);
    if(!x)continue;
    squeezes++;
    const after=tally(switchVoters(c,2*x.l,2*x.l+1,x.swing),'royal');
    assert.deepEqual([after.w,after.out],[2,x.l]);
    assert.ok(x.swing<=2);
    // Ranking the winner higher makes it lose exactly when there is a three-way tie.
    assert.equal(x.backfire,t.f.every(n=>n===3));
    if(x.backfire){backfires++;const up=tally(switchVoters(c,2*x.l,2*x.w,1),'royal');assert.deepEqual([up.w,up.out],[2,x.l]);}
  }
  assert.ok(squeezes>backfires&&backfires>0);
});
test('turns go A BB AA BB AA B',()=>{
  const g={cfg:CFG,first:0};
  assert.equal([0,1,2,3,4,5,6,7].map(p=>turnAt(g,p)).join(''),'01100110');
});
test('a campaign can target one voter, and discards it',()=>{
  const g=newGame(CFG,0);
  g.board=[B,B];g.phys=[4,B];g.jk=[true,false];g.hands[0]=[RB];
  const copy=clone(g);
  apply(copy,{t:B,to:RB,use:RB,camp:true});
  assert.deepEqual(copy.board,[B,RB]);              // an ordinary voter goes before a joker
  apply(g,{t:B,to:RB,use:RB,camp:true,at:0});
  assert.deepEqual([g.board,g.jk,g.out],[[RB,B],[false,false],[4]]);
});
test('random matches never lose or duplicate a card',()=>{
  const all=fullDeck(CFG.K,CFG.J).sort().join('');
  for(let m=0;m<100;m++){
    let g=newGame(CFG,m%2);
    for(let d=0;d<12;d++){
      while(!over(g)){const ms=moves(g);assert.ok(ms.length);apply(g,ms[Math.random()*ms.length|0]);assert.equal(cards(g),all);}
      g=nextGame(g,(m+d)%2);assert.equal(cards(g),all);
      assert.deepEqual(g.hands.map(h=>h.length),[6,6]);
    }
  }
});
test('the match AI plays legal moves and rebuilds only when a seat is not fatal',()=>{
  let rebuilds=0;
  for(let m=0;m<25;m++){
    const score=[m%3,(m>>1)%3,(m>>2)%3],g=newGame(CFG,m%2);
    while(!over(g)){
      const p=g.turn,mv=matchMove(g,'mc',20,{target:3,score,competing:true});
      assert.deepEqual([LAM,DRAW],[0,0]);
      if(mv.rebuild){rebuilds++;assert.ok(score[1-p]+1<3);assert.ok(mv.rebuild.every(i=>i<g.hands[p].length));break;}
      assert.ok(moves(g).some(x=>JSON.stringify(x)===JSON.stringify(mv)));apply(g,mv);
    }
  }
});
test('match planning follows the score and the cards you keep',()=>{
  const usual=(score,o,level='mc',target=3)=>planMatch({target,score,level},true)(o);
  for(const level of['greedy','mc']){
    assert.equal(usual([2,0,0],0,level),1);           // your last seat
    assert.equal(usual([2,2,0],2,level),0);           // their last seat
    assert.equal(usual([2,2,2],1,level),0);           // Royalty's last seat
    for(const s of[[0,0,0],[1,1,1],[2,1,0]]){
      const[w,r,l]=[0,1,2].map(o=>usual(s,o,level));
      assert.ok(w>r&&w>l&&w<=1&&Math.min(r,l)>=0,`${level} ${s}: ${w} ${r} ${l}`);
    }
    // Keeping your own cards beats keeping theirs.
    const after=planMatch({target:3,score:[0,0,0],level},true);
    assert.ok(after(2,[3,0,0,0,0,0,1,0])>after(2,[0,0,3,0,0,0,1,0]));
  }
});
test('the coach never rebuilds when that loses the match, and finds the winning move',()=>{
  const g=newGame(CFG,0);g.color=[1,0];g.hands[0]=[B,B,B,B,RB,RB];
  const advice=score=>{let a;coachTurns(g,0,x=>{a=x;},{target:3,score,level:'mc'});return a;};
  const a=advice([0,2,0]);
  assert.ok(!a.best.mv.rebuild);
  assert.equal(a.rows.find(r=>r.mv.rebuild).m,0);
  // One voter to go, and only Red wins it.
  const h=newGame(CFG,0);h.color=[1,0];h.board=many([R,4],[B,3],[RB,1]);h.phys=h.board.slice();h.jk=h.board.map(()=>false);
  h.hands=[[R,B],[B,RB]];h.turn=0;h.ply=7;h.first=0;h.swaps=[0,0];h.camp=[0,0];
  while(turnAt(h,h.ply)!==0)h.ply++;
  let last;coachTurns(h,0,x=>{last=x;},{target:3,score:[0,0,0],level:'greedy'});
  assert.equal(last.verdict,'locked');assert.equal(last.best.mv.t,R);assert.equal(DRAW,0);
});
// The position that the coach's explanations were designed on: you are Black, with a poor hand, and open the district.
function poorHand(){
  const g=newGame(CFG,0);g.color=[0,1];g.board=[RR];g.phys=[RR];g.jk=[false];g.hands[0]=[R,R,B,R,RR,B];
  const pool=fullDeck(CFG.K,CFG.J);for(const t of[RR,...g.hands[0]])pool.splice(pool.indexOf(t),1);
  shuffle(pool);g.hands[1]=pool.splice(0,6);g.deck=pool;return g;
}
const explained=(g,match)=>{const r=rateAll(g,0,Array.from({length:800},()=>imagine(g,0)),match);return{...r,why:explain(r.rows,r.best,r.plan,null)};};
test('the coach explains giving up a district to keep Royalty out and save better cards',()=>{
  const{best,why,plan}=explained(poorHand(),{target:3,score:[1,0,0],level:'greedy'});
  assert.equal(best.mv.camp,true);assert.equal(why.kind,'trade');assert.equal(why.rival.mv.swap,true);
  assert.ok(why.chance<25&&why.rebuildTop);
  assert.ok(plan.worth[1]<plan.worth[2]&&why.parts.includes('royalty')&&best.p[1]<why.rival.p[1]);
  const card=why.parts.find(x=>x.card!==undefined);
  assert.equal(card.card,2);assert.ok(card.now<card.then); // fewer Reds left
});
test('every explanation is complete, and true of the numbers it is about',()=>{
  const kinds=new Set();
  for(const level of['greedy','mc'])for(let d=0;d<12;d++){
    let g=newGame(CFG,d%2);const match={target:3,score:[0,0,0].map(()=>Math.random()*3|0),level};
    while(!over(g)){
      if(g.turn===0){
        const{rows,best,why,plan}=explained(g,match),has=x=>why.parts.includes(x),r=why.rival;kinds.add(why.kind);
        assert.ok(['rebuild','only','flat','save','wins','trade','edge','even'].includes(why.kind));
        assert.ok(!['rebuild','save','trade','edge','even'].includes(why.kind)||r&&r!==best);
        assert.equal(why.parts.length>0,why.kind==='trade'||why.kind==='edge');
        if(why.kind==='save')assert.ok(isPlace(best)&&!isPlace(r));
        if(why.kind==='trade')assert.ok(r.p[0]-best.p[0]>=3&&best.m>=r.m);
        if(why.kind==='wins')assert.ok(rows.every(x=>x===best||x.p[0]<=best.p[0]-3));
        if(has('win'))assert.ok(best.p[0]>r.p[0]);
        if(has('royalty'))assert.ok(plan.worth[1]>plan.worth[2]?best.p[1]>r.p[1]&&best.p[2]<r.p[2]:best.p[1]<r.p[1]);
        assert.deepEqual(why.ends,[match.score[0]===2,match.score[2]===2,match.score[1]===2]);
        structuredClone({rows,best,why}); // it has to reach the page from the worker
      }
      const m=moves(g);apply(g,m[Math.random()*m.length|0]);
    }
  }
  assert.ok(kinds.size>=4,[...kinds].join());
});
// Plays random legal moves, and calls each(g) before every one.
function wander(each,districts=40){
  let g=newGame(CFG,0);
  for(let d=0;d<districts;d++){
    while(!over(g)){each(g);const m=moves(g);apply(g,m[Math.random()*m.length|0]);}
    each(g);g=nextGame(g,d%2);
  }
}
test('the view for a friend shows their side and nothing they should not know',()=>{
  const seen=[{},{}];
  wander(g=>{
    const before=JSON.stringify(g);
    for(const p of[0,1]){
      const v=viewFor(g,p),q=1-p;
      assert.equal(JSON.stringify(g),before);
      assert.equal(cards(v),cards(g));
      assert.deepEqual([v.board,v.jk,v.phys,v.out,v.ply],[g.board,g.jk,g.phys,g.out,g.ply]);
      assert.deepEqual([v.hands[0],v.gone[0],v.color[0],v.swaps[0],v.camp[0]],[g.hands[p],g.gone[p],g.color[p],g.swaps[p],g.camp[p]]);
      assert.deepEqual([v.hands[1].length,v.gone[1].length,v.deck.length,v.color[1],v.swaps[1],v.camp[1]],[g.hands[q].length,g.gone[q].length,g.deck.length,g.color[q],g.swaps[q],g.camp[q]]);
      assert.equal(v.turn,g.turn===p?0:1);assert.equal(v.first,g.first===p?0:1);
      // Change only the hidden cards: the view must come out the same way for the same random numbers.
      const pool=[...g.hands[q],...g.gone[q],...g.deck];shuffle(pool);
      const other=clone(g);other.hands[q]=pool.splice(0,g.hands[q].length);other.gone[q]=pool.splice(0,g.gone[q].length);other.deck=pool;
      const real=Math.random,fixed=f=>{let n=7;Math.random=()=>(n=n*16807%2147483647)/2147483647;try{return JSON.stringify(f());}finally{Math.random=real;}};
      assert.equal(fixed(()=>viewFor(g,p)),fixed(()=>viewFor(other,p)));
    }
  });
});
test('a friend can only make legal moves',()=>{
  wander(g=>{
    if(over(g))return;
    const same=JSON.stringify(g);
    for(const m of moves(g)){
      assert.deepEqual(checkMove(g,JSON.parse(JSON.stringify(m))),m);
      assert.deepEqual(checkMove(g,JSON.parse(JSON.stringify({...m,at:null}))),m);
    }
    const absent=[0,1,2,3,4].find(t=>!g.hands[g.turn].includes(t)),n=g.hands[g.turn].length;
    for(const bad of[null,undefined,3,'x',[],{},{t:9},{t:'0'},{t:absent,swap:false},{t:4,swap:false},{rebuild:null},{rebuild:[n]},{rebuild:[0,0]},{rebuild:['0']},{rebuild:[-1]},{rebuild:[.5]}])
      assert.equal(checkMove(g,bad),null);
    const c=moves(g).find(m=>m.camp);
    if(c){for(const at of['0',-1,99,.5,'length',g.board.findIndex(t=>t!==c.t)])assert.equal(checkMove(g,{...c,at}),null);
      const at=g.board.lastIndexOf(c.t);assert.deepEqual(checkMove(g,{...c,at}),{...c,at});}
    assert.deepEqual(checkMove(g,{rebuild:[0]}),{rebuild:[0]});
    assert.equal(JSON.stringify(g),same);
  });
});
