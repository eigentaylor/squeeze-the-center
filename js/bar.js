// Squeeze the Center: the vote bar, a prototype of another way to show a district. Copyright (C) 2026 eigentaylor.
// SPDX-License-Identifier: AGPL-3.0-or-later. Shared by the game (index.html) and the try-out page (bars.html).
'use strict';
// Names and symbols for the voters, which the game page uses too.
const SIDES=['Black','Red','Royalty'],SIGN=['♠\uFE0E','♥\uFE0E','♛\uFE0E'];
const KINDS=['Black','Royal Black','Red','Royal Red','Joker'];
// Left to right on the table: Red, Royal Red, Royal Black, Black.
const LINE=[2,3,1,0];
const first=t=>roy(t)?2:col(t),second=t=>roy(t)?col(t):2;
// Steps of the animated count. FULL: all voters are in. FIRST: first choices are compared. OUT: one side is eliminated.
// MOVED: its voters have moved.
const FULL=0,FIRST=1,OUT=2,MOVED=3;
function el(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids);return e;}

// The versions to compare. cut draws every voter as a card. fixed gives each voter 1/9 of the bar, so that the colors
// close in from the ends. Without it, the voters so far share the whole bar.
const BARS=[['solid','Solid bar'],['cut','Card bar'],['solid fixed','Solid bar, closing in'],['cut fixed','Card bar, closing in']];

// A bar for a district of N voters. Keep it and call update() for each change: its parts move to their new places.
function makeBar(look,N){
  const fixed=look.includes('fixed'),cut=look.includes('cut'),cells=new Map();
  const heads=[0,1,2].map(s=>el('div','head',el('span','',SIDES[s]),el('b','')));
  const nums=KINDS.slice(0,4).map(()=>el('b','num'));
  const feet=[0,1,2,3].map(t=>cut?el('div','foot',el('b',''),' ',KINDS[t]):el('div','foot',el('span',`s${first(t)}`,SIGN[first(t)]),'→',el('span',`s${second(t)}`,SIGN[second(t)])));
  const inner=el('div','cells',el('div','half'),...nums),caption=el('p','caption');
  const root=el('div',`votebar ${look}`,el('div','row heads',...heads),el('div','strip',inner),el('div','row feet',...feet),caption);
  root.setAttribute('role','group');
  caption.textContent=`Dashed line: half of ${fixed?`all ${N} votes`:'the votes so far'}. A color that crosses it has a majority.`;
  // Puts a label over the middle of cells a to b (not included), or hides it.
  const label=(e,a,b,scale)=>{e.classList.toggle('none',a===b);if(a!==b)e.style.left=`${50*(a+b)/scale}%`;};

  // ids name the voters, so that each one keeps its own cell. pick(i) is what a click on voter i does, or null.
  function update({board,ids=[...board.keys()],jk=[],stage=null,out=null,won=null,changed=new Set(),pick=()=>null,covering=null}){
    const n=board.length,scale=fixed?N:Math.max(n,1),moved=stage===MOVED&&out!==null&&out>=0;
    const leaves=t=>moved&&first(t)===out,side=t=>leaves(t)?second(t):first(t);
    // New voters of each color go at its front, next to the center.
    const order=[...board.keys()].sort((a,b)=>LINE.indexOf(board[a])-LINE.indexOf(board[b])||(col(board[a])?a-b:b-a));
    const size=s=>board.filter(t=>side(t)===s).length,total=[0,1,2].map(size),open=scale-n;
    // Any open space is split between both sides of Royalty.
    const shift=[open,0,open/2],at=new Map(order.map((i,k)=>[i,k+shift[side(board[i])]]));
    const span=test=>{const x=order.filter(i=>test(board[i])).map(i=>at.get(i));return x.length?[x[0],x.at(-1)+1]:[0,0];};

    for(const[id,cell]of cells)if(!ids.includes(id)){cell.remove();cells.delete(id);}
    order.forEach((i,k)=>{
      const t=board[i],id=ids[i],place=at.get(i),click=pick(i);
      let cell=cells.get(id);
      if(!cell){
        cell=el('button','cell',el('span','face'),el('span','cover'),el('span','sym',el('span','one'),el('span','two')),el('span','star','★'),el('span','ring'));
        // It grows out of its left edge.
        cell.style.left=`${100*place/scale}%`;cell.style.width='0';
        cells.set(id,cell);inner.append(cell);cell.getBoundingClientRect();
      }
      cell.style.left=`${100*place/scale}%`;cell.style.width=`${100/scale}%`;
      const edge=d=>{const j=order[k+d];return j===undefined||side(board[j])!==side(t)||Math.abs(at.get(j)-place)>1.01;};
      const go=leaves(t),left=second(t)===1||first(t)===0,same=order.filter(j=>board[j]===t),spot=same.indexOf(i);
      // A side that takes over voters sweeps across them, starting from its own end.
      cell.style.setProperty('--wait',go?left?spot:same.length-1-spot:0);
      cell.className=['cell',`k${t}`,edge(-1)&&'start',edge(1)&&'end',stage===OUT&&first(t)===out&&'gone',go&&`moved to${second(t)}`,left?'fromleft':'fromright',
        changed.has(i)&&'changed',click&&'can',covering===i&&'selected',jk[i]&&'joker'].filter(Boolean).join(' ');
      const[one,two]=cell.querySelector('.sym').children;
      one.textContent=SIGN[first(t)];one.className=`one s${first(t)}`;two.textContent=SIGN[second(t)];two.className=`two s${second(t)}`;
      cell.disabled=!click;cell.onclick=click;
      cell.setAttribute('aria-label',`${KINDS[t]} voter${jk[i]?', played as a joker':''}${click?'. Choose this voter':''}`);
      cell.title=KINDS[t];
    });
    heads.forEach((e,s)=>{
      label(e,...span(t=>side(t)===s),scale);
      const gone=stage===OUT&&s===out;
      e.classList.toggle('gone',gone);e.classList.toggle('won',s===won);
      if(!total[s])return;
      e.firstChild.textContent=SIDES[s]+(gone?' is out':s===won?' wins':'');e.lastChild.textContent=total[s];
    });
    feet.forEach((e,t)=>{label(e,...span(x=>x===t),scale);if(cut)e.firstChild.textContent=board.filter(x=>x===t).length;});
    // One number for each kind, and then one for each side when voters have moved.
    nums.forEach((e,t)=>{
      const lead=LINE.find(x=>first(x)===first(t)&&board.includes(x));
      const[a,b]=moved?t===lead&&first(t)!==out?span(x=>side(x)===first(t)):[0,0]:span(x=>x===t);
      label(e,a,b,scale);if(a!==b)e.textContent=b-a;
    });
    root.classList.toggle('compare',stage===FIRST);
    root.setAttribute('aria-label',`Votes: ${[1,2,0].map(s=>`${SIDES[s]} ${total[s]}`).join(', ')}`);
  }
  return{root,update};
}
