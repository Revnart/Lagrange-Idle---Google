/* Pure game rules: no DOM. Time is always passed in (ms). */
const KEYS = Object.keys(RES);
const zeroRes = () => Object.fromEntries(KEYS.map(k => [k, 0]));
const TECH = {};
BRANCHES.forEach(b => b.t.forEach((t, i) => TECH[b.id + (i + 1)] = {id:b.id+(i+1), b:b.id, tier:i, n:t[0], d:t[1], eff:t[2], cost:TIERC[i]}));

const FACUP = [];
FAC.forEach(f => f.up.forEach((n, i) => {
  const cost = {}; for (const k in f.cost) cost[k] = f.cost[k] * [12, 600, 6e4][i];
  FACUP.push({id:f.id+'_'+i, fac:f.id, n, need:[1,25,60][i], cost});
}));
const TAPUP = [
  ['t1','Better launch cadence',{cr:100},2],['t2','Second launch pad',{cr:2e3},3],['t3','Booster recovery ships',{cr:5e4},3],
  ['t4','Orbital tugs',{cr:2e6},4],['t5','Space elevator',{cr:5e8,metal:1e6},5]
].map(a => ({id:a[0], n:a[1], cost:a[2], mult:a[3]}));

function newState(now) {
  return {v:1, res:{...zeroRes(), cr:20}, run:zeroRes(), life:zeroRes(), fac:{}, up:{}, tech:{}, repeat:0,
    drones:0, rocks:{}, ship:{engine:0}, st:{}, crew:[], recruits:0, done:{}, mis:null, ark:0, voy:null, col:{},
    lp:0, lpFree:0, perks:{}, eras:0, ach:{}, taps:0, signals:0, seen:{}, pay:0, last:now, start:now, boost:0, autoAssign:true};
}

