/* UI: renders HTML strings and patches the DOM in place so taps are never lost. */
const SAVE_KEY = 'starfall.save.v1';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const now = () => Date.now();

function loadState() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) return Object.assign(newState(now()), s); } catch (e) {}
  return null;
}
let fresh = false, saved = loadState();
if (!saved) { fresh = true; saved = newState(now()); }
let G = createGame(saved), S = G.S;
let wiped = false;
let savedAt = 0, saveFailed = false;
function save() { if (!wiped) try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); savedAt = now(); saveFailed = false; } catch (e) { saveFailed = true; } }
window.gameSave = () => { save(); Cloud.sync(); };
Cloud.init({
  read:() => ({savedAt: now(), state: S}),
  write:d => { if (d && d.state && d.state.v === 1) { Object.assign(S, newState(now()), d.state); save(); } },
  changed:() => { if (typeof render === 'function') { showConflict(); render(); } }
});

const ui = {guide:false, tab:'base', sub:{base:'fac', map:'mis', ship:'ship', lab:'tech', hq:'crew'}, mode:1, sys:null, branch:'p', confirm:null};

/* ---------- helpers ---------- */
const costHTML = c => '<span class="cost">' + Object.entries(c).map(([k, v]) =>
  `<span class="${S.res[k] >= v ? '' : 'no'}" style="${S.res[k] >= v ? 'color:' + RES[k].c : ''}">${fmt(v)} ${RES[k].s}</span>`).join('') + '</span>';
const btn = (act, ok, label, cost) => `<button class="buy ${ok ? 'ok' : ''}" data-a="${act}"><strong>${label}</strong>${cost ? costHTML(cost) : ''}</button>`;
const wide = (act, ok, label, cost) => `<button class="buy wide ${ok ? 'ok' : ''}" data-a="${act}"><strong>${label}</strong>${cost ? costHTML(cost) : ''}</button>`;
const subs = (tab, list) => '<div class="sub">' + list.map(([id, n, dot]) =>
  `<button class="${ui.sub[tab] === id ? 'on' : ''}" data-a="sub:${id}">${n}${dot ? '<em class="dot"></em>' : ''}</button>`).join('') + '</div>';
const gotHTML = got => Object.entries(got).map(([k, v]) => `<span style="color:${RES[k].c}">+${fmt(v)} ${RES[k].s}</span>`).join(' · ');
const seg = () => '<div class="seg">' + [1, 10, 'max'].map(m => `<button class="${ui.mode === m ? 'on' : ''}" data-a="mode:${m}">×${m}</button>`).join('') + '</div>';
const pct = x => (x * 100 < 10 ? (x * 100).toFixed(1) : Math.round(x * 100)) + '%';
const bar = p => `<div class="bar"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>`;
const effName = {cr:'credits', metal:'metals', ice:'water ice', sci:'science', he3:'helium-3', am:'antimatter'};

/* ---------- guides ---------- */
const guideKey = () => ui.tab === 'lab' ? 'lab.tech' : ui.tab + '.' + ui.sub[ui.tab];
function guideCard() {
  const k = guideKey(), g = GUIDE[k], open = !S.seen[k] || ui.guide;
  if (!open) return `<button class="about" data-a="about"><span>About this panel</span><span class="imp${g.imp}">${IMP[g.imp]}</span></button>`;
  return `<div class="card guide"><div class="row"><div class="grow t">${g.n}</div><span class="tag imp${g.imp}">${IMP[g.imp]}</span></div><div class="d">${g.what}</div><div class="d"><b>How to use:</b> ${g.use}</div>${wide('gotit', true, 'Got it')}</div>`;
}

