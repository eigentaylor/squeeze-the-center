// Squeeze the Center: shows each move with the cards themselves. Copyright (C) 2026 eigentaylor.
// SPDX-License-Identifier: AGPL-3.0-or-later. The move has already been made when this starts, so nothing here changes the match.
'use strict';
// How long each part takes, in ms: turning over the other player's card, time to read it, flying to the district,
// going to a pile, and the gap between two dealt cards.
const TIME={turn:420,read:480,fly:560,away:460,gap:70};
// Resolves once the latest move has been shown. waiting: the table still looks as it did before that move.
let shown=Promise.resolve(),waiting=false,motion=0;
const ghosts=new Set(),veiled=new Set(),STOP={};
const still=()=>lessMotion()||document.hidden;

function hold(on){waiting=on;$('board').inert=$('hand').parentElement.inert=on;}
// Ends whatever is moving at once, and shows the table as it is now.
function settle(){
  motion++;
  for(const x of ghosts)x.remove();
  ghosts.clear();
  for(const e of veiled)e.style.visibility='';
  veiled.clear();
  if(waiting){hold(false);if(g)render();}
}
function veil(e){if(e){e.style.visibility='hidden';veiled.add(e);}}
function unveil(e){if(e){e.style.visibility='';veiled.delete(e);}}
const back=()=>el('div','card back');
const box=e=>{const{left,top,width,height}=e.getBoundingClientRect();return{left,top,width,height};};
function face(t,joker=false){const e=card(t);if(joker)e.append(el('span','badge','★'));return e;}

// A card that flies over the page. It is as big as a card in your hand, and scaled to fit each place.
function ghost(content,at){
  const e=el('div','ghost',el('div','',content));
  e.setAttribute('aria-hidden','true');document.body.append(e);ghosts.add(e);
  e.pose=pose(e,at);e.style.transform=e.pose;
  return e;
}
const pose=(e,{left,top,width,height})=>`translate(${left}px,${top}px) scale(${width/e.offsetWidth},${height/e.offsetHeight})`;
function fly(e,to,duration,{fade=false,delay=0}={}){
  const next=pose(e,to);
  e.animate([{transform:e.pose,opacity:1},...fade?[{opacity:1,offset:.6}]:[],{transform:next,opacity:fade?0:1}],{duration,delay,easing:'ease-in-out',fill:'both'});
  e.pose=next;
}
// Turns the card over, to show something else.
function turn(e,content,duration){
  const side=e.firstChild,half=duration/2,angle=x=>({transform:`perspective(40rem) rotateY(${x}deg)`});
  side.animate([angle(0),angle(90)],{duration:half,easing:'ease-in',fill:'forwards'});
  setTimeout(()=>{side.replaceChildren(content);side.animate([angle(-90),angle(0)],{duration:half,easing:'ease-out',fill:'forwards'});},half);
}
function land(e,target){e.remove();ghosts.delete(e);unveil(target);}

// Where voter i is, or will be once the table stops moving: {e, at}.
function seat(i){
  const own=$('view').value!=='cards'&&bar?.seat(i);
  if(own)return own;
  const e=$('board').querySelector(`[data-voter="${i}"]`);
  return{e,at:box(e)};
}
// Draws the table after the move. Cards that stay in your hand slide together: kept lists where each of them was.
function redraw(kept){
  const was=kept&&[...$('hand').children].map(box);
  hold(false);slide($('board'),render,0);
  kept?.forEach((k,j)=>{
    const e=$('hand').children[j],x=was[k].left-box(e).left,y=was[k].top-box(e).top;
    if(Math.abs(x)+Math.abs(y)>1)e.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{duration:300,easing:'ease-out'});
  });
}