function createGame(S) {
  const G = {S, events:[]};
  const emit = (type, msg) => G.events.push({type, msg});
  const has = (id) => !!S.tech[id];

  /* ---------- modifiers ---------- */
  G.mods = () => {
    const groups = {tech:{}, ship:{}, station:{}, crew:{}, colony:{}, meta:{}};
    const add = (g, eff, x = 1) => { for (const k in eff) groups[g][k] = (groups[g][k] || 0) + eff[k] * x; };
    for (const id in S.tech) add('tech', TECH[id].eff);
    add('tech', {all:0.15}, S.repeat);
    for (const m of MODULES) add('ship', m.eff, S.ship[m.id] || 0);
    for (const s of STATIONS) add('station', s.eff, S.st[s.id] || 0);
    const crewx = 1 + (groups.tech.crewx || 0);
    for (const c of S.crew) {
      const r = ROLES.find(r => r.id === c.role);
      add('crew', {[r.k]: RARITY[c.r].p * r.m * (1 + 0.25 * (c.lv - 1)) * crewx});
    }
    const colx = 1 + (groups.tech.colx || 0);
    for (const id in S.col) {
      const sys = SYSTEMS.find(s => s.id === id);
      add('colony', {all: 0.08 * sys.planets.length * S.col[id] * colx});
    }
    add('meta', {all: 0.01}, Object.keys(S.ach).length);
    add('colony', {all: 0.04}, Object.keys(S.done).length);
    add('meta', {all: 0.04}, S.lp);
    add('meta', {cheap: 0.05}, S.perks.cheap || 0);
    add('meta', {speed: 0.10}, S.perks.fast || 0);

    const sum = k => Object.values(groups).reduce((a, g) => a + (g[k] || 0), 0);
    const prod = k => Object.values(groups).reduce((a, g) => a * (1 + (g[k] || 0)), 1);
    const all = prod('all') * (S.boost > S.last ? 2 : 1);
    const mult = {}; for (const k of KEYS) mult[k] = prod(k) * all;
    return {mult, all,
      mine: prod('mine'), power: prod('power'),
      speed: 1 + sum('speed'), voyage: 1 + sum('voyage'),
      cheap: Math.max(0.4, 1 - sum('cheap')), slots: 3 + sum('slots'),
      tap: 1 + sum('tap'), capH: 8 + sum('cap') + 4 * (S.perks.night || 0),
      offline: Math.min(1, 0.5 + sum('off'))};
  };

  /* ---------- production ---------- */
  G.facMult = f => {
    const n = S.fac[f.id] || 0;
    let m = 1;
    for (const x of MILES) if (n >= x) m *= 2;
    for (let i = 0; i < 3; i++) if (S.up[f.id + '_' + i]) m *= 2;
    return m;
  };
  /* Power plants feed a grid. More energy always means more output, with diminishing returns. */
  G.gridBonus = energy => 0.2 * Math.log2(1 + energy / 10);
  G.energy = (md = G.mods()) => FAC.reduce((a, f) => a + (f.pow > 0 ? f.pow * (S.fac[f.id] || 0) * G.facMult(f) : 0), 0) * md.power;
  /* Relative gain in all production from adding this much energy */
  G.gridGain = (add, energy = G.energy()) => (1 + G.gridBonus(energy + add)) / (1 + G.gridBonus(energy)) - 1;
  G.rates = () => {
    const md = G.mods();
    const energy = G.energy(md), grid = 1 + G.gridBonus(energy);
    const r = zeroRes(), per = {};
    for (const f of FAC) {
      const n = S.fac[f.id] || 0;
      per[f.id] = {};
      for (const k in f.out) { const one = f.out[k] * G.facMult(f) * md.mult[k] * grid; per[f.id][k] = one; r[k] += one * n; }
    }
    for (const a of ROCKS) {
      const n = S.rocks[a.id] || 0; if (!n) continue;
      for (const k in a.y) r[k] += a.y[k] * n * md.mult[k] * md.mine * G.droneMult() * grid;
    }
    return {r, per, energy, grid, md};
  };
  G.droneMult = () => { let m = 1; for (const x of MILES) if (S.drones >= x) m *= 2; return m; };
  const gain = (k, v) => { S.res[k] += v; S.run[k] += v; S.life[k] += v; };
  G.tapValue = (rt = G.rates()) => {
    let m = rt.md.tap * rt.md.mult.cr;
    for (const u of TAPUP) if (S.up[u.id]) m *= u.mult;
    return m + rt.r.cr * 0.25;
  };
  G.payloadSeconds = () => 30 + 10 * TAPUP.filter(u => S.up[u.id]).length + 10 * (G.mods().tap - 1);
  G.charge = now => Math.min(1, (now - S.pay) / 60e3);
  G.payload = (rt = G.rates()) => {
    const sec = G.payloadSeconds(), got = {};
    for (const k of KEYS) if (rt.r[k] > 0) got[k] = rt.r[k] * sec;
    got.cr = Math.max(got.cr || 0, G.tapValue(rt) * 10);
    return got;
  };
  G.tap = (now = S.last) => {
    const rt = G.rates(); S.taps++;
    if (G.charge(now) >= 1) { const got = G.payload(rt); for (const k in got) gain(k, got[k]); S.pay = now; return {heavy: true, got}; }
    const v = G.tapValue(rt); gain('cr', v); return {heavy: false, got: {cr: v}};
  };

  /* ---------- costs ---------- */
  G.can = cost => Object.keys(cost).every(k => S.res[k] >= cost[k] * (1 - 1e-9));
  const pay = cost => { for (const k in cost) S.res[k] = Math.max(0, S.res[k] - cost[k]); };
  const scaled = (cost, m) => Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, v * m]));
  const geo = (cost, g, owned, n, disc = 1) => scaled(cost, disc * Math.pow(g, owned) * (Math.pow(g, n) - 1) / (g - 1));
  const maxBuy = (cost, g, owned, disc) => {
    let n = Infinity;
    for (const k in cost) {
      const first = cost[k] * disc * Math.pow(g, owned);
      n = Math.min(n, Math.floor(Math.log(S.res[k] * (g - 1) / first + 1) / Math.log(g)));
    }
    return Math.max(0, n);
  };

  G.zoneOpen = z => { const Z = ZONES.find(x => x.id === z); return !Z.req || !!S.done[Z.req]; };
  G.facQuote = (id, mode) => {
    const f = FAC.find(f => f.id === id), own = S.fac[id] || 0, disc = G.mods().cheap;
    const n = mode === 'max' ? Math.max(1, maxBuy(f.cost, f.g, own, disc)) : mode;
    const cost = geo(f.cost, f.g, own, n, disc);
    return {n, cost, ok: G.can(cost)};
  };
  G.buyFac = (id, mode = 1) => {
    const f = FAC.find(f => f.id === id); if (!G.zoneOpen(f.z)) return false;
    const q = G.facQuote(id, mode); if (!q.ok) return false;
    const before = G.facMult(f);
    pay(q.cost); S.fac[id] = (S.fac[id] || 0) + q.n;
    if (G.facMult(f) > before) emit('good', `${f.n} milestone: output doubled`);
    return true;
  };
  G.upgradesAvailable = () => [
    ...TAPUP.filter((u, i) => !S.up[u.id] && (i === 0 || S.up[TAPUP[i-1].id])),
    ...FACUP.filter(u => !S.up[u.id] && (S.fac[u.fac] || 0) >= u.need)
  ];
  G.buyUp = id => {
    const u = G.upgradesAvailable().find(u => u.id === id);
    if (!u || !G.can(u.cost)) return false;
    pay(u.cost); S.up[id] = 1; return true;
  };

  /* ---------- tech ---------- */
  G.techState = id => {
    const t = TECH[id];
    if (S.tech[id]) return 'done';
    if (t.tier > 0 && !has(t.b + t.tier)) return 'locked';
    return S.res.sci >= t.cost ? 'ok' : 'poor';
  };
  G.research = id => { if (G.techState(id) !== 'ok') return false; pay({sci:TECH[id].cost}); S.tech[id] = 1; emit('good', `Researched ${TECH[id].n}`); return true; };
  G.repeatCost = () => ({sci: 3e8 * Math.pow(2.5, S.repeat)});
  G.buyRepeat = () => { const c = G.repeatCost(); if (!G.can(c)) return false; pay(c); S.repeat++; return true; };

  /* ---------- drones ---------- */
  G.droneQuote = (mode = 1) => {
    const disc = G.mods().cheap;
    // "max" stops at the number of free mining sites
    const free = ROCKS.filter(a => S.done[a.at]).reduce((t, a) => t + G.slots(a), 0) - S.drones;
    const n = mode === 'max' ? Math.max(1, Math.min(free, maxBuy(DRONE.cost, DRONE.g, S.drones, disc))) : mode;
    const cost = geo(DRONE.cost, DRONE.g, S.drones, n, disc); return {n, cost, ok: G.can(cost)};
  };
  G.idle = () => S.drones - Object.values(S.rocks).reduce((a, b) => a + b, 0);
  G.buyDrone = (mode = 1) => {
    if (!S.done.neo) return false;
    const q = G.droneQuote(mode); if (!q.ok) return false;
    pay(q.cost); S.drones += q.n; if (S.autoAssign) G.autoFill(); return true;
  };
  G.slots = a => Math.round(a.slots * (1 + (S.st.ceres || 0) * 0.15));
  G.assign = (id, d) => {
    const a = ROCKS.find(a => a.id === id), cur = S.rocks[id] || 0;
    if (!S.done[a.at]) return false;
    if (d > 0 && (G.idle() <= 0 || cur >= G.slots(a))) return false;
    if (d < 0 && cur <= 0) return false;
    S.rocks[id] = cur + d; S.autoAssign = false; return true;
  };
  /* Put drones on the richest rocks first */
  G.autoFill = () => {
    S.rocks = {};
    let left = S.drones;
    for (const a of ROCKS.filter(a => S.done[a.at]).reverse()) {
      const n = Math.min(left, G.slots(a)); S.rocks[a.id] = n; left -= n;
    }
    S.autoAssign = true;
  };

  /* ---------- ship, stations ---------- */
  G.engineNext = () => ENGINES[S.ship.engine + 1];
  G.upgradeEngine = () => {
    const e = G.engineNext(); if (!e || !has(e.tech) || !G.can(e.cost)) return false;
    pay(e.cost); S.ship.engine++; emit('big', `New engine: ${e.n}`); return true;
  };
  G.modQuote = id => {
    const m = MODULES.find(m => m.id === id), lv = S.ship[id] || 0;
    const cost = scaled(m.cost, Math.pow(m.g, lv));
    if (lv >= 4) cost.metal = cost.cr / 400;
    return {cost, max: m.max && lv >= m.max, ok: G.can(cost) && !(m.max && lv >= m.max)};
  };
  G.buyMod = id => { const q = G.modQuote(id); if (!q.ok) return false; pay(q.cost); S.ship[id] = (S.ship[id] || 0) + 1; return true; };
  G.stQuote = id => {
    const s = STATIONS.find(s => s.id === id), lv = S.st[id] || 0;
    const cost = scaled(s.base, Math.pow(s.g, lv));
    return {cost, lv, max: lv >= s.mods.length, ok: !!S.done[s.at] && lv < s.mods.length && G.can(cost)};
  };
  G.buildStation = id => {
    const q = G.stQuote(id); if (!q.ok) return false;
    const s = STATIONS.find(s => s.id === id);
    pay(q.cost); S.st[id] = q.lv + 1; emit('good', `${s.mods[q.lv]} docked`); return true;
  };

  /* ---------- crew ---------- */
  G.recruitCost = () => ({cr: 3e3 * Math.pow(2.1, S.recruits)});
  G.recruit = (rand = Math.random) => {
    const md = G.mods(), c = G.recruitCost();
    if (!S.done.leo || S.crew.length >= md.slots || !G.can(c)) return false;
    pay(c); S.recruits++;
    let roll = rand() * 100, r = 0;
    while (r < 3 && roll >= RARITY[r].w) { roll -= RARITY[r].w; r++; }
    const pick = a => a[Math.floor(rand() * a.length)];
    const m = {id: S.recruits + '-' + Math.floor(rand() * 1e6), name: pick(FIRST) + ' ' + pick(LAST), role: pick(ROLES).id, r, lv: 1};
    S.crew.push(m); emit('good', `${RARITY[r].n} ${m.name} joined`); return m;
  };
  G.trainCost = m => ({sci: 80 * Math.pow(3.2, m.lv - 1) * (m.r + 1)});
  G.train = id => { const m = S.crew.find(m => m.id === id); if (!m || m.lv >= 10 || !G.can(G.trainCost(m))) return false; pay(G.trainCost(m)); m.lv++; return true; };
  G.dismiss = id => { S.crew = S.crew.filter(m => m.id !== id); };

  /* ---------- missions ---------- */
  G.missionState = m => {
    if (S.done[m.id]) return 'done';
    if (S.mis && S.mis.id === m.id) return 'flying';
    if (m.after && !S.done[m.after]) return 'locked';
    if (S.ship.engine < m.eng) return 'engine';
    if (S.mis) return 'busy';
    return G.can(m.cost) ? 'ok' : 'poor';
  };
  G.missionTime = m => m.t / G.mods().speed;
  G.rewardMinutes = m => 3 + MISSIONS.indexOf(m);
  G.missionReward = (m, rt = G.rates()) => {
    const sec = G.rewardMinutes(m) * 60, got = {};
    for (const k of KEYS) if (rt.r[k] > 0) got[k] = rt.r[k] * sec;
    got.sci = Math.max(got.sci || 0, m.sci);
    return got;
  };
  G.launch = (id, now) => {
    const m = MISSIONS.find(m => m.id === id);
    if (G.missionState(m) !== 'ok') return false;
    const dur = G.missionTime(m);
    pay(m.cost); S.mis = {id, start: now, end: now + dur * 1000}; return true;
  };

  /* ---------- interstellar ---------- */
  G.arkReady = () => S.ark >= ARK.length;
  G.buildArk = () => {
    const a = ARK[S.ark];
    if (!a || !S.done.helio || (a.tech && !has(a.tech)) || !G.can(a.cost)) return false;
    pay(a.cost); S.ark++; emit('big', G.arkReady() ? 'The Ark is complete. The stars are open.' : `${a.n} complete`); return true;
  };
  G.voyageInfo = sys => {
    const md = G.mods(), c = ENGINES[S.ship.engine].speed || 0;
    const years = c ? sys.ly / c : Infinity;
    const sec = years * 8 / md.voyage;
    const lv = S.col[sys.id] || 0;
    const k = (1 + Math.min(sys.ly, 60) / 12) * Math.pow(6, lv);
    const cost = {cr: 1e12 * k, metal: 6e8 * k, ice: 3e8 * k, he3: 4e3 * k};
    if (lv >= 2) cost.am = 30 * k;
    return {sec, years, cost, lv};
  };
  G.depart = (id, now) => {
    const sys = SYSTEMS.find(s => s.id === id), v = G.voyageInfo(sys);
    if (!G.arkReady() || S.voy || S.ship.engine < 5 || v.lv >= 5 || (sys.ly > 1000 && S.ship.engine < 6) || !G.can(v.cost)) return false;
    pay(v.cost); S.voy = {id, start: now, end: now + v.sec * 1000}; return true;
  };

  /* ---------- prestige ---------- */
  G.lpGain = () => Math.floor(Math.pow(S.run.cr / 1e10, 0.3));
  G.canEra = () => !!S.done.jupiter && G.lpGain() >= 1;
  G.newEra = now => {
    if (!G.canEra()) return false;
    const g = G.lpGain(), old = {...S};
    const fresh = newState(now);
    for (const k of ['life','col','perks','ach','taps','signals','start','seen']) fresh[k] = old[k];
    fresh.lp = old.lp + g; fresh.lpFree = old.lpFree + g; fresh.eras = old.eras + 1; fresh.voy = null;
    if (old.perks.vet) { fresh.crew = old.crew; fresh.recruits = old.recruits; }
    if (old.perks.mind) {
      for (const t of ['p1','p2','p3']) if (old.tech[t]) fresh.tech[t] = 1;
      fresh.ship.engine = Math.min(3, old.ship.engine);
    }
    fresh.res.cr = 20 + 1e5 * (old.perks.seed || 0);
    for (const k of Object.keys(S)) delete S[k];
    Object.assign(S, fresh);
    emit('big', `A new era begins. +${g} Legacy`); return true;
  };
  G.perkCost = p => Math.round(p.c * Math.pow(p.g, S.perks[p.id] || 0));
  G.buyPerk = id => {
    const p = PERKS.find(p => p.id === id), lv = S.perks[id] || 0;
    if (lv >= p.max || S.lpFree < G.perkCost(p)) return false;
    S.lpFree -= G.perkCost(p); S.perks[id] = lv + 1; return true;
  };

  /* ---------- signals (random events) ---------- */
  G.claimSignal = (kind) => {
    const rt = G.rates(); S.signals++;
    if (kind === 'storm') { S.boost = S.last + 90e3; return 'Solar maximum: all production ×2 for 90 s'; }
    if (kind === 'rock') { const m = Math.max(50, rt.r.metal * 300), i = Math.max(20, rt.r.ice * 300);
      if (!S.done.moon) { const c = Math.max(100, rt.r.cr * 240); gain('cr', c); return `Meteorite auctioned: +${fmt(c)} credits`; }
      gain('metal', m); gain('ice', i); return `Comet captured: +${fmt(m)} metals, +${fmt(i)} ice`; }
    if (kind === 'data') { const v = Math.max(25, rt.r.sci * 300); gain('sci', v); return `Gamma-ray burst observed: +${fmt(v)} science`; }
    const c = Math.max(150, rt.r.cr * 300); gain('cr', c); return `Sponsor deal signed: +${fmt(c)} credits`;
  };

  /* ---------- objectives & achievements ---------- */
  G.objective = () => {
    const o = OBJECTIVES.find(o => !o.test(S));
    return o ? o.text : 'Settle every star system at level 5';
  };
  G.checkAch = () => {
    for (const a of ACH) if (!S.ach[a.id] && a.test(S)) { S.ach[a.id] = 1; emit('ach', `Achievement: ${a.n}`); }
  };

  /* ---------- time ---------- */
  G.resolve = now => {
    if (S.mis && now >= S.mis.end) {
      const m = MISSIONS.find(m => m.id === S.mis.id);
      const reward = G.missionReward(m);
      S.mis = null; S.done[m.id] = 1; for (const k in reward) gain(k, reward[k]);
      if ((m.id === 'neo' || m.id === 'belt') && S.autoAssign) G.autoFill();
      G.events.push({type:'mission', msg:m.id, reward});
    }
    if (S.voy && now >= S.voy.end) {
      const sys = SYSTEMS.find(s => s.id === S.voy.id);
      S.col[sys.id] = (S.col[sys.id] || 0) + 1; S.voy = null;
      emit('colony', sys.id);
    }
  };
  G.tick = (now, scale = 1) => {
    let dt = Math.max(0, (now - S.last) / 1000);
    const rt = G.rates();
    for (const k of KEYS) if (rt.r[k]) gain(k, rt.r[k] * dt * scale);
    if (S.perks.auto) gain('cr', G.tapValue(rt) * S.perks.auto * dt * scale);
    S.last = now;
    G.resolve(now); G.checkAch();
    return rt;
  };
  G.offline = now => {
    const away = (now - S.last) / 1000;
    if (away < 60) { G.tick(now); return null; }
    const md = G.mods(), counted = Math.min(away, md.capH * 3600);
    const before = {...S.res};
    S.boost = 0;
    S.last = now - counted * 1000;
    G.tick(now, md.offline);
    const got = {}; for (const k of KEYS) if (S.res[k] - before[k] > 0.5) got[k] = S.res[k] - before[k];
    return {away, counted, eff: md.offline, got};
  };
  return G;
}

