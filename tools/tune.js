// Bot playthrough to check pacing and dead ends.  node tools/sim.js [mode]
const fs = require('fs'), path = require('path');
const src = ['data.js','content.js','engine.js'].map(f => fs.readFileSync(path.join(__dirname,'../src',f),'utf8')).join('\n');
const E = new Function(src + '\nreturn {createGame,newState,FAC,ROCKS,MODULES,STATIONS,MISSIONS,SYSTEMS,ARK,BRANCHES,TECH,PERKS,fmt,fmtT,KEYS}')();

const casual = process.argv[2] === 'casual', WRITE = process.env.WRITE === '1';
let now = 0, G = E.createGame(E.newState(0)), S = G.S;
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const seen = {}; const mark = (k) => { if (!seen[k]) { seen[k] = 1; console.log(E.fmtT(now/1000).padStart(9), k); } };

// Saving goal: the next gate (mission / engine / ark). Purchases that pay back fast are still allowed.
function gate() {
  const m = E.MISSIONS.find(m => !S.done[m.id]);
  if (m && !S.mis) {
    if (S.ship.engine < m.eng) { const e = G.engineNext(); return S.tech[e.tech] ? e.cost : null; }
    return m.cost;
  }
  if (S.ship.engine < 5 && S.done.helio) { const e = G.engineNext(); return S.tech[e.tech] ? e.cost : null; }
  if (S.done.helio && S.ark < E.ARK.length) return E.ARK[S.ark].cost;
  if (G.arkReady() && !S.voy) { const t = target(); return t ? G.voyageInfo(t).cost : null; }
  return null;
}
function target() { return E.SYSTEMS.filter(s => !S.col[s.id] && (s.ly < 1000 || S.ship.engine >= 6)).sort((a,b)=>a.ly-b.ly)[0]; }
function affordableSide(cost) {
  const g = gate(); if (!g) return true;
  // don't spend more than 8% of what we hold on a resource the gate needs
  return Object.keys(cost).every(k => !g[k] || S.res[k] >= g[k] || cost[k] <= S.res[k] * 0.08 || cost[k] <= g[k] * 0.02);
}

const audited = {}, REF = {}, pacing = [];
function audit() {
  const rt = G.rates(), ref = v => +v.toPrecision(3);
  for (const u of G.upgradesAvailable()) if (!audited[u.id]) { audited[u.id] = 1; REF[u.id] = ref(Math.max(rt.r.cr, 1e-3)); }
  for (const s of E.STATIONS) if (S.done[s.at] && !audited['st'+s.id]) { audited['st'+s.id] = 1; REF['st:'+s.id] = ref(Math.max(rt.r.cr, 1e-3)); }
}
function act() {
  // gates first
  for (const b of E.BRANCHES) for (let i = 1; i <= 6; i++) G.research(b.id + i);
  G.upgradeEngine();
  for (const m of E.MISSIONS) if (G.launch(m.id, now)) mark('launch ' + m.id);
  while (G.buildArk()) mark('ark ' + S.ark);
  if (G.arkReady() && !S.voy) { const t = target(); if (t && G.depart(t.id, now)) mark('depart ' + t.id); }
  if (S.ship.engine >= 6 && !S.voy && !target()) for (const s of E.SYSTEMS) if (G.depart(s.id, now)) break;
  let rt = G.rates();
  for (const u of G.upgradesAvailable()) if (affordableSide(u.cost)) G.buyUp(u.id);
  for (let k = 0; k < 40; k++) {
    let best = null, bv = 0;
    for (const f of E.FAC) {
      if (!G.zoneOpen(f.z)) continue;
      const q = G.facQuote(f.id, 1); if (!q.ok || !affordableSide(q.cost)) continue;
      // value per cost, weighted by resource scarcity
      let v = f.pow > 0 ? G.gridGain(f.pow * G.facMult(f) * rt.md.power, rt.energy) : 0; for (const r in f.out) v += f.out[r] * G.facMult(f) * rt.md.mult[r] / Math.max(rt.r[r], f.out[r]);
      let c = 0; for (const r in q.cost) c += q.cost[r] / Math.max(S.res[r], 1);
      v /= c; if (v > bv) { bv = v; best = f.id; }
    }
    if (!best) break; G.buyFac(best);
  }
  if (S.done.neo) for (let k = 0; k < 5; k++) { const q = G.droneQuote(); if (!affordableSide(q.cost) || !G.buyDrone()) break; }
  if (S.done.neo) G.autoFill();
  for (const m of E.MODULES) { const q = G.modQuote(m.id); if (q.ok && affordableSide(q.cost)) G.buyMod(m.id); }
  for (const s of E.STATIONS) { const q = G.stQuote(s.id); if (q.ok && affordableSide(q.cost)) G.buildStation(s.id); }
  if (affordableSide(G.recruitCost())) G.recruit(rand);
  for (const c of S.crew) if (G.trainCost(c).sci < S.res.sci * 0.05) G.train(c.id);
  G.buyRepeat();
}

const END = (+process.env.DAYS || 40) * 86400e3;
const use = []; let short = 0, nextSig = 200e3, lastReport = 0;
while (now < END) {
  // active: acts every 2s for first 3h, then every 60s. casual: 3 sessions of 5 min a day after first hour
  let step = now < 3*3600e3 ? 2000 : 60000, online = true;
  if (casual && now > 3600e3 && now % (8*3600e3) > 300e3) { step = 8*3600e3 - (now % (8*3600e3)); online = false; }
  now += step;
  if (!online) { G.offline(now); }
  else {
    G.tick(now);
    if (now < 3600e3) for (let i = 0; i < 4; i++) G.tap(now);
    else G.tap(now);
    if (now > nextSig) { G.claimSignal(['cr','data','rock','storm'][Math.floor(rand()*4)]); nextSig = now + 240e3; }
    audit(); act();
  }
  for (const e of G.events) if (e.type === 'mission' || e.type === 'colony') mark(e.type + ' ' + e.msg);
  G.events.length = 0;
  if (false) {}
  if (Object.keys(S.col).length === E.SYSTEMS.length) { mark('ALL SYSTEMS SETTLED'); break; }
}

{
  const cp = path.join(__dirname, '../src/content.js'); let c = fs.readFileSync(cp, 'utf8');
  if (WRITE) { c = c.replace(/\/\*REF\*\/.*?\/\*ENDREF\*\//s, '/*REF*/const UPREF = ' + JSON.stringify(REF) + ';/*ENDREF*/'); fs.writeFileSync(cp, c); }
  console.log('REF entries', Object.keys(REF).length, WRITE ? '(written)' : '');
}