/* ---------- BASE ---------- */
function vBase(rt) {
  const s = ui.sub.base;
  let h = '';
  const ups = G.upgradesAvailable().sort((a, b) => Object.values(a.cost)[0] - Object.values(b.cost)[0]);
  h = subs('base', [['fac','Facilities'], ['mine','Mining', S.done.neo && G.idle() > 0], ['up','Upgrades', ups.some(u => G.can(u.cost))]]);
  if (s === 'fac') {
    h += `<div class="grid-line"><span>Energy grid ${fmt(rt.energy)}</span><b>+${pct(rt.grid - 1)} all production</b></div>` + seg();
    for (const z of ZONES) {
      if (!G.zoneOpen(z.id)) { h += `<h2>${z.n}<span>locked</span></h2><div class="card locked"><div class="d">Fly to ${MISSIONS.find(m => m.id === z.req).n} to open.</div></div>`; break; }
      h += `<h2>${z.n}</h2>`;
      for (const f of FAC.filter(f => f.z === z.id)) {
        const n = S.fac[f.id] || 0, q = G.facQuote(f.id, ui.mode), next = MILES.find(m => m > n);
        const prev = [...MILES].reverse().find(m => m <= n) || 0;
        let out = Object.entries(rt.per[f.id]).map(([k, v]) => `+${fmt(v)} ${effName[k]}/s`);
        if (f.pow > 0) out = [`+${fmt(f.pow * G.facMult(f) * rt.md.power)} energy each`, `build: +${pct(G.gridGain(f.pow * G.facMult(f) * rt.md.power * q.n, rt.energy))} all production`];
        else out = [out.join(' · ') + ' each'];
        h += `<div class="card" id="f-${f.id}"><div class="row"><div class="n">${n}</div><div class="grow"><div class="t">${f.n}</div><div class="d">${f.d}</div><div class="d" style="color:var(--ok)">${out.join(' · ')}</div></div>${btn('fac:' + f.id, q.ok, 'Build ×' + q.n, q.cost)}</div>${n && next ? bar((n - prev) / (next - prev)) + `<div class="d">×2 at ${next}</div>` : ''}</div>`;
      }
    }
  } else if (s === 'mine') {
    if (!S.done.neo) h += '<div class="card"><div class="t">Asteroid mining is locked</div><div class="d">Reach the Near-Earth Asteroids (Map tab) to start building mining drones.</div></div>';
    else {
      const q = G.droneQuote(ui.mode), nx = MILES.find(m => m > S.drones);
      h += seg() + `<div class="card"><div class="row"><div class="n">${S.drones}</div><div class="grow"><div class="t">Mining drones</div><div class="d">${G.idle()} idle${G.idle() > 0 && S.autoAssign ? ' (all sites full)' : ''}${nx ? ' · fleet yield ×2 at ' + nx : ''}</div></div>${btn('drone', q.ok, 'Build ×' + q.n, q.cost)}</div>${wide('auto', !S.autoAssign || G.idle() > 0, S.autoAssign ? 'Auto-assign is on' : 'Auto-assign drones')}</div>`;
      for (const a of ROCKS) {
        const open = S.done[a.at], n = S.rocks[a.id] || 0;
        const y = Object.entries(a.y).map(([k, v]) => `${fmt(v * rt.md.mult[k] * rt.md.mine * G.droneMult() * rt.grid)} ${effName[k]}`).join(', ');
        h += `<div class="card ${open ? '' : 'locked'}"><div class="row"><div class="grow"><div class="t">${a.n}</div><div class="d">${a.t} · ${a.km} km · ${a.au} AU</div><div class="d" style="color:var(--ok)">${open ? y + ' /s per drone' : 'Reach ' + MISSIONS.find(m => m.id === a.at).n}</div></div>${open ? `<button class="icon-btn" data-a="rm:${a.id}">−</button><div class="n">${n}<div class="d">/${G.slots(a)}</div></div><button class="icon-btn" data-a="add:${a.id}">+</button>` : ''}</div></div>`;
      }
    }
  } else {
    if (!ups.length) h += '<div class="card"><div class="d">No upgrades on offer right now. Build more facilities to unlock them.</div></div>';
    for (const u of ups) {
      const f = FAC.find(f => f.id === u.fac);
      let what = f ? f.n + ' output ×2' : `Launch tap ×${u.mult}, payload +10 s`;
      if (f && f.pow > 0) what = `${f.n} energy ×2: +${pct(G.gridGain(f.pow * (S.fac[f.id] || 0) * G.facMult(f) * rt.md.power, rt.energy))} all production`;
      h += `<div class="card"><div class="row"><div class="grow"><div class="t">${u.n}</div><div class="d">${what}</div></div>${btn('up:' + u.id, G.can(u.cost), 'Buy', u.cost)}</div></div>`;
    }
    const owned = Object.keys(S.up).length;
    h += `<div class="d" style="text-align:center">${owned} of ${FACUP.length + TAPUP.length} upgrades installed</div>`;
  }
  return h;
}

