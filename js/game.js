// Squeeze the Center: the game page. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// A variant of Squeezed!, copyright (C) 2026 Rob Lanphier. Keep the credit to Rob Lanphier: see README.md.
'use strict';
const $=id=>document.getElementById(id);
// The standard rules. Other rules can be tried in the Lab.
const RULES={N:9,S:1,H:6,K:8,J:2,W:1,C:1,cs:'discard',order:'snake',mode:'turns',tie:'royal'};
const SIDES=['Black','Red','Royalty'],SIGN=['♠\uFE0E','♥\uFE0E','♛\uFE0E'];
const KINDS=['Black','Royal Black','Red','Royal Red','Joker'];
// Left to right on the table: Red, Royal Red, Royal Black, Black.
const LINE=[2,3,1,0];
const YOU=0,AI=1,ROYALTY=2;
const first=t=>roy(t)?2:col(t),second=t=>roy(t)?col(t):2;
const nameOf=t=>t===4?'joker':KINDS[t];

const some=(n,word)=>`${n||'no'} ${word}${n===1?'':'s'}`;

let g,score,target,level,matches=0,done,result;
// What you are in the middle of: a selected hand position, an action ('place', 'swap', 'camp' or 'rebuild') that needs
// another click, a voter to cover with a joker, and cards to discard.
let chosen=null,mode=null,covering=null,discarding=new Set();
let changed=new Set(),log=[],stopCoach=null,coachKey='';

function el(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids);return e;}
function button(text,run,cls){const e=el('button',cls,text);e.onclick=run;return e;}

function newMatch(){
  score=[0,0,0];target=+$('target').value;level=$('level').value;matches++;log=[];
  g=newGame(RULES,matches%2);
  if($('color').value!==''){const c=+$('color').value;g.color=[c,1-c];}
  startDistrict();
}
const played=()=>score[0]+score[1]+score[2];
function nextDistrict(){g=nextGame(g,(played()+matches)%2);startDistrict();}
function startDistrict(){
  done=false;result=null;changed=new Set();clearChoice();
  log.unshift(`District ${played()+1} began with a ${nameOf(g.board[0])} voter. ${g.turn===YOU?'You open':'The AI opens'}.`);
  render();step();
}
function clearChoice(){chosen=mode=covering=null;discarding=new Set();}
const champion=()=>score.findIndex(x=>x>=target);

// Applies a move, records it, and marks the voters the AI changed since your last turn.
function act(mv){
  const q=g.turn,who=q===YOU?'You':'The AI',before=g.board.slice();
  apply(g,mv);
  log.unshift(mv.swap?`${who} swapped a card.`:
    mv.camp?`${who} campaigned: a ${nameOf(mv.t)} voter became ${nameOf(mv.to)}${mv.use===4?', using a joker':''}.`:
    `${who} placed ${mv.t===4?`a joker as ${nameOf(mv.as)}`:`a ${nameOf(mv.t)} voter`}.`);
  if(q===YOU)changed=new Set();
  else g.board.forEach((t,i)=>{if(t!==before[i])changed.add(i);});
  clearChoice();
  if(over(g)){
    result=tally(g.board,RULES.tie,g.deck);
    endDistrict(result.w===2?ROYALTY:g.color.indexOf(result.w),`${SIDES[result.w]} won the district${result.out===2?' by center squeeze':''}.`);
  }
  render();step();
}
function endDistrict(winner,text){done=true;score[winner]++;result.scorer=winner;log.unshift(text);}
// Player q gives up the seat and discards the chosen cards. The next district refills the hand.
function rebuild(q,cards){
  const h=g.hands[q];
  g.out.push(...cards.map(i=>h[i]));g.hands[q]=h.filter((t,i)=>!cards.includes(i));
  result={quit:q};clearChoice();
  endDistrict(1-q,`${q===YOU?'You':'The AI'} rebuilt the party: gave up the seat and discarded ${some(cards.length,'card')}.`);
  render();
}
function step(){
  if(done||g.turn!==AI)return;
  const game=g;
  setTimeout(()=>{
    if(game!==g||done)return;
    const mv=matchMove(g,level,300,{target,score,competing:true});
    mv.rebuild?rebuild(AI,mv.rebuild):act(mv);
  },900);
}

