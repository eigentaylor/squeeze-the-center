// Squeeze the Center: connects two browsers. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// PeerJS's free service introduces the browsers, and then they talk directly (WebRTC). Messages are plain objects with a type.
'use strict';
const ROOM='squeeze-the-center-',VERSION=1;
// In milliseconds: time between signs of life, silence that means the connection is lost, wait before trying again, and
// how long one try may take.
const BEAT=3000,SILENCE=12000,RETRY=3000,PATIENCE=20000;

// The library is only loaded when someone plays online.
let library=null;
function loadPeer(){
  return library??=new Promise((ok,no)=>{
    const s=document.createElement('script');s.src='js/vendor/peerjs.min.js';
    s.onload=ok;s.onerror=()=>{library=null;s.remove();no();};
    document.head.append(s);
  });
}
// A name that can't be guessed, for a room or a player.
const randomName=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>'abcdefghjkmnpqrstuvwxyz23456789'[x%31]).join('');

// What both ends share. on has up() and down(), for when the friend can and can't be reached, message(m), and trouble(why).
function makeLine(on){
  let conn=null,heard=0;
  const line={
    up:false,closed:false,
    send(m){if(conn?.open)try{conn.send(JSON.stringify(m));}catch{/* The silence will be noticed. */}},
    set(x){if(line.up!==x&&!line.closed){line.up=x;x?on.up():on.down();}},
    use(c){conn=c;heard=Date.now();},
    is:c=>c===conn,
    hear(m){heard=Date.now();line.set(true);if(m.type!=='ping')on.message(m);},
    // Says goodbye, and leaves a moment for that to arrive.
    close(peer,say){if(say)line.send(say);line.closed=true;clearInterval(beat);setTimeout(()=>peer()?.destroy(),500);}};
  const beat=setInterval(()=>{line.send({type:'ping'});if(line.up&&Date.now()-heard>SILENCE)line.set(false);},BEAT);
  return line;
}
function parse(text){try{const m=JSON.parse(text);return m&&typeof m==='object'?m:null;}catch{return null;}}

// Opens a room and waits in it. The first visitor gets the seat, and after that only they can come back to it.
// seat is the name of that visitor if they are already known. on also has ready(), and seated(name).
function openRoom(code,seat,on){
  const line=makeLine(on);let peer=null,timer=0;
  function later(){clearTimeout(timer);if(!line.closed)timer=setTimeout(open,RETRY);}
  // Safe to call at any time: it only does what is needed for new visitors to find the room.
  function open(){
    if(line.closed)return;
    if(peer&&!peer.destroyed){if(peer.disconnected)peer.reconnect();return;}
    peer=new Peer(ROOM+code);
    peer.on('open',()=>on.ready());
    peer.on('connection',meet);
    peer.on('disconnected',later);peer.on('close',later);
    peer.on('error',e=>{on.trouble(e.type);later();});
  }
  function meet(c){
    let known=false;
    const refuse=why=>{c.send(JSON.stringify({type:'no',why}));setTimeout(()=>c.close(),500);};
    const gone=()=>{if(line.is(c)){line.use(null);line.set(false);}};
    c.on('data',text=>{
      const m=parse(text);
      if(!m||line.closed)return;
      if(known){if(line.is(c))line.hear(m);return;}
      if(m.type!=='hello'||typeof m.name!=='string'||!m.name)return;
      if(m.version!==VERSION)return refuse('version');
      if(seat&&m.name!==seat)return refuse('full');
      known=true;
      if(!seat){seat=m.name;on.seated(seat);}
      // A friend who comes back replaces their old connection, and needs to hear where the match is.
      line.up=false;line.use(c);line.set(true);
    });
    c.on('close',gone);c.on('error',gone);
  }
  loadPeer().then(open,()=>on.trouble('library'));
  const wake=()=>{if(!document.hidden&&peer)open();};
  document.addEventListener('visibilitychange',wake);
  return{send:line.send,close(say){document.removeEventListener('visibilitychange',wake);clearTimeout(timer);line.close(()=>peer,say);}};
}

// Joins a room as `name`, and keeps trying. on also has refused(why), after which it stops.
function joinRoom(code,name,on){
  const line=makeLine({...on,down(){on.down();again('lost');}});
  let peer=null,timer=0;
  function dial(){
    if(line.closed)return;
    const p=peer=new Peer();let found=false;
    const fail=why=>{if(p===peer)again(why);};
    timer=setTimeout(()=>fail(found?'blocked':'network'),PATIENCE);
    p.on('open',()=>{
      found=true;
      const c=p.connect(ROOM+code,{reliable:true});
      c.on('open',()=>c.send(JSON.stringify({type:'hello',name,version:VERSION})));
      c.on('data',text=>{
        const m=parse(text);
        if(!m||p!==peer||line.closed)return;
        if(m.type==='no'){line.close(()=>p);clearTimeout(timer);return on.refused(m.why);}
        if(!line.is(c)){clearTimeout(timer);line.use(c);}
        line.hear(m);
      });
      c.on('close',()=>{if(p===peer)line.up?line.set(false):fail('blocked');});
    });
    p.on('error',e=>{if(!line.up)fail(e.type);});
  }
  function again(why){
    clearTimeout(timer);const old=peer;peer=null;line.use(null);old?.destroy();
    if(line.closed)return;
    on.trouble(why);timer=setTimeout(dial,RETRY);
  }
  loadPeer().then(dial,()=>on.trouble('library'));
  return{send:line.send,close(say){clearTimeout(timer);line.close(()=>peer,say);}};
}
