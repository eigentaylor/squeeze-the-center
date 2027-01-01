// Squeeze the Center: starts the coach. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
// Runs the coach for player me and calls show(advice) each time it knows more. Returns a function that stops it.
// The engine redeals every card that player can't see, so the other hand and the deck order never affect the advice.
// match, if given, is what planMatch() in the engine takes, and makes the coach plan for the whole match.
function runCoach(g,me,show,fail,match){
  let worker;
  try{worker=new Worker('js/coach-worker.js');}
  catch{
    // Browsers block workers in a page opened straight from disk, so think on the page itself.
    const timer=setTimeout(()=>(g.cfg.mode==='simul'?coachSimul:coachTurns)(g,me,show,match),50);
    return()=>clearTimeout(timer);
  }
  worker.onmessage=e=>show(e.data);
  worker.onerror=fail;
  worker.postMessage({g,me,match});
  return()=>worker.terminate();
}
