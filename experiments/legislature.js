// Simulated matches for a legislature of 7 seats, to check that the scoring is fair and to fit the coach's numbers.
//   node experiments/legislature.js [matches] [A:B ...]   play A against B
//   node experiments/legislature.js [matches] fit         fit ODDS and USUAL in js/engine.js
// Players are strong and simple (the game's AIs), or the strong AI with a fixed idea of what an Independent is worth, such as
// stonewall (anything but the rival's seat) or noblock (an Independent is as bad as the rival's seat).
// Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os'),{Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../js/engine.js'),'utf8'));
const CFG={N:9,S:1,H:6,K:8,J:2,W:1,C:1,cs:'discard',order:'snake',mode:'turns',tie:'royal'},SIZE=7;
const AIMS={seats:[0,0],leans:[1,-1],stonewall:[1,1],superblock:[3,3],noblock:[-1,-1]};
function play(who,m,full){
  const score=[0,0,0,0],log=[];let g=null,result=0;
  for(let n=0;n<SIZE;n++){
    const open=(m+n)%2;
    const keeps=g?[0,1].flatMap(p=>kinds(g.hands[p],g.color[p])):Array(8).fill(0);
    g=g?nextGame(g,open):newGame(CFG,open);
    let o=null;
    while(!over(g)){
      const p=g.turn,w=who[p],mv=matchMove(g,w==='simple'?'greedy':'mc',40,{size:SIZE,score,mid:AIMS[w]});
      if(!mv.rebuild){apply(g,mv);continue;}
      g.out.push(...mv.rebuild.map(i=>g.hands[p][i]));g.hands[p]=g.hands[p].filter((t,i)=>!mv.rebuild.includes(i));o=p?0:3;break;
    }
    const squeeze=o===null&&tally(g.board,'royal').out===2;
    o??=outcome(g.board,'royal',g.color[0]);score[o]++;
    log.push({open,keeps,o,squeeze,first:n===0});
    result||=decided(score,SIZE);
    if(result&&!full)break;
  }
  return{won:result>0?0:1,score,log,opener:m%2};
}
// Multinomial logistic regression by gradient descent. Each row is [inputs, outcome].
function fit(rows){
  const k=rows[0][0].length,w=[0,1,2].map(()=>Array(k).fill(0)),speed=Array.from({length:k},(_,i)=>1/(.05+rows.reduce((a,[x])=>a+x[i]*x[i],0)/rows.length)/k*2);
  for(let step=0;step<1500;step++){
    const d=w.map(()=>Array(k).fill(0));
    for(const[x,o]of rows){
      const e=w.map(r=>Math.exp(r.reduce((a,c,i)=>a+c*x[i],0))),all=e[0]+e[1]+e[2]+1;
      for(let j=0;j<3;j++){const miss=(o===j?1:0)-e[j]/all;for(let i=0;i<k;i++)d[j][i]+=miss*x[i];}
    }
    w.forEach((r,j)=>r.forEach((c,i)=>{r[i]+=speed[i]*d[j][i]/rows.length;}));
  }
  return w;
}
if(!isMainThread){
  const{who,from,n}=workerData;
  parentPort.postMessage(Array.from({length:n},(_,i)=>play(who,from+i)));
}else(async()=>{
  const T=Math.min(8,os.cpus().length),n=Math.ceil((+process.argv[2]||800)/T/2)*2,pairs=process.argv.slice(3);
  const run=async who=>(await Promise.all(Array.from({length:T},(_,i)=>new Promise((res,rej)=>{
    const w=new Worker(__filename,{workerData:{who,from:i*n,n}});w.on('message',res);w.on('error',rej);})))).flat();
  if(pairs[0]==='fit'){
    const num=x=>+x.toFixed(2);
    for(const[level,ai]of[['greedy','simple'],['mc','strong']]){
      const rows=(await run(['strong',ai])).flatMap(r=>r.log);
      // Against the strong AI, both seats tell us the same thing.
      const both=rows.flatMap(d=>[[[1,d.open?0:1,...d.keeps],d.o,d.first],...level==='mc'?[[[1,d.open,...d.keeps.slice(4),...d.keeps.slice(0,4)],3-d.o,d.first]]:[]]);
      const later=both.filter(x=>!x[2]);
      console.log(level,rows.length,'districts\n ODDS ',JSON.stringify(fit(both).map(r=>r.map(num))),'\n USUAL',JSON.stringify(Array.from({length:8},(_,i)=>num(later.reduce((a,x)=>a+x[0][i+2],0)/later.length))));
    }
    return;
  }
  for(const pair of pairs.length?pairs:['strong:strong','simple:strong','stonewall:strong']){
    const r=await run(pair.split(':')),share=f=>(100*r.filter(f).length/r.length).toFixed(1)+'%',d=r.flatMap(x=>x.log);
    const each=f=>(100*d.filter(f).length/d.length).toFixed(1)+'%',ind=x=>x.score[1]+x.score[2];
    console.log(`${pair}, ${r.length} matches (+/-${(98/Math.sqrt(r.length)).toFixed(1)})
  first player wins ${share(x=>!x.won)}, whoever opens the match wins ${share(x=>x.won===x.opener)}, ${(d.length/r.length).toFixed(1)} districts
  decided by leans ${share(x=>x.score[0]===x.score[3])}, Independents hold a majority ${share(x=>ind(x)>SIZE/2)} or every seat ${share(x=>ind(x)===SIZE)}
  districts: ${[0,1,2,3].map(o=>each(x=>x.o===o)).join(' ')}, center squeezes ${each(x=>x.squeeze)}`);
  }
})();
