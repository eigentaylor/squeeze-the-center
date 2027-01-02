// Squeeze the Center: the vote bar, which shows a district as one strip of votes. Copyright (C) 2026 eigentaylor.
// SPDX-License-Identifier: AGPL-3.0-or-later. Shared by the game (index.html) and the try-out page (bars.html).
'use strict';
// Names and symbols for the voters, which the game page uses too.
const SIDES=['Black','Red','Independent'],SIGN=['♠\uFE0E','♥\uFE0E','⚜\uFE0E'];
// The same, to start a sentence or to go inside one.
const Named=['Black','Red','The Independent'],named=['Black','Red','the Independent'];
// Independent voters rank the Independent first, and then the color they lean to.
const KINDS=['Black','Center-Black','Red','Center-Red','Joker'];
// Left to right on the table: Red, Center-Red, Center-Black, Black.
const LINE=[2,3,1,0];
const first=t=>roy(t)?2:col(t),second=t=>roy(t)?col(t):2;
// Steps of the animated count. FULL: all voters are in. FIRST: first choices are compared. OUT: one side is eliminated.
// MOVED: its voters have moved.
const FULL=0,FIRST=1,OUT=2,MOVED=3;
function el(tag,cls,...kids){const e=document.createElement(tag);if(cls)e.className=cls;e.append(...kids);return e;}
function sign(side,cls=''){return el('span',`s${side} ${cls}`.trim(),SIGN[side]);}
function card(t,click){
  const e=el(click?'button':'div',`card k${t}${t<4&&roy(t)?' royal':''}`);
  if(t===4){e.append(el('span','first','★'),el('span','name','Joker'));e.setAttribute('aria-label','Joker: becomes any voter');}
  else{
    const then=el('span','second','→ ');then.append(sign(second(t)));
    e.append(sign(first(t),'first'),then,el('span','name',KINDS[t]));
    e.setAttribute('aria-label',`${KINDS[t]}: votes ${named[first(t)]}, then ${named[second(t)]}`);
  }
  if(click)e.onclick=click;else e.setAttribute('role','img');
  return e;
}

// The looks to choose from: the cards lie on the bar, or each one is under its vote.
const BARS=[['on','Cards on the bar'],['under','Cards under the bar']];

// The voters (as positions on the board) from left to right. Each kind keeps the order it had in line, so a voter who
// changes at the edge of a kind stays where it is. New voters of each color go at its front, next to the center.
function arrange(board,line=[]){
  const out=line.filter(i=>i<board.length);
  board.forEach((t,i)=>{if(!out.includes(i))col(t)?out.push(i):out.unshift(i);});
  return out.sort((a,b)=>LINE.indexOf(board[a])-LINE.indexOf(board[b]));
}
// The voter to cover in a campaign from t to another kind, if nobody clicked one: the nearest to the new kind.
function edgeVoter(board,line,{t,to}){
  const same=arrange(board,line).filter(i=>board[i]===t);
  return LINE.indexOf(to)>LINE.indexOf(t)?same.at(-1):same[0];
}

