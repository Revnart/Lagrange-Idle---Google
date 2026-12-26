/* Pure game rules: no DOM. Time is always passed in (ms). */
const KEYS = Object.keys(RES);
const zeroRes = () => Object.fromEntries(KEYS.map(k => [k, 0]));
const TECH = {};
BRANCHES.forEach(b => b.t.forEach((t, i) => TECH[b.id + (i + 1)] = {id:b.id+(i+1), b:b.id, tier:i, n:t[0], d:t[1], eff:t[2], req:t[3] || null, cost:TIERC[i]}));
const SKILL = {};
SKILL_BRANCHES.forEach(b => b.nodes.forEach((s, i) => SKILL[s.id] = {
  ...s, b:b.id, i, tier: i === 0 ? 1 : i <= 3 ? 2 : i <= 6 ? 3 : 4,
  lane: s.l >= 0 ? b.lanes[s.l] : 'Foundation'
}));
const SKILL_MAX_RANKS = Object.values(SKILL).reduce((a, s) => a + s.max, 0);
const RECRUIT_BASE_G = 1.9;
const DOC_SWAP_LP = 5;

const FACUP_M = [60, 2400, 6e4, 500, 2.5e6], FACUP_N = [1, 25, 60, 10, 100], FACUP_Z = [4, 2.5, 1.8, 1.3];
const FACUP = [];
FAC.forEach(f => {
  const zm = FACUP_Z[ZONES.findIndex(z => z.id === f.z)] || 1;
  f.up.forEach((n, i) => {
    const mul = i === 4 ? Math.max(FACUP_M[i] * zm, Math.pow(f.g, 96)) : FACUP_M[i] * zm;
    let cost = {}; for (const k in f.cost) cost[k] = Math.round(f.cost[k] * mul);
    cost = priceUp(f.id + '_' + i, cost, UPT.fac[i]);
    FACUP.push({id:f.id+'_'+i, fac:f.id, n, need:FACUP_N[i], cost});
  });
});
const TAPUP = [
  ['t1','Better launch cadence',{cr:100},2],['t2','Second launch pad',{cr:2e3},3],['t3','Booster recovery ships',{cr:5e4},3],
  ['t4','Orbital tugs',{cr:2e6},4],['t5','Space elevator',{cr:5e8,metal:1e6},5],
  ['t6','Orbital skyhook',{cr:5e10,metal:8e7,ice:4e7},5,'belt'],['t7','Launch loop',{cr:1.5e12,metal:2e9},6,'mercury'],
  ['t8','Jovian slingshot net',{cr:6e13,metal:8e10,ice:4e10},6,'jupiter'],['t9','Orbital ring',{cr:8e14,metal:1e12,he3:8e6},8,'saturn'],
  ['t10','Outer-system mass driver',{cr:3e16,metal:4e13,he3:4e8},10,'neptune']
].map(a => ({id:a[0], n:a[1], cost:priceUp(a[0], a[2], UPT.tap), mult:a[3], req:a[4] || null}));
const DSLOT_UPS = BASEUP.filter(u => u.eff.dslot);
const TOTAL_UPGRADES = FACUP.length + TAPUP.length + BASEUP.length;
function baseUpReqMet(u, s) {
  const r = u.req; if (!r) return true;
  if (r.done && !(s.done && s.done[r.done])) return false;
  if (r.fac && ((s.fac && s.fac[r.fac[0]]) || 0) < r.fac[1]) return false;
  if (r.drones && (s.drones || 0) < r.drones) return false;
  if (r.st && Object.values(s.st || {}).reduce((a, b) => a + b, 0) < r.st) return false;
  if (r.up && !(s.up && s.up[r.up])) return false;
  return true;
}

function newState(now) {
  return {v:1, res:{...zeroRes(), cr:20}, run:zeroRes(), life:zeroRes(), fac:{}, up:{}, tech:{}, repeat:0,
    drones:0, rocks:{}, ship:{engine:0}, st:{}, crew:[], recruits:0, done:{}, mis:null, ark:0, arkd:[], voy:null, col:{}, colq:{}, colSpec:{}, links:{}, gov:{}, tank:0,
    skills:{}, skillP:{}, skillU:{}, training:null, skillQ:[], doctrine:{}, docSwap:{},
    lp:0, lpFree:0, perks:{}, eras:0, ach:{}, taps:0, payloads:0, signals:0, offCount:0, offSec:0, offCounted:0, eraStart:0, seen:{}, pay:0, last:now, start:now, boost:0, autoAssign:true, autoPrio:'rich', ct:null};
}
const AUTO_PRIOS = ['rich', 'even', 'metal', 'ice', 'sci', 'cr', 'he3'];