/* ---------- MAP ---------- */
function vMap() {
  const s = ui.sub.map;
  let h = subs('map', [['mis','Missions', MISSIONS.some(m => G.missionState(m) === 'ok')], ['sol','Bases', STATIONS.some(x => G.stQuote(x.id).ok)], ['star','Stars']]);
  if (s === 'mis') {
    const shown = MISSIONS.filter(m => !m.after || S.done[m.after] || S.done[m.id]);
    for (const m of [...shown].reverse()) {
      const st = G.missionState(m);
      let foot = '';
      if (st === 'flying') { const p = (now() - S.mis.start) / (S.mis.end - S.mis.start); foot = bar(p) + `<div class="d">In flight · arrives in ${fmtT((S.mis.end - now()) / 1000)}</div>`; }
      else if (st === 'engine') foot = `<div class="reward">Reward: ${G.rewardMinutes(m)} min of production, +4% all output</div><div class="d" style="color:var(--warn);margin-top:6px">Needs engine: ${ENGINES[m.eng].n} (Ship tab)</div>`;
      else if (st !== 'done') foot = `<div class="reward">Reward: ${G.rewardMinutes(m)} min of production, +4% all output<br>${gotHTML(G.missionReward(m))}</div>` + wide('go:' + m.id, st === 'ok', st === 'busy' ? 'Another mission in flight' : 'Launch · ' + fmtT(G.missionTime(m)), m.cost);
      else foot = `<div class="fact">${m.fact}</div>`;
      h += `<div class="card ${st === 'done' ? 'done' : ''}"><div class="row"><div class="grow"><div class="t">${m.n}</div><div class="d">${m.sub} · real flight: ${m.real}</div></div>${st === 'done' ? '<span class="tag" style="color:var(--ok)">Reached</span>' : ''}</div>${foot}</div>`;
    }
  } else if (s === 'sol') {
    h += '<canvas class="map" data-map="solar"></canvas><div class="d" style="margin-bottom:8px">Planets are shown where they are today. A ring marks a world where you have a base.</div>';
    const isOpen = b => S.done[STATIONS.find(s => s.id === b.st).at] ? 0 : 1;
    for (const b of [...BASES].sort((a, b) => isOpen(a) - isOpen(b))) {
      const x = STATIONS.find(s => s.id === b.st), q = G.stQuote(x.id), open = S.done[x.at];
      h += `<div class="card ${open ? '' : 'locked'}"><div class="row"><div class="grow"><div class="t">${x.n}</div><div class="d">${b.body} · ${b.au} AU · light from the Sun ${fmtT(b.au * 499)}</div></div><span class="tag">${q.lv} / ${x.mods.length}</span></div><div class="d" style="color:var(--ok)">${open ? x.txt : 'Reach ' + MISSIONS.find(m => m.id === x.at).n + ' to build here'}</div>${segBar(q.lv, x.mods.length)}${q.lv ? `<div class="d">Built: ${x.mods.slice(0, q.lv).join(', ')}</div>` : ''}${open && !q.max ? wide('st:' + x.id, q.ok, 'Build ' + x.mods[q.lv], q.cost) : ''}</div>`;
    }
  } else {
    h += '<canvas class="map" data-map="stars"></canvas><div class="d">Real stars around the Sun, seen from above the celestial equator. Rings mark 10, 20, 40 light-years (log scale). Tap a ringed star.</div>';
    const sys = SYSTEMS.find(x => x.id === ui.sys);
    if (sys) h += sysCard(sys);
    h += '<h2>Known systems<span>' + Object.keys(S.col).length + ' / ' + SYSTEMS.length + ' settled</span></h2>';
    h += SYSTEMS.map(x => `<button class="card" style="display:block;width:100%;text-align:left" data-a="sys:${x.id}"><div class="row"><div class="grow"><div class="t">${x.name}</div><div class="d">${x.ly} ly · ${x.spec} · ${x.planets.length} planet${x.planets.length > 1 ? 's' : ''}</div></div><span class="tag" style="color:${S.col[x.id] ? 'var(--ok)' : 'var(--mute)'}">${S.col[x.id] ? 'Level ' + S.col[x.id] : 'Unsettled'}</span></div></button>`).join('');
  }
  return h;
}
function sysCard(sys) {
  const v = G.voyageInfo(sys), lv = v.lv;
  let h = `<div class="card" style="border-color:var(--blue)"><div class="t">${sys.name}</div><div class="d">${sys.con} · ${sys.ly} light-years · ${sys.spec}</div><p class="d" style="margin:6px 0">${sys.note}</p>`;
  h += sys.planets.map(p => `<div class="d">● <b style="color:var(--text)">${p.n}</b> ${[p.m && (p.m > 100 ? (p.m / 317.8).toFixed(2) + ' Jupiter masses' : p.m + ' Earth masses'), p.r && p.r + ' Earth radii', p.p && 'year ' + (p.p > 1000 ? (p.p / 365.25).toFixed(1) + ' yr' : p.p + ' d')].filter(Boolean).join(' · ')}</div>`).join('');
  h += `<div class="fact">Colony bonus: +${8 * sys.planets.length}% all production per level.</div>`;
  if (S.voy && S.voy.id === sys.id) h += bar((now() - S.voy.start) / (S.voy.end - S.voy.start)) + `<div class="d">Ark under way · ${fmtT((S.voy.end - now()) / 1000)}</div>`;
  else if (!G.arkReady()) h += '<div class="d" style="color:var(--warn);margin-top:8px">Build the Ark first (Ship › Interstellar).</div>';
  else if (S.ship.engine < 5) h += '<div class="d" style="color:var(--warn);margin-top:8px">Needs a fusion drive.</div>';
  else if (sys.ly > 1000 && S.ship.engine < 6) h += '<div class="d" style="color:var(--warn);margin-top:8px">Too far for fusion. Needs the antimatter drive.</div>';
  else if (lv < 5) h += `<div class="d" style="margin-top:6px">Real trip at ${ENGINES[S.ship.engine].speed * 100}% c: ${fmt(v.years)} years</div>` + wide('voy:' + sys.id, !S.voy && G.can(v.cost), S.voy ? 'Ark is busy' : (lv ? 'Send reinforcements' : 'Send the Ark') + ' · ' + fmtT(v.sec), v.cost);
  return h + '</div>';
}

