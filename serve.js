// Squeeze the Center: serves this folder for trying the game on your own computer. Copyright (C) 2026 eigentaylor.
// SPDX-License-Identifier: AGPL-3.0-or-later. Run with: npm start
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const TYPES={'':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8'};
const server=http.createServer((req,res)=>{
  let file;
  try{file=path.join(__dirname,decodeURIComponent(req.url.split('?')[0]));}catch{file='';}
  if(file.endsWith(path.sep))file+='index.html';
  // Only files inside this folder, and nothing hidden.
  const inside=path.relative(__dirname,file),hidden=inside.split(path.sep).some(x=>x.startsWith('.'));
  const missing=()=>{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');};
  if(!file||hidden||path.isAbsolute(inside))return missing();
  fs.readFile(file,(error,data)=>{
    if(error)return missing();
    // Always send the latest version, so that a reload shows your changes.
    res.writeHead(200,{'Content-Type':TYPES[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(data);
  });
});
let port=+process.env.PORT||8000,tries=0;
// If something else is using the port, try the next one.
server.on('error',e=>{
  if(e.code!=='EADDRINUSE'||++tries>20)throw e;
  server.listen(++port,'localhost');
});
server.on('listening',()=>console.log(`Squeeze the Center: http://localhost:${port}\nPress Ctrl+C to stop.`));
server.listen(port,'localhost');
