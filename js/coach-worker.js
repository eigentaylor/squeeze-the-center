// Squeeze the Center: coach worker. Copyright (C) 2026 eigentaylor. SPDX-License-Identifier: AGPL-3.0-or-later.
importScripts('engine.js');
onmessage=e=>{const{g,me,match}=e.data;(g.cfg.mode==='simul'?coachSimul:coachTurns)(g,me,m=>postMessage(m),match);};