const OBJECTIVES = [
  {text:'Tap LAUNCH and build 5 Ground Stations', test:s => (s.fac.radio||0) >= 5 || s.done.karman},
  {text:'Map tab: fly to the Kármán line', test:s => s.done.karman},
  {text:'Build a Research Lab and a Solar Farm', test:s => (s.fac.lab||0) >= 1 || s.done.moon},
  {text:'Reach Low Earth Orbit', test:s => s.done.leo},
  {text:'Map › Bases: build your first module', test:s => (s.st.iss||0) >= 1 || s.done.mars},
  {text:'Recruit a crew member', test:s => s.recruits >= 1 || s.done.mars},
  {text:'Land on the Moon', test:s => s.done.moon},
  {text:'Lab: research RL10 cryogenics, then fit the engine', test:s => s.ship.engine >= 1},
  {text:'Reach the near-Earth asteroids', test:s => s.done.neo},
  {text:'Base › Mining: build 5 drones', test:s => s.drones >= 5 || s.done.mars},
  {text:'Set foot on Mars', test:s => s.done.mars},
  {text:'Fit an ion drive and reach the asteroid belt', test:s => s.done.belt},
  {text:'Start solar industry at Mercury', test:s => s.done.mercury},
  {text:'Go nuclear: reach Jupiter', test:s => s.done.jupiter},
  {text:'Reach Saturn and start skimming helium-3', test:s => s.done.saturn},
  {text:'Cross the Solar System to the heliopause', test:s => s.done.helio},
  {text:'Build the fusion drive and the Ark', test:s => s.ark >= ARK.length || Object.keys(s.col).length},
  {text:'Settle your first star system', test:s => Object.keys(s.col).length},
  {text:'Settle five star systems', test:s => Object.keys(s.col).length >= 5},
  {text:'Reach Kepler-452 with an antimatter drive', test:s => s.col.kepler452},
  {text:'Settle every known system', test:s => Object.keys(s.col).length >= SYSTEMS.length}
];