// Shows player q making a move, then draws the table. picked is the card you had selected in your hand.
function show(mv,q,picked=null){
  settle();
  if(!mv||still()){render();return shown=Promise.resolve();}
  const now=motion,pause=ms=>new Promise((go,stop)=>setTimeout(()=>now===motion?go():stop(STOP),ms));
  hold(true);
  return shown=(mv.rebuild?showRebuild:mv.swap?showSwap:mv.camp?showCampaign:showPlace)(mv,q,pause,picked)
    .catch(e=>{if(e!==STOP){console.error(e);settle();}});
}
// Takes the card for this move out of the hand. Returns the flying card, and where the cards that stay were.
function take(t,q,picked){
  const cards=[...$(q===YOU?'hand':'foehand').children];
  let k=cards.length-1;
  if(q===YOU){const is=e=>e.classList.contains(`k${t}`);k=picked!==null&&cards[picked]&&is(cards[picked])?picked:cards.findIndex(is);}
  const e=ghost(q===YOU?face(t):back(),box(cards[k]));
  veil(cards[k]);
  return{e,kept:q===YOU?cards.map((x,i)=>i).filter(i=>i!==k):null};
}
// The other player's card comes forward and turns over, so that you can see what it is.
async function reveal(e,t,pause){
  const r=box(e),w=e.offsetWidth,h=e.offsetHeight,left=Math.min(Math.max(r.left+r.width/2-w/2,6),innerWidth-w-6);
  fly(e,{left,top:r.top,width:w,height:h},TIME.turn);
  if(t!==null)turn(e,face(t),TIME.turn);
  await pause(TIME.turn+(t===null?0:TIME.read));
}
async function showPlace(mv,q,pause,picked){
  const{e,kept}=take(mv.t,q,picked),i=g.board.length-1;
  if(q!==YOU)await reveal(e,mv.t,pause);
  redraw(kept);
  const to=seat(i);
  veil(to.e);
  if(mv.t===4)turn(e,face(mv.as,true),TIME.fly);
  fly(e,to.at,TIME.fly);
  await pause(TIME.fly);
  land(e,to.e);
}
async function showCampaign(mv,q,pause,picked){
  const{e,kept}=take(mv.use,q,picked),to=seat(mv.at);
  if(q!==YOU)await reveal(e,mv.use,pause);
  if(mv.use===4)turn(e,face(mv.to,true),TIME.fly);
  fly(e,to.at,TIME.fly);
  await pause(TIME.fly);
  // The new card now covers the old one, which goes to the discards.
  const old=ghost(face(mv.t,!!to.e.querySelector('.badge')),to.at);
  redraw(kept);land(e);
  fly(old,box($('discards')),TIME.away,{fade:true});
  await pause(TIME.away);
  land(old);
}
async function showSwap(mv,q,pause,picked){
  const{e,kept}=take(mv.t,q,picked);
  if(q===YOU)turn(e,back(),TIME.away);else await reveal(e,null,pause);
  const keep=kept&&kept.slice();
  redraw(keep);
  const last=$(q===YOU?'hand':'foehand').lastElementChild,t=g.hands[q].at(-1);
  veil(last);
  fly(e,box($('discards')),TIME.away,{fade:true});
  await pause(TIME.away);
  land(e);
  const fresh=ghost(back(),box($('draw')));
  if(q===YOU)turn(fresh,face(t),TIME.fly);
  fly(fresh,box(last),TIME.fly);
  await pause(TIME.fly);
  land(fresh,last);
}
async function showRebuild(mv,q,pause){
  const cards=[...$(q===YOU?'hand':'foehand').children],types=cards.map(e=>+e.className.match(/k(\d)/)?.[1]);
  const gone=mv.rebuild.map(k=>ghost(q===YOU?face(types[k]):back(),box(cards[k])));
  redraw(q===YOU?cards.map((x,k)=>k).filter(k=>!mv.rebuild.includes(k)):null);
  gone.forEach((e,n)=>fly(e,box($('discards')),TIME.away,{fade:true,delay:n*TIME.gap}));
  await pause(TIME.away+gone.length*TIME.gap);
  gone.forEach(e=>land(e));
}
// Draws a new district and deals its cards. had is how many cards each player already held.
function deal(had){
  settle();render();
  if(still())return shown=Promise.resolve();
  const now=motion,to=[[...$('hand').children].slice(had[YOU]),[...$('foehand').children].slice(had[AI])],all=[];
  for(let n=0;n<Math.max(to[0].length,to[1].length);n++){
    if(to[0][n])all.push([to[0][n],box(to[0][n]),g.hands[YOU][had[YOU]+n]]);
    if(to[1][n])all.push([to[1][n],box(to[1][n]),null]);
  }
  const first=seat(0);
  all.push([first.e,first.at,g.board[0]]);
  for(const[e]of all)veil(e);
  return shown=Promise.all(all.map(async([e,at,t],n)=>{
    await new Promise(go=>setTimeout(go,n*TIME.gap));
    if(now!==motion)return;
    const x=ghost(back(),box($('draw')));
    if(t!==null)turn(x,face(t),TIME.fly);
    fly(x,at,TIME.fly);
    await new Promise(go=>setTimeout(go,TIME.fly));
    if(now===motion)land(x,e);
  }));
}
