// Squeeze the Center: rules engine, AI and coach. Shared by the game (index.html) and the Lab (lab.html).
// Copyright (C) 2026 eigentaylor. A variant of Squeezed!, copyright (C) 2026 Rob Lanphier.
// SPDX-License-Identifier: AGPL-3.0-or-later. Keep the credit to Rob Lanphier: see README.md.
// A card is a type 0..3: 2*color + (1 if royal). Ranks and suits never matter to the count.
const col=t=>t>>1, roy=t=>t&1;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;}
// Type 4 is a joker: its owner picks a type 0..3 when playing it. jk[i] marks board voters that are jokers.
function fullDeck(K,J){const d=[];for(let c=0;c<2;c++)for(let i=0;i<26;i++)d.push(2*c+(i<K?1:0));for(let i=0;i<(J||0);i++)d.push(4);return d;}
// phys[i] is the real card under voter i; a free campaign changes the voter but not the card.
// Ranked-choice voting (instant runoff voting). Winner: 0 Black, 1 Red, 2 the Independent.
// In the code, a royal is a voter who ranks the Independent first.
function tally(cards,tie,deck,lateUsed){
  const f=[0,0,0];let b=0,r=0;
  for(const t of cards){f[roy(t)?2:col(t)]++;col(t)?r++:b++;}
  const n=cards.length,m=(n>>1)+1;
  for(let i=0;i<3;i++)if(f[i]>=m)return{w:i,f,out:null};
  const min=Math.min(...f),last=[0,1,2].filter(i=>f[i]===min);
  let out=last[0];
  if(last.length>1){
    if(!last.includes(2))out=Math.random()<.5?0:1;
    else if(tie==='royal')out=2;
    else if(!lateUsed&&deck&&deck.length){const nj=deck.filter(t=>t<4),x=nj[Math.random()*nj.length|0];return Object.assign(tally([...cards,x],tie,deck,true),{late:x});}
    else out=last[Math.random()*last.length|0];
  }
  const pick=(x,vx,y,vy)=>vx>vy?x:vy>vx?y:f[x]>f[y]?x:f[y]>f[x]?y:(Math.random()<.5?x:y);
  if(out===2)return{w:pick(0,b,1,r),f,out,fin:[b,r]};
  const o=1-out;return{w:pick(o,f[o],2,n-f[o]),f,out};
}
// Set by match play. MID[c] is what an Independent seat is worth to color c, where winning the district is 1 and losing it
// is -1: first if the Independent leans to c, then if it leans away. LAM is how much the AI values cards it keeps. V is its
// last estimate.
const NONE=[[0,0],[0,0]];
let MID=NONE,LAM=0,V=0;
// lead is how many more voters c has than the other color, counting royals. An Independent leans to the color with more.
const value=(w,c,lead=0)=>w<2?(w===c?1:-1):lead>0?MID[c][0]:lead<0?MID[c][1]:(MID[c][0]+MID[c][1])/2;
const lead=(cards,c)=>cards.reduce((n,t)=>n+(col(t)===c?1:-1),0);
// How a full district ends for color c: 0 c wins, 1 an Independent who leans to c, 2 one who leans away, 3 the other color wins.
function outcome(cards,tie,c,deck){const w=tally(cards,tie,deck).w;return w===c?0:w<2?3:lead(cards,c)>0?1:2;}
// ---- The legislature ----
// score is how many seats ended in each outcome, from one player's side. The most seats wins, and leans break a tie.
// Returns 1 if that player has won whatever happens in the seats still to come, -1 if they have lost, or else 0.
function decided(score,size){
  const left=size-score.reduce((a,b)=>a+b),[mine,to,away,theirs]=score;
  return(mine-theirs-left||to-away)>0?1:(mine+left-theirs||to-away)<0?-1:0;
}
// Shared cards are never jokers: nobody would choose what they are.
function takeShared(deck,n){const out=[];for(let i=0;i<deck.length&&out.length<n;)deck[i]<4?out.push(...deck.splice(i,1)):i++;return out;}
function setup(cfg,first,deck,color,hands,gone,out){
  const board=takeShared(deck,cfg.S);
  for(const h of hands)while(h.length<cfg.H&&deck.length)h.push(deck.shift());
  return{cfg,deck,color,board,phys:board.slice(),jk:board.map(()=>false),gone,out,hands,turn:first,first,ply:0,swaps:(cfg.sw||[cfg.W,cfg.W]).slice(),camp:(cfg.cp||[cfg.C||0,cfg.C||0]).slice()};
}
function newGame(cfg,first){
  const c0=Math.random()<.5?0:1;
  return setup(cfg,first,shuffle(fullDeck(cfg.K,cfg.J)),[c0,1-c0],[[],[]],[[],[]],[]);
}
// Match play: hands and colors carry over, placed voters are discarded, and the deck is reshuffled when it runs low.
function nextGame(prev,first){
  const cfg=prev.cfg,hands=prev.hands.map(h=>h.slice());
  let deck=prev.deck.slice(),gone=prev.gone.map(x=>x.slice()),out=prev.out.concat(prev.phys);
  const wanted=cfg.S+2*cfg.W+hands.reduce((a,h)=>a+Math.max(0,cfg.H-h.length),0)+4;
  if(deck.length<wanted){
    deck=fullDeck(cfg.K,cfg.J);for(const t of[...hands[0],...hands[1]])deck.splice(deck.indexOf(t),1);
    shuffle(deck);gone=[[],[]];out=[];
  }
  return setup(cfg,first,deck,prev.color,hands,gone,out);
}
// Left to right: Black, black royal, red royal, Red. This map is its own inverse.
const AXIS=[0,1,3,2];
const needsCard=cfg=>cfg.cs==='discard'||cfg.cs==='return';
const over=g=>g.board.length>=g.cfg.N;
const placements=t=>t===4?[0,1,2,3].map(as=>({t,as,swap:false})):[{t,swap:false}];
function moves(g){
  const p=g.turn,types=[...new Set(g.hands[p])],m=types.flatMap(placements);
  if(g.swaps[p]>0&&g.deck.length)types.forEach(t=>m.push({t,swap:true}));
  if(g.camp[p]>0)for(const t of new Set(g.board))for(const step of[-1,1]){const x=AXIS[t]+step;if(x<0||x>3)continue;const to=AXIS[x];
    if(!needsCard(g.cfg))m.push({t,to,camp:true});
    else for(const use of[to,4])if(g.hands[p].includes(use))m.push({t,to,use,camp:true});}
  return m;
}
function apply(g,mv){
  const p=g.turn,h=g.hands[p];
  if(mv.camp){g.camp[p]--;
    // Replace the voter at mv.at if given, or else an ordinary voter of that type before a joker one.
    let i=mv.at??g.board.findIndex((t,j)=>t===mv.t&&!g.jk[j]);if(i<0)i=g.board.indexOf(mv.t);
    const old=g.jk[i]?4:mv.t;g.board[i]=mv.to;
    // With a card: it comes from your hand, and the old voter is discarded face up or taken back.
    if(needsCard(g.cfg)){h.splice(h.indexOf(mv.use),1);g.jk[i]=mv.use===4;g.phys[i]=mv.use;(g.cfg.cs==='return'?h:g.out).push(old);}}
  else{h.splice(h.indexOf(mv.t),1);
    if(mv.swap){g.swaps[p]--;g.gone[p].push(mv.t);h.push(g.deck.pop());}else{g.board.push(mv.t===4?mv.as:mv.t);g.jk.push(mv.t===4);g.phys.push(mv.t);}}
  g.ply++;
  // Snake order goes A B B A A B B A.
  g.turn=g.cfg.order==='snake'?((g.ply+1&2)?1-g.first:g.first):1-p;
  if(!over(g)&&!g.hands[g.turn].length&&g.deck.length)g.hands[g.turn].push(g.deck.pop());
}
// How good a partial or full district looks for color c.
function look(cards,c,tie){
  let own=0,oth=0,ro=0;
  for(const t of cards){col(t)===c?own++:oth++;if(roy(t))ro++;}
  return value(tally(cards,tie).w,c,own-oth)+.02*(own-oth);
}
function greedyMove(board,hand,c,tie,noise){
  const all=hand.flatMap(placements);
  if(Math.random()<noise){const m=placements(hand[Math.random()*hand.length|0]);return m[Math.random()*m.length|0];}
  let best,bv=-1e9;
  for(const m of all){board.push(m.t===4?m.as:m.t);const v=look(board,c,tie)+Math.random()*.001-(m.t===4?.005:0);board.pop();if(v>bv){bv=v;best=m;}}
  return best;
}
const greedyType=(board,hand,c,tie,noise)=>greedyMove(board,hand,c,tie,noise).t;
// line is how the game page orders the voters. The rules don't use it.
const clone=g=>({cfg:g.cfg,deck:g.deck.slice(),color:g.color,board:g.board.slice(),phys:g.phys.slice(),jk:g.jk.slice(),gone:[g.gone[0].slice(),g.gone[1].slice()],out:g.out.slice(),hands:[g.hands[0].slice(),g.hands[1].slice()],turn:g.turn,first:g.first,ply:g.ply,line:g.line,swaps:g.swaps.slice(),camp:g.camp.slice()});
// Deals the cards player p can't see at random.
function imagine(g,p){
  const pool=fullDeck(g.cfg.K,g.cfg.J);
  for(const t of [...g.phys,...g.hands[p],...g.gone[p],...g.out])pool.splice(pool.indexOf(t),1);
  shuffle(pool);const s=clone(g);
  s.hands[1-p]=pool.splice(0,g.hands[1-p].length);s.deck=pool.slice(0,g.deck.length);return s;
}
// The game as player p may see it, from their side: player 0 is p. Every card they can't see is redealt at random,
// including what the other player swapped away, so this is safe to send to p.
function viewFor(g,p){
  const s=imagine(g,p),q=1-p,rest=fullDeck(g.cfg.K,g.cfg.J);
  for(const t of[...g.phys,...s.hands[p],...s.hands[q],...g.gone[p],...g.out,...s.deck])rest.splice(rest.indexOf(t),1);
  s.gone[q]=rest;
  if(p)for(const k of['color','hands','gone','swaps','camp'])s[k]=[s[k][1],s[k][0]];
  if(p){s.turn=1-s.turn;s.first=1-s.first;}
  return s;
}
// The move that x asks for, if the player whose turn it is can make it, or else null. x can be anything.
function checkMove(g,x){
  if(!x||typeof x!=='object')return null;
  if(x.rebuild!==undefined){
    const r=x.rebuild,n=g.hands[g.turn].length;
    return Array.isArray(r)&&new Set(r).size===r.length&&r.every(i=>Number.isInteger(i)&&i>=0&&i<n)?{rebuild:r}:null;
  }
  const m=moves(g).find(m=>['t','as','to','use'].every(k=>m[k]===x[k])&&!m.swap===!x.swap&&!m.camp===!x.camp);
  if(!m||!m.camp||x.at==null)return m||null;
  return g.board[x.at]===m.t&&Number.isInteger(x.at)?{...m,at:x.at}:null;
}
const kept=(h,c)=>h.reduce((x,t)=>x+(t===4?1:t&1?0:(t>>1)===c?1:-1),0);
function chooseMove(g,level,samples){
  const p=g.turn,c=g.color[p],tie=g.cfg.tie;
  if(level==='random')return greedyMove(g.board,g.hands[p],c,tie,1);
  if(level==='greedy')return greedyMove(g.board,g.hands[p],c,tie,0);
  const ms=moves(g);if(ms.length===1)return ms[0];
  const sum=ms.map(()=>0);
  for(let i=0;i<samples;i++){
    const world=imagine(g,p);
    ms.forEach((mv,j)=>{
      const s=clone(world);apply(s,mv);
      while(!over(s)){const q=s.turn;apply(s,greedyMove(s.board,s.hands[q],s.color[q],tie,.15));}
      sum[j]+=value(tally(s.board,tie,s.deck).w,c,lead(s.board,c))+LAM*(kept(s.hands[p],c)-kept(s.hands[1-p],1-c));
    });
  }
  V=Math.max(...sum)/samples;
  // Spending a joker must be worth it.
  ms.forEach((mv,j)=>{if(mv.t===4||mv.use===4)sum[j]-=.03*samples;});
  // Swaps and campaigns must clearly beat the best placement, or noise would pick them.
  let place=0,other=-1;
  ms.forEach((mv,j)=>{if(!mv.swap&&!mv.camp){if(sum[j]>sum[place])place=j;}else if(other<0||sum[j]>sum[other])other=j;});
  return ms[other>=0&&sum[other]-sum[place]>.05*samples?other:place];
}
// What Independent seats are worth (see MID), from your chance of winning the match after each outcome.
// Once nothing can change the match, a seat is still worth having for the final tally.
function mids(worth){
  const span=worth[0]-worth[3];
  return span>0?[1,2].map(o=>2*(worth[o]-worth[3])/span-1):[.1,-.1];
}
// Sets MID for color c and a rival who wants the opposite.
function aim(c,[to,away]){MID=[];MID[c]=[to,away];MID[1-c]=[-away,-to];}
// In a match the strong AI plans for the seats still to come, values the cards it keeps, and rebuilds when a district looks
// lost. match is {size,score}, with score as outcomes for player 0, or for the Lab's other rules {target,score,competing}:
// first to target seats, with score by player and then the Independent. mid replaces what it thinks Independents are worth.
// Returns a move, or {rebuild:[hand positions to discard]}.
function matchMove(g,level,samples,match){
  const p=g.turn,c=g.color[p],T=match.target,h=g.hands[p];
  let fatal=true; // whether giving up this seat loses the match, or there is no match
  if(match.size){
    const score=p?match.score.slice().reverse():match.score,after=planMatch({size:match.size,score,level:'mc'},g.first!==p);
    const worth=[0,1,2,3].map(o=>after(o));
    if(level==='mc')aim(c,match.mid||mids(worth));
    if(score.reduce((a,b)=>a+b)+1<match.size)LAM=.05;
    fatal=worth[3]===0;
  }else if(T){
    const d=match.competing?-(((match.score[2]+1)/T)**2):0;
    LAM=.05;MID=[[d,d],[d,d]];fatal=match.score[1-p]+1>=T;
  }
  V=0;
  const mv=chooseMove(g,level,samples);LAM=0;MID=NONE;
  const strong=t=>t===4||t===2*c;
  if(!fatal&&level==='mc'&&g.cfg.mode==='turns'&&V<-.7&&h.filter(strong).length<=2)
    return{rebuild:h.map((t,i)=>i).filter(i=>!strong(h[i]))};
  return mv;
}
// All at once: each side commits k cards.
const need=cfg=>(cfg.N-cfg.S)/2;
function greedySet(board,hand,c,tie,k,noise){
  const b=board.slice(),h=hand.slice(),out=[];
  for(let i=0;i<k;i++){const t=greedyType(b,h,c,tie,noise);h.splice(h.indexOf(t),1);b.push(t);out.push(t);}
  return out;
}
function chooseSet(g,p,level,samples){
  const k=need(g.cfg),h=g.hands[p],c=g.color[p],tie=g.cfg.tie;
  if(level==='random')return shuffle(h.slice()).slice(0,k);
  if(level==='greedy')return greedySet(g.board,h,c,tie,k,0);
  const opts=new Map();
  (function rec(i,s){if(s.length===k){opts.set(s.slice().sort().join(''),s.slice());return;}
    for(let j=i;j<h.length;j++){s.push(h[j]);rec(j+1,s);s.pop();}})(0,[]);
  const list=[...opts.values()],sum=list.map(()=>0);
  for(let i=0;i<samples*2;i++){
    const w=imagine(g,p),o=greedySet(g.board,w.hands[1-p],1-c,tie,k,.4);
    list.forEach((s,j)=>sum[j]+=value(tally([...g.board,...s,...o],tie,w.deck).w,c));
  }
  return list[sum.reduce((a,v,j)=>v>sum[a]?j:a,0)];
}
// True if every legal line of play from this deal gives the same winner: pure luck.
function forcedDeal(g){
  const memo=new Map();
  const count=a=>{let c=[0,0,0,0,0];for(const t of a)c[t]++;return c.join('.');};
  function reach(s){
    if(over(s))return 1<<tally(s.board,s.cfg.tie,s.deck).w;
    const key=[count(s.board),count(s.hands[0]),count(s.hands[1]),s.turn,s.ply,s.swaps,s.camp,s.deck.length,count(s.phys)].join('|');
    let m=memo.get(key);if(m!==undefined)return m;
    m=0;
    for(const mv of moves(s)){const x=clone(s);apply(x,mv);m|=reach(x);if(m&(m-1))break;}
    memo.set(key,m);return m;
  }
  const m=reach(clone(g));return !(m&(m-1));
}
// One district between levels [A,B]; A moves first when first=0.
function simulate(cfg,levels,first,samples){
  const g=newGame(cfg,first);let swaps=0,camps=0;
  const forced=cfg.luck&&cfg.mode!=='simul'?forcedDeal(g):false;
  if(cfg.mode==='simul'){const s=[0,1].map(p=>chooseSet(g,p,levels[p],samples));g.board.push(...s[0],...s[1]);g.phys.push(...s[0],...s[1]);g.jk.push(...s[0].map(()=>false),...s[1].map(()=>false));}
  else while(!over(g)){const mv=chooseMove(g,levels[g.turn],samples);if(mv.swap)swaps++;if(mv.camp)camps++;apply(g,mv);}
  const r=tally(g.board,cfg.tie,g.deck);
  return{who:r.w===2?2:g.color.indexOf(r.w),squeeze:r.out===2,swaps,camps,first,forced};
}
function addResult(s,r){s.n++;s.swaps+=r.swaps;s.camps+=r.camps;if(r.forced)s.forced++;if(r.squeeze)s.sq++;if(r.who===2)s.roy++;else{r.who?s.b++:s.a++;r.who===r.first?s.m1++:s.m2++;}}
const blank=()=>({n:0,a:0,b:0,roy:0,sq:0,m1:0,m2:0,swaps:0,camps:0,forced:0});
// ---- Coach: exact searches over card types, plus estimates ----
// Every winner the tie rules allow, as a bitmask (1 Black, 2 Red, 4 the Independent).
function winners(cards,tie,late){
  const f=[0,0,0];let b=0,r=0;
  for(const t of cards){f[roy(t)?2:col(t)]++;col(t)?r++:b++;}
  const n=cards.length;
  for(let i=0;i<3;i++)if(f[i]>n/2)return 1<<i;
  const min=Math.min(...f),last=[0,1,2].filter(i=>f[i]===min);
  let outs=[last[0]];
  if(last.length>1&&last.includes(2)){
    if(tie==='royal')outs=[2];
    else if(!late)return[0,1,2,3].reduce((m,t)=>m|winners([...cards,t],tie,true),0);
    else outs=last;
  }
  const pick=(x,vx,y,vy)=>vx>vy?1<<x:vy>vx?1<<y:f[x]>f[y]?1<<x:f[y]>f[x]?1<<y:(1<<x)|(1<<y);
  return outs.reduce((m,out)=>m|(out===2?pick(0,b,1,r):pick(1-out,f[1-out],2,n-f[1-out])),0);
}
const counts=a=>{const c=[0,0,0,0,0];for(const t of a)c[t]++;return c;};
const turnAt=(g,ply)=>g.cfg.order==='snake'?((ply+1&2)?1-g.first:g.first):(g.first+ply)%2;
const shift=(a,from,to)=>{const c=a.slice();if(from>=0)c[from]--;if(to>=0)c[to]++;return c;};
// Can player me force the winner into the set `good`?
// opp=null: whatever the hidden cards are (they may turn out to be anything unseen).
// opp=counts: they hold exactly these cards, and unseen draws break your way.
function solve(g,me,good,opp){
  const N=g.cfg.N,memo=new Map();
  function go(board,n,hand,their,pool,ply,sw,cp,jb){
    if(n===N){
      const cards=[];board.forEach((k,t)=>{if(t>3)return;for(let i=0;i<k;i++)cards.push(t);});
      const w=winners(cards,g.cfg.tie);
      return opp?(w&good)!==0:(w&~good)===0;
    }
    const key=''+board+';'+hand+';'+their+';'+pool+';'+ply+';'+sw+';'+cp+';'+jb;
    let res=memo.get(key);if(res!==undefined)return res;
    const p=turnAt(g,ply),mine=p===me,T=[0,1,2,3,4];
    const draws=T.filter(d=>pool[d]>0);
    // Draws are chosen by the worst case (all must work) or, with fixed cards, the best case.
    const chance=fn=>opp?draws.some(fn):draws.every(fn);
    const holder=mine?hand:their;
    if(holder&&!holder.some(x=>x>0)&&draws.length){
      res=chance(d=>mine?go(board,n,shift(hand,-1,d),their,shift(pool,d,-1),ply,sw,cp,jb):go(board,n,hand,shift(their,-1,d),shift(pool,d,-1),ply,sw,cp,jb));
      memo.set(key,res);return res;
    }
    const tries=[];
    for(const t of T){
      const have=mine?hand[t]:their?their[t]:pool[t];
      if(!have)continue;
      const h2=mine?shift(hand,t,-1):hand,o2=!mine&&their?shift(their,t,-1):their,p2=!mine&&!their?shift(pool,t,-1):pool;
      for(const as of t===4?[0,1,2,3]:[t])tries.push(()=>go(shift(board,-1,as),n+1,h2,o2,p2,ply+1,sw,cp,t===4?shift(jb,-1,as):jb));
    }
    if(sw[p]>0&&draws.length){
      const s2=sw.slice();s2[p]--;
      if(!mine&&!their)tries.push(()=>go(board,n,hand,their,pool,ply+1,s2,cp,jb));
      else for(const t of T)if(holder[t])tries.push(()=>chance(d=>mine
        ?go(board,n,shift(hand,t,d),their,shift(pool,d,-1),ply+1,s2,cp,jb)
        :go(board,n,hand,shift(their,t,d),shift(pool,d,-1),ply+1,s2,cp,jb)));
    }
    if(cp[p]>0){
      const c2=cp.slice();c2[p]--;
      for(const t of[0,1,2,3])if(board[t])for(const step of[-1,1]){const x=AXIS[t]+step;if(x<0||x>3)continue;
        const to=AXIS[x],moved=shift(board,t,to),old=board[t]>jb[t]?t:4;
        if(!needsCard(g.cfg)){tries.push(()=>go(moved,n,hand,their,pool,ply+1,sw,c2,old===4?shift(jb,t,to):jb));continue;}
        const back=g.cfg.cs==='return'?old:-1;
        for(const use of[to,4]){
          const j1=old===4?shift(jb,t,-1):jb,j2=use===4?shift(j1,-1,to):j1;
          if(mine){if(hand[use])tries.push(()=>go(moved,n,shift(hand,use,back),their,pool,ply+1,sw,c2,j2));}
          else if(their){if(their[use])tries.push(()=>go(moved,n,hand,shift(their,use,back),pool,ply+1,sw,c2,j2));}
          else if(pool[use])tries.push(()=>go(moved,n,hand,their,shift(pool,use,back),ply+1,sw,c2,j2));}
      }
    }
    res=mine?tries.some(f=>f()):tries.every(f=>f());
    memo.set(key,res);return res;
  }
  const pool=unseen(g,me);
  const jokers=counts(g.board.filter((t,i)=>g.jk[i]));
  const root=(board,n,hand,pl,ply,sw,cp,jb)=>go(board,n,hand,opp,pl,ply,sw,cp,jb);
  return{
    now:()=>root(counts(g.board),g.board.length,counts(g.hands[me]),pool,g.ply,g.swaps,g.camp,jokers),
    // Does this particular move keep the guarantee?
    after(mv){
      const b=counts(g.board),h=counts(g.hands[me]),sw=g.swaps.slice(),cp=g.camp.slice(),ply=g.ply+1;
      if(mv.camp){cp[me]--;const to=mv.to,old=b[mv.t]>jokers[mv.t]?mv.t:4;let h2=h,jb=old===4?shift(jokers,mv.t,-1):jokers;
        if(needsCard(g.cfg)){h2=shift(h,mv.use,g.cfg.cs==='return'?old:-1);if(mv.use===4)jb=shift(jb,-1,to);}
        else if(old===4)jb=shift(jb,-1,to);
        return root(shift(b,mv.t,to),g.board.length,h2,pool,ply,sw,cp,jb);}
      if(mv.swap){sw[me]--;return[0,1,2,3,4].filter(d=>pool[d]>0).every(d=>root(b,g.board.length,shift(h,mv.t,d),shift(pool,d,-1),ply,sw,cp,jokers));}
      const as=mv.t===4?mv.as:mv.t;
      return root(shift(b,-1,as),g.board.length+1,shift(h,mv.t,-1),pool,ply,sw,cp,mv.t===4?shift(jokers,-1,as):jokers);
    }
  };
}
// The count as it would go if the election were held with these voters, for any number of voters and with no random ties.
// w is the winner, or -1 for a dead heat. out is who is eliminated: null for a majority, -1 if the colors tie for fewest
// (the Independent then wins whichever goes out).
function countNow(cards){
  const f=[0,0,0];for(const t of cards)f[roy(t)?2:col(t)]++;
  const w=[1,2,4].indexOf(winners(cards,'royal'));
  return{f,w,out:Math.max(...f)>cards.length/2?null:nextOut(f)};
}
// The side that a second round eliminates, even if the first round already has a majority. -1 if Black and Red tie for fewest.
function nextOut(f){
  const min=Math.min(...f),last=[0,1,2].filter(i=>f[i]===min);
  return last.includes(2)?2:last.length>1?-1:last[0];
}
// What a center squeeze can teach, or null if this full district wasn't one. w won and l is the other color.
// swing: how many of l's voters had to rank the Independent first for it to win, instead of l's rival.
// backfire: whether w would have lost if one of l's voters had ranked w first. Only a 3-3-3 tie does this.
function squeezeLessons(cards){
  const{w,out}=tally(cards,'royal');
  if(out!==2)return null;
  const l=1-w,winner=(k,to)=>tally(switchVoters(cards,2*l,to,k),'royal').w;
  let swing=1;while(winner(swing,2*l+1)!==2)swing++;
  return{w,l,swing,backfire:winner(1,2*w)!==w};
}
// The same voters, except that the last k of type `from` now vote as type `to`.
function switchVoters(cards,from,to,k){
  const a=cards.slice();
  for(let i=a.length-1;i>=0&&k>0;i--)if(a[i]===from){a[i]=to;k--;}
  return a;
}
// Cards player me cannot see, as counts by type.
function unseen(g,me){
  const c=counts(fullDeck(g.cfg.K,g.cfg.J));
  for(const t of [...g.phys,...g.hands[me],...g.gone[me],...g.out])c[t]--;
  return c;
}
// All hands of `size` cards that fit inside the unseen cards.
function handsFrom(pool,size,t=0){
  if(t===4)return size<=pool[4]?[[size]]:[];
  const out=[];
  for(let k=0;k<=Math.min(size,pool[t]);k++)for(const rest of handsFrom(pool,size-k,t+1))out.push([k,...rest]);
  return out;
}
// ---- Planning for the whole match ----
// A match is {size, score, level} from the coached player's side: how many seats there are, how many ended in each outcome,
// and the AI to plan against. See outcome() for the outcomes.
// ODDS estimates a district before it starts, as log-odds against outcome 3: one row for each of the others.
// The columns are a constant, whether you open, then the cards each side kept (own color, royals, other color, jokers),
// yours first. USUAL is what each side keeps on average. Both are fitted by experiments/legislature.js to matches with the
// strong AI in your seat, against each AI level (logistic regression).
const ODDS={
  greedy:[[1.43,-.02,.26,.13,-.48,.68,-.43,.55,.65,.16],[.49,-.06,.09,.51,-.31,.78,-.77,.91,.48,.24],[-.06,.13,.03,.92,-.11,.65,-.32,.38,.1,.56]],
  mc:[[-.02,.06,.35,-.21,-.57,.68,-.36,.2,.56,-.69],[-.77,.07,.1,.11,-.5,.53,-.72,.69,.33,-.43],[-.72,-.02,-.36,.49,-.24,.25,-.26,.31,.06,-.15]]};
