// Squeeze the Center: matches against a friend. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// The host's browser deals and makes every move. After each one it sends the friend the whole match as they may see it, so a
// friend who loses the connection or reloads the page just gets the latest one. Nothing about the host's hand is ever sent.
'use strict';
// Storage can be turned off. Without it, a reload ends the match.
const keep=(where,key,value)=>{try{value===null?where.removeItem(key):where.setItem(key,JSON.stringify(value));}catch{/* Play on without it. */}};
const recall=(where,key)=>{try{return JSON.parse(where.getItem(key));}catch{return null;}};
const HOSTING='squeeze-host-2',VISITING='squeeze-visit',NAME='squeeze-name';

// Which district this is, so that a late click never counts for the next one.
const place=()=>`${matches}/${log[0]?.n}`;
const flip=pair=>[pair[1],pair[0]];

// ---- The host ----
function hostMatch(color){
  leave();dropMatch();
  online={host:true,code:randomName(),seat:null,color,size:+$('size').value,coach:$('allow').value==='on',up:false,ready:[false,false]};
  save();hostRoom();
}
function hostRoom(){
  const o=online,mine=f=>(...x)=>{if(online===o)f(...x);};
  const waiting='Waiting for your friend to open the link. The match starts when they join. Keep this page open.';
  if(!g)showMeet('Invite a friend','Send this link to your friend:',{link:true},'Getting your link ready…');
  o.room=openRoom(o.code,o.seat,{
    ready:mine(()=>{if(!g)$('meetstatus').textContent=waiting;}),
    seated:mine(name=>{o.seat=name;save();}),
    up:mine(()=>{
      o.up=true;
      if(g){share(o.by);return render();}
      size=o.size;level='mc';startMatch(o.color);
    }),
    down:mine(()=>{o.up=false;render();}),
    trouble:mine(why=>{if(!g)$('meetstatus').textContent=trouble(why);}),
    message:mine(hostHears)});
}
function hostHears(m){
  if(m.type==='bye')return friendLeft();
  if(m.at!==place())return;
  if(m.type==='ready'){online.ready[AI]=m.more===true?'more':'next';save();return bothReady()||render();}
  if(m.type!=='move')return;
  const mv=g.turn===AI&&!done&&!result&&m.ply===g.ply?checkMove(g,m.mv):null;
  // Anything that doesn't fit the match gets the latest state back.
  if(!mv)return share(online.by);
  mv.rebuild?rebuild(AI,mv.rebuild):act(mv);
}
// Sends the match to the friend, turned around so that they are player 0. mv is the move to show them, if there is a new one.
function share(by=null,mv=null){
  if(!online?.host||online.left)return;
  online.by=by;save();
  online.room.send({type:'state',g:viewFor(g,AI),seats:seats.map(x=>({...x,o:3-x.o})),size,more,matches,done,coach:online.coach,
    result:result&&{...result,...result.quit!==undefined&&{quit:1-result.quit},...result.o!==undefined&&{o:3-result.o}},
    by:by==null?null:1-by,move:mv&&(by===AI?mv:openMove(mv)),ready:flip(online.ready),log:log.map(d=>({n:d.n,lines:d.lines.map(flip),end:flip(d.end)}))});
}
// What everyone can see of your move: not which card you swapped, or which ones you gave up.
const openMove=mv=>mv.rebuild?{rebuild:mv.rebuild.map((x,k)=>k)}:mv.swap?{swap:true}:mv;
// Remembers the match in this tab, so that a reload can carry on.
function save(){
  if(!online?.host||online.left)return;
  const{code,seat,color,size,coach,ready,by}=online;
  keep(sessionStorage,HOSTING,{online:{code,seat,color,size,coach,ready,by},match:g&&{g,seats,more,matches,done,result,log}});
}

// ---- The friend ----
function visit(code){
  leave();dropMatch();
  // The same browser keeps the same name for a match, so that it can come back to its seat.
  let me=recall(localStorage,NAME);
  if(me?.code!==code)keep(localStorage,NAME,me={code,name:randomName()});
  keep(sessionStorage,VISITING,code);
  const o=online={host:false,code,up:false,sent:false,ready:[false,false]},mine=f=>(...x)=>{if(online===o)f(...x);};
  showMeet('Join your friend','',{},'Connecting to your friend…');
  o.room=joinRoom(code,me.name,{
    up:mine(()=>{o.up=true;}),
    down:mine(()=>{o.up=false;if(g)render();}),
    trouble:mine(why=>{if(!g)$('meetstatus').textContent=trouble(why);}),
    refused:mine(why=>{
      leave();dropMatch();
      showMeet('You can\'t join this match','',{},why==='version'?'You and your friend have different versions of the game. Reload both pages, then try again.':'It already has two players.');
    }),
    // Each message waits until the move before it has been shown.
    message:mine(m=>{inbox=inbox.then(()=>{if(online===o)friendHears(m);return shown;}).catch(console.error);})});
}
let inbox=Promise.resolve();
function friendHears(m){
  if(m.type==='bye')g?friendLeft():($('meetstatus').textContent='Your friend closed this match.');
  else if(m.type==='state')receive(m);
  else if(m.type==='ready'&&g&&m.at===place()){online.ready[AI]=m.more===true?'more':'next';render();}
}
function receive(m){
  settle();
  const began=!g,here=g&&place(),wasDone=done,before=g?.board,had=g&&matches===m.matches?g.hands.map(h=>h.length):[0,0],picked=sent;
  ({g,seats,size,more,matches,done,result,log}=m);level='mc';
  online.coach=m.coach;online.ready=m.ready;online.sent=false;
  clearTimeout(countTimer);stage=null;clearChoice();
  const same=here===place();
  if(!same||m.by===YOU)changed=new Set();
  if(same&&m.by===AI)mark(before);
  if(began)showGame();
  // The count is shown here too, unless this page has already been through it.
  if(result&&!done)return same&&wasDone||lessMotion()?finishCount():showThenCount(same?m.move:null,m.by,picked);
  if(done&&result.quit===undefined)stage=lastStage();
  if(!same&&!done&&!g.ply)return deal(had);
  show(same?m.move:null,m.by,picked);
}
// Asks the host to make this move. Until the match comes back, nothing else can be clicked.
// sent is the card you had selected for it.
let sent=null;
function ask(mv){
  online.sent=true;sent=chosen;
  online.room.send({type:'move',at:place(),ply:g.ply,mv});
  clearChoice();render();
}