/* ---------- SHIP ---------- */
const segBar = (n, total) => '<div class="segbar">' + Array.from({length: total}, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') + '</div>';
function vShip() {
  const s = ui.sub.ship;
  let h = subs('ship', [['ship','Flagship', G.engineNext() && S.tech[G.engineNext().tech] && G.can(G.engineNext().cost)], ['ark','Interstellar']]);
  if (s === 'ship') {
    const e = G.engineNext();
    h += `<div class="card"><div class="t">Engine: ${ENGINES[S.ship.engine].n}</div><div class="d">${ENGINES[S.ship.engine].d}</div>${segBar(S.ship.engine + 1, ENGINES.length)}`;
    if (e) h += `<div class="fact">Next: <b>${e.n}</b>. ${e.d}</div>` + (S.tech[e.tech] ? wide('eng', G.can(e.cost), 'Fit new engine', e.cost) : `<div class="d" style="color:var(--warn);margin-top:6px">Research “${TECH[e.tech].n}” in the Lab first.</div>`);
    h += '</div><h2>Systems</h2>';
    for (const m of MODULES) {
      const q = G.modQuote(m.id);
      h += `<div class="card"><div class="row"><div class="n">${S.ship[m.id] || 0}</div><div class="grow"><div class="t">${m.n}</div><div class="d">${m.d}</div></div>${q.max ? '<span class="tag">Max</span>' : btn('mod:' + m.id, q.ok, 'Upgrade', q.cost)}</div></div>`;
    }
  } else {
    h += '<div class="card"><div class="t">The Ark</div><div class="d">A generation ship to carry people to other suns. Construction opens once you reach the heliopause.</div>' + bar(S.ark / ARK.length) + '</div>';
    ARK.forEach((a, i) => {
      const done = i < S.ark, cur = i === S.ark;
      h += `<div class="card ${done ? 'done' : cur ? '' : 'locked'}"><div class="t">${a.n} ${done ? '✓' : ''}</div><div class="d">${a.d}</div>${cur ? (!S.done.helio ? '<div class="d" style="color:var(--warn)">Reach the heliopause first.</div>' : a.tech && !S.tech[a.tech] ? `<div class="d" style="color:var(--warn)">Needs research: ${TECH[a.tech].n}</div>` : wide('ark', G.can(a.cost), 'Construct', a.cost)) : ''}</div>`;
    });
    if (G.arkReady()) h += '<div class="card"><div class="d">The Ark is ready. Choose a destination on Map › Stars.</div></div>';
  }
  return h;
}

/* ---------- LAB ---------- */
function vLab() {
  let h = '<div class="sub">' + BRANCHES.map(b => `<button class="${ui.branch === b.id ? 'on' : ''}" data-a="br:${b.id}">${({c:'Compute',x:'Explore'})[b.id] || b.n.split(' ')[0]}${[1,2,3,4,5,6].some(i => G.techState(b.id + i) === 'ok') ? '<em class="dot"></em>' : ''}</button>`).join('') + '</div>';
  const b = BRANCHES.find(b => b.id === ui.branch);
  h += `<h2>${b.n}<span>${Object.keys(S.tech).length} / 36 researched</span></h2>`;
  for (let i = 1; i <= 6; i++) {
    const t = TECH[b.id + i], st = G.techState(t.id);
    const eff = Object.entries(t.eff).map(([k, v]) => k === 'slots' ? `+${v} crew berth` : k === 'tap' ? `+${v} tap power, payload +10 s` : `+${Math.round(v * 100)}% ${({all:'all production', cr:'credits', metal:'metals', ice:'water ice', sci:'science', he3:'helium-3', am:'antimatter', mine:'mining', speed:'mission speed', power:'grid energy', voyage:'voyage speed', cheap:'discount', off:'offline output', colx:'colony bonus', crewx:'crew bonus'})[k] || k}`).join(', ');
    h += `<div class="card ${st === 'done' ? 'done' : st === 'locked' ? 'locked' : ''}"><div class="row"><div class="grow"><div class="t">${t.n}</div><div class="d">${t.d}</div>${eff && eff !== t.d ? `<div class="d" style="color:var(--ok)">${eff}</div>` : ''}</div>${st === 'done' ? '<span class="tag" style="color:var(--ok)">Done</span>' : btn('res:' + t.id, st === 'ok', st === 'locked' ? 'Locked' : 'Research', {sci:t.cost})}</div></div>`;
  }
  if (S.tech.x6 || S.tech[b.id + 6]) h += `<h2>Fundamental physics</h2><div class="card"><div class="row"><div class="n">${S.repeat}</div><div class="grow"><div class="t">Deeper theory</div><div class="d">+15% all production, forever repeatable</div></div>${btn('rep', G.can(G.repeatCost()), 'Research', G.repeatCost())}</div></div>`;
  return h;
}

/* ---------- HQ ---------- */
function vHQ() {
  const s = ui.sub.hq, md = G.mods();
  let h = subs('hq', [['crew','Crew'], ['era','Legacy'], ['ach','Awards'], ['set','Settings']]);
  if (s === 'crew') {
    if (!S.done.leo) return h + '<div class="card"><div class="d">Reach Low Earth Orbit to start recruiting astronauts.</div></div>';
    h += `<div class="card"><div class="row"><div class="grow"><div class="t">Astronaut corps</div><div class="d">${S.crew.length} / ${md.slots} berths · Specialist 60%, Veteran 28%, Elite 10%, Legend 2%</div></div>${S.crew.length < md.slots ? btn('rec', G.can(G.recruitCost()), 'Recruit', G.recruitCost()) : '<span class="tag">Full</span>'}</div></div>`;
    for (const c of S.crew) {
      const r = ROLES.find(r => r.id === c.role), rr = RARITY[c.r];
      const bonus = rr.p * r.m * (1 + 0.25 * (c.lv - 1));
      h += `<div class="card" style="border-left:3px solid ${rr.c}"><div class="row"><div class="grow"><div class="t">${c.name}</div><div class="d"><span style="color:${rr.c}">${rr.n}</span> ${r.n} · level ${c.lv}</div><div class="d" style="color:var(--ok)">+${Math.round(bonus * 100)}% ${r.t}</div></div>${c.lv < 10 ? btn('train:' + c.id, G.can(G.trainCost(c)), 'Train', G.trainCost(c)) : '<span class="tag">Max</span>'}<button class="icon-btn" aria-label="Dismiss" data-a="bye:${c.id}">${ui.confirm === c.id ? '?' : '×'}</button></div></div>`;
    }
  } else if (s === 'era') {
    const g = G.lpGain();
    h += `<div class="card"><div class="t">Start a new space age</div><div class="d">Return to Earth and rebuild, much faster. You keep star colonies, awards and Legacy. Each Legacy point earned gives +4% to all production, forever.</div><p style="margin-top:8px">Legacy: <b>${S.lp}</b> (+${S.lp * 4}%) · to spend: <b>${S.lpFree}</b></p><div class="d">A new era now would add <b style="color:var(--gold)">${g}</b>. ${S.done.jupiter ? '' : 'Unlocks after reaching Jupiter.'}</div>${wide('era', G.canEra(), ui.confirm === 'era' ? 'Tap again to confirm reset' : 'Begin new era (+' + g + ')')}</div><h2>Legacy perks</h2>`;
    for (const p of PERKS) {
      const lv = S.perks[p.id] || 0;
      h += `<div class="card"><div class="row"><div class="n">${lv}</div><div class="grow"><div class="t">${p.n}</div><div class="d">${p.d}</div></div>${lv >= p.max ? '<span class="tag">Max</span>' : btn('perk:' + p.id, S.lpFree >= G.perkCost(p), G.perkCost(p) + ' Legacy')}</div></div>`;
    }
  } else if (s === 'ach') {
    const n = Object.keys(S.ach).length;
    h += `<h2>Awards<span>${n} / ${ACH.length} · +${n}% production</span></h2>${ACH.map(a => `<div class="card ach ${S.ach[a.id] ? 'done' : ''}"><div class="row"><div class="grow"><div class="t">${a.n}</div><div class="d">${a.d}</div></div>${S.ach[a.id] ? '<span class="tag" style="color:var(--ok)">Earned</span>' : ''}</div></div>`).join('')}`;
  } else {
    h += cloudCard();
    h += `<div class="card"><div class="t">Auto-save ${saveFailed ? '⚠' : '✓'}</div><div class="d">${saveFailed ? 'This device is blocking storage, so progress is not being kept.' : 'Saved on this device every 5 seconds and when you leave the app. Last save ' + (savedAt ? fmtT((now() - savedAt) / 1000) + ' ago.' : 'not yet.')}</div></div>`;
    h += '<h2>Panel guide</h2>' + Object.values(GUIDE).map(g => `<div class="card"><div class="row"><div class="grow t">${g.n}</div><span class="tag imp${g.imp}">${IMP[g.imp]}</span></div><div class="d">${g.what}</div></div>`).join('');
    h += `<div class="card"><div class="t">Records</div><div class="d">Era ${S.eras + 1} · ${fmt(S.taps)} launches tapped · ${S.signals} signals caught · playing for ${fmtT((now() - S.start) / 1000)}<br>Offline: ${Math.round(md.offline * 100)}% output for up to ${md.capH} h</div></div>`;
    h += `<div class="card"><div class="t">Back up your save</div><div class="d">Copy this code somewhere safe. To restore, paste a code and tap Load.</div><textarea id="io" spellcheck="false" placeholder="Save code"></textarea>${wide('export', true, 'Show my save code')}${wide('import', true, 'Load pasted code')}</div>`;
    h += `<div class="card">${wide('wipe', false, ui.confirm === 'wipe' ? 'Tap again to erase everything' : 'Erase save and restart')}</div>`;
    h += '<div class="card"><div class="t">Data sources</div><div class="d">Stars: HYG Database v4.1 (CC BY-SA 4.0). Exoplanets: Open Exoplanet Catalogue (MIT); Barnard’s Star planets from Basant et al. 2025. Flight times, costs and crew are simplified for play. Independent fan project, not affiliated with or endorsed by NASA.</div></div>';
  }
  return h;
}

function cloudCard() {
  let h = '<div class="card" style="border-color:var(--blue)"><div class="t">Google cloud save</div>';
  if (!Cloud.available) h += '<div class="d">Available in the Android app.</div>';
  else if (Cloud.pending) h += `<div class="d">On the Google page, enter this code and allow access:</div><div class="code">${esc(Cloud.pending.code)}</div>${wide('gopen', true, 'Copy code and open Google')}${wide('gcancel', false, 'Cancel')}`;
  else if (Cloud.signedIn) h += `<div class="d">Signed in${Cloud.email ? ' as ' + esc(Cloud.email) : ''}. Syncs every minute and when you leave.${Cloud.at ? ' Last sync ' + fmtT((now() - Cloud.at) / 1000) + ' ago.' : ''}</div>${wide('gsync', true, 'Sync now')}${wide('gout', false, 'Sign out')}`;
  else if (Cloud.configured) h += '<div class="d">Keep your progress if you lose or change your phone.</div>' + wide('gin', true, 'Sign in with Google');
  else h += '<div class="d">One-time setup: create an OAuth client in Google Cloud (steps in the README), then paste its two values here.</div><input id="gid" placeholder="Client ID" autocomplete="off" spellcheck="false"><input id="gsecret" placeholder="Client secret" autocomplete="off" spellcheck="false">' + wide('gconf', true, 'Save keys');
  if (Cloud.st.status) h += `<div class="d" style="color:var(--gold);margin-top:6px">${esc(Cloud.st.status)}</div>`;
  return h + '</div>';
}
function showConflict() {
  const k = Cloud.st.conflict; if (!k) return;
  const line = (s, t) => `${new Date(t).toLocaleString()}<br>Era ${s.eras + 1} · ${Object.keys(s.done).length} destinations · ${Object.keys(s.col).length} colonies · ${fmt(s.life.cr || 0)} credits earned`;
  $('#modal>div').innerHTML = `<h3>Which save?</h3><p><b>Google Drive</b><br>${line(k.data.state, k.data.savedAt)}</p><p><b>This device</b><br>${line(S, S.last)}</p><p class="d">The other one will be replaced.</p><button class="buy wide ok" data-a="gcloud"><strong>Use Google Drive save</strong></button><button class="buy wide" data-a="gdevice"><strong>Keep this device</strong></button>`;
  $('#modal').style.display = 'grid';
}

/* ---------- canvas maps ---------- */
const PLANETS = [ /* L0: mean longitude at J2000 (deg), period in days */
  {n:'Mercury',au:0.39,c:'#b5a99a',L0:252.25,P:87.969,yr:'88 d',info:'no moons'},
  {n:'Venus',au:0.72,c:'#e8c27a',L0:181.98,P:224.701,yr:'225 d',info:'surface about 465 °C'},
  {n:'Earth',au:1,c:'#4c9bff',L0:100.46,P:365.256,yr:'365 d',info:'home'},
  {n:'Mars',au:1.52,c:'#e0633c',L0:355.45,P:686.98,yr:'687 d',info:'2 moons'},
  {n:'Ceres',au:2.77,c:'#9aa0a8',L0:null,P:1680,yr:'4.6 yr',info:'dwarf planet'},
  {n:'Jupiter',au:5.2,c:'#d9a878',L0:34.40,P:4332.59,yr:'11.9 yr',info:'largest planet'},
  {n:'Saturn',au:9.54,c:'#e6cf8f',L0:49.94,P:10759.2,yr:'29.5 yr',info:'rings mostly water ice'},
  {n:'Uranus',au:19.2,c:'#8fd8d8',L0:313.23,P:30688.5,yr:'84 yr',info:'tipped on its side'},
  {n:'Neptune',au:30.1,c:'#5577ee',L0:304.88,P:60182,yr:'165 yr',info:'found by calculation, 1846'},
];
function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d);
  if (cv.width !== w) { cv.width = w; cv.height = w; }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, r.width, r.width);
  return [c, r.width];
}
function drawSolar(cv) {
  const [c, w] = fit(cv), m = w / 2, R = a => 16 + Math.pow(a / 30.1, 0.45) * (m - 30);
  const days = (now() - Date.UTC(2000, 0, 1, 12)) / 86400e3;
  c.font = '10px PlexCond, sans-serif'; c.textAlign = 'center';
  c.fillStyle = '#d8b774'; c.beginPath(); c.arc(m, m, 6, 0, 7); c.fill();
  c.fillStyle = '#56627e';
  for (let i = 0; i < 240; i++) { const a = i * 2.39996, r = R(2.2 + (i * 0.618 % 1) * 1.1); c.fillRect(m + Math.cos(a) * r, m + Math.sin(a) * r, 1, 1); }
  for (const p of PLANETS) {
    const r = R(p.au), known = p.L0 !== null;
    c.strokeStyle = '#22272f'; c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke();
    if (!known) continue;
    const a = (p.L0 + 360 * days / p.P) * Math.PI / 180, x = m + Math.cos(a) * r, y = m - Math.sin(a) * r;
    c.fillStyle = p.c; c.beginPath(); c.arc(x, y, p.au > 5 && p.au < 10 ? 6 : 4, 0, 7); c.fill();
    const base = BASES.find(b => b.body === p.n || (p.n === 'Earth' && b.body === 'Earth orbit'));
    if (base && (S.st[base.st] || (p.n === 'Earth' && S.st.gate))) { c.strokeStyle = '#c8733f'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke(); }
    c.fillStyle = '#9aa1ab'; c.fillText(p.n, Math.max(24, Math.min(w - 24, x)), y - 8);
  }
  if (S.mis) { const p = (now() - S.mis.start) / (S.mis.end - S.mis.start); c.fillStyle = '#c8733f'; c.textAlign = 'left'; c.fillText('▲ ' + MISSIONS.find(x => x.id === S.mis.id).n + ' ' + Math.floor(Math.min(1, p) * 100) + '%', 10, w - 10); }
}
const SPC = {O:'#9bb8ff',B:'#aabfff',A:'#cad7ff',F:'#f8f7ff',G:'#fff0c8',K:'#ffd2a1',M:'#ff9d7a',D:'#dfe6ff'};
function starXY(s, m) {
  const d = Math.hypot(s.x, s.y) || 1;
  const r = Math.min(1, Math.log(1 + s.ly / 6) / Math.log(1 + 80 / 6)) * (m - 18);
  return [m + s.x / d * r, m - s.y / d * r];
}
function drawStars(cv) {
  const [c, w] = fit(cv), m = w / 2;
  c.font = '10px PlexCond, sans-serif'; c.textAlign = 'center';
  for (const ly of [10, 20, 40]) { const r = Math.log(1 + ly / 6) / Math.log(1 + 80 / 6) * (m - 18); c.strokeStyle = '#22272f'; c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke(); c.fillStyle = '#4a5775'; c.fillText(ly + ' ly', m, m + r - 3); }
  for (const s of SKY) { const [x, y] = starXY({x:s[0], y:s[1], ly:Math.hypot(s[0], s[1], s[2])}, m); c.globalAlpha = 0.45; c.fillStyle = SPC[s[3]] || '#ff9d7a'; const z = Math.max(0.8, 2.6 - s[5] / 6); c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  c.fillStyle = '#ffd166'; c.beginPath(); c.arc(m, m, 4, 0, 7); c.fill(); c.fillText('Sun', m, m - 7);
  for (const s of SYSTEMS) {
    const [x, y] = starXY(s, m), sel = ui.sys === s.id;
    c.fillStyle = SPC[s.spec[0]] || '#ff9d7a'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
    c.strokeStyle = S.col[s.id] ? '#8fae8b' : sel ? '#c8733f' : '#7e9cb8'; c.lineWidth = sel ? 2 : 1; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); c.lineWidth = 1;
    if (sel || S.col[s.id] || s.ly < 9) { c.fillStyle = '#dbe4f8'; c.fillText(s.name, x, y - 10); }
    if (S.voy && S.voy.id === s.id) { const p = Math.min(1, (now() - S.voy.start) / (S.voy.end - S.voy.start)); c.strokeStyle = '#c8733f'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(m, m); c.lineTo(x, y); c.stroke(); c.setLineDash([]); c.fillStyle = '#c8733f'; c.beginPath(); c.arc(m + (x - m) * p, m + (y - m) * p, 4, 0, 7); c.fill(); }
  }
}