const USUAL={greedy:[.64,.54,.73,.04,.04,.35,1.06,.01],mc:[.55,.38,.53,.03,.55,.38,.53,.03]};
const kinds=(h,c)=>{const k=[0,0,0,0];for(const t of h)k[t===4?3:roy(t)?1:col(t)===c?0:2]++;return k;};
function districtOdds(level,opens,keeps){
  const x=[1,opens?1:0,...keeps],e=[...ODDS[level].map(row=>Math.exp(row.reduce((n,w,i)=>n+w*x[i],0))),1],all=e.reduce((a,b)=>a+b);
  return e.map(n=>n/all);
}
// Returns after(outcome,keeps): your chance of winning the match once this district ends that way. opens says whether you
// open the next district. Later districts assume the usual cards, and that nobody rebuilds.
function planMatch({size,score,level},opens){
  const memo=new Map(),usual=[false,true].map(open=>districtOdds(level,open,USUAL[level]));
  const add=(s,o)=>s.map((x,i)=>x+(i===o?1:0)),mix=(p,v)=>p.reduce((n,x,o)=>n+x*v[o],0);
  const ended=s=>{const d=decided(s,size);return d?(d+1)/2:null;};
  const ahead=(s,open)=>[0,1,2,3].map(o=>chance(add(s,o),!open));
  function chance(s,open){
    const e=ended(s);if(e!==null)return e;
    const key=s+'|'+open;
    if(!memo.has(key))memo.set(key,mix(usual[+open],ahead(s,open)));
    return memo.get(key);
  }
  const next=[0,1,2,3].map(o=>{const s=add(score,o),e=ended(s);return{e,v:e===null?ahead(s,opens):null};});
  return(o,keeps=USUAL[level])=>{const{e,v}=next[o];return e??mix(districtOdds(level,opens,keeps),v);};
}
// Plays a move out in each imagined world. q is the chance of each outcome, p the chance that you, an Independent or they win
// the district, and m the value: your chance of winning the match, or with no match, an Independent counts as half a win. All
// are percentages.
// left is what each side has left in hand on average, as kinds() counts it, yours first.
function rateMove(g,me,mv,worlds,plan){
  const c=g.color[me],tie=g.cfg.tie,q=[0,0,0,0],left=Array(8).fill(0);let m=0;
  for(const world of worlds){
    const s=clone(world);apply(s,mv);
    while(!over(s))apply(s,greedyMove(s.board,s.hands[s.turn],s.color[s.turn],tie,.15));
    const k=outcome(s.board,tie,c,s.deck);
    const keeps=[...kinds(s.hands[me],c),...kinds(s.hands[1-me],1-c)];
    q[k]++;m+=plan.after(k,keeps);keeps.forEach((x,i)=>{left[i]+=x/worlds.length;});
  }
  const pc=q.map(x=>100*x/worlds.length);
  return{mv,q:pc,p:[pc[0],pc[1]+pc[2],pc[3]],m:100*m/worlds.length,left};
}
// The best way to rebuild: give up this seat, and keep only some cards.
function rateRebuild(g,me,worlds,plan){
  const c=g.color[me],h=g.hands[me],seen=new Set(),some=worlds.slice(0,200).map(w=>kinds(w.hands[1-me],1-c));
  let best=null;
  for(let mask=0;mask<1<<h.length;mask++){
    const mine=kinds(h.filter((t,i)=>!(mask>>i&1)),c);
    if(seen.has(''+mine))continue;seen.add(''+mine);
    const m=100*some.reduce((a,k)=>a+plan.after(3,[...mine,...k]),0)/some.length;
    if(!best||m>best.m)best={mv:{rebuild:h.map((t,i)=>i).filter(i=>mask>>i&1)},q:[0,0,0,100],p:[0,0,100],m};
  }
  return best;
}
// How far ahead anything but placing must be for the coach to pick it, in points.
const tooClose=plan=>2.5*(plan.worth[0]-plan.worth[3]);
const isPlace=r=>!r.mv.swap&&!r.mv.camp&&!r.mv.rebuild;
// The best of these rows, which are sorted. Anything but placing must be clearly better, because swaps and campaigns are
// worth saving and estimates are rough.
function pickRow(rows,plan){const[top]=rows,place=rows.find(isPlace);return place&&top.m-place.m<=tooClose(plan)?place:top;}
// Drops the moves that use a joker as a card you also hold. Saving the joker is never worse, because it can do all that the
// card can. The imagined players may still waste a saved joker, so the card's move gets the joker's estimate if that is higher.
function saveJokers(rows,hand){
  return rows.filter(r=>{
    const{t,as,to,use,camp,swap}=r.mv,card=camp?to:as;
    if(swap||(camp?use:t)!==4||!hand.includes(card))return true;
    const real=rows.find(({mv:x})=>camp?x.camp&&x.t===t&&x.to===to&&x.use===card:!x.camp&&!x.swap&&x.t===card);
    if(r.m>real.m)Object.assign(real,{q:r.q,p:r.p,m:r.m});
    return false;
  });
}
function rateAll(g,me,worlds,match){
  const after=match?planMatch(match,g.first!==me):o=>[1,.5,.5,0][o],worth=[0,1,2,3].map(o=>after(o)),plan={after,worth},c=g.color[me];
  aim(c,mids(worth));
  if(match?.level==='greedy')MID[1-c]=[0,0]; // the simple AI only wants to win
  const rows=saveJokers(moves(g).map(mv=>rateMove(g,me,mv,worlds,plan)),g.hands[me]);
  MID=NONE;
  if(match)rows.push(rateRebuild(g,me,worlds,plan));
  rows.sort((a,b)=>b.m-a.m);
  const legal=rows.filter(r=>!r.mv.rebuild),[top]=legal;
  let best=pickRow(legal,plan);
  // In simulated matches, rebuilding paid off only when it looked at least 2 points better.
  if(rows[0].mv.rebuild&&rows[0].m-top.m>=2)best=rows[0];
  return{rows,best,plan};
}
// Why the coach picks `best`, for the page to put into words. Only for a match. rule is 'locked' or 'guard' if best was
// picked because it guarantees something, or else null.
// A move's value comes from who wins this district and from the cards it leaves for later ones, so the gap between two
// moves splits into four parts: you win more often, Independents win seats they would have won, those Independents lean your
// way more often, and the cards.
// kind: 'locked', 'guard', 'rebuild', 'only' (no other move), 'flat' (no move matters much), 'save' (rival is about as good,
//   but uses your swap or campaign), 'wins' (wins this district most often), 'trade' (rival wins it more often, but best is
//   better overall), 'edge' (they win it equally often, but best is better overall) or 'even' (no clear reason).
// parts: for 'trade' and 'edge', the main reasons best beats rival: 'win', 'center', 'lean', or {card,now,then}, where card
//   is an index into left. chance is the most any move wins this district. close is a move that is about as good, or null.
// worth is your chance in the match after each outcome, and middle the same for an Independent as best would elect them.
// wins and loses say how many outcomes settle the match, counted from the best one and from the worst one.
function explain(rows,best,plan,rule){
  const{worth,after}=plan,legal=rows.filter(r=>!r.mv.rebuild),others=legal.filter(r=>r!==best),[top]=legal;
  const winner=others.reduce((x,r)=>!x||r.p[0]>x.p[0]?r:x,null);
  const middle=r=>r.p[1]?(r.q[1]*worth[1]+r.q[2]*worth[2])/r.p[1]:(worth[1]+worth[2])/2;
  const why={kind:rule,rival:null,parts:[],close:null,chance:Math.max(...legal.map(r=>r.p[0])),worth,
    middle:middle(best),wins:worth.filter(x=>x===1).length,loses:worth.filter(x=>x===0).length,rebuildTop:!rule&&!!rows[0].mv.rebuild&&rows[0]!==best};
  const is=(kind,rival=null)=>Object.assign(why,{kind,rival});
  if(rule)return why;
  if(best.mv.rebuild)return is('rebuild',top);
  if(!others.length)return is('only');
  // Estimates are rough, so small gaps mean little.
  const tiny=Math.max(1,tooClose(plan));
  if(top.m-legal.at(-1).m<tiny)return is('flat');
  if(best!==top)return is('save',top);
  if(best.m-others[0].m<tiny)why.close=others[0];
  if(best.p[0]-winner.p[0]>=3)return is('wins');
  const trade=winner.p[0]-best.p[0]>=3,rival=trade?winner:others[0];
  const d=best.p.map((x,o)=>x-rival.p[o]),win=d[0]*(worth[0]-worth[3]),center=d[1]*(middle(rival)-worth[3]);
  const lean=best.p[1]*(middle(best)-middle(rival)),cards=best.m-rival.m-win-center-lean;
  // The card that matters most: put the rival's number of them back, and see how much that costs.
  const lost=best.left.map((x,i)=>{const back=best.left.slice();back[i]=rival.left[i];
    return best.q.reduce((n,p,o)=>n+p*(after(o,best.left)-after(o,back)),0);});
  const card=lost.indexOf(Math.max(...lost));
  // Each reason must also be true as the page says it: Independents win more often and they win less often, or a bigger share
  // of the Independents leans your way.
  const share=r=>r.p[1]?r.q[1]/r.p[1]:null,shown={win:d[0]>=2,center:d[1]>=2&&d[2]<=-2,lean:share(rival)!==null&&share(best)-share(rival)>=.05};
  const parts=[['win',win],['center',center],['lean',lean],[{card,now:best.left[card],then:rival.left[card]},cards]]
    .filter(([x,n])=>n>=.3&&shown[x]!==false).sort((a,b)=>b[1]-a[1]);
  why.parts=parts.filter(x=>x[1]>=parts[0][1]/2).slice(0,2).map(x=>x[0]);
  return is(!why.parts.length?'even':trade?'trade':'edge',rival);
}
// With a match, the coach picks the move that gives you the best chance of winning it. Without one, it looks at this district only.
function coachTurns(g,me,send,match){
  const c=g.color[me],win=1<<c,safe=win|4;
  const worlds=Array.from({length:800},()=>imagine(g,me));
  const{rows,best,plan}=rateAll(g,me,worlds,match),{worth}=plan,legal=rows.filter(r=>!r.mv.rebuild);
  const tell=(best,verdict,rule=null,more={})=>send({rows,best,verdict,why:match?explain(rows,best,plan,rule):null,...more});
  tell(best,'thinking');
  const lock=solve(g,me,win,null);
  if(lock.now())return tell(pickRow(legal.filter(r=>lock.after(r.mv)),plan)||best,'locked','locked');
  const hands=handsFrom(unseen(g,me),g.hands[1-me].length);
  const possible=hands.some(h=>solve(g,me,win,h).now());
  const guard=solve(g,me,safe,null);
  let guardRow=null;
  if(guard.now())guardRow=pickRow(legal.filter(r=>guard.after(r.mv)),plan);
  // If you can't win, stop them from scoring, unless an Independent is no better for you or rebuilding is.
  const block=!possible&&guardRow&&worth[2]>worth[3]&&!(best.mv.rebuild&&best.m>guardRow.m);
  tell(block?guardRow:best,possible?'uncertain':'doomed',block?'guard':null,{guard:!!guardRow});
}
function coachSimul(g,me,send){
  const k=need(g.cfg),c=g.color[me],tie=g.cfg.tie;
  const sets=(src,left,from=0,pre=[])=>{if(!left)return[pre];const out=[];for(let t=from;t<4;t++)if(src[t]){src[t]--;out.push(...sets(src,left-1,t,[...pre,t]));src[t]++;}return out;};
  const mine=sets(counts(g.hands[me]),k),theirs=sets(unseen(g,me),k);
  const worlds=Array.from({length:600},()=>{const w=imagine(g,me);return{deck:w.deck,o:greedySet(g.board,w.hands[1-me],1-c,tie,k,.4)};});
  let locked=null,possible=false;
  const rows=mine.map(set=>{
    const all=theirs.map(o=>winners([...g.board,...set,...o],tie));
    if(all.every(w=>w===1<<c))locked=set;
    if(all.some(w=>w&(1<<c)))possible=true;
    const o=[0,0,0];for(const w of worlds)o[1-value(tally([...g.board,...set,...w.o],tie,w.deck).w,c)]++;
    return{set,p:o.map(x=>100*x/worlds.length)};
  }).sort((a,b)=>(b.p[0]-b.p[2])-(a.p[0]-a.p[2]));
  send({rows,best:locked?rows.find(r=>r.set===locked):rows[0],verdict:locked?'locked':possible?'uncertain':'doomed',simul:true});
}