function createGame(S) {
  const G = {S, events:[], free:false};
  const emit = (type, msg) => G.events.push({type, msg});
  const has = (id) => !!S.tech[id];

  G.crewEff = (c, crewx = 1) => {
    const r = ROLES.find(r => r.id === c.role);
    return {[r.k]: RARITY[c.r].p * r.m * (1 + 0.25 * (c.lv - 1)) * crewx};
  };
  /* Governor in office at a colony, or null while there is none or the new one is still on the way */
  G.governor = id => { const g = (S.gov || {})[id]; return g && S.last >= g.at ? g : null; };

  /* ---------- modifiers ---------- */
  G.mods = () => {
    const groups = {up:{}, tech:{}, skill:{}, ship:{}, station:{}, crew:{}, colony:{}, meta:{}};
    const add = (g, eff, x = 1) => { for (const k in eff) groups[g][k] = (groups[g][k] || 0) + eff[k] * x; };
    for (const u of BASEUP) if (S.up[u.id]) add('up', u.eff);
    for (const id in S.tech) add('tech', TECH[id].eff);
    add('tech', {all:0.15}, S.repeat);
    for (const id in S.skills) {
      const sk = SKILL[id];
      if (!sk || S.skills[id] <= 0) continue;
      if (sk.doc && (!S.doctrine || S.doctrine[sk.b] !== id)) continue;
      add('skill', sk.eff, S.skills[id]);
    }
    const stx = 1 + (groups.skill.stx || 0);
    for (const m of MODULES) add('ship', m.eff, S.ship[m.id] || 0);
    for (const s of STATIONS) add('station', s.eff, (S.st[s.id] || 0) * stx);
    const crewx = 1 + (groups.up.crewx || 0) + (groups.tech.crewx || 0) + (groups.skill.crewx || 0);
    for (const c of S.crew) add('crew', G.crewEff(c, crewx));
    const colx = 1 + (groups.tech.colx || 0) + (groups.skill.colx || 0);
    for (const id in S.gov || {}) {
      const g = G.governor(id);
      if (g) add('colony', G.crewEff(g, crewx));
    }
    for (const id in S.col) {
      const sys = SYSTEMS.find(s => s.id === id);
      const [cq, sp] = (S.colq && S.colq[id]) || [0, 0];
      add('colony', {all: 0.08 * sys.planets.length * S.col[id] * colx * (1 + cq)});
      const spec = SPECS.find(x => x.id === (S.colSpec && S.colSpec[id]));
      if (spec) add('colony', spec.eff(sys), S.col[id] * colx * (1 + sp));
    }
    for (const l of G.links()) if (l.open) {
      add('colony', {all: 0.03 * colx});
      if (l.mixed) add('colony', {all: 0.03 * colx});
      /* a Commander governor at either end makes the link half as strong again */
      if ([l.a, l.b].some(n => (G.governor(n.id) || {}).role === 'cmd')) add('colony', {all: (l.mixed ? 0.03 : 0.015) * colx});
    }
    add('meta', {all: 0.01}, Object.keys(S.ach).length);
    add('colony', {all: 0.04}, Object.keys(S.done).length);
    add('meta', {all: 0.04}, S.lp);
    add('meta', {cheap: 0.05}, S.perks.cheap || 0);
    add('meta', {speed: 0.10}, S.perks.fast || 0);
    for (const p of PERKS) if (p.eff && S.perks[p.id]) add('meta', p.eff, S.perks[p.id]);

    const sum = k => Object.values(groups).reduce((a, g) => a + (g[k] || 0), 0);
    const prod = k => Object.values(groups).reduce((a, g) => a * (1 + (g[k] || 0)), 1);
    const all = prod('all') * (S.boost > S.last ? 2 : 1);
    const mult = {}; for (const k of KEYS) mult[k] = prod(k) * all;
    return {mult, all, groups, crewx, stx,
      mine: prod('mine'), power: prod('power'),
      speed: 1 + sum('speed'), voyage: 1 + sum('voyage'),
      cheap: Math.max(0.4, 1 - sum('cheap')), slots: 3 + sum('slots'),
      tap: 1 + sum('tap'), capH: 8 + sum('cap') + 4 * (S.perks.night || 0),
      offline: Math.min(1, 0.5 + sum('off')),
      recg: Math.max(1.25, RECRUIT_BASE_G - sum('recg')),
      trainc: Math.max(0.3, 1 - sum('trainc')),
      skillspd: 1 + sum('skillspd'),
      lpx: 1 + sum('lpx'),
      paycd: Math.max(0.35, 1 - sum('paycd')),
      rew: 1 + sum('rew'),
      sig: 1 + sum('sig'),
      modc: Math.max(0.5, 1 - sum('modc')),
      rare: 1 + sum('rare'),
      autox: sum('autox')};
  };

  /* ---------- production ---------- */
  G.facMult = f => {
    const n = S.fac[f.id] || 0;
    let m = 1;
    for (const x of MILES) if (n >= x) m *= 2;
    for (let i = 0; i < f.up.length; i++) if (S.up[f.id + '_' + i]) m *= 2;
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
  G.payloadCd = () => 60 * G.mods().paycd;
  G.charge = now => Math.min(1, (now - S.pay) / (G.payloadCd() * 1000));
  G.payload = (rt = G.rates()) => {
    const sec = G.payloadSeconds(), got = {};
    for (const k of KEYS) if (rt.r[k] > 0) got[k] = rt.r[k] * sec;
    got.cr = Math.max(got.cr || 0, G.tapValue(rt) * 10);
    return got;
  };
  G.tap = (now = S.last) => {
    const rt = G.rates(); S.taps++;
    if (G.charge(now) >= 1) { const got = G.payload(rt); for (const k in got) gain(k, got[k]); S.pay = now; S.payloads = (S.payloads || 0) + 1; return {heavy: true, got}; }
    const v = G.tapValue(rt); gain('cr', v); return {heavy: false, got: {cr: v}};
  };

  /* ---------- costs ---------- */
  G.can = cost => G.free || Object.keys(cost).every(k => S.res[k] >= cost[k] * (1 - 1e-9));
  const pay = cost => { if (G.free) return; for (const k in cost) S.res[k] = Math.max(0, S.res[k] - cost[k]); };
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
    const n = mode === 'max' ? Math.max(G.free ? 25 : 1, maxBuy(f.cost, f.g, own, disc)) : mode;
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
    ...TAPUP.filter((u, i) => !S.up[u.id] && (!u.req || S.done[u.req]) && (i === 0 || S.up[TAPUP[i-1].id])),
    ...FACUP.filter(u => !S.up[u.id] && (S.fac[u.fac] || 0) >= u.need),
    ...BASEUP.filter(u => !S.up[u.id] && baseUpReqMet(u, S))
  ];
  G.buyUp = id => {
    const u = G.upgradesAvailable().find(u => u.id === id);
    if (!u || !G.can(u.cost)) return false;
    pay(u.cost); S.up[id] = 1;
    if (u.eff && u.eff.dslot && S.autoAssign) G.autoFill();
    return true;
  };

  /* ---------- tech ---------- */
  G.techReqMet = t => !t.req || (t.req === 'ark' ? G.arkReady() : t.req === 'col' ? Object.keys(S.col).length > 0 : !!S.done[t.req]);
  G.techReqText = t => !t.req ? '' : t.req === 'ark' ? 'Complete The Ark (Ship › Interstellar)'
    : t.req === 'col' ? 'Settle your first star system (Map › Stars)'
    : 'Reach ' + MISSIONS.find(m => m.id === t.req).n;
  G.techState = id => {
    const t = TECH[id];
    if (S.tech[id]) return 'done';
    if (!G.techReqMet(t)) return 'gated';
    if (t.tier > 0 && !has(t.b + t.tier)) return 'locked';
    return (G.free || S.res.sci >= t.cost) ? 'ok' : 'poor';
  };
  G.research = id => { if (G.techState(id) !== 'ok') return false; pay({sci:TECH[id].cost}); S.tech[id] = 1; emit('good', `Researched ${TECH[id].n}`); return true; };
  G.repeatCost = () => ({sci: 1e15 * Math.pow(2.5, S.repeat)});
  G.buyRepeat = () => { const c = G.repeatCost(); if (!G.can(c)) return false; pay(c); S.repeat++; return true; };

  /* ---------- skills ---------- */
  G.skillLv = id => (S.skills && S.skills[id]) || 0;
  G.skillReqMet = s => s.req.every(([id, lv]) => G.skillLv(id) >= lv);
  G.skillUnlocked = s => !s.lp || !!(S.skillU && S.skillU[s.id]) || G.skillLv(s.id) > 0;
  G.skillTime = (id, lv = G.skillLv(id)) => {
    const s = SKILL[id];
    return s.t * Math.pow(s.g, lv) / G.mods().skillspd;
  };
  G.skillState = id => {
    const s = SKILL[id]; if (!s) return 'locked';
    if (G.skillLv(id) >= s.max) return 'done';
    if (S.training && S.training.id === id) return 'active';
    if (!G.skillReqMet(s)) return 'locked';
    if (!G.skillUnlocked(s)) return 'lp';
    return 'ok';
  };
  G.skillAnyReady = () => Object.keys(SKILL).some(id => G.skillState(id) === 'ok');
  G.unlockSkill = id => {
    const s = SKILL[id];
    if (!s || G.skillState(id) !== 'lp') return false;
    if (!G.free && S.lpFree < s.lp) return false;
    if (!G.free) S.lpFree -= s.lp;
    S.skillU[id] = 1;
    emit('good', `Unlocked skill: ${s.n}`);
    return true;
  };
  G.pauseSkill = (now = S.last) => {
    if (!S.training) return false;
    if (now >= S.training.end) { G.resolve(now); return true; }
    const tr = S.training;
    const frac = Math.max(0, Math.min(0.9999, (now - tr.start) / Math.max(1, tr.end - tr.start)));
    if (frac > 0.0001) S.skillP[tr.id] = frac;
    S.training = null;
    return true;
  };
  /* Start (or resume) a rank at a given moment; queued ranks start when the previous one ended */
  const beginSkill = (id, at) => {
    const dur = G.skillTime(id);
    const frac = Math.max(0, Math.min(0.9999, (S.skillP && S.skillP[id]) || 0));
    S.training = {id, start: at - frac * dur * 1000, end: at + (1 - frac) * dur * 1000};
  };
  G.startSkill = (id, now = S.last) => {
    if (S.training && now >= S.training.end) G.resolve(now);
    const s = SKILL[id];
    if (!s || G.skillState(id) !== 'ok') return false;
    if (S.training) G.pauseSkill(now);
    beginSkill(id, now);
    const q = (S.skillQ || []).indexOf(id);
    if (q >= 0) S.skillQ.splice(q, 1);
    return true;
  };

  /* ---------- skill queue: slots come from a technology, a skill and a Legacy perk ---------- */
  G.queueSlots = () => (has(QUEUE_TECH) ? 1 : 0) + (G.skillLv(QUEUE_SKILL[0]) >= QUEUE_SKILL[1] ? 1 : 0) + (S.perks.syllabus || 0);
  /* Rank a skill will have once the current training and everything queued has finished */
  G.projectedLv = id => G.skillLv(id) + (S.training && S.training.id === id ? 1 : 0) + (S.skillQ || []).filter(x => x === id).length;
  G.queueState = id => {
    const s = SKILL[id];
    if (!s || G.queueSlots() < 1) return 'none';
    if (G.projectedLv(id) >= s.max) return 'max';
    if (!G.skillUnlocked(s)) return 'lp';
    if (!s.req.every(([r, lv]) => G.projectedLv(r) >= lv)) return 'req';
    return (S.skillQ || []).length >= G.queueSlots() ? 'full' : 'ok';
  };
  const canBegin = id => G.skillLv(id) < SKILL[id].max && G.skillReqMet(SKILL[id]) && G.skillUnlocked(SKILL[id]);
  /* Begin the first queued rank that can start; ones still waiting for a prerequisite stay queued */
  const startQueued = at => {
    if (S.training) return false;
    S.skillQ = (S.skillQ || []).filter(id => SKILL[id] && G.skillLv(id) < SKILL[id].max);
    const i = S.skillQ.findIndex(canBegin);
    if (i < 0) return false;
    beginSkill(S.skillQ.splice(i, 1)[0], at);
    return true;
  };
  G.startQueue = (now = S.last) => startQueued(now);
  G.enqueue = (id, now = S.last) => {
    if (S.training && now >= S.training.end) G.resolve(now);
    if (G.queueState(id) !== 'ok') return false;
    (S.skillQ = S.skillQ || []).push(id);
    return true;
  };
  G.dequeue = i => { if (!S.skillQ || i < 0 || i >= S.skillQ.length) return false; S.skillQ.splice(i, 1); return true; };
  G.queueUp = i => {
    const q = S.skillQ;
    if (!q || i < 1 || i >= q.length) return false;
    [q[i - 1], q[i]] = [q[i], q[i - 1]];
    return true;
  };
  /* When each rank will finish: the one training now, then the queue in the order it will run */
  G.queuePlan = () => {
    if (!S.training || !SKILL[S.training.id]) return [];
    const {skills, skillP, skillQ, training, doctrine} = S, plan = [];
    try {
      S.skills = {...skills}; S.skillP = {...skillP}; S.skillQ = [...(skillQ || [])]; S.doctrine = {...doctrine};
      let end = training.end;
      while (S.training) {
        const id = S.training.id, s = SKILL[id];
        S.skills[id] = G.skillLv(id) + 1; delete S.skillP[id];
        if (s.doc && !S.doctrine[s.b]) S.doctrine[s.b] = id;
        plan.push({id, lv: S.skills[id], end});
        S.training = null;
        if (startQueued(end)) end = S.training.end;
      }
    } finally { Object.assign(S, {skills, skillP, skillQ, training, doctrine}); }
    return plan;
  };
  G.doctrineActive = b => (S.doctrine && S.doctrine[b]) || null;
  G.doctrineSwapCost = b => (!G.doctrineActive(b) || G.free) ? 0 : (S.docSwap && S.docSwap[b]) ? DOC_SWAP_LP : 0;
  G.activateDoctrine = id => {
    const s = SKILL[id];
    if (!s || !s.doc || G.skillLv(id) < 1) return false;
    if (!S.doctrine) S.doctrine = {};
    if (!S.docSwap) S.docSwap = {};
    const cur = G.doctrineActive(s.b);
    if (cur === id) return false;
    if (cur) {
      const cost = G.doctrineSwapCost(s.b);
      if (cost > 0) {
        if (S.lpFree < cost) return false;
        S.lpFree -= cost;
      } else if (!G.free) S.docSwap[s.b] = 1;
    }
    S.doctrine[s.b] = id;
    emit('good', `Active doctrine: ${s.n}`);
    return true;
  };

  /* ---------- drones ---------- */
  G.droneQuote = (mode = 1) => {
    const disc = G.mods().cheap;
    // "max" fills remaining free mining sites first; once full, buys as many as affordable
    const free = ROCKS.filter(a => S.done[a.at]).reduce((t, a) => t + G.slots(a), 0) - S.drones;
    const afford = maxBuy(DRONE.cost, DRONE.g, S.drones, disc);
    const n = mode === 'max'
      ? (free > 0 ? (G.free ? free : Math.max(1, Math.min(free, afford))) : Math.max(G.free ? 25 : 1, afford))
      : mode;
    const cost = geo(DRONE.cost, DRONE.g, S.drones, n, disc); return {n, cost, ok: G.can(cost)};
  };
  G.idle = () => S.drones - Object.values(S.rocks).reduce((a, b) => a + b, 0);
  G.buyDrone = (mode = 1) => {
    if (!S.done.neo) return false;
    const q = G.droneQuote(mode); if (!q.ok) return false;
    pay(q.cost); S.drones += q.n; if (S.autoAssign) G.autoFill(); return true;
  };
  G.slots = a => {
    let ds = 0;
    for (const u of DSLOT_UPS) if (S.up[u.id]) ds += u.eff.dslot;
    return Math.round(a.slots * (1 + (S.st.ceres || 0) * 0.15 + ds));
  };
  G.assign = (id, d) => {
    const a = ROCKS.find(a => a.id === id), cur = S.rocks[id] || 0;
    if (!S.done[a.at]) return false;
    if (d > 0 && (G.idle() <= 0 || cur >= G.slots(a))) return false;
    if (d < 0 && cur <= 0) return false;
    S.rocks[id] = cur + d; S.autoAssign = false; return true;
  };
  /* Put drones on unlocked rocks according to the chosen priority */
  G.autoFill = (prio) => {
    const p = AUTO_PRIOS.includes(prio) ? prio : (AUTO_PRIOS.includes(S.autoPrio) ? S.autoPrio : 'rich');
    const open = ROCKS.map((a, i) => ({a, i})).filter(x => S.done[x.a.at]);
    S.rocks = {};
    let left = S.drones;
    if (p === 'even') {
      for (const x of open) S.rocks[x.a.id] = 0;
      const caps = open.map(x => G.slots(x.a));
      while (left > 0) {
        let placed = false;
        for (let idx = open.length - 1; idx >= 0 && left > 0; idx--) {
          const id = open[idx].a.id;
          if (S.rocks[id] < caps[idx]) { S.rocks[id]++; left--; placed = true; }
        }
        if (!placed) break;
      }
    } else {
      const sorted = open.slice().sort((x, y) => {
        if (p === 'rich') return y.i - x.i;
        const ya = x.a.y[p] || 0, yb = y.a.y[p] || 0;
        if ((ya > 0) !== (yb > 0)) return yb > 0 ? 1 : -1;
        if (yb !== ya) return yb - ya;
        return y.i - x.i;
      });
      for (const x of sorted) {
        const n = Math.min(left, G.slots(x.a)); S.rocks[x.a.id] = n; left -= n;
      }
    }
    S.autoPrio = p;
    S.autoAssign = true;
  };
  G.setAutoPrio = (prio) => {
    if (!AUTO_PRIOS.includes(prio)) return false;
    G.autoFill(prio); return true;
  };

  /* ---------- ship, stations ---------- */
  G.engineNext = () => ENGINES[S.ship.engine + 1];
  G.upgradeEngine = () => {
    const e = G.engineNext(); if (!e || !has(e.tech) || !G.can(e.cost)) return false;
    pay(e.cost); S.ship.engine++; emit('big', `New engine: ${e.n}`); return true;
  };
  G.modQuote = id => {
    const m = MODULES.find(m => m.id === id), lv = S.ship[id] || 0;
    const cost = scaled(m.cost, Math.pow(m.g, lv) * G.mods().modc);
    if (lv >= 4) cost.metal = cost.cr / 400;
    return {cost, max: m.max && lv >= m.max, ok: G.can(cost) && !(m.max && lv >= m.max)};
  };
  G.buyMod = id => { const q = G.modQuote(id); if (!q.ok) return false; pay(q.cost); S.ship[id] = (S.ship[id] || 0) + 1; return true; };
  G.stQuote = id => {
    const s = STATIONS.find(s => s.id === id), lv = S.st[id] || 0;
    const cost = scaled(s.base, Math.pow(s.g, lv) * G.mods().modc);
    return {cost, lv, max: lv >= s.mods.length, ok: !!S.done[s.at] && lv < s.mods.length && G.can(cost)};
  };
  G.buildStation = id => {
    const q = G.stQuote(id); if (!q.ok) return false;
    const s = STATIONS.find(s => s.id === id);
    pay(q.cost); S.st[id] = q.lv + 1; emit('good', `${s.mods[q.lv]} docked`); return true;
  };

  /* ---------- crew ---------- */
  G.recruitCost = () => ({cr: 3e3 * Math.pow(G.mods().recg, S.recruits)});
  G.rarityWeights = (md = G.mods()) => RARITY.map((x, i) => i === 0 ? x.w : x.w * md.rare);
  G.recruit = (rand = Math.random) => {
    const md = G.mods(), c = G.recruitCost();
    if (!S.done.leo || S.crew.length >= md.slots || !G.can(c)) return false;
    pay(c); S.recruits++;
    const ws = G.rarityWeights(md), tot = ws.reduce((a, b) => a + b, 0);
    let roll = rand() * tot, r = 0;
    while (r < 3 && roll >= ws[r]) { roll -= ws[r]; r++; }
    const pick = a => a[Math.floor(rand() * a.length)];
    const usedNames = new Set([...S.crew, ...Object.values(S.gov || {})].map(c => c.name));
    const usedLast = new Set(S.crew.map(c => c.name.split(' ').slice(1).join(' ')));
    let name = '';
    for (let t = 0; t < 24; t++) {
      const fem = rand() < 0.5;
      const first = pick(fem ? FIRST_F : FIRST_M);
      const rawLast = pick(LAST);
      const last = Array.isArray(rawLast) ? rawLast[fem ? 1 : 0] : rawLast;
      const cand = first + ' ' + last;
      if (!name) name = cand;
      if (!usedNames.has(cand) && (t >= 12 || !usedLast.has(last))) { name = cand; break; }
    }
    const m = {id: S.recruits + '-' + Math.floor(rand() * 1e6), name, role: pick(ROLES).id, r, lv: 1};
    S.crew.push(m); emit('good', `${RARITY[r].n} ${m.name} joined`); return m;
  };
  G.trainCost = m => ({sci: 80 * Math.pow(3.2, m.lv - 1) * (m.r + 1) * G.mods().trainc});
  G.train = id => { const m = S.crew.find(m => m.id === id) || Object.values(S.gov || {}).find(m => m.id === id); if (!m || m.lv >= 10 || !G.can(G.trainCost(m))) return false; pay(G.trainCost(m)); m.lv++; return true; };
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
  G.rewardMinutes = m => (3 + MISSIONS.indexOf(m)) * G.mods().rew;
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
  G.arkOpt = i => ARK[i].opts.find(o => o.id === (S.arkd || [])[i]) || ARK[i].opts[0];
  /* Combined effect of the built stages; unbuilt stages count as default mass without bonuses */
  G.arkStats = () => {
    const x = {m:0, cq:0, sp:0, exc:1, fuel:1, ice:1, t:1};
    ARK.forEach((a, i) => {
      if (i >= S.ark) { x.m += a.opts[0].m; return; }
      const o = G.arkOpt(i);
      x.m += o.m; x.cq += o.cq || 0; x.sp += o.sp || 0;
      for (const k of ['exc', 'fuel', 'ice', 't']) x[k] *= o[k] || 1;
    });
    return x;
  };
  G.buildArk = optId => {
    const a = ARK[S.ark];
    if (!a || !S.done.helio || (a.tech && !has(a.tech)) || !G.can(a.cost)) return false;
    const o = a.opts.find(o => o.id === optId) || a.opts[0];
    pay(a.cost); (S.arkd = S.arkd || [])[S.ark] = o.id; S.ark++;
    emit('big', G.arkReady() ? 'The Ark is complete. The stars are open.' : `${a.n} complete`); return true;
  };
  G.refitCost = i => scaled(ARK[i].cost, 0.25);
  G.refit = (i, optId) => {
    const a = ARK[i];
    if (!a || i >= S.ark || S.voy || G.arkOpt(i).id === optId || !a.opts.some(o => o.id === optId) || !G.can(G.refitCost(i))) return false;
    pay(G.refitCost(i)); (S.arkd = S.arkd || [])[i] = optId;
    emit('good', `${a.n} refitted`); return true;
  };
  /* ---------- range and routes ---------- */
  const at = id => id === 'sol' ? {id:'sol', name:'Sol', x:0, y:0, z:0} : SYSTEMS.find(s => s.id === id);
  const gap = (a, b) => a.id === 'sol' ? b.ly : b.id === 'sol' ? a.ly : Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  G.range = (id = 'sol') => TANKS[S.tank || 0].ly
    + ((S.colSpec || {})[id] === 'yard' && S.col[id] ? YARD_LY : 0)
    + ((G.governor(id) || {}).role === 'pil' ? PILOT_LY : 0);
  const stops = target => [at('sol'), ...SYSTEMS.filter(s => S.col[s.id] && s.id !== target.id && s.ly <= DEEP_LY)];
  /* Shortest way from Sol to the system, resting only at settled worlds. null = out of range. */
  G.route = sys => {
    if (sys.ly > DEEP_LY) return {path:[at('sol'), sys], ly:sys.ly};
    const nodes = [...stops(sys), sys], best = {sol:{ly:0, path:[nodes[0]]}}, seen = new Set();
    for (;;) {
      let a = null;
      for (const n of nodes) if (!seen.has(n.id) && best[n.id] && (!a || best[n.id].ly < best[a.id].ly)) a = n;
      if (!a) return null;
      if (a.id === sys.id) return best[a.id];
      seen.add(a.id);
      const reach = G.range(a.id);
      for (const b of nodes) {
        const d = gap(a, b);
        if (!seen.has(b.id) && d <= reach && (!best[b.id] || best[a.id].ly + d < best[b.id].ly)) best[b.id] = {ly:best[a.id].ly + d, path:[...best[a.id].path, b]};
      }
    }
  };
  /* For an unreachable system: the tank range that would open a way there with today's colonies */
  G.rangeNeeded = sys => {
    const got = [at('sol')], rest = [...stops(sys).slice(1), sys];
    let need = 0;
    while (rest.length) {
      let pick = null;
      for (const a of got) {
        const bonus = G.range(a.id) - TANKS[S.tank || 0].ly;
        for (const b of rest) { const d = gap(a, b) - bonus; if (!pick || d < pick.d) pick = {b, d}; }
      }
      need = Math.max(need, pick.d);
      if (pick.b.id === sys.id) break;
      got.push(pick.b); rest.splice(rest.indexOf(pick.b), 1);
    }
    return need;
  };
  G.tankNext = () => TANKS[(S.tank || 0) + 1];
  G.buyTank = () => {
    const t = G.tankNext();
    if (!t || !G.arkReady() || !G.can(t.cost)) return false;
    pay(t.cost); S.tank = (S.tank || 0) + 1; emit('good', `Jump range ${t.ly} light-years`); return true;
  };

  /* ---------- governors ---------- */
  G.sendGovernor = (sysId, crewId, now) => {
    const sys = SYSTEMS.find(s => s.id === sysId), m = S.crew.find(c => c.id === crewId);
    if (!sys || !m || !S.col[sysId]) return false;
    S.crew = S.crew.filter(c => c !== m);
    (S.gov = S.gov || {})[sysId] = {...m, sent: now, at: now + G.voyageInfo(sys).sec * 1000};
    emit('good', `${m.name} leaves to govern ${sys.name}`); return true;
  };

  /* ---------- payloads ---------- */
  G.loadoutNeeds = id => {
    const l = LOADOUTS[id];
    if (!l) return [];
    const crew = l.crew.map(x => [].concat(x)).map(any => ({n: any.map(r => ROLES.find(y => y.id === r).n).join(' or '), ok: S.crew.some(m => any.includes(m.role))}));
    const [sk, rank] = l.skill;
    return [...crew, {n: `${SKILL[sk].n} ${rank}`, ok: G.skillLv(sk) >= rank, skill: sk}];
  };
  G.loadoutReady = id => G.loadoutNeeds(id).every(x => x.ok);

  G.voyageInfo = (sys, load) => {
    const md = G.mods(), ark = G.arkStats(), c = ENGINES[S.ship.engine].speed || 0;
    const route = G.route(sys);
    const years = c ? (route ? route.ly : sys.ly) / (c * fbAvg(c)) : Infinity;
    const sec = years * VOY_SEC_PER_YEAR * (ark.m / 100) * ark.t / md.voyage;
    const lv = S.col[sys.id] || 0;
    const k = (1 + Math.min(sys.ly, 60) / 12) * Math.pow(6, lv) * ark.exc;
    const cost = {cr: 1e12 * k, metal: 6e8 * k, ice: 3e8 * k * ark.ice, he3: 4e3 * k * ark.fuel};
    if (lv >= 2) cost.am = 30 * k * ark.fuel;
    const l = LOADOUTS[load];
    if (l) {
      for (const r in l.add || {}) cost[r] *= 1 + l.add[r];
      if (l.sciAdd) cost.sci = l.sciAdd * k;
    }
    return {sec, years, cost, lv, route};
  };
  G.depart = (id, now, load) => {
    const sys = SYSTEMS.find(s => s.id === id), v = G.voyageInfo(sys, load);
    const spec = SPECS.find(x => x.id === load);
    if (load && (!spec || (spec.can && !spec.can(sys)) || !G.loadoutReady(load))) return false;
    if (!G.arkReady() || S.voy || S.ship.engine < 5 || v.lv >= 5 || !v.route || (sys.ly > DEEP_LY && S.ship.engine < 6) || !G.can(v.cost)) return false;
    pay(v.cost); S.voy = {id, start: now, end: now + v.sec * 1000, dur: v.sec * 1000, ev: {}, q: 0, min: 0, load: load || null}; return true;
  };
  /* ---------- events on the way ---------- */
  /* Events whose moment has passed, with the choice made (if any). Which two happen depends on the departure time. */
  G.voyEvents = now => {
    const v = S.voy;
    if (!v || v.ret || !v.dur) return [];
    const first = Math.floor(v.start / 1000) % VOY_EVENTS.length;
    return VOY_EVENT_AT.map((at, i) => ({i, pct: Math.round(at * 100), phase: at <= FB.burn ? 'ACCEL BURN' : at < FB.coast ? 'CRUISE / FLIP' : 'BRAKING ENTRY', at: v.start + at * v.dur, ev: VOY_EVENTS[(first + i * 2) % VOY_EVENTS.length]}))
      .filter(x => now >= x.at).map(x => ({...x, chosen: v.ev[x.i] || null}));
  };
  G.voyAllowed = c => {
    const n = c.need;
    if (!n) return true;
    if (n.opt && ARK.some((a, i) => i < S.ark && G.arkOpt(i).id === n.opt)) return true;
    return !!(n.roles && S.crew.some(m => n.roles.includes(m.role)));
  };
  G.voyCost = c => c.he3 ? {he3: c.he3 * G.voyageInfo(SYSTEMS.find(s => s.id === S.voy.id)).cost.he3} : {};
  G.voyChoose = (i, choiceId, now) => {
    const e = G.voyEvents(now).find(x => x.i === i);
    if (!e || e.chosen || now >= S.voy.end) return false;
    if (choiceId === 'hold') { S.voy.ev[i] = 'hold'; return true; }
    const c = e.ev.choices.find(c => c.id === choiceId);
    if (!c || !G.voyAllowed(c) || !G.can(G.voyCost(c))) return false;
    pay(G.voyCost(c));
    S.voy.ev[i] = c.id; S.voy.q += c.q || 0; S.voy.min += c.min || 0;
    if (c.t) S.voy.end = Math.max(now, S.voy.end + c.t * S.voy.dur);
    return true;
  };

  /* ---------- colony network ---------- */
  const node = id => id === 'sol' ? {id, name:'Sol', x:0, y:0, z:0} : SYSTEMS.find(s => s.id === id);
  const PAIRS = [];
  { const ids = ['sol', ...SYSTEMS.map(s => s.id)];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = node(ids[i]), b = node(ids[j]), ly = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      if (ly <= LINK_LY) PAIRS.push({key: a.id + '-' + b.id, a, b, ly});
    } }
  const settled = n => n.id === 'sol' || !!S.col[n.id];
  G.links = () => PAIRS.filter(p => settled(p.a) && settled(p.b)).map(p => {
    const at = (S.links || {})[p.key], sa = (S.colSpec || {})[p.a.id], sb = (S.colSpec || {})[p.b.id];
    return {...p, at, open: at !== undefined && S.last >= at, mixed: !!(sa && sb && sa !== sb)};
  });
  /* A new pair starts its signal now; light needs one year per light-year */
  const startLinks = now => {
    for (const l of G.links()) if (l.at === undefined) (S.links = S.links || {})[l.key] = now + l.ly * VOY_SEC_PER_YEAR * 1000;
  };

  /* The payload sets the specialisation on arrival. Refitting a settled world costs credits and needs the same crew and skill. */
  G.specCost = id => ({cr: 2.5e11 * Math.pow(6, (S.col[id] || 1) - 1)});
  G.setSpec = (id, specId) => {
    const sys = SYSTEMS.find(s => s.id === id), spec = SPECS.find(x => x.id === specId);
    if (!sys || !spec || !S.col[id] || (spec.can && !spec.can(sys)) || (S.colSpec || {})[id] === specId || !G.loadoutReady(specId) || !G.can(G.specCost(id))) return false;
    pay(G.specCost(id)); (S.colSpec = S.colSpec || {})[id] = specId; return true;
  };

  /* ---------- prestige ---------- */
  G.lpGain = () => Math.floor(Math.pow(S.run.cr / 1e10, 0.3) * G.mods().lpx);
  G.canEra = () => !!S.done.jupiter && G.lpGain() >= 1;
  G.newEra = now => {
    if (!G.canEra()) return false;
    const g = G.lpGain(), old = {...S};
    const fresh = newState(now);
    for (const k of ['life','col','colq','colSpec','links','gov','perks','skills','skillP','skillU','training','skillQ','doctrine','ach','taps','payloads','signals','offCount','offSec','offCounted','start','seen','ct']) fresh[k] = old[k];
    fresh.lp = old.lp + g; fresh.lpFree = old.lpFree + g; fresh.eras = old.eras + 1; fresh.eraStart = now; fresh.voy = null;
    if (old.perks.vet) { fresh.crew = old.crew; fresh.recruits = old.recruits; }
    if (old.perks.mind) {
      for (const t of ['p1','p2','p3']) if (old.tech[t]) fresh.tech[t] = 1;
      fresh.ship.engine = Math.min(3, old.ship.engine);
    }
    fresh.res.cr = 20 + 1e5 * (old.perks.seed || 0);
    if (old.perks.stock) fresh.fac.radio = 10 * old.perks.stock;
    if (old.perks.pads) for (const id of ['t1','t2','t3']) if (old.up[id]) fresh.up[id] = 1;
    for (const k of Object.keys(S)) delete S[k];
    Object.assign(S, fresh);
    emit('big', `A new era begins. +${g} Legacy`); return true;
  };
  G.perkCost = p => Math.round(p.c * Math.pow(p.g, S.perks[p.id] || 0));
  G.buyPerk = id => {
    const p = PERKS.find(p => p.id === id), lv = S.perks[id] || 0;
    if (lv >= p.max || (!G.free && S.lpFree < G.perkCost(p))) return false;
    if (!G.free) S.lpFree -= G.perkCost(p);
    S.perks[id] = lv + 1; return true;
  };

  /* ---------- signals (random events) ---------- */
  G.claimSignal = (kind) => {
    const rt = G.rates(), sm = rt.md.sig; S.signals++;
    if (kind === 'storm') { const dur = Math.round(90 * sm); S.boost = S.last + dur * 1000; return `Solar maximum: all production ×2 for ${dur} s`; }
    if (kind === 'rock') { const m = Math.max(50, rt.r.metal * 300) * sm, i = Math.max(20, rt.r.ice * 300) * sm;
      if (!S.done.moon) { const c = Math.max(100, rt.r.cr * 240) * sm; gain('cr', c); return `Meteorite auctioned: +${fmt(c)} credits`; }
      gain('metal', m); gain('ice', i); return `Comet captured: +${fmt(m)} metals, +${fmt(i)} ice`; }
    if (kind === 'data') { const v = Math.max(25, rt.r.sci * 300) * sm; gain('sci', v); return `Gamma-ray burst observed: +${fmt(v)} science`; }
    const c = Math.max(150, rt.r.cr * 300) * sm; gain('cr', c); return `Sponsor deal signed: +${fmt(c)} credits`;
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
    startLinks(now);
    if (S.mis && now >= S.mis.end) {
      const m = MISSIONS.find(m => m.id === S.mis.id);
      const reward = G.missionReward(m);
      S.mis = null; S.done[m.id] = 1; for (const k in reward) gain(k, reward[k]);
      if (ROCKS.some(a => a.at === m.id) && S.autoAssign) G.autoFill();
      G.events.push({type:'mission', msg:m.id, reward});
    }
    if (S.voy && !S.voy.ret && now >= S.voy.end) {
      const sys = SYSTEMS.find(s => s.id === S.voy.id);
      const done = S.voy, dur = Math.max(1000, done.dur || done.end - done.start), rStart = done.end;
      if (done.min) { const r = G.rates().r; for (const k of KEYS) if (r[k] > 0) gain(k, r[k] * done.min * 60); }
      S.col[sys.id] = (S.col[sys.id] || 0) + 1;
      const ark = G.arkStats(), old = (S.colq = S.colq || {})[sys.id] || [0, 0];
      S.colq[sys.id] = [Math.max(old[0], ark.cq + (done.q || 0)), Math.max(old[1], ark.sp)];
      S.voy = {id: sys.id, start: rStart, end: rStart + dur, ret: true};
      if (done.load) (S.colSpec = S.colSpec || {})[sys.id] = done.load;
      startLinks(rStart);
      emit('colony', sys.id);
    }
    for (const e of G.voyEvents(now)) if (!e.chosen && now < S.voy.end && !(S.voy.told || {})[e.i]) {
      (S.voy.told = S.voy.told || {})[e.i] = 1; emit('good', `Ark [${e.ev.code}]: ${e.ev.n} — Map › Stars`);
    }
    if (S.voy && S.voy.ret && now >= S.voy.end) {
      const sys = SYSTEMS.find(s => s.id === S.voy.id);
      S.voy = null;
      emit('arkback', sys ? sys.id : null);
    }
    while (S.training && now >= S.training.end) {
      const id = S.training.id, s = SKILL[id], ended = S.training.end;
      S.training = null;
      if (s) {
        S.skills[id] = Math.min(s.max, (S.skills[id] || 0) + 1);
        if (S.skillP) delete S.skillP[id];
        if (!S.doctrine) S.doctrine = {};
        if (s.doc && !S.doctrine[s.b]) S.doctrine[s.b] = id;
        const inactive = !!(s.doc && S.doctrine[s.b] !== id);
        G.events.push({type:'skill', msg:id, lv:S.skills[id], inactive});
      }
      startQueued(ended);
    }
  };
  G.tick = (now, scale = 1) => {
    let dt = Math.max(0, (now - S.last) / 1000);
    const rt = G.rates();
    for (const k of KEYS) if (rt.r[k]) gain(k, rt.r[k] * dt * scale);
    const auto = (S.perks.auto || 0) + rt.md.autox;
    if (auto) gain('cr', G.tapValue(rt) * auto * dt * scale);
    S.last = now;
    G.resolve(now); G.checkAch();
    return rt;
  };
  G.offline = now => {
    const away = (now - S.last) / 1000;
    if (away < 60) { G.tick(now); return null; }
    const md = G.mods(), counted = Math.min(away, md.capH * 3600);
    S.offCount = (S.offCount || 0) + 1; S.offSec = (S.offSec || 0) + away; S.offCounted = (S.offCounted || 0) + counted;
    const before = {...S.res}, seenEvents = G.events.length;
    S.boost = 0;
    S.last = now - counted * 1000;
    G.tick(now, md.offline);
    const got = {}; for (const k of KEYS) if (S.res[k] - before[k] > 0.5) got[k] = S.res[k] - before[k];
    const skills = G.events.slice(seenEvents).filter(e => e.type === 'skill').map(e => ({id:e.msg, lv:e.lv}));
    return {away, counted, eff: md.offline, got, skills};
  };

  /* ---------- contracts: 3 daily + 1 weekly. No streaks, no penalties. ---------- */
  const sumv = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  const sig2 = x => +x.toPrecision(2);
  const CT = [
    {id:'taps', val:() => S.taps || 0, goal:() => [150, 900], txt:g => `Tap LAUNCH ${fmt(g)} times`},
    {id:'pay', val:() => S.payloads || 0, goal:() => [5, 35], txt:g => `Deliver ${g} heavy payloads`},
    {id:'sig', val:() => S.signals || 0, goal:() => [2, 10], txt:g => `Catch ${g} signals`},
    {id:'mis', ok:() => MISSIONS.some(m => !S.done[m.id]), val:() => Object.keys(S.done).length, goal:() => [1, 3], txt:g => `Reach ${g} new destination${g > 1 ? 's' : ''}`},
    {id:'cr', val:() => S.life.cr, goal:r => [Math.max(2e3, r.cr * 7200), Math.max(2e4, r.cr * 43200)], txt:g => `Earn ${fmt(g)} credits`},
    {id:'sci', ok:() => S.life.sci > 0, val:() => S.life.sci, goal:r => [Math.max(100, r.sci * 7200), Math.max(1e3, r.sci * 43200)], txt:g => `Earn ${fmt(g)} science`},
    {id:'metal', ok:() => S.life.metal > 0, val:() => S.life.metal, goal:r => [Math.max(100, r.metal * 7200), Math.max(1e3, r.metal * 43200)], txt:g => `Earn ${fmt(g)} metals`},
    {id:'ice', ok:() => S.life.ice > 0, val:() => S.life.ice, goal:r => [Math.max(100, r.ice * 7200), Math.max(1e3, r.ice * 43200)], txt:g => `Earn ${fmt(g)} water ice`},
    {id:'fac', val:() => sumv(S.fac), goal:() => [15, 80], txt:g => `Build ${g} facilities`},
    {id:'up', ok:() => G.upgradesAvailable().length > 0, val:() => Object.keys(S.up).length, goal:() => [2, 8], txt:g => `Buy ${g} upgrades`},
    {id:'st', ok:() => S.done.leo && STATIONS.some(s => S.done[s.at] && (S.st[s.id] || 0) < s.mods.length), val:() => sumv(S.st), goal:() => [1, 3], txt:g => `Add ${g} base module${g > 1 ? 's' : ''}`},
    {id:'mod', ok:() => S.done.leo, val:() => MODULES.reduce((t, m) => t + (S.ship[m.id] || 0), 0), goal:() => [2, 6], txt:g => `Upgrade ship systems ${g} times`},
    {id:'tech', ok:() => Object.keys(TECH).some(id => G.techState(id) === 'ok'), val:() => Object.keys(S.tech).length, goal:() => [1, 4], txt:g => `Research ${g} technolog${g > 1 ? 'ies' : 'y'}`},
    {id:'sk', ok:() => (S.training && S.training.end - S.last < 8 * 3600e3) || Object.keys(SKILL).some(id => G.skillState(id) === 'ok' && G.skillTime(id) < 8 * 3600), val:() => sumv(S.skills), goal:() => [1, 2], txt:g => `Train ${g} skill rank${g > 1 ? 's' : ''}`},
    {id:'drone', ok:() => S.done.neo, val:() => S.drones, goal:() => [20, 100], txt:g => `Build ${g} mining drones`}
  ];
  const pad2 = n => String(n).padStart(2, '0');
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const weekKey = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(d.getTime()); };
  const ctMake = (weekly, avoid) => {
    const pool = CT.filter(c => (!c.ok || c.ok()) && !avoid.includes(c.id)); if (!pool.length) return null;
    const c = pool[Math.floor(Math.random() * pool.length)], g = c.goal(G.rates().r)[weekly ? 1 : 0];
    return {t:c.id, g:sig2(g), b:c.val(), w:weekly ? 1 : 0, done:0, c:0};
  };
  const ctSec = x => x.w ? 3 * 3600 : 20 * 60;
  const ctGrant = x => {
    const rt = G.rates(), sec = ctSec(x), got = {};
    for (const k of KEYS) if (rt.r[k] > 0) { got[k] = rt.r[k] * sec; if (k === 'cr') got[k] = Math.max(got[k], x.w ? 3000 : 300); gain(k, got[k]); }
    if (!got.cr) { got.cr = x.w ? 3000 : 300; gain('cr', got.cr); }
    return got;
  };
  const ctDef = x => CT.find(c => c.id === x.t);
  G.ctProg = x => Math.max(0, ctDef(x).val() - x.b);
  G.ctText = x => ctDef(x).txt(x.g);
  G.ctSeconds = x => ctSec(x);
  G.ctUpdate = t => {
    let c = S.ct; if (!c || !Array.isArray(c.day)) c = S.ct = {d:'', w:'', day:[], wk:null};
    const d = dayKey(t), w = weekKey(t); let auto = 0;
    const roll = list => { for (const x of list) if (x && x.done && !x.c) { x.c = 1; ctGrant(x); auto++; } };
    if (c.d !== d) { roll(c.day); c.day = []; for (let i = 0; i < 3; i++) { const m = ctMake(false, c.day.map(x => x.t)); if (m) c.day.push(m); } c.d = d; }
    if (c.w !== w) { roll([c.wk]); c.wk = ctMake(true, c.day.map(x => x.t)); c.w = w; }
    for (const x of [...c.day, c.wk]) if (x && !x.done) { const v = ctDef(x).val(); if (v < x.b) x.b = v; if (v - x.b >= x.g - 1e-9) x.done = 1; }
    if (auto) emit('good', `${auto} finished contract${auto > 1 ? 's' : ''} collected automatically`);
  };
  G.ctClaim = key => {
    const x = key === 'w' ? S.ct && S.ct.wk : S.ct && S.ct.day[+key];
    if (!x || !x.done || x.c) return null;
    x.c = 1; return ctGrant(x);
  };
  G.ctReady = () => !!S.ct && [...S.ct.day, S.ct.wk].some(x => x && x.done && !x.c);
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

  /* Secret awards: shown as ??? until earned. */
  const x = (id, n, d, test) => ACH.push({id, n, d, test, secret:true});
  const total = o => Object.values(o || {}).reduce((p, q) => p + q, 0);
  x('x_tap10k','Launch fever','Press Launch 10,000 times',s=>s.taps>=10000);
  x('x_tap100k','Worn-out button','Press Launch 100,000 times',s=>s.taps>=100000);
  x('x_lp100','Institution','Earn 100 Legacy points in total',s=>s.lp>=100);
  x('x_lp1000','Dynasty','Earn 1,000 Legacy points in total',s=>s.lp>=1000);
  x('x_pay500','Heavy lifter','Deliver 500 heavy payloads',s=>(s.payloads||0)>=500);
  x('x_sig100','Always listening','Catch 100 incoming signals',s=>s.signals>=100);
  x('x_fac500','One-track mind','Own 500 of a single facility',s=>Object.values(s.fac).some(v=>v>=500));
  x('x_drone500','Grey swarm','Own 500 mining drones',s=>s.drones>=500);
  x('x_era10','Tenth age','Start a new era 10 times',s=>s.eras>=10);
  x('x_away','Long-haul mission','Spend 30 days in total away from the game',s=>(s.offSec||0)>=30*86400);
  x('x_skill','Polymath','Train 100 skill ranks',s=>total(s.skills)>=100);
  x('x_perks','Nothing left to buy','Max out every Legacy perk',s=>PERKS.every(p=>(s.perks[p.id]||0)>=p.max));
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