/* ---------- DOM patching ---------- */
function morph(from, to) {
  const a = from.childNodes, b = to.childNodes;
  for (let i = 0; i < b.length; i++) {
    const n = b[i], o = a[i];
    if (!o) from.appendChild(n.cloneNode(true));
    else if (o.nodeName !== n.nodeName) from.replaceChild(n.cloneNode(true), o);
    else if (n.nodeType === 3) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
    else if (o.nodeName === 'TEXTAREA') continue;
    else if (o.nodeName === 'CANVAS' || o.nodeName === 'INPUT') continue;
    else {
      for (const at of [...o.attributes]) if (!n.hasAttribute(at.name)) o.removeAttribute(at.name);
      for (const at of n.attributes) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
      morph(o, n);
    }
  }
  while (from.childNodes.length > b.length) from.removeChild(from.lastChild);
}
function paint(el, html) { const t = el.cloneNode(false); t.innerHTML = html; morph(el, t); }

const ICONS = {
  base:['Base','M3 21h18M6 21v-7l6-4 6 4v7M10 21v-4h4v4M12 10V3l4 2-4 2'],
  map:['Map','M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 12c0-6 20-6 20 0s-20 6-20 0M19 6h.01'],
  ship:['Ship','M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2zM8 12l-4 4v3l4-3M16 12l4 4v3l-4-3M10 18v3M14 18v3M12 9h.01'],
  lab:['Lab','M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3L14 9V3M7 15h10'],
  hq:['HQ','M12 8m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4 21c0-4 4-6 8-6s8 2 8 6']
};
const VIEWS = {base:vBase, map:vMap, ship:vShip, lab:vLab, hq:vHQ};