// ---- Both ----
// The next district starts once both players are ready, so that nobody misses the result.
// choice is 'next', or 'more' to play the seats that are left once the match is decided. That takes both players.
function setReady(choice){
  online.ready[YOU]=choice;online.room.send({type:'ready',at:place(),more:choice==='more'});
  if(!online.host)return render();
  save();bothReady()||render();
}
function bothReady(){
  if(!done||!online.ready[YOU]||!online.ready[AI])return false;
  if(!more&&finished()&&played()<size)more=online.ready.every(x=>x==='more');
  finished()?startMatch(online.color):nextDistrict();
  return true;
}
function friendLeft(){
  const o=online;forget();o.room.close();o.up=false;o.left=true;
  if(g)return render();
  showMeet('Your friend left','',{},'You can go back and start another match.');
}
function forget(){
  keep(sessionStorage,HOSTING,null);keep(sessionStorage,VISITING,null);
  clearLink();
}
function clearLink(){if(location.hash.startsWith('#join='))history.replaceState(null,'',location.pathname+location.search);}
// Ends the online match, if there is one. What is on the table stays until dropMatch() or a new match.
function leave(){
  if(!online)return;
  const o=online;online=null;forget();
  if(!o.left)o.room?.close({type:'bye'});
}
function trouble(why){
  return{
    library:'Part of the game did not load. Check your connection, then reload this page.',
    'browser-incompatible':'This browser can\'t play online. Try another one.',
    'peer-unavailable':'Your friend\'s page isn\'t open right now. Ask them to open it and keep it open. Trying again…',
    blocked:'Your browsers can\'t reach each other. Some networks block direct connections, so one of you could try another network, such as mobile data instead of Wi-Fi. Trying again…'
  }[why]||'Can\'t reach the service that connects you. Trying again…';
}
// The line above the table when something is wrong with the connection.
function renderLine(){
  const text=!online||online.up?'':online.left?'Your friend left the match. Choose New match to play again.':
    `The connection to your friend was lost. ${online.host?'They can come back by opening the link again.':'Trying to get back…'}`;
  $('line').hidden=!text;
  if($('line').textContent!==text)$('line').textContent=text;
}

// ---- The waiting screen ----
function showMeet(title,text,{link=false,join=null},status){
  $('meettitle').textContent=title;$('meettext').textContent=text;$('meettext').hidden=!text;$('meetstatus').textContent=status;
  $('linkrow').hidden=!link;$('share').hidden=!link||!navigator.share;
  if(link)$('invite').value=`${location.href.split('#')[0]}#join=${online.code}`;
  $('copied').textContent='';
  $('join').hidden=!join;$('join').onclick=join;$('meetnote').hidden=!link&&!join;
  $('meetback').textContent=link?'Cancel':'Back';
  showScreen('meet');
}
const invited=()=>location.hash.match(/^#join=([a-z0-9]{12})$/)?.[1];
function showInvitation(code){
  showMeet('A friend invited you to play','They picked the settings. You get the color they didn\'t.',{join:()=>visit(code)},'');
}
$('invite').onfocus=()=>$('invite').select();
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('invite').value);$('copied').textContent='Copied.';}
  catch{$('invite').focus();$('copied').textContent='Press Ctrl+C or Cmd+C to copy it.';}
};
$('share').onclick=()=>navigator.share({title:'Squeeze the Center',text:'Play Squeeze the Center with me:',url:$('invite').value}).catch(()=>{});
$('meetback').onclick=()=>{
  // An invitation can also turn up in the middle of an online match.
  if(online&&g){clearLink();return showGame();}
  leave();forget();showStart();
};
onhashchange=()=>{const code=invited();if(code&&code!==online?.code)showInvitation(code);};

// Opens the right screen: a match this tab was in the middle of, an invitation, or the start.
function begin(){
  const code=invited(),host=recall(sessionStorage,HOSTING),visiting=recall(sessionStorage,VISITING);
  if(host&&(!code||code===host.online.code)){
    online={host:true,up:false,...host.online};
    if(host.match){
      ({g,seats,more,matches,done,result,log}=host.match);size=online.size;level='mc';
      if(done&&result.quit===undefined)stage=lastStage();
      showGame();result&&!done?finishCount():render();
    }
    return hostRoom();
  }
  if(visiting&&(!code||code===visiting))return visit(visiting);
  code?showInvitation(code):showStart();
}
begin();