// ---- Drawing ----
function sign(side,cls=''){return el('span',`s${side} ${cls}`.trim(),SIGN[side]);}
function card(t,click){
  const e=el(click?'button':'div',`card k${t}${t<4&&roy(t)?' royal':''}`);
  if(t===4){e.append(el('span','first','★'),el('span','name','Joker'));e.setAttribute('aria-label','Joker: becomes any voter');}
  else{
    const then=el('span','second','→ ');then.append(sign(second(t)));
    e.append(sign(first(t),'first'),then,el('span','name',KINDS[t]));
    e.setAttribute('aria-label',`${KINDS[t]}: votes ${SIDES[first(t)]}, then ${SIDES[second(t)]}`);
  }
  if(click)e.onclick=click;else e.setAttribute('role','img');
  return e;
}
function render(){
  const yours=!done&&g.turn===YOU,champ=champion();
  const legal=yours?moves(g):[];
  $('scores').replaceChildren(...[YOU,ROYALTY,AI].map(q=>{
    const side=q===ROYALTY?2:g.color[q];
    const pips=el('div','pips',...Array.from({length:target},(_,i)=>el('i',i<score[q]?'won':'')));
    pips.setAttribute('role','img');pips.setAttribute('aria-label',`${score[q]} of ${target} seats`);
    return el('div','plate'+(done&&result.scorer===q?' scored':''),el('b','',q===ROYALTY?`Royalty ${SIGN[2]}`:`${q===YOU?'You':'AI'}: ${SIDES[side]} ${SIGN[side]}`),pips);
  }));
  $('district').textContent=`District ${done?played():played()+1}`;
  $('foe').textContent=`AI has ${some(g.hands[AI].length,'card')}, ${some(g.swaps[AI],'swap')} and ${some(g.camp[AI],'campaign')} left`;
  renderBoard(legal);
  renderStatus(champ);
  renderTally();
  renderHand(yours,legal);
  $('next').hidden=!done;
  $('next').textContent=champ>=0?'New match':'Next district';
  $('log').replaceChildren(...log.map(x=>el('li','',x)));
  coach(yours);
}
function renderBoard(legal){
  const use=mode==='camp'&&chosen!==null?g.hands[YOU][chosen]:null;
  const groups=LINE.map(kind=>{
    const group=el('div','group');
    g.board.forEach((t,i)=>{
      if(t!==kind)return;
      const covers=use===null?[]:legal.filter(m=>m.camp&&m.t===t&&m.use===use);
      const e=card(t,covers.length?()=>{
        if(covers.length===1)return act({...covers[0],at:i});
        covering=i;render();
      }:null);
      if(covers.length){e.classList.add('cover');e.setAttribute('aria-label',`Campaign: cover ${e.getAttribute('aria-label')}`);}
      if(covering===i)e.classList.add('selected');
      if(g.jk[i]){const b=el('span','badge','★');b.title='Played as a joker';e.append(b);}
      if(changed.has(i))e.classList.add('changed');
      group.append(e);
    });
    return group;
  }).filter(x=>x.children.length);
  const left=RULES.N-g.board.length;
  if(left&&!done)groups.push(el('div','group',...Array.from({length:left},()=>{const e=el('div','card slot');e.setAttribute('aria-hidden','true');return e;})));
  $('board').replaceChildren(...groups);
}
function renderStatus(champ){
  let text;
  if(!done)text=g.turn===AI?'The AI is thinking…':`Your turn. ${RULES.N-g.board.length} voters to come.`;
  else if(result.quit!==undefined)text=result.quit===YOU?'You rebuilt the party. The AI gets the seat.':'The AI rebuilt the party. You get the seat!';
  else text=`${SIDES[result.w]} wins the district. ${['You get the seat!','The AI gets the seat.','Royalty gets the seat.'][result.scorer]}`;
  if(champ>=0)text+=` ${['You win the match!','The AI wins the match.','Royalty wins the match, so you both lose.'][champ]}`;
  $('status').textContent=text;
  $('result').hidden=!done||result.quit!==undefined;
  if(!$('result').hidden)$('result').replaceChildren(...explain());
}
// Says how the count picked the winner.
function explain(){
  const{f,w,out}=result,n=RULES.N;
  if(out===null)return[el('p','',`${SIDES[w]} has ${f[w]} of ${n} first choices, a majority.`)];
  const tied=f.filter(x=>x===f[out]).length>1;
  if(out!==2)return[el('p','',`Nobody has a majority. ${SIDES[out]} has the fewest first choices, so its voters move to Royalty, which beats ${SIDES[1-out]} ${n-f[1-out]}–${f[1-out]}.`)];
  return[
    el('p','',`Nobody has a majority. Royalty ${tied?'ties for':'has'} the fewest first choices and is eliminated. Royals move to their own color, and ${SIDES[w]} beats ${SIDES[1-w]} ${result.fin[w]}–${result.fin[1-w]}.`),
    // Without a majority, each color has at most 4 first choices, and everyone else prefers Royalty to it.
    el('p','squeeze',el('b','','Center squeeze! '),`One-on-one, Royalty would have beaten Black ${n-f[0]}–${f[0]} and Red ${n-f[1]}–${f[1]}.`)];
}
function count(title,out){
  const box=el('div','count',el('h3','',title));
  for(const side of[1,2,0]){
    if(side===out)continue;
    const stay=g.board.filter(t=>first(t)===side),moved=out===undefined?[]:g.board.filter(t=>first(t)===out&&second(t)===side);
    const track=el('div','track');track.setAttribute('aria-hidden','true');
    const all=[...stay,...moved];
    for(let i=0;i<RULES.N;i++)track.append(i<all.length?el('span',`v${all[i]}${i>=stay.length?' moved':''}`,sign(first(all[i]))):el('span'));
    box.append(el('div','votes',el('span','',SIDES[side]),el('b','',String(all.length)),track));
  }
  return box;
}
function renderTally(){
  const parts=[count(`First choices (${(RULES.N>>1)+1} is a majority)`)];
  if(done){if(result.quit===undefined&&result.out!==null)parts.push(count(`After ${SIDES[result.out]} is eliminated`,result.out));}
  else if($('preview').checked)parts.push(preview());
  $('tally').replaceChildren(...parts);
}
// The count as it would go with only the voters placed so far.
function preview(){
  const{f,w,out}=countNow(g.board),n=g.board.length;
  const wins=w<0?'Dead heat':`${SIDES[w]} wins`;
  const why=out===null?`${f[w]} of ${n} first choices, a majority.`:
    out<0?'Black and Red tie for fewest, and Royalty beats either one.':
    `${SIDES[out]} is eliminated${f[out]?'':' with no votes'}.`;
  const box=el('div','preview',el('h3','','If the count were held now'),el('p','',el('b','',`${wins}: `),why));
  if(out!==null&&out>=0&&f[out])box.append(count(`After ${SIDES[out]} is eliminated`,out));
  return box;
}
function renderHand(yours,legal){
  const hand=g.hands[YOU],rebuilding=mode==='rebuild';
  const canCamp=t=>legal.some(m=>m.camp&&m.use===t);
  $('handtitle').textContent=`Your hand: you are ${SIDES[g.color[YOU]]} ${SIGN[g.color[YOU]]}`;
  $('hand').replaceChildren(...hand.map((t,i)=>{
    const e=card(t,yours?()=>{
      if(rebuilding)discarding.has(i)?discarding.delete(i):discarding.add(i);
      else{chosen=chosen===i?null:i;covering=null;if(mode==='place')mode=null;}
      render();$('hand').children[i].focus({preventScroll:true});
    }:null);
    if(yours)e.setAttribute('aria-pressed',String(rebuilding?discarding.has(i):chosen===i));
    if(yours&&mode==='camp'&&!canCamp(t))e.disabled=true;
    if(chosen===i)e.classList.add('selected');
    if(discarding.has(i))e.classList.add('discarding');
    return e;
  }));
  $('hint').textContent=yours?hintFor(hand):done&&champion()<0?'You keep these cards for the next district.':'';
  $('actions').replaceChildren(...yours?actionsFor(hand,legal,canCamp):[]);
}
function hintFor(hand){
  const card=chosen===null?null:nameOf(hand[chosen]);
  if(mode==='rebuild')return'Click the cards to discard. The AI gets this seat, and you draw back to 6.';
  if(mode==='place')return'What does your joker become?';
  if(mode==='swap')return card?`Swap your ${card} for a new card?`:'Click the card you want to swap.';
  if(mode==='camp')return covering!==null?`Cover the ${nameOf(g.board[covering])} voter with your joker. What does it become?`:
    card?`Click an outlined voter to cover it with your ${card}.`:'Click the card you want to campaign with.';
  return card?`You picked your ${card}. Choose what to do with it.`:'Click a card, then choose what to do with it.';
}
// Nothing happens on the first click: every move takes a card and then an action, or an action and then a card.
function actionsFor(hand,legal,canCamp){
  const t=chosen===null?null:hand[chosen],cancel=button('Cancel',()=>{clearChoice();render();});
  const start=m=>()=>{mode=m;covering=null;render();};
  const swap=()=>act({t,swap:true});
  if(mode==='rebuild')return[button(`Give up the seat and discard ${discarding.size}`,()=>rebuild(YOU,[...discarding]),'main'),cancel];
  if(mode==='place')return[...LINE.map(as=>button(KINDS[as],()=>act({t:4,as,swap:false}),'main')),cancel];
  if(mode==='swap'){const b=button('Swap it',swap,'main');b.disabled=t===null;return[b,cancel];}
  if(mode==='camp')return covering===null?[cancel]:
    [...legal.filter(m=>m.camp&&m.t===g.board[covering]&&m.use===4).map(m=>button(KINDS[m.to],()=>act({...m,at:covering}),'main')),cancel];
  const action=(title,text,run,cls='')=>{const b=button('',run,`action ${cls}`.trim());b.append(el('b','',title),el('span','',text));b.disabled=!run;return b;};
  const campable=t===null?legal.some(m=>m.camp):canCamp(t);
  return[
    action('Place',t===null?'Add a voter to the district. Click a card first.':t===4?'Add your joker to the district as any voter.':`Add your ${nameOf(t)} to the district.`,
      t===null?null:t===4?start('place'):()=>act({t,swap:false}),t===null?'':'main'),
    action('Swap',!g.swaps[YOU]?'Already used in this district.':!g.deck.length?'The draw pile is empty.':
      'Discard a card and draw a new one. Once per district.',g.swaps[YOU]&&g.deck.length?t===null?start('swap'):swap:null),
    action('Campaign',!g.camp[YOU]?'Already used in this district.':!campable?`${t===null?'None of your cards':`Your ${nameOf(t)}`} can${t===null?'':'\'t'} cover a voter here.`:
      'Turn a placed voter into its neighbor by covering it with a card from your hand. Once per district.',campable?start('camp'):null),
    action('Rebuild the party','Give the AI this seat and end the district. Discard any cards you like.',()=>{clearChoice();mode='rebuild';render();})];
}