function launchButton(rt) {
  const c = G.charge(now()), ready = c >= 1;
  const top = ready ? Object.entries(G.payload(rt)).slice(0, 3).map(([k, v]) => `+${fmt(v)} ${RES[k].s}`).join('  ') : `+${fmt(G.tapValue(rt))} CR per tap`;
  const sub = ready ? `${G.payloadSeconds()} s of all production` : `Heavy payload in ${Math.ceil((1 - c) * 60)} s`;
  return `<button class="launch ${ready ? 'ready' : ''}" data-a="tap"><i style="width:${(c * 100).toFixed(0)}%"></i><span>${ready ? 'LAUNCH PAYLOAD' : 'LAUNCH'}</span><small>${top} · ${sub}</small></button>`;
}
function render() {
  const rt = G.rates();
  const show = ['cr','metal','ice','sci','he3','am'].filter(k => k === 'cr' || k === 'sci' || S.life[k] > 0 || (k === 'metal' && S.done.leo) || (k === 'ice' && S.done.leo));
  paint($('#res'), show.map(k => `<div class="r"><small style="color:${RES[k].c}">${RES[k].n}</small><b>${fmt(S.res[k])}</b><i>+${fmt(rt.r[k])}/s</i></div>`).join(''));
  const fly = S.mis ? `<small>Mission</small>${fmtT((S.mis.end - now()) / 1000)}` : '';
  paint($('#goal'), `<b>NEXT</b><span>${G.objective()}</span><em>${S.boost > now() ? '<small>Flare</small>×2' : fly}</em>`);
  paint($('#dock'), ui.tab === 'base' ? launchButton(rt) : '');
  document.body.classList.toggle('docked', ui.tab === 'base');
  const dots = {
    base: G.upgradesAvailable().some(u => G.can(u.cost)) || (S.done.neo && G.idle() > 0),
    map: MISSIONS.some(m => G.missionState(m) === 'ok'),
    ship: !!(G.engineNext() && S.tech[G.engineNext().tech] && G.can(G.engineNext().cost)),
    lab: Object.keys(TECH).some(id => G.techState(id) === 'ok'), hq:false};
  paint($('#nav'), Object.entries(ICONS).map(([id, [n, d]]) => `<button class="${ui.tab === id ? 'on' : ''}" data-a="tab:${id}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${n}${dots[id] ? '<em class="dot"></em>' : ''}</button>`).join(''));
  const view = $('#view'), key = ui.tab + ui.sub[ui.tab];
  // the guide goes under the sub-tab bar
  let html = VIEWS[ui.tab](rt);
  const at = html.indexOf('<div class="sub">'), end = html.indexOf('</div>', at) + 6;
  html = html.slice(0, end) + guideCard() + html.slice(end);
  if (view.dataset.key !== key) { view.innerHTML = html; view.dataset.key = key; view.scrollTop = 0; ui.guide = false; }
  else paint(view, html);
  const cv = view.querySelector('canvas');
  if (cv) (cv.getAttribute('data-map') === 'solar' ? drawSolar : drawStars)(cv);
}