// Keep a bar and call update() for each change: its parts move to their new places.
function makeBar(look){
  const cells=new Map(),minis=new Map();
  const heads=[0,1,2].map(s=>el('div','head',el('span','',SIDES[s]),el('b','')));
  const nums=[0,1,2,3].map(()=>el('b','num')),feet=[0,1,2,3].map(t=>el('div','foot',el('b',''),' ',KINDS[t]));
  const inner=el('div','cells',el('div','half'),...nums),row=el('div','row minis');
  // The voters in the bar already say all this to screen readers and the keyboard.
  row.setAttribute('aria-hidden','true');if(look==='on')inner.append(row);
  const root=el('div',`votebar ${look}`,el('div','row heads',...heads),el('div','strip',inner),el('div','row feet',...feet),...look==='on'?[]:[row],
    el('p','caption','Dashed line: half of the votes so far. A color that crosses it has a majority.'));
  root.setAttribute('role','group');
  // Puts a label over the middle of cells a to b (not included), or hides it.
  const label=(e,a,b,n)=>{e.classList.toggle('none',a===b);if(a!==b)e.style.left=`${50*(a+b)/n}%`;};

  // Draws the card for a voter of kind t, which is number k of n from the left.
  function mini(id,k,n,t,marks,click,joker){
    let e=minis.get(id);
    if(!e){e=el('div','mini');minis.set(id,e);row.append(e);}
    const c=card(t,click);
    if(click)c.tabIndex=-1;
    if(joker)c.append(el('span','badge','★'));
    for(const m in marks)c.classList.toggle(m,marks[m]);
    e.style.left=`${100*(k+.5)/n}%`;
    e.replaceChildren(c);
  }
  // Where the card of a voter is, or will be once it stops moving.
  function seat(id){
    const e=minis.get(id),r=row.getBoundingClientRect(),c=e.getBoundingClientRect();
    return{e,at:{left:r.left+r.width*parseFloat(e.style.left)/100-c.width/2,top:c.top,width:c.width,height:c.height}};
  }
  // ids name the voters, so that each one keeps its own cell. line is their order from left to right.
  // pick(i) is what a click on voter i does, or null.
  function update({board,ids=[...board.keys()],line,jk=[],stage=null,out=null,won=null,changed=new Set(),pick=()=>null,covering=null}){
    const n=Math.max(board.length,1),moved=stage===MOVED&&out!==null&&out>=0;
    const leaves=t=>moved&&first(t)===out,side=t=>leaves(t)?second(t):first(t);
    const order=arrange(board,line),size=s=>board.filter(t=>side(t)===s).length,total=[0,1,2].map(size);
    const span=test=>{const x=[...order.keys()].filter(k=>test(board[order[k]]));return x.length?[x[0],x.at(-1)+1]:[0,0];};

    for(const x of[cells,minis])for(const[id,e]of x)if(!ids.includes(id)){e.remove();x.delete(id);}
    order.forEach((i,k)=>{
      const t=board[i],id=ids[i],click=pick(i);
      let cell=cells.get(id);
      if(!cell){
        cell=el('button','cell',el('span','face'),el('span','cover'),el('span','ring'));
        // It grows out of its left edge.
        cell.style.left=`${100*k/n}%`;cell.style.width='0';
        cells.set(id,cell);inner.append(cell);cell.getBoundingClientRect();
      }
      cell.style.left=`${100*k/n}%`;cell.style.width=`${100/n}%`;
      const edge=d=>{const j=order[k+d];return j===undefined||side(board[j])!==side(t);};
      const go=leaves(t),left=second(t)===1||first(t)===0,same=order.filter(j=>board[j]===t),spot=same.indexOf(i);
      // A side that takes over voters sweeps across them, starting from its own end.
      cell.style.setProperty('--wait',go?left?spot:same.length-1-spot:0);
      cell.className=['cell',`k${t}`,edge(-1)&&'start',edge(1)&&'end',stage===OUT&&first(t)===out&&'gone',go&&`moved to${second(t)}`,left?'fromleft':'fromright',
        changed.has(i)&&'changed',click&&'can',covering===i&&'selected'].filter(Boolean).join(' ');
      cell.disabled=!click;cell.onclick=click;
      cell.setAttribute('aria-label',`${KINDS[t]} voter${jk[i]?', played as a joker':''}${click?'. Choose this voter':''}`);
      cell.title=KINDS[t];
      mini(id,k,n,t,{gone:stage===OUT&&first(t)===out,moved:go,changed:changed.has(i),cover:!!click,selected:covering===i},click,jk[i]);
    });
    heads.forEach((e,s)=>{
      label(e,...span(t=>side(t)===s),n);
      const gone=stage===OUT&&s===out;
      e.classList.toggle('gone',gone);e.classList.toggle('won',s===won);
      if(!total[s])return;
      e.firstChild.textContent=SIDES[s]+(gone?' is out':s===won?' wins':'');e.lastChild.textContent=total[s];
    });
    feet.forEach((e,t)=>{label(e,...span(x=>x===t),n);e.firstChild.textContent=board.filter(x=>x===t).length;});
    // One number for each kind, and then one for each side when voters have moved.
    nums.forEach((e,t)=>{
      const lead=LINE.find(x=>first(x)===first(t)&&board.includes(x));
      const[a,b]=moved?t===lead&&first(t)!==out?span(x=>side(x)===first(t)):[0,0]:span(x=>x===t);
      label(e,a,b,n);if(a!==b)e.textContent=b-a;
    });
    root.classList.toggle('tight',total[2]===1&&(total[0]===1||total[1]===1));
    root.classList.toggle('compare',stage===FIRST);
    root.setAttribute('aria-label',`Votes: ${[1,2,0].map(s=>`${SIDES[s]} ${total[s]}`).join(', ')}`);
  }
  return{root,update,seat};
}