// ---- Coach ----
function coach(yours){
  const active=$('coach').checked&&yours;
  $('advice').hidden=!active;
  const key=active?JSON.stringify([g.board,g.jk,g.hands[YOU],g.ply,played(),matches]):'';
  if(key===coachKey)return;
  coachKey=key;
  if(stopCoach){stopCoach();stopCoach=null;}
  if(!active)return;
  $('advice').textContent='The coach is thinking…';
  stopCoach=runCoach(g,YOU,showAdvice,()=>{$('advice').textContent='The coach could not run in this browser.';});
}
function describe(mv){
  if(mv.camp)return`Campaign: ${nameOf(mv.t)} becomes ${nameOf(mv.to)}${mv.use===4?', with a joker':''}`;
  if(mv.swap)return`Swap your ${nameOf(mv.t)}`;
  return`Place ${mv.t===4?`a joker as ${nameOf(mv.as)}`:nameOf(mv.t)}`;
}
function showAdvice(a){
  const verdict={thinking:'Checking whether the result is forced…',locked:'You can force a win, whatever the AI holds.',
    doomed:'You can\'t force a win, whatever the AI holds.'+(a.guard?' But you can keep it from scoring.':''),
    uncertain:'This depends on the AI\'s cards and choices.'}[a.verdict];
  const body=el('tbody');
  for(const r of a.rows)body.append(el('tr',r===a.best?'best':'',el('td','',(r===a.best?'★ ':'')+describe(r.mv)),...r.p.map(x=>el('td','',Math.round(x)+'%'))));
  const head=el('thead','',el('tr','',...['Move','You','Royalty','AI'].map(x=>el('th','',x))));
  $('advice').replaceChildren(el('p','',el('b','',`Best move: ${describe(a.best.mv)}. `),verdict),el('table','',head,body),
    el('small','','Estimated chance that each side wins this district. The coach looks at this district only: it doesn\'t consider the match score, later districts or rebuilding.'));
}

$('coach').onchange=$('preview').onchange=()=>render();
$('new').onclick=()=>{newMatch();scrollTo({top:0});};
$('next').onclick=()=>champion()>=0?newMatch():nextDistrict();
document.querySelector('a[href="#rules"]').onclick=()=>{$('rules').open=true;};
$('key').replaceChildren(...[...LINE,4].map(t=>card(t)));
newMatch();