/* ---------- feedback ---------- */
function toast(msg, type = '') {
  const box = $('#toasts'), t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => t.remove(), 3200);
}
function modal(html) { if (Cloud.st.conflict) return; $('#modal>div').innerHTML = html + '<button class="buy wide ok" data-a="close"><strong>Continue</strong></button>'; $('#modal').style.display = 'grid'; }
function drain() {
  for (const e of G.events) {
    if (e.type === 'mission') { const m = MISSIONS.find(m => m.id === e.msg); modal(`<h3>${m.n} reached</h3><p>${gotHTML(e.reward)}</p><p>All production +4%, permanently</p><div class="fact" style="text-align:left">${m.fact}</div>`); }
    else if (e.type === 'colony') { const s = SYSTEMS.find(s => s.id === e.msg); modal(`<h3>${s.name}</h3><p>The Ark has arrived, ${s.ly} light-years from home. Colony level ${S.col[s.id]}.</p><p>+${8 * s.planets.length}% all production per level</p>`); }
    else toast(e.msg, e.type);
  }
  G.events.length = 0;
}

/* ---------- input ---------- */
const ACTIONS = {
  tab:v => { ui.tab = v; }, sub:v => { ui.sub[ui.tab] = v; }, br:v => { ui.branch = v; }, mode:v => { ui.mode = v === 'max' ? v : +v; },
  sys:v => { ui.sys = v; $('#view').scrollTop = 0; },
  fac:v => G.buyFac(v, ui.mode), up:v => G.buyUp(v), drone:() => G.buyDrone(ui.mode), add:v => G.assign(v, 1), rm:v => G.assign(v, -1), auto:() => G.autoFill(),
  go:v => G.launch(v, now()) && toast('Liftoff!'), eng:() => G.upgradeEngine(), mod:v => G.buyMod(v), st:v => G.buildStation(v), ark:() => G.buildArk(),
  voy:v => G.depart(v, now()) && toast('The Ark is under way'), res:v => G.research(v), rep:() => G.buyRepeat(),
  rec:() => G.recruit(), train:v => G.train(v), perk:v => G.buyPerk(v),
  bye:(v, c) => { if (c === v) G.dismiss(v); else return v; },
  era:(v, c) => { if (!G.canEra()) return; if (c === 'era') { G.newEra(now()); ui.tab = 'base'; save(); } else return 'era'; },
  wipe:(v, c) => { if (c !== 'wipe') return 'wipe'; wiped = true; Cloud.forget(); try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); },
  export:() => { const t = $('#io'); t.value = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); t.select(); try { document.execCommand('copy'); toast('Save code copied'); } catch (e) {} },
  import:() => { try { const s = JSON.parse(decodeURIComponent(escape(atob($('#io').value.trim())))); if (s.v !== 1) throw 0; Cloud.forget(); Object.assign(S, newState(now()), s); toast('Save loaded'); save(); } catch (e) { toast('That code is not valid'); } },
  close:() => { $('#modal').style.display = 'none'; },
  about:() => { ui.guide = true; }, gotit:() => { S.seen[guideKey()] = 1; ui.guide = false; },
  gin:() => { Cloud.signIn(); }, gopen:() => Cloud.openPage(), gcancel:() => Cloud.cancel(), gsync:() => { Cloud.sync(); }, gout:() => Cloud.signOut(),
  gconf:() => { const id = $('#gid').value.trim(), secret = $('#gsecret').value.trim(); if (id && secret) Cloud.configure(id, secret); else toast('Paste both values'); },
  gcloud:() => { ACTIONS.close(); Cloud.resolve(true); }, gdevice:() => { ACTIONS.close(); Cloud.resolve(false); }
};
function act(el, x, y) {
  const [a, v] = el.getAttribute('data-a').split(':');
  if (a === 'tap') {
    const r = G.tap(now()), f = document.createElement('div');
    f.className = 'float'; f.textContent = r.heavy ? 'Payload delivered' : '+' + fmt(r.got.cr);
    f.style.left = Math.min(x - 14, innerWidth - (r.heavy ? 140 : 70)) + 'px'; f.style.top = (y - 30) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 800);
    if (navigator.vibrate) navigator.vibrate(8);
  } else ui.confirm = ACTIONS[a](v, ui.confirm) || null;
  drain(); render();
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (el) return act(el, e.clientX, e.clientY);
  const cv = e.target.closest('canvas[data-map=stars]');
  if (cv) {
    const r = cv.getBoundingClientRect(), m = r.width / 2;
    let best = null, bd = 28;
    for (const s of SYSTEMS) { const [x, y] = starXY(s, m), d = Math.hypot(x - e.clientX + r.left, y - e.clientY + r.top); if (d < bd) { bd = d; best = s.id; } }
    if (best) { ui.sys = best; render(); }
  }
});
/* Android back button: close dialog, else return to Base. Returns true when handled. */
window.gameBack = () => {
  if ($('#modal').style.display === 'grid') { if (!Cloud.st.conflict) ACTIONS.close(); return true; }
  if (ui.tab !== 'base') { ui.tab = 'base'; render(); return true; }
  return false;
};