const ACH = [];
(() => {
  const a = (id, n, d, test) => ACH.push({id, n, d, test});
  a('tap1','First ignition','Press Launch once',s=>s.taps>=1); a('tap100','Launch director','Press Launch 100 times',s=>s.taps>=100); a('tap2000','Iron thumb','Press Launch 2,000 times',s=>s.taps>=2000);
  [['cr1',1e4,'Seed round','10K'],['cr2',1e7,'Space agency','10M'],['cr3',1e10,'Orbital economy','10B'],['cr4',1e13,'Interplanetary GDP','10T']].forEach(x=>a(x[0],x[2],`Earn ${x[3]} credits in total`,s=>s.life.cr>=x[1]));
  MISSIONS.forEach(m => a('m_'+m.id, 'Reached: '+m.n, 'Complete this mission (Map › Missions)', s => s.done[m.id]));
  [['f1',50,'Builder'],['f2',250,'Industrialist'],['f3',750,'Megastructure']].forEach(x=>a(x[0],x[2],`Own ${x[1]} facilities at once`,s=>Object.values(s.fac).reduce((p,q)=>p+q,0)>=x[1]));
  a('d1','Prospector','Own 10 mining drones',s=>s.drones>=10); a('d2','Swarm master','Own 100 mining drones',s=>s.drones>=100);
  a('c1','Full complement','Have 6 crew members',s=>s.crew.length>=6); a('c2','Living legend','Recruit a Legend (2% chance)',s=>s.crew.some(c=>c.r===3));
  a('s1','Base complete','Build every module of any one base',s=>STATIONS.some(t=>(s.st[t.id]||0)>=t.mods.length));
  a('g1','Signal hunter','Catch 10 incoming signals',s=>s.signals>=10); a('v1','Star settler','Settle your first star system',s=>Object.keys(s.col).length>=1);
  a('v2','Seven sisters','Settle TRAPPIST-1, with its seven planets',s=>s.col.trappist); a('v3','Local Bubble','Settle 10 star systems',s=>Object.keys(s.col).length>=10);
  a('e1','Second age','Start a new era once (HQ › Legacy)',s=>s.eras>=1); a('e2','Fifth age','Start a new era 5 times',s=>s.eras>=5);
})();

function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10) return (Math.floor(n * 10) / 10).toString();
  if (n < 1000) return Math.floor(n).toString();
  const u = ['K','M','B','T','Qa','Qi','Sx','Sp','Oc'];
  let i = -1; while (n >= 999.5 && i < u.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0)) + u[i];
}
function fmtT(s) {
  s = Math.max(0, Math.ceil(s));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s/60) + 'm ' + (s%60) + 's';
  if (s < 86400) return Math.floor(s/3600) + 'h ' + Math.floor(s%3600/60) + 'm';
  return Math.floor(s/86400) + 'd ' + Math.floor(s%86400/3600) + 'h';
}