/* ---------- signals, backdrop, loop ---------- */
const SIGNALS = [['cr','SPONSOR'],['data','BURST'],['rock','COMET'],['storm','FLARE']];
let sigKind = null, sigAt = now() + 100e3, sigUntil = 0;
$('#signal').onclick = () => { if (!sigKind) return; toast(G.claimSignal(sigKind), 'big'); sigKind = null; $('#signal').style.display = 'none'; render(); };
function signals(t) {
  if (!sigKind && t > sigAt) {
    const [k, ic] = SIGNALS[Math.floor(Math.random() * SIGNALS.length)];
    sigKind = k; sigUntil = t + 20e3; const el = $('#signal'); el.textContent = ic; el.style.display = 'grid'; el.style.top = (30 + Math.random() * 40) + '%';
    sigAt = t + 150e3 + Math.random() * 150e3;
  } else if (sigKind && t > sigUntil) { sigKind = null; $('#signal').style.display = 'none'; }
}
function backdrop() {
  const cv = $('#stars'), c = cv.getContext('2d'); cv.width = innerWidth; cv.height = innerHeight;
  let s = 42; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 170; i++) { c.globalAlpha = 0.15 + r() * 0.6; c.fillStyle = r() < 0.15 ? '#9ec5ff' : '#fff'; c.fillRect(r() * cv.width, r() * cv.height, r() < 0.06 ? 2 : 1, 1); }
}
addEventListener('resize', backdrop);

function welcomeBack(o) {
  if (!o) return;
  const got = Object.entries(o.got).map(([k, v]) => `<p style="color:${RES[k].c}">+${fmt(v)} ${RES[k].n}</p>`).join('');
  if (got) modal(`<h3>Welcome back, Director</h3><p>Away ${fmtT(o.away)}. Your crews worked ${fmtT(o.counted)} at ${Math.round(o.eff * 100)}%.</p>${got}`);
}

let lastSave = 0, lastFact = now(), lastCloud = 0;
function loop() {
  const t = now();
  if (t - S.last > 60e3) welcomeBack(G.offline(t)); else G.tick(t);
  signals(t); drain(); render();
  if (t - lastSave > 5000) { save(); lastSave = t; }
  if (t - lastCloud > 60e3 && !document.hidden) { lastCloud = t; Cloud.sync(); }
  if (t - lastFact > 240e3) { toast(FACTS[Math.floor(Math.random() * FACTS.length)]); lastFact = t; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) window.gameSave(); else { Cloud.poll(); loop(); } });
addEventListener('pagehide', save);
backdrop();
welcomeBack(G.offline(now()));
if (fresh) modal('<h3>STARFARER</h3><p>You run a young space agency. Start with one ground station. Finish with people living around other stars.</p><p>Tap <b>LAUNCH</b> to earn credits. Every 60 seconds it carries a heavy payload. Build facilities that earn while you are away, and follow the <b style="color:var(--acc)">NEXT</b> line at the top.</p>');
drain(); render();
setInterval(loop, 250);
