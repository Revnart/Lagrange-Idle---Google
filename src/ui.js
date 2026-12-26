/* UI: renders HTML strings and patches the DOM in place so taps are never lost. */
const SAVE_KEY = 'starfall.save.v1';
const THEME_KEY = 'lagrange.theme.v1';
const NOTIF_KEY = 'lagrange.notif.v1';
const VER_KEY = 'lagrange.version.v1';
const INFO_KEY = 'lagrange.panelinfo.v1';
let panelInfo = true;
try { panelInfo = localStorage.getItem(INFO_KEY) !== '0'; } catch (e) {}
/* On/off choices made in ⚙ › Settings. Kept per device, outside the save file. */
const PREF_KEY = 'lagrange.prefs.v1';
const prefs = {starPlan:true, haptics:true, tapBuzz:true, anim:true, maps3d:true, stars:true, floats:true, awake:false, popups:true, welcome:true, facts:true, swipe:true, nMis:true, nVoy:true, nSkill:true, orbitron:false};
try { const p = JSON.parse(localStorage.getItem(PREF_KEY)) || {}; for (const k in prefs) if (typeof p[k] === 'boolean') prefs[k] = p[k]; } catch (e) {}
/* Short, soft pulses (ms on, pause, on…). The browser ignores them on devices without a motor. */
const BUZZ = {tap:8, soft:12, payload:[18, 60, 28], signal:[10, 50, 10], done:[20, 90, 20], big:[25, 80, 25, 80, 40]};
function buzz(kind) {
  if (!prefs.haptics || document.hidden || !navigator.vibrate) return;
  try { navigator.vibrate(BUZZ[kind]); } catch (e) {}
}
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const now = () => Date.now();

const THEMES = [
  {id:'lagrange', n:'Lagrange Blue', sw:['#090b0e','#557d91','#a98449']},
  {id:'dark-plus', n:'Dark+ (VS Code)', sw:['#1e1e1e','#3794ff','#4ec9b0']},
  {id:'one-dark', n:'One Dark Pro', sw:['#282c34','#61afef','#98c379']},
  {id:'dracula', n:'Dracula', sw:['#282a36','#bd93f9','#50fa7b']},
  {id:'monokai', n:'Monokai', sw:['#272822','#f92672','#a6e22e']},
  {id:'nord', n:'Nord', sw:['#2e3440','#88c0d0','#a3be8c']},
  {id:'solarized', n:'Solarized Dark', sw:['#002b36','#268bd2','#859900']},
  {id:'gruvbox', n:'Gruvbox Dark', sw:['#282828','#fabd2f','#b8bb26']},
  {id:'tokyo', n:'Tokyo Night', sw:['#1a1b26','#7aa2f7','#9ece6a']},
  {id:'catppuccin', n:'Catppuccin Mocha', sw:['#1e1e2e','#cba6f7','#a6e3a1']},
  {id:'light-plus', n:'Light+ (VS Code)', sw:['#f3f3f3','#0066b8','#147a56']},
  {id:'astro-red', n:'Astro Red (Night)', sw:['#000000','#e60000','#850000']}
];
let curTheme = 'lagrange';
try { const t = localStorage.getItem(THEME_KEY); if (THEMES.some(x => x.id === t)) curTheme = t; } catch (e) {}
const TC = {acc:'#557d91', line:'#1f252b', text:'#c4cad1', mute:'#7d858e', ok:'#7d9479', blue:'#5d7c90', star1:'#ffffff', star2:'#9ec5ff', bg:'#090b0e'};
function applyTheme(id, persist = true) {
  if (!THEMES.some(x => x.id === id)) id = 'lagrange';
  curTheme = id;
  if (id === 'lagrange') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', id);
  if (persist) try { localStorage.setItem(THEME_KEY, id); } catch (e) {}
  const cs = getComputedStyle(document.documentElement), g = (k, d) => cs.getPropertyValue(k).trim() || d;
  TC.acc = g('--map-acc', TC.acc); TC.line = g('--map-line', TC.line); TC.text = g('--map-text', TC.text);
  TC.mute = g('--map-mute', TC.mute); TC.ok = g('--map-ok', TC.ok); TC.blue = g('--map-blue', TC.blue);
  TC.star1 = g('--star1', '#ffffff'); TC.star2 = g('--star2', '#9ec5ff'); TC.bg = g('--bg', '#0a0c0f');
  const mt = $('meta[name="theme-color"]'); if (mt) mt.setAttribute('content', TC.bg);
}

let notifOn = false, notifMsg = '', notifTimer = null, notifVoyTimer = null, notifSkillTimer = null, lastNotifId = '';
try { notifOn = localStorage.getItem(NOTIF_KEY) === '1'; } catch (e) {}
/* In the Android app the phone itself shows the alert (Native bridge + Android alarms); in a browser the Notification API is used. */
const hasNative = () => typeof Native !== 'undefined' && !!Native.schedule;
const notifSupported = () => hasNative() || typeof Notification !== 'undefined';
const notifPerm = () => hasNative() ? Native.notifState() : typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';
const notifActive = () => notifOn && notifPerm() === 'granted';
const saveNotif = () => { try { localStorage.setItem(NOTIF_KEY, notifOn ? '1' : '0'); } catch (e) {} };
const MAX_QUEUE = 2 + PERKS.find(p => p.id === 'syllabus').max; /* tech + skill + perk levels */
let lastSyncEnds = {mis:0, voy:0, skill:0};
function syncNative() {
  if (!hasNative()) return;
  const plan = {};
  if (notifActive() && !(BETA_ON && gameSpeed !== 1)) {
    if (prefs.nMis && S.mis) { const m = MISSIONS.find(m => m.id === S.mis.id); if (m) plan.mis = [Math.round(S.mis.end), 'Lagrange Idle — Mission complete', `${m.n} reached. Time to plan the next one.`]; }
    if (prefs.nVoy && S.voy) { const y = SYSTEMS.find(x => x.id === S.voy.id); if (y) plan.voy = S.voy.ret ? [Math.round(S.voy.end), 'Lagrange Idle — Ark returned', `Back at Sol from ${y.name} and ready to launch.`] : [Math.round(S.voy.end), 'Lagrange Idle — Ark arrived', `${y.name} reached. Returning to Sol.`]; }
    if (prefs.nSkill && S.training && SKILL[S.training.id]) { const k = SKILL[S.training.id]; plan.skill = [Math.round(S.training.end), 'Lagrange Idle — Skill trained', `${k.n} reached rank ${(S.skills[k.id] || 0) + 1} of ${k.max}.`]; }
  }
  const later = notifActive() && !(BETA_ON && gameSpeed !== 1) && prefs.nSkill ? G.queuePlan().slice(1) : [];
  const qKeys = Array.from({length: MAX_QUEUE}, (_, i) => 'skillq' + i);
  qKeys.forEach((k, i) => { const x = later[i]; if (x) plan[k] = [Math.round(x.end), 'Lagrange Idle — Skill trained', `${SKILL[x.id].n} reached rank ${x.lv} of ${SKILL[x.id].max}.`]; });
  for (const k of ['mis', 'voy', 'skill', ...qKeys]) {
    lastSyncEnds[k] = plan[k] ? plan[k][0] : 0;
    try { if (plan[k]) Native.schedule(k, plan[k][1], plan[k][2], plan[k][0]); else Native.cancel(k); } catch (e) {}
  }
}
window.gameSyncNotifs = () => scheduleNotifs();
window.nativeNotifResult = r => {
  if (r === 'granted') { notifOn = true; saveNotif(); notifMsg = ''; scheduleNotifs(); toast('Notifications on'); }
  else { notifOn = false; saveNotif(); notifMsg = 'Notifications are blocked. Allow them for Lagrange Idle in Android Settings › Apps › Notifications.'; }
  render();
};
function scheduleNotifs() {
  clearTimeout(notifTimer); clearTimeout(notifVoyTimer); clearTimeout(notifSkillTimer);
  notifTimer = notifVoyTimer = notifSkillTimer = null;
  syncNative();
  if (!notifActive()) return;
  const t = now(), sp = BETA_ON ? gameSpeed : 1;
  if (prefs.nMis && S.mis) notifTimer = setTimeout(() => loop(), Math.max(0, (S.mis.end - t) / sp) + 150);
  if (prefs.nVoy && S.voy) notifVoyTimer = setTimeout(() => loop(), Math.max(0, (S.voy.end - t) / sp) + 150);
  if (prefs.nSkill && S.training) notifSkillTimer = setTimeout(() => loop(), Math.max(0, (S.training.end - t) / sp) + 150);
}
function sendNotif(title, body, tag, force = false, tab = 'map', sub = null) {
  if (!notifActive()) return false;
  if (hasNative()) {
    // Android shows it (alarm). A test is scheduled a few seconds ahead so you can leave the app first.
    if (force) { try { Native.schedule('test', title, body, now() + 5000); return true; } catch (e) {} }
    return false;
  }
  if (!force && !document.hidden && document.hasFocus()) return false;
  if (tag && !force && lastNotifId === tag) return false;
  if (tag && !force) lastNotifId = tag;
  try {
    const n = new Notification(title, {body, tag: tag || 'lagrange-idle'});
    n.onclick = () => { try { window.focus(); } catch (e) {} n.close(); ui.tab = tab; if (sub) ui.sub[tab] = sub; render(); };
    return true;
  } catch (e) {
    notifMsg = 'Notifications are unavailable in this browser context.';
    return false;
  }
}
async function toggleNotif() {
  notifMsg = '';
  if (!notifSupported()) { notifMsg = 'System notifications are not supported in this browser.'; render(); return; }
  if (hasNative() && !notifActive()) {
    const st = Native.notifState();
    if (st === 'granted') { window.nativeNotifResult('granted'); return; }
    if (st === 'default') { Native.askNotify(); return; }
    window.nativeNotifResult('denied'); return;
  }
  if (notifActive()) {
    notifOn = false; saveNotif(); scheduleNotifs(); toast('Mission notifications off'); render(); return;
  }
  let p = notifPerm();
  if (p === 'default') {
    try {
      p = await new Promise(res => {
        const r = Notification.requestPermission(res);
        if (r && typeof r.then === 'function') r.then(res, () => res('denied'));
      });
    } catch (e) { p = 'denied'; }
  }
  if (p === 'granted') {
    notifOn = true; saveNotif(); scheduleNotifs(); toast('Mission notifications on');
  } else {
    notifOn = false; saveNotif();
    notifMsg = 'Blocked by the browser. Allow notifications in site settings (or open the app in a separate tab).';
  }
  render();
}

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
window.gameSave = () => { save(); syncNative(); Cloud.sync(); };
Cloud.init({
  read:() => ({savedAt: now(), state: S}),
  write:d => { if (d && d.state && d.state.v === 1) { Object.assign(S, newState(now()), d.state); save(); scheduleNotifs(); } },
  changed:() => { if (typeof render === 'function') { showConflict(); render(); } }
});

const ui = {guide:false, tab:'base', sub:{base:'fac', map:'mis', ship:'ship', lab:'tech', hq:'crew', sys:'set'}, mode:1, sys:null, branch:'p', skBranch:'ops', skSel:{}, confirm:null};

/* ---------- helpers ---------- */
const rCol = k => `var(--r-${k},${RES[k].c})`;
const rarCol = i => `var(--rar-${i},${RARITY[i].c})`;
const costHTML = c => G.free ? '<span class="cost"><span style="color:var(--warn)">Free</span></span>'
  : '<span class="cost">' + Object.entries(c).map(([k, v]) =>
    `<span class="${S.res[k] >= v ? '' : 'no'}" style="${S.res[k] >= v ? 'color:' + rCol(k) : ''}">${fmt(v)} ${RES[k].s}</span>`).join('') + '</span>';
const btn = (act, ok, label, cost) => `<button class="buy ${ok ? 'ok' : ''}" data-a="${act}"><strong>${label}</strong>${cost ? costHTML(cost) : ''}</button>`;
const wide = (act, ok, label, cost) => `<button class="buy wide ${ok ? 'ok' : ''}" data-a="${act}"><strong>${label}</strong>${cost ? costHTML(cost) : ''}</button>`;
const SUBI = { /* line icons for the sub-tabs (24 px grid) */
  fac:'M3 21V10l6 4v-4l6 4V5h3v16zM3 21h18',
  mine:'M12 3l6 3 3 6-3 6-6 3-6-3-3-6 3-6zM10 10h.01M14 13h.01M11 15h.01',
  up:'M7 18l5-5 5 5M7 12l5-5 5 5',
  mis:'M5 21V4M5 4h11l-2.5 4L16 12H5',
  sol:'M4 19a8 8 0 0 1 16 0zM12 11V5l3.5 1.5L12 8M2 21.5h20',
  star:'M12 3l2.6 6 6.4.6-4.9 4.2 1.5 6.3-5.6-3.2-5.6 3.2 1.5-6.3L3 9.6 9.4 9z',
  ship:'M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2zM8 15l-3 3M16 15l3 3M12 15v5',
  ark:'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
  tech:'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
  skill:'M12 5m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M18 19m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 7v5M12 12L6 17M12 12l6 5',
  crew:'M9 8m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 20c0-3 3-5 6-5s6 2 6 5M17 6a3 3 0 0 1 0 6M18 15c2 .5 3 2.5 3 5',
  era:'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5',
  ach:'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M10 17h4',
  stat:'M5 20V10M12 20V4M19 20v-7',
  set:'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4',
  help:'M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01'
};
const GEAR = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z';
const BACK_ICON = 'M15 18l-6-6 6-6';
const subs = (tab, list) => '<div class="sub">' + list.map(([id, n, dot]) =>
  `<button class="${ui.sub[tab] === id ? 'on' : ''}" data-a="sub:${id}">${SUBI[id] ? `<svg viewBox="0 0 24 24"><path d="${SUBI[id]}"/></svg>` : ''}<span>${n}</span>${dot ? '<em class="dot"></em>' : ''}</button>`).join('') + '</div>';
const gotHTML = got => Object.entries(got).map(([k, v]) => `<span style="color:${rCol(k)}">+${fmt(v)} ${RES[k].s}</span>`).join(' · ');
const seg = pin => `<div class="seg${pin ? ' pin' : ''}">${pin ? '<span class="d">Build amount</span>' : ''}` + [1, 10, 'max'].map(m => `<button class="${ui.mode === m ? 'on' : ''}" data-a="mode:${m}">×${m}</button>`).join('') + '</div>';
const pct = x => (x * 100 < 10 ? (x * 100).toFixed(1) : Math.round(x * 100)) + '%';
const fmtD = v => v > 0 && v < 1 ? (v < 0.01 ? '&lt;0.01' : String(+v.toFixed(2))) : fmt(v);
const fmtPct = x => x < 0.0005 ? '+&lt;0.1%' : (x < 0.999 && Math.round(x * 100) === 100 ? '+99.9%' : '+' + pct(x));
const fmtMul = x => x < 10 ? String(+x.toFixed(2)) : x < 100 ? String(+x.toFixed(1)) : fmt(x);
const bar = p => `<div class="bar"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div>`;
const droneFree = () => ROCKS.filter(a => S.done[a.at]).reduce((t, a) => t + Math.max(0, G.slots(a) - (S.rocks[a.id] || 0)), 0);
const droneAlert = (free = droneFree()) => !!S.done.neo && G.idle() > 0 && free > 0;
const effName = {cr:'credits', metal:'metals', ice:'water ice', sci:'science', he3:'helium-3', am:'antimatter'};

/* ---------- guides ---------- */
const guideKey = () => (ui.tab === 'sys' ? 'hq' : ui.tab) + '.' + ui.sub[ui.tab]; /* the ⚙ panel keeps its old hq.* guide keys */
function guideCard() {
  const k = guideKey(), g = GUIDE[k];
  if (!panelInfo || !g) return '';
  const open = !S.seen[k] || ui.guide;
  if (!open) return `<div class="aboutrow"><button class="about" data-a="about" aria-label="About this panel">ⓘ Info</button></div>`;
  return `<div class="card guide"><div class="row"><div class="grow t">${g.n}</div><span class="tag imp${g.imp}">${IMP[g.imp]}</span></div><div class="d">${g.what}</div><div class="d"><b>How to use:</b> ${g.use}</div>${wide('gotit', true, 'Got it')}</div>`;
}

/* ---------- BASE ---------- */
const ownUp = f => f.up.filter((_, i) => S.up[f.id + '_' + i]).length;
function vBase(rt) {
  const s = ui.sub.base;
  let h = '';
  const ups = G.upgradesAvailable().sort((a, b) => Object.values(a.cost)[0] - Object.values(b.cost)[0]);
  const freeSites = droneFree();
  h = subs('base', [['fac','Facilities'], ['mine','Mining', droneAlert(freeSites)], ['up','Upgrades', ups.some(u => G.can(u.cost))]]);
  if (s === 'fac') {
    const openZ = ZONES.filter(z => G.zoneOpen(z.id));
    h += `<div class="grid-line"><span>Energy grid ${fmt(rt.energy)}</span><b>+${pct(rt.grid - 1)} all production</b></div>` + seg(true);
    for (const z of ZONES) {
      const zn = String(ZONES.indexOf(z) + 1).padStart(2, '0') + ' // ' + z.n;
      if (!G.zoneOpen(z.id)) { h += `<div class="card lockline" id="z-${z.id}">[ Locked ] ${z.n} // Fly to ${MISSIONS.find(m => m.id === z.req).n} to open</div>`; break; }
      const zf = FAC.filter(f => f.z === z.id);
      h += `<h2 id="z-${z.id}">${zn}</h2><div class="bgrid">`;
      for (const f of zf) {
        const n = S.fac[f.id] || 0, q = G.facQuote(f.id, ui.mode), next = MILES.find(m => m > n);
        const prev = [...MILES].reverse().find(m => m <= n) || 0;
        let out = Object.entries(rt.per[f.id]).map(([k, v]) => `+${fmtD(v)} ${RES[k].s}/s`);
        if (f.pow > 0) out = [`+${fmt(f.pow * G.facMult(f) * rt.md.power)} energy each`, `build: +${pct(G.gridGain(f.pow * G.facMult(f) * rt.md.power * q.n, rt.energy))} all production`];
        else out = [out.join(' · ') + ' each'];
        const oc = rCol(f.pow > 0 ? 'cr' : Object.keys(rt.per[f.id])[0] || 'cr');
        const reached = MILES.filter(m => n >= m).length, ownedUps = f.up.filter((_, i) => S.up[f.id + '_' + i]).length;
        const mile = `<div class="mile">${bar(next ? (n - prev) / (next - prev) : 1)}<span>${next ? `${n} / ${next} · ×2 at ${next}` : `${n} · all milestones`}</span></div><div class="lim">Milestones ${reached}/${MILES.length} · Upgrades ${ownedUps}/${f.up.length} · Count ∞</div>`;
        h += `<div class="card fac" id="f-${f.id}"><div class="fg"><div class="art"><i class="pic art-fac-${f.id}"></i><b class="n">${String(n).padStart(2, '0')}</b></div><div class="fi"><div class="t">${f.n}</div><div class="d d-desc">${f.d}</div></div><div class="fo"><div class="d d-out" style="color:${oc}">${out.join(' · ')}</div>${mile}</div>${btn('fac:' + f.id, q.ok, 'Build ×' + q.n, q.cost)}</div></div>`;
      }
      h += '</div>';
    }
  } else if (s === 'mine') {
    if (!S.done.neo) h += '<div class="card"><div class="t">Asteroid mining is locked</div><div class="d">Reach the Near-Earth Asteroids (Map tab) to start building mining drones.</div></div>';
    else {
      const q = G.droneQuote(ui.mode), nx = MILES.find(m => m > S.drones);
      const openRocks = ROCKS.filter(a => S.done[a.at]);
      const prio = AUTO_PRIOS.includes(S.autoPrio) ? S.autoPrio : 'rich';
      const prioLabel = {rich:'Richest', even:'Balanced', metal:RES.metal.s, ice:RES.ice.s, sci:RES.sci.s, cr:RES.cr.s, he3:RES.he3.s};
      const prioModes = ['rich', 'even'];
      const prioRes = ['metal', 'ice', 'sci', 'cr', 'he3'].filter(k => openRocks.some(a => a.y[k] > 0));
      const prioBtn = k => `<button class="${prio === k ? 'on' : ''}" data-a="aprio:${k}"${RES[k] ? ` style="--pc:${rCol(k)}"` : ''}>${prioLabel[k]}</button>`;
      const prioRow = `<div class="prio"><div class="prio-lbl">Priority</div><div class="prio-top">${prioModes.map(prioBtn).join('')}</div>${prioRes.length ? `<div class="prio-res" style="grid-template-columns:repeat(${prioRes.length},minmax(0,1fr))">${prioRes.map(prioBtn).join('')}</div>` : ''}</div>`;
      h += seg() + `<div class="card"><div class="row"><div class="n">${S.drones}</div><div class="grow"><div class="t">Mining drones</div><div class="d">${G.idle()} idle${G.idle() > 0 && freeSites === 0 ? ' (all sites full)' : ''}${nx ? ' · fleet yield ×2 at ' + nx : ''}</div><div class="d">Fleet milestones ${MILES.filter(m => S.drones >= m).length}/${MILES.length} · drone count ∞</div></div>${btn('drone', q.ok, 'Build ×' + q.n, q.cost)}</div><button class="buy wide auto ${!S.autoAssign || (G.idle() > 0 && freeSites > 0) ? 'ok' : ''}" data-a="auto"><strong>Auto-assign: <b>${S.autoAssign ? 'ON' : 'OFF'}</b> · ${prioLabel[prio]}</strong></button>${prioRow}</div><h2>Asteroid targets // Harvest logistics</h2><div class="bgrid">`;
      for (const a of ROCKS) {
        const open = S.done[a.at], n = S.rocks[a.id] || 0;
        const y = Object.entries(a.y).map(([k, v]) => `${fmt(v * rt.md.mult[k] * rt.md.mine * G.droneMult() * rt.grid)} ${RES[k].s}`).join(', ');
        h += `<div class="card rockrow ${open ? '' : 'locked'}"><div class="rg"><button type="button" class="art rock" data-a="rock:${a.id}" aria-label="About ${a.n}"><i class="pic art-rock-${a.id}"></i></button><div class="ri"><div class="t">${a.n}</div><div class="d">${a.t}<br>${a.km} km · ${a.au} AU</div></div><div class="d d-out">${open ? y + ' /s per drone' : 'Reach ' + MISSIONS.find(m => m.id === a.at).n}</div>${open ? `<div class="stepper"><button class="icon-btn" data-a="rm:${a.id}">−</button><div class="n">${n}<div class="d">/${G.slots(a)}</div></div><button class="icon-btn" data-a="add:${a.id}">+</button></div>` : ''}</div></div>`;
      }
      h += '</div>';
    }
  } else {
    const pb = (cost, gains) => {
      const ks = Object.keys(cost).filter(k => cost[k] > 0);
      if (!ks.length || !ks.every(k => gains[k] > 0)) return '';
      const sec = Math.max(...ks.map(k => cost[k] / gains[k]));
      return isFinite(sec) && sec > 0 && sec < 365 * 86400 ? `Pays back in ${fmtT(sec)}` : '';
    };
    const has = l => l.filter(u => S.up[u.id]).length;
    h += `<div class="d" style="margin-bottom:6px">Installed ${Object.keys(S.up).length} / ${TOTAL_UPGRADES}: facility ${has(FACUP)}/${FACUP.length} · launch ${has(TAPUP)}/${TAPUP.length} · base ${has(BASEUP)}/${BASEUP.length}</div>`;
    if (!ups.length) h += '<div class="card"><div class="d">No upgrades on offer right now. Build more facilities, drones, or reach new destinations to unlock them.</div></div>';
    if (ups.length) h += '<div class="bgrid">';
    for (const u of ups) {
      const f = u.fac ? FAC.find(f => f.id === u.fac) : null;
      let sub = '', gain = '', extra = '';
      if (f && f.pow > 0) {
        const n = S.fac[f.id] || 0, oneE = f.pow * G.facMult(f) * rt.md.power, addE = oneE * n;
        const rel = G.gridGain(addE, rt.energy), gains = {};
        for (const k of KEYS) if (rt.r[k] > 0) gains[k] = rt.r[k] * rel;
        const res = Object.entries(gains).map(([k, v]) => `<span style="color:${rCol(k)}">+${fmtD(v)} ${RES[k].s}/s</span>`).join(' · ');
        sub = `${f.n} ×2 energy · upgrades ${ownUp(f)}/${f.up.length} · ${n} built (${fmt(rt.energy)} → ${fmt(rt.energy + addE)})`;
        gain = `<div class="d" style="color:var(--ok);margin-top:2px">${fmtPct(rel)} all production (+${fmt(addE)} energy)</div>`;
        const notes = [res, pb(u.cost, gains)].filter(Boolean);
        if (notes.length) extra = `<div class="d">${notes.join(' · ')}</div>`;
      } else if (f) {
        const n = S.fac[f.id] || 0, entries = Object.entries(rt.per[f.id]), gains = {};
        for (const [k, one] of entries) gains[k] = one * n;
        const res = entries.map(([k, one]) => {
          const add = one * n, tot = rt.r[k] || 0, share = tot > 0 ? add / tot : 0;
          return `<span style="color:${rCol(k)}">+${fmtD(add)} ${RES[k].s}/s</span> (${fmtD(tot)} → ${fmtD(tot + add)}, ${fmtPct(share)})`;
        }).join('<br>');
        const each = entries.map(([k, one]) => `${fmtD(one)} → ${fmtD(one * 2)} ${RES[k].s}/s`).join(' · ');
        const showEach = n > 1 || entries.some(([k, one]) => (rt.r[k] || 0) > one * n * 1.001);
        sub = `${f.n} ×2 output · upgrades ${ownUp(f)}/${f.up.length} · ${n} built`;
        gain = `<div class="d" style="color:var(--text);margin-top:2px">${res}</div>`;
        const notes = [showEach ? 'Each: ' + each : '', pb(u.cost, gains)].filter(Boolean);
        if (notes.length) extra = `<div class="d">${notes.join(' · ')}</div>`;
      } else if (u.eff) {
        let rt2 = rt, extraSlots = 0, cdBefore = 0, cdAfter = 0;
        try {
          if (u.eff.dslot) extraSlots = ROCKS.filter(a => S.done[a.at]).reduce((t, a) => t - G.slots(a), 0);
          if (u.eff.paycd) cdBefore = G.payloadCd();
          S.up[u.id] = 1;
          rt2 = G.rates();
          if (u.eff.dslot) extraSlots += ROCKS.filter(a => S.done[a.at]).reduce((t, a) => t + G.slots(a), 0);
          if (u.eff.paycd) cdAfter = G.payloadCd();
        } finally { delete S.up[u.id]; }
        const gains = {};
        for (const k of KEYS) { const d = (rt2.r[k] || 0) - (rt.r[k] || 0); if (d > 1e-6) gains[k] = d; }
        const parts = [];
        const res = Object.entries(gains).map(([k, v]) => `<span style="color:${rCol(k)}">+${fmtD(v)} ${RES[k].s}/s</span>`).join(' · ');
        if (res) parts.push(res);
        if (extraSlots > 0) parts.push(`+${extraSlots} drone slot${extraSlots === 1 ? '' : 's'} now`);
        if (u.eff.paycd && cdAfter < cdBefore - 0.05) parts.push(`payload ${Math.round(cdBefore)}s → ${Math.round(cdAfter)}s`);
        if (u.eff.power && rt2.energy > rt.energy) parts.push(`+${fmt(rt2.energy - rt.energy)} energy`);
        const payTxt = pb(u.cost, gains);
        if (payTxt) parts.push(payTxt);
        sub = `${u.cat} · one-time · ${u.d}`;
        gain = `<div class="d" style="color:var(--ok);margin-top:2px">${fmtSkillEff(u.eff, 1)}</div>`;
        if (parts.length) extra = `<div class="d">${parts.join(' · ')}</div>`;
      } else {
        const tapNow = G.tapValue(rt), base = Math.max(0, tapNow - rt.r.cr * 0.25);
        const tapNext = base * u.mult + rt.r.cr * 0.25, tapAdd = tapNext - tapNow;
        const secNow = G.payloadSeconds(), secNext = secNow + 10, payNow = G.payload(rt), payDiff = {};
        for (const k of KEYS) if (rt.r[k] > 0) payDiff[k] = rt.r[k] * 10;
        payDiff.cr = Math.max((rt.r.cr || 0) * secNext, tapNext * 10) - (payNow.cr || 0);
        const pRes = Object.entries(payDiff).filter(([, v]) => v > 0).map(([k, v]) => `<span style="color:${rCol(k)}">+${fmtD(v)} ${RES[k].s}</span>`).join(' · ');
        sub = `LAUNCH button · level ${TAPUP.indexOf(u) + 1}/${TAPUP.length} · base tap ×${u.mult}`;
        gain = `<div class="d" style="color:var(--text);margin-top:2px">Tap: <span style="color:${rCol('cr')}">+${fmtD(tapAdd)} CR</span> (${fmtD(tapNow)} → ${fmtD(tapNext)})</div>`;
        extra = `<div class="d">Payload (${secNow}s → ${secNext}s): ${pRes}</div>`;
      }
      h += `<div class="card"><div class="row"><div class="grow"><div class="t">${u.n}</div><div class="d d-desc">${sub}</div>${gain}<div class="d-extra">${extra}</div></div>${btn('up:' + u.id, G.can(u.cost), 'Buy', u.cost)}</div></div>`;
    }
    if (ups.length) h += '</div>';
  }
  return h;
}

/* Shared notification dot helpers so bottom nav and sub-tabs stay in sync */
const basesDot = () => STATIONS.some(x => G.stQuote(x.id).ok);
const starsDot = () => G.voyEvents(now()).some(e => !e.chosen) || G.arkReady() && !S.voy && S.ship.engine >= 5 && SYSTEMS.some(y => { const v = G.voyageInfo(y); return v.lv < 5 && !!v.route && (y.ly <= 1000 || S.ship.engine >= 6) && G.can(v.cost); });
const crewDot = md => !!S.done.leo && S.crew.length < md.slots && G.can(G.recruitCost());
const legacyDot = md => PERKS.some(p => (S.perks[p.id] || 0) < p.max && !perkWasted(p.id, md) && S.lpFree >= G.perkCost(p));

/* ---------- MAP ---------- */
function vMap() {
  const s = ui.sub.map;
  let h = subs('map', [['mis','Missions', MISSIONS.some(m => G.missionState(m) === 'ok')], ['sol','Bases', basesDot()], ['star','Stars', starsDot()]]);
  if (s === 'mis') {
    if (S.mis && MISSIONS.some(x => x.id === S.mis.id)) h += `<div class="flight-wrap"><canvas class="map flight" data-map="flight" style="aspect-ratio:5/4"></canvas>${mapCtlBar('flight')}</div><div class="d" style="margin-bottom:8px">${flightNote(S.mis.id)}${shipDelay()}</div>`;
    const shown = MISSIONS.filter(m => !m.after || S.done[m.after] || S.done[m.id]);
    h += `<h2>Destinations<span>${Object.keys(S.done).length} / ${MISSIONS.length} reached</span></h2>`;
    for (const m of [...shown].reverse()) {
      const st = G.missionState(m);
      let foot = '';
      if (st === 'flying') { const p = (now() - S.mis.start) / (S.mis.end - S.mis.start); foot = bar(p) + `<div class="d">In flight · arrives in ${fmtT((S.mis.end - now()) / 1000)}</div>`; }
      else if (st === 'engine') foot = `<div class="reward">Reward: ${+G.rewardMinutes(m).toFixed(1)} min of production, +4% all output</div><div class="d" style="color:var(--warn);margin-top:6px">Needs engine: ${ENGINES[m.eng].n} (Ship tab)</div>`;
      else if (st !== 'done') foot = `<div class="reward">Reward: ${+G.rewardMinutes(m).toFixed(1)} min of production, +4% all output<br>${gotHTML(G.missionReward(m))}</div>` + wide('go:' + m.id, st === 'ok', st === 'busy' ? 'Another mission in flight' : 'Launch · ' + fmtT(G.missionTime(m)), m.cost);
      else foot = `<div class="fact">${m.fact}</div>`;
      h += `<div class="card ${st === 'done' ? 'done' : ''}"><div class="row"><div class="grow"><div class="t">${m.n}</div><div class="d">${m.sub} · real flight: ${m.real}${missionLight(m.id, now()) === null ? '' : '<br>Light delay today: ' + fmtLight(missionLight(m.id, now()))}</div></div>${st === 'done' ? '<span class="tag" style="color:var(--ok)">Reached</span>' : ''}</div>${foot}</div>`;
    }
  } else if (s === 'sol') {
    h += `<div class="panel"><div class="ph">Sol system // ${prefs.maps3d ? '3D live ephemeris' : 'Live ephemeris'}</div><canvas class="map" data-map="solar"></canvas>${mapCtlBar('solar')}<div class="skybar"><b id="skydate">${skyLabel()}</b><div id="skytape" role="slider" tabindex="0" aria-label="Date shown on the map" aria-valuetext="${skyLabel()}" style="${skyTicks()}"></div><div class="skybtns">${[[-365, '−1 y'], [-30, '−30 d'], [0, 'Today'], [30, '+30 d'], [365, '+1 y']].map(([d, t]) => `<button type="button" data-a="sky:${d}">${t}</button>`).join('')}</div></div><div class="pf">Real planet positions for the date shown. Tap a planet for its card. ${prefs.maps3d ? 'Pinch to zoom, drag with two fingers to rotate.' : 'Pinch to zoom.'} A ring marks an outpost. ✕ marks the Sun–Earth Lagrange points; zoom in on Earth for L1 and L2, 1.5 million km away (not to scale).</div></div>`;
    const isOpen = b => S.done[STATIONS.find(s => s.id === b.st).at] ? 0 : 1;
    h += '<div class="bgrid">';
    for (const b of [...BASES].sort((a, b) => isOpen(a) - isOpen(b))) {
      const x = STATIONS.find(s => s.id === b.st), q = G.stQuote(x.id), open = S.done[x.at];
      h += `<div class="card ${open ? '' : 'locked'}${flash.id === x.id && now() < flash.until ? ' flash' : ''}" id="b-${x.id}"><div class="row"><div class="grow"><div class="t">${x.n}</div><div class="d">${b.body} · ${b.au} AU from Sun<br>Light from Earth ${fmtLight(lightFromEarth(b.body, now()))}</div></div><span class="tag">${q.lv} / ${x.mods.length}</span></div><div class="d d-out" style="color:var(--ok)">${open ? x.txt : 'Reach ' + MISSIONS.find(m => m.id === x.at).n + ' to build here'}</div>${segBar(q.lv, x.mods.length)}${q.lv ? `<div class="d d-desc">Built: ${x.mods.slice(0, q.lv).join(', ')}</div>` : ''}${open && !q.max ? wide('st:' + x.id, q.ok, 'Build ' + x.mods[q.lv], q.cost) : ''}</div>`;
    }
    h += '</div>';
  } else {
    if (S.voy) h += `<div class="flight-wrap"><canvas class="map flight" data-map="voyage" style="aspect-ratio:16/9"></canvas>${mapCtlBar('voyage')}</div><div class="d" style="margin-bottom:8px">${S.voy.ret ? 'Return leg to Sol: the Ark flips halfway to decelerate back into home orbit before launching again.' : 'Flip-and-burn: steady thrust, coast, a 180° turn at midpoint, then steady braking into orbit. Returns automatically in the same time.'}</div>`;
    h += eventCards();
    const seg = (val, label) => `<button type="button" class="${prefs.starPlan === val ? 'on' : ''}" data-a="starview:${val ? 1 : 0}">${label}</button>`;
    h += `<div class="panel"><div class="ph">${prefs.starPlan ? 'Jump network // not to scale' : 'Local stellar neighborhood // real positions'}</div><div class="viewseg">${seg(true, 'Routes')}${seg(false, 'Sky')}</div><canvas class="map" data-map="stars"></canvas>${mapCtlBar('stars')}<div class="pf">` +
      (prefs.starPlan ? `<span style="color:var(--ok)">● settled</span> · ○ in range · <span style="color:var(--mute)">grey: out of range (${TANKS[S.tank || 0].ly} ly jumps)</span> · <span style="color:var(--gold)">gold centre: governor</span>. Tap a star to see its route.`
        : `Real star coordinates around Sol (log scale: 10, 20, 40 ly rings). ${prefs.maps3d ? 'Drag with two fingers to rotate.' : ''} Tap a star to select.`) + '</div></div>';
    const sys = SYSTEMS.find(x => x.id === ui.sys);
    if (sys) h += sysCard(sys);
    h += networkBlock();
    h += '<h2>Known systems<span>' + Object.keys(S.col).length + ' / ' + SYSTEMS.length + ' settled</span></h2><div class="bgrid">';
    h += SYSTEMS.map(x => `<button class="card" style="display:block;width:100%;text-align:left" data-a="sys:${x.id}"><div class="row"><div class="grow"><div class="t">${x.name}</div><div class="d">${x.ly} ly · ${x.spec} · ${x.planets.length} planet${x.planets.length > 1 ? 's' : ''}${(S.colSpec || {})[x.id] ? ' · ' + SPECS.find(p => p.id === S.colSpec[x.id]).n : ''}${(S.gov || {})[x.id] ? ' · Gov. ' + S.gov[x.id].name : ''}${!S.col[x.id] && !G.route(x) ? ' · out of range' : ''}</div></div><span class="tag" style="color:${S.col[x.id] ? 'var(--ok)' : 'var(--mute)'}">${S.col[x.id] ? `Level ${S.col[x.id]} / 5` : 'Unsettled · max 5'}</span></div></button>`).join('');
    h += '</div>';
  }
  return h;
}
const pctText = m => `${m < 1 ? '−' : '+'}${Math.round(Math.abs(m - 1) * 100)}%`;
const optText = o => [`mass ${o.m}`, o.cq && `colony output +${Math.round(o.cq * 100)}%`, o.sp && `specialisation +${Math.round(o.sp * 100)}%`,
  o.exc && `expedition cost ${pctText(o.exc)}`, o.ice && `ice cost ${pctText(o.ice)}`, o.fuel && `fuel cost ${pctText(o.fuel)}`, o.t && `flight time ${pctText(o.t)}`].filter(Boolean).join(' · ');
const SPEC_OUT = {metal:'metals', ice:'ice', sci:'science', cr:'credits', he3:'helium-3', am:'antimatter', voyage:'voyage speed'};
const choiceTags = c => [
  c.t && `<span class="${c.t > 0 ? 'warn' : 'ok'}">Δt ${c.t > 0 ? '+' : '−'}${Math.round(Math.abs(c.t) * 100)}% leg</span>`,
  c.q && `<span class="ok">Colony +${Math.round(c.q * 100)}%</span>`,
  c.min && `<span class="ok">+${c.min}m output</span>`
].filter(Boolean).join('');
const choiceText = c => [c.t && `transit ${c.t > 0 ? '+' : '−'}${Math.round(Math.abs(c.t) * 100)}% leg`, c.q && `colony +${Math.round(c.q * 100)}%`, c.min && `${c.min} min output on arrival`].filter(Boolean).join(' · ');
const needText = n => [n.opt && ARK.flatMap(a => a.opts).find(o => o.id === n.opt).n, ...(n.roles || []).map(r => ROLES.find(x => x.id === r).n)].filter(Boolean).join(' or ');
function eventCards() {
  const list = G.voyEvents(now());
  if (!list.length) return '';
  return list.map(e => {
    const code = e.ev.code || 'LOG';
    const meta = `T+${e.pct || 0}% · ${e.phase || 'TRANSIT'}`;
    if (e.chosen) {
      const c = e.ev.choices.find(x => x.id === e.chosen);
      const label = e.chosen === 'hold' ? 'Held nominal profile' : (c ? c.n : 'Logged under previous protocol');
      const eff = c ? choiceText(c) : 'No change to nominal profile';
      return `<div class="card voyev done"><div class="voyev-log"><span class="voyev-code">${code}</span><span class="grow"><b>${e.ev.n}</b> — ${label}${eff ? ` <em class="voyev-eff-txt">(${eff})</em>` : ''}</span><span class="voyev-st ok">Logged</span></div></div>`;
    }
    const opts = e.ev.choices.map(c => {
      const ok = G.voyAllowed(c), cost = G.voyCost(c), canBuy = ok && G.can(cost);
      const req = c.need ? `<span class="voyev-req${ok ? ' ok' : ''}">${ok ? '✓ ' : 'Requires: '}${needText(c.need)}</span>` : '';
      return `<div class="voyev-opt${ok ? '' : ' lock'}">` +
        `<div class="grow"><div class="voyev-n">${c.n}</div>` +
        (c.why ? `<div class="voyev-why">${c.why}</div>` : '') +
        `<div class="voyev-tags">${choiceTags(c)}${req}</div></div>` +
        btn(`ev:${e.i}.${c.id}`, canBuy, ok ? 'Execute' : 'Locked', cost) +
      `</div>`;
    }).join('');
    return `<div class="card voyev">` +
      `<div class="voyev-hd"><span class="voyev-code">${code}</span><span class="t grow">${e.ev.n}</span><span class="voyev-meta">${meta}</span></div>` +
      `<div class="voyev-d">${e.ev.d}</div>` +
      `<div class="voyev-auto">Autonomous command · pre-authorized protocol</div>` +
      `<div class="voyev-opts">${opts}</div>` +
      `<div class="voyev-foot"><button type="button" class="voyev-hold" data-a="ev:${e.i}.hold">Hold nominal profile</button></div>` +
    `</div>`;
  }).join('');
}
function networkBlock() {
  const links = G.links();
  if (!links.length) return '';
  return `<h2>Colony network<span>${links.filter(l => l.open).length} / ${links.length} links open</span></h2><div class="card"><div class="d">Worlds within ${LINK_LY} light-years trade: +3% all production per link, +6% if both have different specialisations.</div>` +
    links.map(l => `<div class="d" style="margin-top:4px;color:var(--${l.open ? 'ok' : 'mute'})">${l.a.name} ↔ ${l.b.name} · ${l.ly.toFixed(1)} ly · ${l.open ? (l.mixed ? '+6%' : '+3%') : l.at === undefined ? 'waiting' : 'signal arrives in ' + fmtT((l.at - now()) / 1000)}</div>`).join('') + '</div>';
}
const specEff = (x, sys, lv) => {
  const colx = 1 + ((G.mods().groups.tech.colx) || 0) + ((G.mods().groups.skill.colx) || 0), sp = 1 + (((S.colq || {})[sys.id] || [0, 0])[1]);
  return Object.entries(x.eff(sys)).map(([k, v]) => `+${Math.round(v * lv * colx * sp * 100)}% ${SPEC_OUT[k]}`).join(', ');
};
const needsHTML = id => G.loadoutNeeds(id).map(x => `<span class="${x.ok ? 'ok' : 'warn'}">${x.ok ? '✓' : '✗'} ${x.n}</span>`).join(' · ');
const specsFor = sys => SPECS.filter(x => !x.can || x.can(sys));
/* The payload picked for the next flight to this system; anything no longer allowed falls back to settlers only */
const loadFor = sys => {
  const id = ui.load && ui.load.sys === sys.id ? ui.load.id : (S.colSpec || {})[sys.id];
  return id && specsFor(sys).some(x => x.id === id) && G.loadoutReady(id) ? id : null;
};
function loadBlock(sys) {
  const cur = loadFor(sys), lv = (S.col[sys.id] || 0) + 1, own = (S.colSpec || {})[sys.id];
  const card = (id, name, text, needs) => `<button type="button" class="load ${cur === id ? 'on' : ''}" data-a="load:${sys.id}.${id || ''}"${id && !G.loadoutReady(id) ? ' aria-disabled="true"' : ''}><b>${cur === id ? '● ' : '○ '}${name}</b><span>${text}</span>${needs ? `<span>${needs}</span>` : ''}</button>`;
  return '<div class="t" style="margin-top:10px">Payload for this flight</div><div class="d">Sets what the colony will do. Effects shown for level ' + lv + '.</div>' +
    card(null, 'Settlers only', own ? 'Keeps the current specialisation.' : 'No specialisation, no extra cost.') +
    specsFor(sys).map(x => card(x.id, `${LOADOUTS[x.id].n} → ${x.n}`, specEff(x, sys, lv), needsHTML(x.id))).join('');
}
function specBlock(sys) {
  if (!S.col[sys.id]) return '';
  const cur = SPECS.find(x => x.id === (S.colSpec || {})[sys.id]);
  let h = '<div class="t" style="margin-top:10px">Specialisation</div>' +
    (cur ? `<div class="d" style="color:var(--ok)">✓ ${cur.n}: ${specEff(cur, sys, S.col[sys.id])}</div>` : '<div class="d">None yet. Send a payload with the next flight, or refit on site.</div>');
  if (ui.refit !== sys.id) return h + `<button class="link-btn" data-a="specopen:${sys.id}">Refit on site</button>`;
  for (const x of specsFor(sys)) {
    if (x === cur) continue;
    h += `<div class="d" style="margin-top:8px">${specEff(x, sys, S.col[sys.id])}<br>${needsHTML(x.id)}</div>` + wide(`spec:${sys.id}.${x.id}`, G.loadoutReady(x.id) && G.can(G.specCost(sys.id)), x.n, G.specCost(sys.id));
  }
  return h + '<button class="link-btn" data-a="specopen:">Close</button>';
}
const rarityTag = c => `<span class="tag" style="color:${RARITY[c.r].c}">${RARITY[c.r].n}</span>`;
const effText = c => Object.entries(G.crewEff(c, 1 + (G.mods().groups.up.crewx || 0) + (G.mods().groups.tech.crewx || 0) + (G.mods().groups.skill.crewx || 0)))
  .map(([k, v]) => `+${Math.round(v * 100)}% ${ROLES.find(r => r.id === c.role).t}`).join(', ');
const roleExtra = c => c.role === 'pil' ? ` · +${PILOT_LY} ly jump range from here` : c.role === 'cmd' ? ' · colony links +50%' : '';
function govBlock(sys) {
  if (!S.col[sys.id]) return '';
  const g = (S.gov || {})[sys.id];
  let h = '<div class="t" style="margin-top:10px">Governor</div>';
  if (!g) h += '<div class="d">Nobody yet. A governor leaves your crew for good and settles here.</div>';
  else {
    const away = S.last < g.at;
    h += `<div class="row"><div class="grow"><div class="t">${g.name}</div><div class="d">${ROLES.find(r => r.id === g.role).n} · level ${g.lv} / 10</div></div>${rarityTag(g)}</div>` +
      `<div class="d" style="color:var(--${away ? 'warn' : 'ok'})">${away ? 'On the way · arrives in ' + fmtT((g.at - now()) / 1000) : 'In office'} · ${effText(g)}${roleExtra(g)}</div>` +
      (g.lv < 10 ? wide('train:' + g.id, G.can(G.trainCost(g)), 'Train to level ' + (g.lv + 1), G.trainCost(g)) : '');
  }
  if (!S.crew.length) return h + '<div class="d">No crew aboard to send. Recruit in HQ › Crew.</div>';
  if (ui.govPick !== sys.id) return h + `<button class="link-btn" data-a="govpick:${sys.id}">${g ? 'Replace governor' : 'Choose governor'}</button>`;
  h += `<div class="d" style="margin-top:6px">The journey takes ${fmtT(G.voyageInfo(sys).sec)}.${g ? ` ${g.name} retires as soon as you send a successor.` : ''}</div>`;
  for (const c of S.crew) {
    const key = sys.id + '.' + c.id;
    h += `<div class="row opt"><div class="grow"><div class="t">${c.name}</div><div class="d"><span style="color:${RARITY[c.r].c}">${RARITY[c.r].n}</span> · ${ROLES.find(r => r.id === c.role).n} · lv ${c.lv}<br>${effText(c)}${roleExtra(c)}</div></div>${btn('gov:' + key, true, ui.confirm === 'gov:' + key ? 'Confirm' : 'Send')}</div>`;
  }
  return h + `<button class="link-btn" data-a="govpick:">Cancel</button>`;
}
function routeBlock(sys, v) {
  if (sys.ly > DEEP_LY) return '<div class="d" style="margin-top:6px">Deep-space expedition: flies direct, no stops.</div>';
  if (!v.route) return `<div class="d" style="color:var(--warn);margin-top:6px">Out of range. Needs ${Math.ceil(G.rangeNeeded(sys))} ly tanks (now ${TANKS[S.tank || 0].ly} ly), or settle a world in between.</div>`;
  return `<div class="d" style="margin-top:6px">Route: <b style="color:var(--text)">${v.route.path.map(n => n.name).join(' → ')}</b> · ${v.route.ly.toFixed(1)} ly, ${v.route.path.length - 1} jump${v.route.path.length > 2 ? 's' : ''}</div>`;
}
function linksOf(sys) {
  return G.links().filter(l => l.a.id === sys.id || l.b.id === sys.id)
    .map(l => `${(l.a.id === sys.id ? l.b : l.a).name} (${l.ly.toFixed(1)} ly${l.open ? '' : ', waiting for signal'})`).join(', ');
}
function sysCard(sys) {
  const v = G.voyageInfo(sys), lv = v.lv;
  let h = `<div class="card" id="syscard" style="border-color:var(--blue)"><div class="t">${sys.name}</div><div class="d">${sys.con} · ${sys.ly} light-years · ${sys.spec}<br>A message there and back takes ${(2 * sys.ly).toFixed(1)} years</div><p class="d" style="margin:6px 0">${sys.note}</p>`;
  h += sys.planets.map(p => `<div class="d">● <b style="color:var(--text)">${p.n}</b> ${[p.m && (p.m > 100 ? (p.m / 317.8).toFixed(2) + ' Jupiter masses' : p.m + ' Earth masses'), p.r && p.r + ' Earth radii', p.p && 'year ' + (p.p > 1000 ? (p.p / 365.25).toFixed(1) + ' yr' : p.p + ' d')].filter(Boolean).join(' · ')}</div>`).join('');
  h += `<div class="fact">Colony level ${lv} / 5 · +${Math.round(8 * sys.planets.length * (1 + ((S.colq || {})[sys.id] || [0])[0]) * (1 + (G.mods().groups.tech.colx || 0) + (G.mods().groups.skill.colx || 0)))}% all production per level.</div>`;
  if (S.col[sys.id]) h += `<div class="d">Jump range from here: ${G.range(sys.id)} ly<br>Trade links: ${linksOf(sys) || 'none'}</div>`;
  h += govBlock(sys);
  h += routeBlock(sys, v);
  if (S.voy && S.voy.id === sys.id) h += bar((now() - S.voy.start) / (S.voy.end - S.voy.start)) + `<div class="d">${S.voy.ret ? 'Ark returning to Sol' : 'Ark outbound'} · ${fmtT((S.voy.end - now()) / 1000)}</div>`;
  else if (!G.arkReady()) h += '<div class="d" style="color:var(--warn);margin-top:8px">Build the Ark first (Ship › Interstellar).</div>';
  else if (S.ship.engine < 5) h += '<div class="d" style="color:var(--warn);margin-top:8px">Needs a fusion drive.</div>';
  else if (!v.route) h += '';
  else if (sys.ly > 1000 && S.ship.engine < 6) h += '<div class="d" style="color:var(--warn);margin-top:8px">Too far for fusion. Needs the antimatter drive.</div>';
  else if (lv < 5) h += (S.voy ? '' : loadBlock(sys)) + `<div class="d" style="margin-top:6px">One way, cruising at ${ENGINES[S.ship.engine].speed * 100}% c: ${fmt(v.years)} years · return leg takes ${fmtT(v.sec)}</div>` + wide('voy:' + sys.id, !S.voy && G.can(v.cost), S.voy ? (S.voy.ret ? 'Ark returning to Sol' : 'Ark is busy') : (lv ? 'Send reinforcements' : 'Send the Ark') + ' · ' + fmtT(v.sec) + ' each way', G.voyageInfo(sys, loadFor(sys)).cost);
  return h + specBlock(sys) + '</div>';
}

/* ---------- SHIP ---------- */
const segBar = (n, total) => '<div class="segbar">' + Array.from({length: total}, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') + '</div>';
function vShip() {
  const s = ui.sub.ship;
  let h = subs('ship', [['ship','Flagship', G.engineNext() && S.tech[G.engineNext().tech] && G.can(G.engineNext().cost)], ['ark','Interstellar']]);
  if (s === 'ship') {
    const e = G.engineNext();
    h += `<div class="card ${!e ? 'done' : ''}"><div class="row"><div class="grow"><div class="t">Engine: ${ENGINES[S.ship.engine].n}</div><div class="d">${ENGINES[S.ship.engine].d}</div></div><span class="tag"${!e ? ' style="color:var(--ok)"' : ''}>${S.ship.engine + 1} / ${ENGINES.length}</span></div>${segBar(S.ship.engine + 1, ENGINES.length)}`;
    if (e) h += `<div class="fact">Next: <b>${e.n}</b>. ${e.d}</div>` + (S.tech[e.tech] ? wide('eng', G.can(e.cost), 'Fit new engine', e.cost) : `<div class="d" style="color:var(--warn);margin-top:6px">Research “${TECH[e.tech].n}” in the Lab${G.techReqMet(TECH[e.tech]) ? '' : ` (${G.techReqText(TECH[e.tech]).toLowerCase()} first)`}.</div>`);
    h += `</div><h2>Systems</h2><div class="bgrid">`;
    for (const m of MODULES) {
      const q = G.modQuote(m.id), lv = S.ship[m.id] || 0;
      h += `<div class="card ${q.max ? 'done' : ''}"><div class="row"><div class="n">${lv}<div class="d">/${m.max || '∞'}</div></div><div class="grow"><div class="t">${m.n}</div><div class="d d-desc">${m.d}${m.max ? '' : ' · no cap'}</div></div>${q.max ? '<span class="tag" style="color:var(--ok)">Max</span>' : btn('mod:' + m.id, q.ok, 'Upgrade', q.cost)}</div>${m.max ? bar(lv / m.max) : ''}</div>`;
    }
    h += '</div>';
  } else {
    const st = G.arkStats(), near = SYSTEMS[0];
    /* the picture stays pinned while the stage cards scroll under it, so building shows up at once */
    h += `<div class="arkstick"><div class="card"><div class="row"><div class="t grow">The Ark</div><span class="tag">Stage ${S.ark} / ${ARK.length}</span></div><div class="arkpic ${S.ark ? '' : 'ghost'}"><i class="pic art-ark-${Math.max(1, S.ark)}"></i></div>${bar(S.ark / ARK.length)}</div></div>` +
      `<div class="card"><div class="d">A generation ship to carry people to other suns. Construction opens once you reach the heliopause.</div><div class="d">Mass ${st.m}${S.ark < ARK.length ? ' (planned)' : ''} · colony output +${Math.round(st.cq * 100)}%${st.sp ? ` · specialisation +${Math.round(st.sp * 100)}%` : ''}</div>` +
      (S.ship.engine >= 5 ? `<div class="d">${near.name}: ${fmtT(G.voyageInfo(near).sec)} each way</div>` : '') + '</div>';
    ARK.forEach((a, i) => {
      const done = i < S.ark, cur = i === S.ark, open = cur || (done && ui.arkOpen === i);
      const blocked = !S.done.helio ? 'Reach the heliopause first.' : a.tech && !S.tech[a.tech] ? `Needs research: ${TECH[a.tech].n}` : '';
      let body = `<div class="d">${a.d}</div>`;
      if (done) { const o = G.arkOpt(i); body += `<div class="d" style="color:var(--text);margin-top:4px">${o.n} · ${optText(o)}</div><button class="link-btn" data-a="arkopen:${i}">${open ? 'Close' : 'Refit'}</button>`; }
      if (cur && blocked) body += `<div class="d" style="color:var(--warn)">${blocked}</div>`;
      if (open && !(cur && blocked)) {
        if (done && S.voy) body += '<div class="d" style="color:var(--warn)">The Ark is away. Refit it when it is back at Sol.</div>';
        else for (const o of a.opts) {
          if (done && o.id === G.arkOpt(i).id) continue;
          body += `<div class="row opt"><div class="grow"><div class="t">${o.n}</div><div class="d">${optText(o)}</div></div>` + (done ? btn(`refit:${i}.${o.id}`, G.can(G.refitCost(i)), 'Refit', G.refitCost(i)) : btn('ark:' + o.id, G.can(a.cost), 'Build', a.cost)) + '</div>';
        }
      }
      h += `<div class="card ${done ? 'done' : cur ? '' : 'locked'}"><div class="t">${a.n} ${done ? '✓' : ''}</div>${body}</div>`;
    });
    const tn = G.tankNext();
    h += `<div class="card ${!tn ? 'done' : G.arkReady() ? '' : 'locked'}"><div class="row"><div class="grow"><div class="t">Fuel tanks: ${TANKS[S.tank || 0].n}</div><div class="d">Longest single jump: ${TANKS[S.tank || 0].ly} ly</div></div><span class="tag">${(S.tank || 0) + 1} / ${TANKS.length}</span></div>${segBar((S.tank || 0) + 1, TANKS.length)}` +
      (tn ? `<div class="fact">Next: <b>${tn.n}</b>, ${tn.ly} ly jumps.</div>` + (G.arkReady() ? wide('tank', G.can(tn.cost), 'Extend range', tn.cost) : '<div class="d">Finish the Ark first.</div>') : '') + '</div>';
    if (G.arkReady()) h += '<div class="card"><div class="d">The Ark is ready. Choose a destination on Map › Stars.</div></div>';
  }
  return h;
}

/* ---------- LAB ---------- */
const SK_EFF = {all:'all output', cr:'credits', metal:'metals', ice:'water ice', sci:'science', he3:'helium-3', am:'antimatter', mine:'mining', speed:'mission speed', power:'grid energy', voyage:'voyage speed', off:'offline output', colx:'colony bonus', crewx:'crew bonus', skillspd:'training speed', lpx:'Legacy earned', rew:'mission rewards', sig:'signal bonus', rare:'rare crew odds', stx:'base bonuses'};
const fmtSkillEff = (eff, m = 1) => Object.entries(eff).map(([k, v]) => {
  const x = v * m;
  if (k === 'recg') return `−${x.toFixed(2)} crew cost growth`;
  if (k === 'trainc') return `−${Math.round(x * 100)}% crew train cost`;
  if (k === 'cheap') return `−${Math.round(x * 100)}% build cost`;
  if (k === 'modc') return `−${Math.round(x * 100)}% ship & base cost`;
  if (k === 'paycd') return `−${Math.round(x * 100)}% payload cooldown`;
  if (k === 'autox') return `+${x} auto-launch${x > 1 ? 'es' : ''}/s`;
  if (k === 'slots') return `+${x} crew berth${x > 1 ? 's' : ''}`;
  if (k === 'dslot') return `+${Math.round(x * 100)}% asteroid drone slots`;
  if (k === 'cap') return `+${x}h offline cap`;
  if (k === 'tap') return `+${x} tap, +${10 * x}s payload`;
  return `+${Math.round(x * 100)}% ${SK_EFF[k] || k}`;
}).join(', ');
const skillPips = (lv, max, active, part = false) => '<div class="sk-pips">' + Array.from({length: max}, (_, i) =>
  `<i class="${i < lv ? 'on' : active && i === lv ? 'cur' : part && i === lv ? 'part' : ''}"></i>`).join('') + '</div>';

/* How to get more queue slots, listing only what is still missing */
function queueHint() {
  const [sid, rank] = QUEUE_SKILL, p = PERKS.find(p => p.id === 'syllabus'), out = [];
  if (!S.tech[QUEUE_TECH]) out.push(`research ${TECH[QUEUE_TECH].n}`);
  if (G.skillLv(sid) < rank) out.push(`train <button class="link-btn" data-a="skjump:${sid}">${SKILL[sid].n}</button> rank ${rank}`);
  if ((S.perks.syllabus || 0) < p.max) out.push(`buy the ${p.n} Legacy perk`);
  return out.join(', ');
}
function queueCard() {
  const slots = G.queueSlots(), q = S.skillQ || [];
  if (!slots && !q.length) return `<div class="card"><div class="t">Training queue locked</div><div class="d">To open a slot: ${queueHint()}.</div></div>`;
  const plan = G.queuePlan().slice(1), left = [...plan], extra = {};
  let h = `<div class="card"><div class="row"><div class="grow t">Queue</div><span class="tag">${q.length} / ${slots}</span></div>`;
  q.forEach((id, i) => {
    const k = left.findIndex(x => x.id === id), x = k >= 0 ? left.splice(k, 1)[0] : null;
    extra[id] = (extra[id] || 0) + 1;
    const lv = x ? x.lv : G.skillLv(id) + (S.training && S.training.id === id ? 1 : 0) + extra[id];
    const when = x ? 'done in ' + fmtT((x.end - now()) / 1000) : S.training ? 'waits for a prerequisite' : 'not started';
    h += `<div class="row sk-q"><div class="grow"><div class="t">${i + 1}. ${SKILL[id].n} → ${lv}</div><div class="d">${when}</div></div>${i ? `<button class="icon-btn" aria-label="Move up" data-a="skqup:${i}">↑</button>` : ''}<button class="icon-btn" aria-label="Remove from queue" data-a="skqrm:${i}">×</button></div>`;
  });
  if (!q.length) h += '<div class="d">Empty. Pick a skill and tap Add to queue.</div>';
  if (q.length && !S.training) h += wide('skqgo', true, 'Start queue');
  const hint = queueHint();
  if (hint) h += `<div class="d" style="margin-top:6px">More slots: ${hint}.</div>`;
  return h + '</div>';
}
function skillTile(s, selId, docId) {
  const lv = G.skillLv(s.id), st = G.skillState(s.id);
  const part = st !== 'active' && !!((S.skillP && S.skillP[s.id]) > 0.005);
  const isDocOn = !!(s.doc && docId === s.id);
  const isDocOff = !!(s.doc && lv > 0 && docId !== s.id);
  const cls = ['sk-tile', st, isDocOn && 'doc-on', isDocOff && 'doc-off', s.id === selId && 'sel'].filter(Boolean).join(' ');
  const left = s.doc ? (isDocOn ? '<b style="color:var(--ok)">★ ON</b>' : isDocOff ? 'OFF' : '◆ DOC') : 'T' + SKILL[s.id].tier;
  const right = st === 'done' ? '<b style="color:var(--ok)">MAX</b>'
    : st === 'active' ? `<b style="color:var(--acc)">${lv}/${s.max}</b>`
    : st === 'lp' ? `<b style="color:var(--gold)">${s.lp} LP</b>`
    : st === 'locked' && s.lp ? `${s.lp} LP`
    : `${lv}/${s.max}`;
  const queued = (S.skillQ || []).filter(id => id === s.id).length;
  return `<button class="${cls}" data-a="sksel:${s.id}">${queued ? `<em class="sk-qn">+${queued}</em>` : ''}<div class="sk-top"><span>${left}</span><span>${right}</span></div><div class="sk-name">${s.n}</div>${skillPips(lv, s.max, st === 'active', part)}</button>`;
}
function skillInspector(s, b, md, docId) {
  const lv = G.skillLv(s.id), st = G.skillState(s.id), t = now();
  const dur = lv < s.max ? G.skillTime(s.id, lv) : 0;
  const frac = st === 'active' ? Math.max(0, Math.min(1, (t - S.training.start) / Math.max(1, S.training.end - S.training.start)))
    : Math.max(0, Math.min(0.9999, (S.skillP && S.skillP[s.id]) || 0));
  const rem = st === 'active' ? Math.max(0, (S.training.end - t) / 1000) : dur * (1 - frac);
  const isDocOn = !!(s.doc && docId === s.id);
  const isDocOff = !!(s.doc && lv > 0 && docId !== s.id);
  const sub = s.doc ? `<span style="color:var(--gold)">${s.lane} · Tier 4 Doctrine</span>` : `${s.lane} · Tier ${s.tier}`;
  const tag = isDocOn ? `<span class="tag" style="color:var(--ok)">Active · ${lv}/${s.max}</span>`
    : isDocOff ? `<span class="tag">Inactive · ${lv}/${s.max}</span>`
    : st === 'done' ? '<span class="tag" style="color:var(--ok)">Max</span>'
    : st === 'active' ? `<span class="tag" style="color:var(--acc)">Training · ${lv}/${s.max}</span>`
    : s.lp && !G.skillUnlocked(s) ? `<span class="tag" style="color:var(--gold)">${s.lp} LP unlock</span>`
    : `<span class="tag">${lv} / ${s.max}</span>`;
  let eff = '';
  if (s.eff.recg) {
    const curG = md.recg.toFixed(2), nxtG = Math.max(1.25, md.recg - s.eff.recg).toFixed(2);
    eff = `<div class="d" style="color:var(--ok)">${lv > 0 ? 'Now: ' + fmtSkillEff(s.eff, lv) : 'Per rank: ' + fmtSkillEff(s.eff, 1)}</div>` +
      (lv < s.max ? `<div class="d">Next (+1): crew growth ×${curG} → ×${nxtG}/hire · Max: ${fmtSkillEff(s.eff, s.max)}</div>` : `<div class="d">Current crew cost growth: ×${curG}/hire</div>`);
  } else if (lv === 0) {
    eff = `<div class="d" style="color:var(--ok)">Per rank: ${fmtSkillEff(s.eff, 1)}</div><div class="d">At max (${s.max}): ${fmtSkillEff(s.eff, s.max)}</div>`;
  } else if (st === 'done') {
    eff = `<div class="d" style="color:var(--ok)">${isDocOff ? 'Trained (inactive): ' : 'Active bonus: '}${fmtSkillEff(s.eff, lv)}</div>`;
  } else {
    eff = `<div class="d" style="color:var(--ok)">${isDocOff ? 'Trained: ' : 'Now: '}${fmtSkillEff(s.eff, lv)}</div><div class="d">Next (+1): ${fmtSkillEff(s.eff, 1)} · Max: ${fmtSkillEff(s.eff, s.max)}</div>`;
  }
  let docBox = '';
  if (s.doc) {
    const status = isDocOn ? `Currently active in ${b.n}.`
      : docId ? `Inactive while <b>${SKILL[docId].n}</b> is active.`
      : isDocOff ? 'Trained and ready to activate.'
      : 'Activates automatically when rank 1 finishes.';
    docBox = `<div class="sk-note">${status} Only 1 Doctrine per discipline is active at a time — ranks stay forever; switch free once per era (then ${DOC_SWAP_LP} LP).</div>`;
  }
  let act = '';
  if (isDocOff) {
    const sc = G.doctrineSwapCost(b.id);
    const label = !docId ? 'Activate doctrine' : sc === 0 ? (G.free ? 'Activate doctrine · Free' : 'Activate doctrine · Free swap') : `Activate doctrine · ${sc} LP`;
    act += wide('skdoc:' + s.id, sc === 0 || S.lpFree >= sc, label);
  }
  if (st === 'active') {
    act += bar(frac) + `<div class="sk-meta"><span>${Math.floor(frac * 100)}% complete</span><span style="color:var(--text)">${fmtT(rem)} left</span></div>` + wide('skstop', false, 'Pause training');
  } else if (st === 'ok') {
    const verb = S.training ? 'Switch to this' : frac > 0.005 ? 'Resume' : 'Train rank ' + (lv + 1);
    act += (frac > 0.005 ? bar(frac) + `<div class="sk-meta"><span>${Math.floor(frac * 100)}% saved</span><span>${fmtT(rem)} left</span></div>` : '')
      + wide('sktrain:' + s.id, true, `${verb} · ${fmtT(rem)}`);
  } else if (st === 'lp') {
    const ok = G.free || S.lpFree >= s.lp;
    act += `<div class="sk-meta"><span>One-time Legacy unlock</span><span>Then ${fmtT(dur)} to train</span></div>`
      + wide('skbuy:' + s.id, ok, G.free ? 'Unlock · Free' : `Unlock · ${s.lp} LP`);
  } else if (st === 'done') {
    act += `<div class="sk-meta"><span style="color:var(--ok)">Mastered</span><span>Permanent across Legacy</span></div>`;
  } else {
    const reqs = s.req.filter(([id, r]) => G.skillLv(id) < r).map(([id, r]) =>
      `<button class="link-btn" data-a="sksel:${id}">${SKILL[id].n}</button> rank ${r} (${G.skillLv(id)}/${r})`).join(' &amp; ');
    act += `<div class="d" style="color:var(--warn);margin-top:6px">Needs ${reqs}</div><div class="sk-meta"><span>${s.lp ? s.lp + ' LP unlock + real time' : 'Real time only'}</span><span>Rank 1: ${fmtT(dur)}</span></div>`;
  }
  if (S.training) {
    const qs = G.queueState(s.id), next = G.projectedLv(s.id) + 1;
    if (qs === 'ok') act += wide('skq:' + s.id, true, `Add rank ${next} to queue`);
    else if (qs === 'full' && st !== 'active') act += '<div class="sk-meta"><span>Queue is full</span></div>';
  }
  return `<div class="sk-insp ${st}"><div class="row"><div class="grow"><div class="d">${sub}</div><div class="t">${s.n}</div></div>${tag}</div><div class="d">${s.d}</div>${skillPips(lv, s.max, st === 'active', frac > 0.005 && st !== 'active')}${eff}${docBox}${act}</div>`;
}
function vSkills(rt) {
  const md = rt.md, t = now();
  let h = '';
  if (S.training && SKILL[S.training.id]) {
    const tr = S.training, s = SKILL[tr.id], br = SKILL_BRANCHES.find(b => b.id === s.b), lv = G.skillLv(s.id);
    const p = Math.max(0, Math.min(1, (t - tr.start) / Math.max(1, tr.end - tr.start)));
    const rem = Math.max(0, (tr.end - t) / 1000);
    const curSel = ui.skSel[s.b] && SKILL[ui.skSel[s.b]] && SKILL[ui.skSel[s.b]].b === s.b ? ui.skSel[s.b] : s.id;
    const jump = ui.skBranch !== s.b || curSel !== s.id ? ` · <button class="link-btn" data-a="skjump:${s.id}">View</button>` : '';
    h += `<div class="card sk-head"><div class="row"><div class="grow"><div class="d" style="color:var(--acc)">Training · ${br.n}${jump}</div><div class="t">${s.n} <span style="color:var(--mute);font-weight:400">${lv} → ${lv + 1} / ${s.max}</span></div></div>${btn('skstop', false, 'Pause')}</div>${bar(p)}<div class="sk-meta"><span>${Math.floor(p * 100)}%</span><span style="color:var(--text)">${fmtT(rem)} remaining</span></div></div>`;
  } else {
    h += `<div class="card"><div class="row"><div class="grow"><div class="t">Training slot idle</div><div class="d">Tap any node to inspect and train in real time (persists after Legacy).</div></div><span class="tag"${md.skillspd > 1 ? ' style="color:var(--ok)"' : ''}>${md.skillspd > 1 ? '×' + fmtMul(md.skillspd) + ' spd' : 'Idle'}</span></div></div>`;
  }
  h += queueCard();
  h += '<div class="sub sub-br">' + SKILL_BRANCHES.map(b => {
    const act = S.training && SKILL[S.training.id] && SKILL[S.training.id].b === b.id;
    return `<button class="${ui.skBranch === b.id ? 'on' : ''}" data-a="skbr:${b.id}">${b.n}${act ? '<em class="dot"></em>' : ''}</button>`;
  }).join('') + '</div>';
  const b = SKILL_BRANCHES.find(x => x.id === ui.skBranch) || SKILL_BRANCHES[0];
  const docId = G.doctrineActive(b.id);
  const trInB = S.training && SKILL[S.training.id] && SKILL[S.training.id].b === b.id ? S.training.id : null;
  let selId = ui.skSel[b.id];
  if (!selId || !SKILL[selId] || SKILL[selId].b !== b.id) selId = trInB || b.nodes[0].id;
  const total = Object.entries(S.skills).reduce((a, [id, lv]) => a + (SKILL[id] ? lv : 0), 0);
  const bRanks = b.nodes.reduce((a, s) => a + G.skillLv(s.id), 0), bMax = b.nodes.reduce((a, s) => a + s.max, 0);
  const lpTxt = S.lp > 0 || S.done.jupiter ? ` · <b style="color:var(--gold)">${S.lpFree} LP</b>` : '';
  const spdTxt = md.skillspd > 1 && S.training ? ` · ×${fmtMul(md.skillspd)} spd` : '';
  h += `<h2>${b.n}<span>${bRanks}/${bMax} · ${total}/${SKILL_MAX_RANKS} total${spdTxt}${lpTxt}</span></h2>`;
  const [n0, n1, n2, n3, n4, n5, n6, n7, n8, n9] = b.nodes;
  const m1 = G.skillReqMet(n1), m2 = G.skillReqMet(n2), m3 = G.skillReqMet(n3);
  const m4 = G.skillReqMet(n4), m5 = G.skillReqMet(n5), m6 = G.skillReqMet(n6);
  const m7 = G.skillReqMet(n7), m8 = G.skillReqMet(n8), m9 = G.skillReqMet(n9);
  const v3 = (a, c, d, ht) => `<div class="sk-v3"${ht ? ` style="height:${ht}px"` : ''}><i class="${a ? 'on' : ''}"></i><i class="${c ? 'on' : ''}"></i><i class="${d ? 'on' : ''}"></i></div>`;
  const docLabel = docId ? `Active doctrine: ${SKILL[docId].n}` : 'Choose 1 active doctrine';
  h += `<div class="sk-map">` +
    `<div class="sk-r1">${skillTile(n0, selId, docId)}</div>` +
    `<div class="sk-fork3${m1 || m2 || m3 ? ' t' : ''}"><span class="arm al${m1 ? ' on' : ''}"></span><span class="arm ar${m3 ? ' on' : ''}"></span>${v3(m1, m2, m3)}</div>` +
    `<div class="sk-lanes">${b.lanes.map(l => `<span>${l}</span>`).join('')}</div>` +
    `<div class="sk-r3">${skillTile(n1, selId, docId)}${skillTile(n2, selId, docId)}${skillTile(n3, selId, docId)}</div>` +
    v3(m4, m5, m6) +
    `<div class="sk-r3">${skillTile(n4, selId, docId)}${skillTile(n5, selId, docId)}${skillTile(n6, selId, docId)}</div>` +
    v3(m7, m8, m9, 6) +
    `<div class="sk-doc-sep">${docLabel}</div>` +
    v3(m7, m8, m9, 6) +
    `<div class="sk-r3">${skillTile(n7, selId, docId)}${skillTile(n8, selId, docId)}${skillTile(n9, selId, docId)}</div>` +
    `</div>`;
  h += skillInspector(SKILL[selId], b, md, docId);
  return h;
}
function vLab(rt) {
  const techDot = Object.keys(TECH).some(id => G.techState(id) === 'ok');
  const skillDot = !S.training && G.skillAnyReady();
  let h = subs('lab', [['tech','Technology', techDot], ['skill','Skills', skillDot]]);
  if (ui.sub.lab === 'skill') return h + vSkills(rt);
  h += '<div class="sub sub-br">' + BRANCHES.map(b => `<button class="${ui.branch === b.id ? 'on' : ''}" data-a="br:${b.id}">${({c:'Compute',x:'Explore'})[b.id] || b.n.split(' ')[0]}${[1,2,3,4,5,6].some(i => G.techState(b.id + i) === 'ok') ? '<em class="dot"></em>' : ''}</button>`).join('') + '</div>';
  const b = BRANCHES.find(b => b.id === ui.branch);
  const owned = Object.keys(S.tech).length, avail = Object.values(TECH).filter(t => S.tech[t.id] || G.techReqMet(t)).length;
  h += `<h2>${b.n}<span>${owned} / ${avail}${avail < 36 ? ' available (36 total)' : ' researched'}</span></h2><div class="bgrid">`;
  for (let i = 1; i <= 6; i++) {
    const t = TECH[b.id + i], st = G.techState(t.id);
    if (st === 'gated') {
      const rem = 7 - i;
      h += `<div class="card locked"><div class="row"><div class="grow"><div class="t">Tier ${i} — locked</div><div class="d">${G.techReqText(t)} to unlock${rem > 1 ? ` (${rem} remaining in this branch)` : ''}.</div></div><span class="tag">${i} / 6</span></div></div>`;
      break;
    }
    const eff = Object.entries(t.eff).map(([k, v]) => k === 'slots' ? `+${v} crew berth${v > 1 ? 's' : ''}` : k === 'tap' ? `+${v} base tap, payload +10 s` : `+${Math.round(v * 100)}% ${({all:'all production', cr:'credits', metal:'metals', ice:'water ice', sci:'science', he3:'helium-3', am:'antimatter', mine:'mining', speed:'mission speed', power:'grid energy', voyage:'voyage speed', cheap:'discount', off:'offline output', colx:'colony bonus', crewx:'crew bonus'})[k] || k}`).join(', ');
    const prev = st === 'locked' ? `<div class="d" style="color:var(--warn)">Research “${TECH[b.id + t.tier].n}” first.</div>` : '';
    h += `<div class="card ${st === 'done' ? 'done' : st === 'locked' ? 'locked' : ''}"><div class="row"><div class="grow"><div class="t">${t.n}</div><div class="d">Tier ${i} / 6</div><div class="d d-desc">${t.d}</div>${eff ? `<div class="d d-out" style="color:var(--ok)">${eff}</div>` : ''}${prev}</div>${st === 'done' ? '<span class="tag" style="color:var(--ok)">Done</span>' : btn('res:' + t.id, st === 'ok', st === 'locked' ? 'Locked' : 'Research', {sci:t.cost})}</div></div>`;
  }
  h += '</div>';
  if (S.tech.x6 || S.tech[b.id + 6]) h += `<h2>Fundamental physics</h2><div class="card"><div class="row"><div class="n">${S.repeat}</div><div class="grow"><div class="t">Deeper theory</div><div class="d">+15% all production, forever repeatable · no max level (∞)</div></div>${btn('rep', G.can(G.repeatCost()), 'Research', G.repeatCost())}</div></div>`;
  return h;
}

/* ---------- HQ ---------- */
function vContracts() {
  const c = S.ct; if (!c) return '';
  const d = new Date(); const toMid = (new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 1000;
  const toMon = (new Date(d.getFullYear(), d.getMonth(), d.getDate() + (8 - (d.getDay() || 7))) - d) / 1000;
  const card = (x, key) => {
    const p = G.ctProg(x), rew = x.w ? '3 h of production' : '20 min of production';
    return `<div class="card ${x.c ? 'done' : ''}"><div class="row"><div class="grow"><div class="t">${x.w ? '<span class="tag hit">Weekly</span> ' : ''}${esc(G.ctText(x))}</div><div class="d">${fmt(Math.min(p, x.g))} / ${fmt(x.g)} · Reward: ${rew}</div></div>${x.c ? '<span class="tag hit">Claimed</span>' : btn('ctc:' + key, !!x.done, 'Claim')}</div>${x.c ? '' : bar(Math.min(1, p / x.g))}</div>`;
  };
  let h = `<h2>Daily contracts<span>new in ${fmtT(toMid)}</span></h2>` + c.day.map((x, i) => card(x, i)).join('');
  if (c.wk) h += `<h2>Weekly contract<span>new in ${fmtT(toMon)}</span></h2>` + card(c.wk, 'w');
  return h + '<div class="d" style="margin:2px 0 10px">No streaks and no penalties. Finished contracts you forget to claim are collected automatically at the reset. Unfinished ones are replaced.</div>';
}
/* Is a perk's stat already at the game's hard limit, so another level would add nothing? */
const perkWasted = (id, md) => ({standby: md.offline >= 1, cheap: md.cheap <= 0.4, reload: md.paycd <= 0.35, tools: md.modc <= 0.5, alumni: md.recg <= 1.25})[id];
function perkList(md) {
  const have = PERKS.reduce((a, p) => a + Math.min(p.max, S.perks[p.id] || 0), 0), all = PERKS.reduce((a, p) => a + p.max, 0);
  let h = `<div class="d" style="margin-bottom:6px">Perk levels owned: ${have} / ${all}</div>`;
  for (const [cat, title] of PERK_CATS) {
    h += `<h2>${title}</h2><div class="bgrid">`;
    for (const p of PERKS.filter(p => p.cat === cat)) {
      const lv = S.perks[p.id] || 0, max = lv >= p.max, cost = G.perkCost(p);
      let now = '';
      if (p.eff) {
        const f = m => p.id === 'tap' ? `+${Math.round(p.eff.tap * m * 100)}% base tap, +${10 * p.eff.tap * m} s payload` : fmtSkillEff(p.eff, m);
        now = `<div class="d">${lv ? 'Now: ' + f(lv) + ' · ' : ''}At max: ${f(p.max)}</div>`;
      }
      const warn = !max && perkWasted(p.id, md) ? '<div class="d" style="color:var(--warn)">Game limit already reached: another level adds nothing now.</div>' : '';
      h += `<div class="card ${max ? 'done' : ''}"><div class="row"><div class="n">${lv}<div class="d">/${p.max}</div></div><div class="grow"><div class="t">${p.n}</div><div class="d d-desc">${p.d}</div>${now}${warn}</div>${max ? '<span class="tag" style="color:var(--ok)">Max</span>' : btn('perk:' + p.id, G.free || S.lpFree >= cost, 'Level ' + (lv + 1), null).replace('</strong>', `</strong><span class="cost"><span>${G.free ? 'Free' : cost.toLocaleString() + ' Legacy'}</span></span>`)}</div>${bar(lv / p.max)}</div>`;
    }
    h += '</div>';
  }
  return h;
}
/* Awards: all carry a medal (default art-badge); secret ones stay ??? until earned. Own art: src/img/medal-<id>.png */
function achCard(a) {
  const got = !!S.ach[a.id], hide = a.secret && !got;
  const medal = `<div class="medal ${got ? '' : 'off'}"><i class="pic art-badge ${got ? 'art-medal-' + a.id : ''}"></i></div>`;
  return `<div class="card ach ${got ? 'done' : ''}"><div class="row">${medal}<div class="grow"><div class="t">${hide ? '???' : a.n}</div><div class="d d-desc">${hide ? 'Secret award' : a.d}</div></div>${got ? '<span class="tag" style="color:var(--ok)">Earned</span>' : ''}</div></div>`;
}
function vHQ(rt, tab = 'hq') {
  const s = ui.sub[tab], md = rt.md;
  let h = subs(tab, tab === 'sys' ? [['set','Settings'], ['stat','Stats'], ['help','Help']]
    : [['crew','Crew', crewDot(md)], ['era','Legacy', legacyDot(md)], ['ach','Goals', CONTRACTS_ON && G.ctReady()]]);
  if (s === 'crew') {
    if (!S.done.leo) return h + '<div class="card"><div class="d">Reach Low Earth Orbit to start recruiting astronauts.</div></div>';
    const ws = G.rarityWeights(md), wtot = ws.reduce((a, b) => a + b, 0);
    const odds = RARITY.map((r, i) => `${r.n} ${Math.round(ws[i] / wtot * 100)}%`).join(', ');
    const targetSk = G.skillLv('k1') < SKILL.k1.max ? 'k1' : G.skillLv('k7') < SKILL.k7.max ? 'k7' : null;
    const lower = targetSk ? ` · <button class="link-btn" data-a="goskill:${targetSk}">Lower in Skills</button>` : '';
    h += `<div class="card"><div class="row"><div class="grow"><div class="t">Astronaut corps</div><div class="d">${S.crew.length} / ${md.slots} berths · ${odds}</div><div class="d">Cost ×${md.recg.toFixed(2)}/hire (${S.recruits} hired)${lower}</div></div>${S.crew.length < md.slots ? btn('rec', G.can(G.recruitCost()), 'Recruit', G.recruitCost()) : '<span class="tag">Full</span>'}</div></div>`;
    for (const c of S.crew) {
      const r = ROLES.find(r => r.id === c.role), rr = RARITY[c.r];
      const bonus = rr.p * r.m * (1 + 0.25 * (c.lv - 1)) * md.crewx;
      const rc = rarCol(c.r);
      h += `<div class="card" style="border-left:3px solid ${rc}"><div class="row"><div class="grow"><div class="t">${c.name}</div><div class="d"><span style="color:${rc}">${rr.n}</span> ${r.n} · level ${c.lv} / 10</div><div class="d" style="color:var(--ok)">+${pct(bonus)} ${r.t}</div></div>${c.lv < 10 ? btn('train:' + c.id, G.can(G.trainCost(c)), 'Train', G.trainCost(c)) : '<span class="tag">Max</span>'}<button class="icon-btn" aria-label="Dismiss" data-a="bye:${c.id}">${ui.confirm === c.id ? '?' : '×'}</button></div></div>`;
    }
  } else if (s === 'era') {
    const g = G.lpGain();
    h += `<div class="card"><div class="t">Start a new space age</div><div class="d">Return to Earth and rebuild, much faster. You keep star colonies, skills, awards and Legacy. Each Legacy point earned gives +4% to all production, forever.</div><p style="margin-top:8px">Legacy: <b>${S.lp}</b> (+${S.lp * 4}%) · to spend: <b>${S.lpFree}</b></p><div class="d">A new era now would add <b style="color:var(--gold)">${g}</b>${md.lpx > 1 ? ` (×${fmtMul(md.lpx)} from skills)` : ''}. ${S.done.jupiter ? '' : 'Unlocks after reaching Jupiter.'}</div>${wide('era', G.canEra(), ui.confirm === 'era' ? 'Tap again to confirm reset' : 'Begin new era (+' + g + ')')}</div><h2>Legacy perks<span>also unlocks <button class="link-btn" data-a="goskill:ops">Skills</button></span></h2>`;
    h += perkList(md);
  } else if (s === 'ach') {
    if (CONTRACTS_ON) h += vContracts();
    const n = Object.keys(S.ach).length;
    const plain = ACH.filter(a => !a.secret), hidden = ACH.filter(a => a.secret), count = l => l.filter(a => S.ach[a.id]).length;
    h += `<h2>Awards<span>${n} / ${ACH.length} · +${n}% production</span></h2><div class="bgrid">${plain.map(achCard).join('')}</div>`;
    h += `<h2>Secret awards<span>${count(hidden)} / ${hidden.length}</span></h2><div class="bgrid">${hidden.map(achCard).join('')}</div>`;
  } else if (s === 'stat') {
    h += vStats(rt);
  } else if (s === 'help') {
    h += vHelp();
  } else {
    h += notifCard() + optionCards() + themeCard() + (BETA_ON ? betaCard() : '') + cloudCard();
    h += `<div class="card"><div class="t">Auto-save ${saveFailed ? '⚠' : '✓'}</div><div class="d">${saveFailed ? 'This device is blocking storage, so progress is not being kept.' : 'Saved on this device every 5 seconds and when you leave the app. Last save ' + (savedAt ? fmtT((now() - savedAt) / 1000) + ' ago.' : 'not yet.')}</div></div>`;
    h += versionCard();
    h += saveCard();
    h += `<div class="card">${wide('wipe', false, ui.confirm === 'wipe' ? 'Tap again to erase everything' : 'Erase save and restart')}</div>`;
    h += '<div class="card"><div class="t">Data sources</div><div class="d">Stars: HYG Database v4.1 (CC BY-SA 4.0). Exoplanets: Open Exoplanet Catalogue (MIT); Barnard’s Star planets from Basant et al. 2025. Flight times, costs and crew are simplified for play. Independent fan project, not affiliated with or endorsed by NASA.</div></div>';
  }
  return h;
}
function vHelp() {
  const q = (ui.faq || '').trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
  const items = FAQ.map((f, i) => ({id: i, c: f[0], q: f[1], a: f[2]}));
  for (const [k, g] of Object.entries(GUIDE)) items.push({id: k, c: 'Panels', q: g.n, a: g.what + ' ' + g.use});
  const hit = items.filter(it => words.every(w => (it.c + ' ' + it.q + ' ' + it.a).toLowerCase().includes(w)));
  let h = `<input id="faqq" class="faq" type="text" value="${esc(ui.faq || '')}" placeholder="Search help: offline, skills, legacy…" autocomplete="off" spellcheck="false" enterkeyhint="search">`;
  if (!hit.length) return h + '<div class="card"><div class="d">Nothing found. Try one word, such as “crew”, “offline” or “mission”.</div></div>';
  const card = it => { const open = words.length ? hit.length <= 8 : ui.faqOpen === it.id; return `<div class="card faqi ${open ? 'open' : ''}"><button class="faqq" data-a="faqo:${it.id}"><span class="grow t">${esc(it.q)}</span>${words.length ? `<span class="tag">${it.c}</span>` : ''}<i>${open ? '−' : '+'}</i></button>${open ? `<div class="d faqa">${esc(it.a)}</div>` : ''}</div>`; };
  if (words.length) return h + `<div class="d" style="margin:2px 0 8px">${hit.length} result${hit.length > 1 ? 's' : ''}</div>` + hit.map(card).join('');
  for (const c of [...new Set(items.map(x => x.c))]) h += `<h2>${c}</h2>` + hit.filter(x => x.c === c).map(card).join('');
  return h;
}
function vStats(rt) {
  const t = now(), md = rt.md, gr = md.groups || {};
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const played = Math.max(0, (t - S.start) / 1000);
  const eraSec = Math.max(0, (t - (S.eraStart || S.start)) / 1000);
  const flare = S.boost > S.last ? 2 : 1;
  const tapNow = G.tapValue(rt), tapBase = Math.max(0, tapNow - rt.r.cr * 0.25);
  let tapUpM = 1; for (const u of TAPUP) if (S.up[u.id]) tapUpM *= u.mult;
  const autoLv = (S.perks.auto || 0) + md.autox, autoCr = autoLv * tapNow;
  const paySec = G.payloadSeconds(), payCd = Math.round(G.payloadCd());

  // Offline limits & max haul (excluding temporary solar flare, which G.offline clears)
  const baseCapH = 8, cargoCap = S.ship.cargo || 0, nightCap = 4 * (S.perks.night || 0);
  const skillCap = (gr.skill && gr.skill.cap) || 0, upCap = (gr.up && gr.up.cap) || 0;
  const maxCargo = (MODULES.find(m => m.id === 'cargo') || {max:16}).max;
  const maxNight = 4 * (PERKS.find(p => p.id === 'night') || {max:4}).max;
  const maxUpCap = BASEUP.reduce((a, u) => a + (u.eff.cap || 0), 0);
  const maxSkillCap = SKILL_BRANCHES.reduce((tot, b) =>
    tot + b.nodes.filter(s => !s.doc).reduce((a, s) => a + (s.eff.cap || 0) * s.max, 0)
        + Math.max(0, ...b.nodes.filter(s => s.doc).map(s => (s.eff.cap || 0) * s.max)), 0);
  const maxCapH = baseCapH + maxCargo + maxNight + maxSkillCap + maxUpCap;
  const perkOff = (gr.meta && gr.meta.off) || 0;
  const baseOff = 0.5, upOff = (gr.up && gr.up.off) || 0, techOff = (gr.tech && gr.tech.off) || 0, skillOff = (gr.skill && gr.skill.off) || 0;
  const effH = md.capH * md.offline;
  const haul = KEYS.map(k => {
    const rate = rt.r[k] / flare + (k === 'cr' ? autoLv * ((tapBase / flare) + (rt.r.cr / flare) * 0.25) : 0);
    const val = rate * effH * 3600;
    return val > 0 ? `<span style="color:${rCol(k)}">+${fmtD(val)} ${RES[k].s}</span>` : '';
  }).filter(Boolean).join(' · ');

  // Legacy & prestige
  const lpPend = G.lpGain(), lpSpent = S.lp - S.lpFree;
  const prevCr = lpPend > 0 ? Math.pow(lpPend / md.lpx, 1 / 0.3) * 1e10 : 0;
  const nextCr = Math.pow((lpPend + 1) / md.lpx, 1 / 0.3) * 1e10;
  const lpProg = Math.max(0, Math.min(1, (S.run.cr - prevCr) / Math.max(1, nextCr - prevCr)));
  const perksOwned = PERKS.reduce((a, p) => a + (S.perks[p.id] || 0), 0);
  const perksMax = PERKS.reduce((a, p) => a + p.max, 0);
  const skillRanks = Object.entries(S.skills).reduce((a, [id, lv]) => a + (SKILL[id] ? lv : 0), 0);
  const docCount = SKILL_BRANCHES.filter(b => G.doctrineActive(b.id)).length;
  const actSkill = S.training && SKILL[S.training.id] ? `${SKILL[S.training.id].n} <small>${fmtT((S.training.end - t) / 1000)}</small>` : 'None';

  // Infrastructure & exploration counts
  const zonesOpen = ZONES.filter(z => G.zoneOpen(z.id)).length;
  const facTotal = Object.values(S.fac).reduce((a, b) => a + b, 0);
  const facTypes = FAC.filter(f => (S.fac[f.id] || 0) > 0).length;
  const droneSlots = ROCKS.filter(a => S.done[a.at]).reduce((a, r) => a + G.slots(r), 0);
  const stBuilt = STATIONS.reduce((a, x) => a + (S.st[x.id] || 0), 0);
  const stMax = STATIONS.reduce((a, x) => a + x.mods.length, 0);
  const stFull = STATIONS.filter(x => (S.st[x.id] || 0) >= x.mods.length).length;
  const modLevels = MODULES.reduce((a, m) => a + (S.ship[m.id] || 0), 0);
  const colLevels = Object.values(S.col).reduce((a, b) => a + b, 0);
  const avgCrew = S.crew.length ? (S.crew.reduce((a, c) => a + c.lv, 0) / S.crew.length).toFixed(1) : '—';
  const flight = S.mis ? `${MISSIONS.find(m => m.id === S.mis.id).n} <small>${fmtT((S.mis.end - t) / 1000)}</small>`
    : S.voy ? (S.voy.ret ? `Ark ← ${SYSTEMS.find(x => x.id === S.voy.id).name}` : `Ark → ${SYSTEMS.find(x => x.id === S.voy.id).name}`) + ` <small>${fmtT((S.voy.end - t) / 1000)}</small>` : 'None';

  let h = `<div class="kpis">
    <div class="kpi"><small>Time played</small><b>${fmtT(played)}</b><span>Era ${S.eras + 1} · ${fmtT(eraSec)} this era</span></div>
    <div class="kpi"><small>Launches tapped</small><b>${S.taps.toLocaleString()}</b><span>${(S.payloads || 0).toLocaleString()} heavy payloads</span></div>
    <div class="kpi"><small>Legacy earned</small><b style="color:var(--gold)">${S.lp.toLocaleString()}</b><span>${S.lpFree.toLocaleString()} free · +${lpPend} pending</span></div>
    <div class="kpi"><small>Global multiplier</small><b style="color:var(--ok)">×${fmtMul(md.all * rt.grid)}</b><span>Grid ×${fmtMul(rt.grid)} · mods ×${fmtMul(md.all)}</span></div>
  </div>`;

  // Offline progress
  h += `<h2 id="st-off">Offline progress<span>${Math.round(md.offline * 100)}% · ${md.capH}h cap</span></h2><div class="card">` +
    kv('Base offline cap', `${baseCapH}h`) +
    kv('Current offline cap', `${md.capH}h <small>/ ${maxCapH}h max</small>`) +
    bar(md.capH / maxCapH) +
    kv('Cap bonuses', `Cargo +${cargoCap}h · Night shift +${nightCap}h · Skills +${skillCap}h · Upgrades +${upCap}h`) +
    kv('Base offline rate', `${Math.round(baseOff * 100)}%`) +
    kv('Current offline rate', `${Math.round(md.offline * 100)}% <small>/ 100% max</small>`) +
    bar(md.offline) +
    kv('Rate bonuses', `Upgrades +${Math.round(upOff * 100)}% · Tech +${Math.round(techOff * 100)}% · Skills +${Math.round(skillOff * 100)}% · Perks +${Math.round(perkOff * 100)}%`) +
    kv('Minimum away time', '1m') +
    kv('Effective full-cap time', `${+effH.toFixed(2)}h <small>of active output</small>`) +
    kv('Offline returns', S.offCount ? `${S.offCount.toLocaleString()} <small>${fmtT(S.offCounted)} / ${fmtT(S.offSec)}</small>` : '0 yet') +
    `<div class="d" style="margin-top:6px;padding-top:6px;border-top:1px solid var(--line)"><b>Max offline haul:</b> ${haul || 'Build facilities to earn while away.'}</div></div>`;

  // Legacy & prestige
  h += `<h2 id="st-lp">Legacy &amp; prestige</h2><div class="card">` +
    kv('Current era', `Era ${S.eras + 1} <small>${S.eras} reset${S.eras === 1 ? '' : 's'}</small>`) +
    kv('Era duration', fmtT(eraSec)) +
    kv('Legacy total', `<span style="color:var(--gold)">${S.lp.toLocaleString()}</span> <small>+${S.lp * 4}% prod</small>`) +
    kv('Available / spent', `${S.lpFree.toLocaleString()} / ${lpSpent.toLocaleString()}`) +
    kv('Legacy gain mult', `×${fmtMul(md.lpx)}`) +
    kv('Pending on reset', `+${lpPend.toLocaleString()} <small>${G.canEra() ? 'ready' : S.done.jupiter ? `need ${fmt(nextCr)} CR` : 'needs Jupiter'}</small>`) +
    kv('Next +1 Legacy at', `${fmt(nextCr)} CR <small>${fmt(Math.max(0, nextCr - S.run.cr))} left</small>`) +
    bar(lpProg) +
    kv('Legacy perks', `${perksOwned} / ${perksMax}`) +
    kv('Next era starting credits', `${fmt(20 + 1e5 * (S.perks.seed || 0))} CR`) +
    '</div>';

  // Activity & launches
  h += `<h2 id="st-act">Activity &amp; launches</h2><div class="card">` +
    kv('Agency founded', new Date(S.start).toLocaleDateString(undefined, {year:'numeric', month:'short', day:'numeric'})) +
    kv('Total taps (LAUNCH)', S.taps.toLocaleString()) +
    kv('Heavy payloads', (S.payloads || 0).toLocaleString()) +
    kv('Current tap value', `${fmtD(tapNow)} CR`) +
    kv('Tap breakdown', `Base ${fmtD(tapBase)} + passive ${fmtD(rt.r.cr * 0.25)}`) +
    kv('Base tap multiplier', `×${fmtMul(md.tap * tapUpM)}`) +
    kv('Payload duration', `${paySec}s <small>${payCd}s recharge</small>`) +
    kv('Launch autopilot', `${autoLv} /s <small>+${fmtD(autoCr)} CR/s</small>`) +
    kv('Signals caught', S.signals.toLocaleString()) +
    kv('Solar maximum', S.boost > t ? `<span style="color:var(--gold)">×2 (${fmtT((S.boost - t) / 1000)})</span>` : 'Inactive') +
    '</div>';

  // Production multipliers
  const gm = k => 1 + ((gr[k] && gr[k].all) || 0);
  h += `<h2 id="st-mul">Production multipliers<span>×${fmtMul(md.all * rt.grid)}</span></h2><div class="card">` +
    kv('Energy grid', `×${fmtMul(rt.grid)} <small>${fmt(rt.energy)} energy</small>`) +
    kv('Base upgrades', `×${fmtMul(gm('up'))}`) +
    kv('Technologies', `×${fmtMul(gm('tech'))}${S.repeat ? ` <small>incl. ${S.repeat} repeat</small>` : ''}`) +
    kv('Skills', `×${fmtMul(gm('skill'))}`) +
    kv('Flagship systems', `×${fmtMul(gm('ship'))}`) +
    kv('Planetary bases', `×${fmtMul(gm('station'))}${md.stx > 1 ? ` <small>skill ×${fmtMul(md.stx)}</small>` : ''}`) +
    kv('Crew', `×${fmtMul(gm('crew'))}`) +
    kv('Missions &amp; colonies', `×${fmtMul(gm('colony'))} <small>${Object.keys(S.done).length} mis · ${colLevels} col</small>`) +
    kv('Awards &amp; Legacy', `×${fmtMul(gm('meta'))} <small>${Object.keys(S.ach).length} ach · ${S.lp} LP</small>`) +
    (flare > 1 ? kv('Solar flare bonus', '<span style="color:var(--gold)">×2</span>') : '') +
    kv('Mining yield', `×${fmtMul(md.mine * G.droneMult())} <small>drone ×${fmtMul(G.droneMult())}</small>`) +
    kv('Grid energy mult', `×${fmtMul(md.power)}`) +
    kv('Mission speed', `×${fmtMul(md.speed)}`) +
    kv('Ark voyage speed', `×${fmtMul(md.voyage)}`) +
    kv('Build cost discount', `−${Math.round((1 - md.cheap) * 100)}% <small>/ −60% max</small>`) +
    kv('Ship &amp; base discount', `−${Math.round((1 - md.modc) * 100)}% <small>/ −50% max</small>`) +
    kv('Crew cost growth', `×${md.recg.toFixed(2)}/hire <small>base ×${RECRUIT_BASE_G.toFixed(2)}</small>`) +
    kv('Skill training speed', `×${fmtMul(md.skillspd)}`) +
    (md.rew > 1 ? kv('Mission reward mult', `×${fmtMul(md.rew)}`) : '') +
    (md.sig > 1 ? kv('Signal reward mult', `×${fmtMul(md.sig)}`) : '') +
    (md.rare > 1 ? kv('Rare crew weight', `×${fmtMul(md.rare)}`) : '') +
    kv('Crew berths', `${S.crew.length} / ${md.slots} <small>base 3</small>`) +
    '</div>';

  // Resources table
  const resList = KEYS.filter(k => k === 'cr' || k === 'sci' || S.life[k] > 0 || rt.r[k] > 0 || ((k === 'metal' || k === 'ice') && S.done.leo));
  h += `<h2 id="st-res">Resources<span>earned</span></h2><div class="card"><div class="rgrid">` +
    `<div class="rh">Res</div><div class="rh rc">Rate/s</div><div class="rh rc">This era</div><div class="rh rc">Lifetime</div>` +
    resList.map(k => `<div class="rn" style="color:${rCol(k)}">${RES[k].s}<small>×${fmtMul(md.mult[k] * rt.grid)}</small></div>` +
      `<div class="rc">+${fmtD(rt.r[k])}</div><div class="rc">${fmt(S.run[k])}</div><div class="rc">${fmt(S.life[k])}</div>`).join('') +
    '</div></div>';

  // Exploration & infrastructure
  h += `<h2 id="st-prog">Exploration &amp; progress</h2><div class="card">` +
    kv('Zones unlocked', `${zonesOpen} / ${ZONES.length}`) +
    kv('Facilities built', `${facTotal.toLocaleString()} <small>${facTypes}/${FAC.length} types</small>`) +
    kv('Upgrades installed', `${Object.keys(S.up).length} / ${TOTAL_UPGRADES}`) +
    kv('Mining drones', `${S.drones.toLocaleString()} / ${droneSlots} <small>${G.idle()} idle</small>`) +
    kv('Missions completed', `${Object.keys(S.done).length} / ${MISSIONS.length}`) +
    bar(Object.keys(S.done).length / MISSIONS.length) +
    kv('Base modules', `${stBuilt} / ${stMax} <small>${stFull}/${STATIONS.length} full</small>`) +
    kv('Flagship engine', `${ENGINES[S.ship.engine].n} <small>${S.ship.engine + 1}/${ENGINES.length}</small>`) +
    kv('Flagship module levels', modLevels.toLocaleString()) +
    kv('The Ark', `${S.ark} / ${ARK.length}`) +
    kv('Technologies', `${Object.keys(S.tech).length} / ${Object.keys(TECH).length}${S.repeat ? ` <small>+${S.repeat}</small>` : ''}`) +
    bar(Object.keys(S.tech).length / Object.keys(TECH).length) +
    kv('Skills trained', `${skillRanks} / ${SKILL_MAX_RANKS} <small>${docCount}/${SKILL_BRANCHES.length} doctrines</small>`) +
    bar(skillRanks / SKILL_MAX_RANKS) +
    kv('Active skill', actSkill) +
    kv('Crew', `${S.crew.length} / ${md.slots} <small>${S.recruits} hired · avg lv ${avgCrew}</small>`) +
    kv('Star systems settled', `${Object.keys(S.col).length} / ${SYSTEMS.length} <small>${colLevels}/${SYSTEMS.length * 5} lv</small>`) +
    bar(Object.keys(S.col).length / SYSTEMS.length) +
    kv('Awards earned', `${Object.keys(S.ach).length} / ${ACH.length}`) +
    kv('Active flight', flight) +
    '</div>';

  return h;
}

function cloudCard() {
  let h = '<div class="card" style="border-color:var(--blue)"><div class="t">Google cloud save</div>';
  if (!Cloud.available) h += '<div class="d">Available in the Android app.</div>';
  else if (Cloud.pending) h += `<div class="d">On the Google page, enter this code and allow access:</div><div class="code">${esc(Cloud.pending.code)}</div>${wide('gopen', true, 'Copy code and open Google')}${wide('gcancel', false, 'Cancel')}`;
  else if (Cloud.signedIn) h += `<div class="d">Signed in${Cloud.email ? ' as ' + esc(Cloud.email) : ''}. Syncs every minute and when you leave.${Cloud.at ? ' Last sync ' + fmtT((now() - Cloud.at) / 1000) + ' ago.' : ''}</div>${wide('gsync', true, 'Sync now')}${wide('gout', false, 'Sign out')}`;
  else if (Cloud.nativeAuth) h += '<div class="d">Sign in with your Google account to back up and restore your save automatically.</div>' + wide('gin', true, 'Sign in with Google');
  else if (Cloud.configured) h += '<div class="d">Keep your progress if you lose or change your phone.</div>' + wide('gin', true, 'Sign in with Google');
  else h += '<div class="d">One-time setup: create an OAuth client in Google Cloud (steps in the README), then paste its two values here.</div><input id="gid" placeholder="Client ID" autocomplete="off" spellcheck="false"><input id="gsecret" placeholder="Client secret" autocomplete="off" spellcheck="false">' + wide('gconf', true, 'Save keys');
  if (Cloud.st.status) h += `<div class="d" style="color:var(--gold);margin-top:6px">${esc(Cloud.st.status)}</div>`;
  return h + '</div>';
}
/* ---------- app updates (GitHub Releases) ---------- */
const UPDATE_KEY = 'lagrange.update.v1';
let upd = {at:0, latest:'', url:'', notes:'', seen:'', msg:'', busy:false};
try { Object.assign(upd, JSON.parse(localStorage.getItem(UPDATE_KEY)) || {}, {busy:false}); } catch (e) {}
const saveUpd = () => { try { localStorage.setItem(UPDATE_KEY, JSON.stringify({at:upd.at, latest:upd.latest, url:upd.url, notes:upd.notes, seen:upd.seen})); } catch (e) {} };
function cmpVer(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map(x => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}
const hasUpdate = () => !!(upd.latest && upd.url && cmpVer(upd.latest, APP_VERSION) > 0);
const updLinkHTML = (label) => (typeof Native !== 'undefined' && Native.openRelease)
  ? `<button class="buy wide ok" data-a="updget"><strong>${esc(label)}</strong></button>`
  : `<a class="buy wide ok" style="display:block;text-align:center;text-decoration:none" href="${esc(upd.url)}" target="_blank" rel="noopener"><strong>${esc(label)}</strong></a>`;
function versionCard() {
  const avail = hasUpdate();
  const status = upd.busy ? 'Checking for updates…'
    : avail ? `New version available: v${esc(upd.latest)}`
    : upd.msg ? esc(upd.msg)
    : upd.at ? `Last checked ${fmtT((now() - upd.at) / 1000)} ago` : '';
  return `<div class="card"${avail ? ' style="border-color:var(--ok)"' : ''}><div class="row"><div class="grow"><div class="t">Version ${esc(APP_VERSION)}</div><div class="d">${esc(CHANGELOG[0].title)}</div>${status ? `<div class="d" style="color:${avail ? 'var(--ok)' : 'var(--mute)'};margin-top:4px">${status}</div>` : ''}</div>${btn('changelog', true, 'What’s new')}</div>` +
    (avail ? updLinkHTML('Download v' + upd.latest) : '') +
    wide('updchk', !upd.busy, upd.busy ? 'Checking…' : 'Check for updates') + '</div>';
}
function showUpdateModal() {
  if (!hasUpdate()) return;
  const note = upd.notes ? `<p class="d" style="white-space:pre-line;max-height:140px;overflow:auto">${esc(upd.notes.slice(0, 600))}</p>` : '';
  modal(`<h3>Update available: v${esc(upd.latest)}</h3><p>You have v${esc(APP_VERSION)}. Install the new APK over the existing app to keep your save.</p>${note}${updLinkHTML('Download v' + upd.latest)}`);
}
async function checkAppUpdate(manual = false) {
  if (upd.busy) return;
  if (!manual && upd.at && now() - upd.at < 12 * 3600e3) return;
  upd.busy = true; upd.msg = ''; if (manual) render();
  try {
    let status = 0, body = '';
    if (typeof Native !== 'undefined' && Native.githubRelease) {
      const r = await Cloud.fetchRelease();
      status = r.status; body = r.body;
    } else {
      const r = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {headers:{Accept:'application/vnd.github+json'}});
      status = r.status; body = await r.text();
    }
    upd.at = now();
    if (status === 404) {
      upd.msg = 'No release published yet';
      if (manual) toast(upd.msg);
    } else if (status >= 200 && status < 300) {
      const d = JSON.parse(body);
      const tag = String(d.tag_name || '').replace(/^v/i, '');
      const apk = Array.isArray(d.assets) ? d.assets.find(a => /\.apk$/i.test(a.name || '') && a.browser_download_url) : null;
      upd.latest = tag;
      upd.url = (apk && apk.browser_download_url) || d.html_url || `https://github.com/${GITHUB_REPO}/releases`;
      upd.notes = String(d.body || '').trim();
      if (cmpVer(tag, APP_VERSION) > 0) {
        upd.msg = `New version available: v${tag}`;
        if (manual || upd.seen !== tag) { upd.seen = tag; showUpdateModal(); }
      } else {
        upd.msg = `Up to date (v${APP_VERSION})`;
        if (manual) toast(upd.msg);
      }
    } else {
      upd.msg = `Update check failed (${status || 'offline'})`;
      if (manual) toast(upd.msg);
    }
    saveUpd();
  } catch (e) {
    upd.msg = 'Could not check for updates';
    if (manual) toast(upd.msg);
  } finally {
    upd.busy = false;
    render();
  }
}
function showConflict() {
  const k = Cloud.st.conflict; if (!k) return;
  const line = (s, t) => `${new Date(t).toLocaleString()}<br>Era ${s.eras + 1} · ${Object.keys(s.done).length} destinations · ${Object.keys(s.col).length} colonies · ${fmt(s.life.cr || 0)} credits earned`;
  $('#modal>div').innerHTML = `<h3>Which save?</h3><p><b>Google Drive</b><br>${line(k.data.state, k.data.savedAt)}</p><p><b>This device</b><br>${line(S, S.last)}</p><p class="d">The other one will be replaced.</p><button class="buy wide ok" data-a="gcloud"><strong>Use Google Drive save</strong></button><button class="buy wide" data-a="gdevice"><strong>Keep this device</strong></button>`;
  $('#modal').style.display = 'grid';
}
const switchRow = (act, on, name, text) => `<div class="preset"><div class="grow"><div class="t">${name}</div><div class="d">${text}</div></div><button class="buy ${on ? 'ok' : ''}" data-a="${act}" role="switch" aria-checked="${on}" aria-label="${name}"><strong>${on ? 'On' : 'Off'}</strong></button></div>`;
const optRow = (k, name, text) => switchRow('opt:' + k, prefs[k], name, text);
const hasNativeAwake = () => typeof Native !== 'undefined' && !!Native.keepAwake;
function optionCards() {
  const card = (title, rows) => `<div class="card"><div class="t" style="margin-bottom:4px">${title}</div>${rows}</div>`;
  return card('Vibration',
      optRow('haptics', 'Haptics', 'Gentle pulses for payloads, signals, arrivals and big purchases.') +
      (prefs.haptics ? optRow('tapBuzz', 'Vibrate on every tap', 'A very light tick on each LAUNCH.') : '')) +
    card('Display',
      optRow('anim', 'Animations', 'Sliding panels, blinking signals and smooth flight scenes. Off saves battery.') +
      optRow('maps3d', '3D maps & animations', 'Rotate maps and flight animations in 3D. Off keeps flat 2D with crisp zooming.') +
      optRow('orbitron', 'Orbitron headings', 'Test: sci-fi font for headings, titles and menus.') +
      optRow('stars', 'Star background', 'The faint star field behind the panels.') +
      optRow('floats', 'Tap numbers', 'Credits floating up from the LAUNCH button.') +
      (hasNativeAwake() ? optRow('awake', 'Keep screen on', 'The screen does not sleep while the game is open. Uses more battery.') : '')) +
    card('Messages and controls',
      optRow('popups', 'Arrival windows', 'A full window with a fact when you reach a destination. Off shows a short message.') +
      optRow('welcome', 'Welcome back summary', 'What you earned while you were away.') +
      optRow('facts', 'Space facts', 'A short fact now and then.') +
      switchRow('pinfo', panelInfo, 'Panel info', 'The ⓘ Info button on each panel. Help stays available.') +
      optRow('swipe', 'Swipe between tabs', 'Swipe left or right to change tab.'));
}
function applyPrefs() {
  document.documentElement.classList.toggle('still', !prefs.anim);
  document.documentElement.classList.toggle('orbitron', prefs.orbitron);
  document.documentElement.classList.toggle('maps-2d', !prefs.maps3d);
  $('#stars').style.display = prefs.stars ? '' : 'none';
  if (typeof syncMapsMode === 'function') syncMapsMode();
  if (hasNativeAwake()) try { Native.keepAwake(prefs.awake); } catch (e) {}
}
function setPref(k, on) {
  if (!(k in prefs)) return;
  prefs[k] = on;
  try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {}
  applyPrefs();
  if (k[0] === 'n') scheduleNotifs();
  if (k === 'haptics' || k === 'tapBuzz') buzz('soft'); /* lets you feel it when switching on */
}
function themeCard() {
  const btns = THEMES.map(t => `<button class="th ${curTheme === t.id ? 'on' : ''}" data-a="theme:${t.id}" aria-pressed="${curTheme === t.id}"><span class="sw"><i style="background:${t.sw[0]}"></i><i style="background:${t.sw[1]}"></i><i style="background:${t.sw[2]}"></i></span><span>${esc(t.n)}</span></button>`).join('');
  return `<div class="card"><div class="t">Theme</div><div class="d">Choose the interface palette. Saved on this device.</div><div class="themes">${btns}</div></div>`;
}
function notifCard() {
  const sup = notifSupported(), perm = notifPerm(), on = notifActive();
  let h = `<div class="card"><div class="row"><div class="grow"><div class="t">Notifications</div><div class="d">System alert when a mission, Ark voyage, or skill training finishes in the background.</div></div><span class="tag" style="color:${on ? 'var(--ok)' : 'var(--mute)'}">${!sup ? 'Unavailable' : on ? 'On' : 'Off'}</span></div>`;
  if (!sup) h += '<div class="d" style="margin-top:6px">Not supported in this browser.</div>';
  else if (perm === 'denied') h += `<div class="d" style="color:var(--warn);margin-top:6px">${hasNative() ? 'Blocked. Allow notifications for Lagrange Idle in Android Settings › Apps › Notifications, then turn them on here.' : 'Blocked by browser settings. Allow notifications for this site (or open the app in its own tab).'}</div>`;
  else {
    h += wide('notif', !on, on ? 'Disable notifications' : 'Enable notifications');
    if (on) h += optRow('nMis', 'Missions', 'A flight reached its destination.') + optRow('nVoy', 'Ark voyages', 'The Ark arrived or came home.') + optRow('nSkill', 'Skill training', 'A skill rank is finished.') + wide('notiftest', true, 'Send test notification');
  }
  if (notifMsg) h += `<div class="d" style="color:var(--gold);margin-top:6px">${esc(notifMsg)}</div>`;
  return h + '</div>';
}

/* ---------- BETA TOOLS (remove before final release) ---------- */
const BETA_ON = typeof BETA_TOOLS !== 'undefined' && BETA_TOOLS;
const SPEED_KEY = 'lagrange.beta.speed.v1';
const FREE_KEY = 'lagrange.beta.free.v1';
const SPEEDS = [1, 2, 5, 10, 50, 250];
let gameSpeed = 1;
if (BETA_ON) try {
  const v = +localStorage.getItem(SPEED_KEY); if (SPEEDS.includes(v)) gameSpeed = v;
  G.free = localStorage.getItem(FREE_KEY) === '1';
} catch (e) {}
function toggleFree() {
  if (!BETA_ON) return;
  G.free = !G.free;
  try { localStorage.setItem(FREE_KEY, G.free ? '1' : '0'); } catch (e) {}
  toast(G.free ? 'Free purchases: ON' : 'Free purchases: OFF');
}
function setSpeed(v) {
  if (!BETA_ON) return;
  const n = +v;
  if (!SPEEDS.includes(n) || n === gameSpeed) return;
  gameSpeed = n;
  try { localStorage.setItem(SPEED_KEY, String(n)); } catch (e) {}
  scheduleNotifs();
  toast(n === 1 ? 'Game speed: normal (×1)' : `Game speed: ×${n}`);
}
const _toSet = a => Object.fromEntries(a.map(k => [k, 1]));
const _doneTo = id => _toSet(MISSIONS.slice(0, MISSIONS.findIndex(m => m.id === id) + 1).map(m => m.id));
const _techKeys = n => BRANCHES.flatMap(b => Array.from({length: n}, (_, i) => b.id + (i + 1)));
const _upsFor = (fac, tap = 0, skip = [], ctx = null) => {
  const u = {};
  for (let i = 1; i <= tap; i++) u['t' + i] = 1;
  for (const [id, n] of Object.entries(fac)) {
    FACUP_N.forEach((need, i) => { if (n >= need) u[id + '_' + i] = 1; });
  }
  if (ctx) {
    const snap = {done: ctx.done || {}, fac, drones: ctx.drones || 0, st: ctx.st || {}, up: u};
    for (const b of BASEUP) if (baseUpReqMet(b, snap)) u[b.id] = 1;
  }
  for (const k of skip) delete u[k];
  return u;
};
const _CREW = [
  ['Ada Nowak','sci'],['Tomasz Reyes','eng'],['Mei Tanaka','cmd'],['Amara Okafor','pao'],
  ['Lars Lindqvist','geo'],['Priya Iyer','pil'],['Diego Silva','bot'],['Zofia Kowalska','nuc'],
  ['Elena Petrova','cmd'],['Kofi Mensah','sci'],['Yuki Tanaka','eng'],['Noor Haddad','pao']
];
const _crew = list => list.map(([i, r, lv]) => ({id:'beta-' + i, name:_CREW[i][0], role:_CREW[i][1], r, lv}));
const _allSt = () => Object.fromEntries(STATIONS.map(s => [s.id, s.mods.length]));
const PRESETS = [
  {id:'early', n:'1. Early Orbit', d:'Era 1 · LEO reached · first crew & upgrades open', build:() => {
    const fac = {radio:16, solar:6, lab:8, factory:5, sats:2};
    return {done:_doneTo('leo'), ship:{engine:0, hull:1, reactor:1}, fac,
      up:{t1:1, t2:1, radio_0:1, solar_0:1, lab_0:1, b_e1:1, b_e4:1}, tech:_toSet(['i1','c1','x1']),
      st:{iss:2}, crew:_crew([[0,0,2]]), recruits:1,
      res:{cr:6e4, sci:450}, run:{cr:2.4e5, sci:1.4e3}, life:{cr:2.4e5, sci:1.4e3},
      taps:142, payloads:4, signals:2, ageH:0.7};
  }},
  {id:'mining', n:'2. Moon & Asteroids', d:'Era 1 · NEO reached · 24/19 drones (all sites full)', build:() => {
    const fac = {radio:40, solar:22, lab:26, factory:28, sats:18, orblab:14, regolith:14, icedrill:10, fission:4};
    const done = _doneTo('neo'), st = {iss:5, gate:2};
    return {done, ship:{engine:1, hull:2, hab:1, reactor:2, cargo:2, nav:1, comms:1}, fac,
      up:_upsFor(fac, 3, ['icedrill_0','fission_0','regolith_3','b_n2','b_n3','b_n4'], {done, drones:24, st}),
      tech:_toSet(['p1','i1','i2','l1','l2','c1','c2','e1','x1','x2']),
      st, drones:24,
      crew:_crew([[0,1,3],[1,0,3],[4,1,2]]), recruits:4,
      res:{cr:3.5e7, metal:9e4, ice:4e4, sci:1.8e4},
      run:{cr:1.2e8, metal:3.1e5, ice:1.4e5, sci:1.1e5},
      life:{cr:1.2e8, metal:3.1e5, ice:1.4e5, sci:1.1e5},
      taps:680, payloads:19, signals:7, offCount:1, offSec:7200, offCounted:7200, ageH:6};
  }},
  {id:'belt', n:'3. Mars & Belt', d:'Era 1 · Mercury flight (~45s left) · 90% offline', build:() => {
    const fac = {radio:75, solar:50, lab:55, factory:60, sats:45, orblab:38, regolith:35, icedrill:30, fission:18, colony:20, sabatier:18, marsmine:20};
    const done = _doneTo('belt'), st = {iss:8, gate:5, ares:4, ceres:2};
    return {done, ship:{engine:2, hull:4, hab:2, reactor:4, cargo:5, nav:3, comms:3}, fac,
      up:_upsFor(fac, 5, ['marsmine_0','b_b2','b_b3','b_b4'], {done, drones:90, st}),
      tech:_toSet([..._techKeys(3).filter(k => k !== 'p3'), 'i4', 'l4', 'c4', 'x4']),
      skills:{o1:2, k1:2, e1:2, s1:2}, training:{id:'k1', left:30},
      st, drones:90,
      crew:_crew([[0,1,4],[1,1,4],[2,2,4],[4,1,3],[5,0,3]]), recruits:7,
      res:{cr:8e10, metal:1.4e8, ice:6e7, sci:1.2e9},
      run:{cr:4.2e11, metal:6.5e8, ice:2.8e8, sci:4.5e9},
      life:{cr:4.2e11, metal:6.5e8, ice:2.8e8, sci:4.5e9},
      mis:{id:'mercury', left:45, dur:720},
      taps:1450, payloads:46, signals:14, offCount:4, offSec:43200, offCounted:39600, ageH:30};
  }},
  {id:'jupiter', n:'4. Jupiter & Legacy', d:'Era 1 · Jupiter reached · ~13 Legacy ready to reset', build:() => {
    const fac = {radio:110, solar:80, lab:85, factory:95, sats:78, orblab:68, regolith:62, icedrill:56, fission:36, colony:45, sabatier:42, marsmine:45, mirror:28, forge:26, europa:20, ganymede:20};
    const done = _doneTo('jupiter'), st = {iss:10, gate:6, ares:6, ceres:4, venus:3, caloris:3, callisto:2};
    return {done, ship:{engine:3, hull:6, hab:3, reactor:6, cargo:8, nav:5, comms:5}, fac,
      up:_upsFor(fac, 6, ['ganymede_0','b_j2','b_j3'], {done, drones:135, st}),
      tech:_toSet(_techKeys(4).filter(k => k !== 'p4')),
      skills:{o1:3, o2:1, k1:3, k6:1, e1:2, e2:1, s1:3, s6:1},
      st, drones:135,
      crew:_crew([[0,1,5],[1,1,5],[2,3,6],[3,2,5],[4,1,4],[5,1,4]]), recruits:10,
      res:{cr:1.8e13, metal:2.8e10, ice:1.4e10, sci:1.8e10},
      run:{cr:5.5e13, metal:8.2e10, ice:4.1e10, sci:3.5e10},
      life:{cr:5.5e13, metal:8.2e10, ice:4.1e10, sci:3.5e10},
      taps:2340, payloads:82, signals:22, offCount:9, offSec:126000, offCounted:112000, ageH:78};
  }},
  {id:'ark', n:'5. Heliopause & The Ark', d:'Era 2 · Ark ready to build · 10 LP free for skills/perks · 100% offline', build:() => {
    const fac = {radio:160, solar:120, lab:130, factory:145, sats:125, orblab:115, regolith:105, icedrill:98, fission:68, colony:88, sabatier:82, marsmine:88, mirror:64, forge:62, europa:54, ganymede:56, titan:42, scoop:38, darklab:24, antifac:12};
    const done = _doneTo('helio'), st = {iss:10, gate:6, ares:8, ceres:7, titanst:5, venus:6, caloris:6, callisto:6, miranda:4, triton:3, sputnik:2};
    return {done, eras:1, lp:58, lpFree:10,
      perks:{seed:2, auto:2, night:2, cheap:2, fast:1},
      skills:{o1:3, o2:2, o3:3, k1:3, k2:2, k6:2, e1:2, e2:2, e3:2, s1:3, s2:3, s6:2},
      ship:{engine:5, hull:10, hab:6, reactor:10, cargo:12, nav:8, comms:8}, fac,
      up:_upsFor(fac, 9, ['antifac_0','b_p1','b_h1'], {done, drones:220, st}),
      tech:_toSet([..._techKeys(5), 'c6', 'l6']),
      st, drones:220, ark:0,
      crew:_crew([[0,2,7],[1,2,6],[2,3,8],[3,2,6],[4,1,6],[5,2,6],[6,1,5],[7,2,6],[8,1,5]]), recruits:18,
      res:{cr:2.4e17, metal:1.9e14, ice:8.5e13, sci:1.6e14, he3:1.8e9, am:4.2e6},
      run:{cr:6.5e17, metal:5.2e14, ice:2.3e14, sci:6.5e14, he3:4.8e9, am:1.1e7},
      life:{cr:9.2e17, metal:7.1e14, ice:3.1e14, sci:9.0e14, he3:6.2e9, am:1.4e7},
      taps:4120, payloads:165, signals:38, offCount:21, offSec:360000, offCounted:310000, ageH:220, eraH:85};
  }},
  {id:'sandbox', n:'6. Endgame Sandbox', d:'Era 5 · 50h/100% offline · 36/36 tech · 4 Doctrines · 6 colonies', build:() => {
    const fac = {radio:220, solar:180, lab:190, factory:210, sats:185, orblab:175, regolith:165, icedrill:155, fission:115, colony:140, sabatier:135, marsmine:140, mirror:110, forge:108, europa:96, ganymede:98, titan:84, scoop:78, darklab:64, antifac:48};
    const done = _doneTo('oort'), st = _allSt();
    return {done, eras:4, lp:420, lpFree:30,
      perks:{seed:4, auto:4, night:4, cheap:4, fast:3, vet:1, mind:1},
      skills:{o1:5, o2:4, o3:5, o4:4, o5:2, o6:3, o7:3, k1:5, k2:3, k6:4, k7:3, k9:5, k10:4, k5:2, e1:5, e2:3, e3:5, e4:4, e5:2, e6:3, e8:3, s1:5, s2:3, s6:5, s7:4, s8:2, s10:3},
      skillU:{o4:1, o5:1, k10:1, k5:1, e4:1, e5:1, s8:1},
      doctrine:{ops:'o5', cmd:'k5', eng:'e5', sci:'s8'},
      ship:{engine:6, hull:15, hab:9, reactor:15, cargo:16, nav:10, comms:12}, fac,
      up:_upsFor(fac, 10, [], {done, drones:320, st}),
      tech:_toSet(_techKeys(6)), repeat:6,
      st, drones:320, ark:5,
      col:{proxima:3, barnard:2, lalande:2, ross128:1, tauceti:2, trappist:1},
      voy:{id:'wolf1061', left:60, dur:240},
      crew:_crew([[0,2,9],[1,2,9],[2,3,10],[3,2,8],[4,2,8],[5,2,8],[6,1,7],[7,3,9],[8,2,8],[9,2,7],[10,1,7],[11,2,8]]), recruits:28,
      res:{cr:4.5e20, metal:3.2e17, ice:1.4e17, sci:1.2e17, he3:1.2e12, am:8.5e9},
      run:{cr:1.2e21, metal:8.5e17, ice:3.8e17, sci:4.5e17, he3:3.1e12, am:2.2e10},
      life:{cr:3.8e21, metal:2.6e18, ice:1.1e18, sci:1.1e18, he3:8.9e12, am:6.4e10},
      taps:8920, payloads:410, signals:74, offCount:52, offSec:1296000, offCounted:1080000, ageH:720, eraH:140};
  }}
];
function loadPreset(id) {
  if (!BETA_ON) return;
  const p = PRESETS.find(x => x.id === id); if (!p) return;
  const t = now(), d = p.build(), st = newState(t);
  st.seen = {...S.seen};
  Object.assign(st, d);
  st.res = {...zeroRes(), ...d.res};
  st.run = {...zeroRes(), ...d.run};
  st.life = {...zeroRes(), ...d.life};
  st.ship = {engine:0, ...d.ship};
  st.start = t - Math.round((d.ageH || 1) * 3600e3);
  st.eraStart = t - Math.round((d.eraH || d.ageH || 1) * 3600e3);
  delete st.ageH; delete st.eraH;
  st.mis = d.mis ? {id:d.mis.id, start:t - (d.mis.dur - d.mis.left) * 1000, end:t + d.mis.left * 1000} : null;
  st.voy = d.voy ? {id:d.voy.id, start:t - (d.voy.dur - d.voy.left) * 1000, end:t + d.voy.left * 1000} : null;
  st.training = null;
  st.doctrine = {...(d.doctrine || {})};
  st.docSwap = {};
  st.pay = t - 30e3;
  st.last = t;
  const tmp = createGame(st);
  if (d.training && SKILL[d.training.id]) {
    const dur = Math.max(d.training.left, tmp.skillTime(d.training.id));
    st.training = {id:d.training.id, start:t - (dur - d.training.left) * 1000, end:t + d.training.left * 1000};
  }
  if (st.drones > 0) tmp.autoFill();
  tmp.checkAch();
  Cloud.forget();
  G.events.length = 0;
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, st);
  if (sigKind) { sigKind = null; $('#signal').style.display = 'none'; }
  sigAt = t + 100e3;
  lastNotifId = '';
  save(); scheduleNotifs();
  toast('Loaded: ' + p.n, 'big');
}
/* ---------- save slots and save files ---------- */
const SLOTS = [1, 2, 3];
const slotKey = n => 'lagrange.slot.' + n;
const slotRead = n => { try { const d = JSON.parse(localStorage.getItem(slotKey(n))); return d && d.state && d.state.v === 1 ? d : null; } catch (e) { return null; } };
const packSave = () => ({app:'lagrange-idle', savedAt: now(), ver: APP_VERSION, state: S});
function applySave(st) {
  if (!st || st.v !== 1) return false;
  Cloud.forget();
  for (const k of Object.keys(S)) delete S[k];
  Object.assign(S, newState(now()), st);
  save(); scheduleNotifs();
  return true;
}
function loadText(text) {
  let ok = false;
  try { const d = JSON.parse(text); ok = applySave(d.state || d); } catch (e) {}
  toast(ok ? 'Save loaded' : 'That file is not a Lagrange Idle save');
  render();
}
const hasNativeFiles = () => typeof Native !== 'undefined' && !!Native.saveFile;
window.nativeFileSaved = ok => toast(ok ? 'Save file written' : 'Could not write the file');
window.nativeFileLoaded = text => loadText(text);
function exportFile() {
  const d = new Date(), p = x => String(x).padStart(2, '0');
  const name = `lagrange-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
  const data = JSON.stringify(packSave());
  if (hasNativeFiles()) { Native.saveFile(name, data); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], {type:'application/json'})); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function importFile() {
  if (hasNativeFiles()) { Native.openFile(); return; }
  const i = document.createElement('input');
  i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = () => { if (i.files[0]) i.files[0].text().then(loadText); };
  i.click();
}
function saveCard() {
  const rows = SLOTS.map(n => {
    const d = slotRead(n);
    const info = d ? `${new Date(d.savedAt).toLocaleString(undefined, {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'})} · Era ${(d.state.eras || 0) + 1} · ${fmt(d.state.res.cr)} CR` : 'Empty';
    return `<div class="slot"><div class="grow"><div class="t">Slot ${n}</div><div class="d">${info}</div></div>${btn('ssave:' + n, true, ui.confirm === 'ssave:' + n ? 'Overwrite?' : 'Save')}${d ? btn('sload:' + n, true, ui.confirm === 'sload:' + n ? 'Confirm?' : 'Load') : ''}</div>`;
  }).join('');
  const file = `<div class="filerow">${wide('fsave', true, 'Save to file')}${wide('fload', true, ui.confirm === 'fload' ? 'Replace progress?' : 'Load from file')}</div>`;
  const code = ui.codeOpen ? `<textarea id="io" spellcheck="false" placeholder="Save code"></textarea>${wide('export', true, 'Show my save code')}${wide('import', true, 'Load pasted code')}` : '';
  return `<div class="card"><div class="t">Save and load</div><div class="d" style="margin:2px 0 6px">Slots are kept inside the game. A save file stays on your phone even if you uninstall.</div>${rows}${file}<div class="d" style="margin-top:8px"><button class="link-btn" data-a="code">${ui.codeOpen ? 'Hide text code' : 'Use a text code instead'}</button></div>${code}</div>`;
}
function betaCard() {
  const sp = SPEEDS.map(v => `<button class="${gameSpeed === v ? 'on' : ''}" data-a="speed:${v}" aria-pressed="${gameSpeed === v}">×${v}</button>`).join('');
  const freeRow = `<div class="preset"><div class="grow"><div class="t">Free purchases</div><div class="d">Buy facilities, upgrades, tech, skill unlocks, flights, crew and Legacy perks without spending resources (unlock requirements stay active).</div></div>${btn('free', G.free, G.free ? 'On' : 'Off')}</div>`;
  const rows = PRESETS.map(p => `<div class="preset"><div class="grow"><div class="t">${esc(p.n)}</div><div class="d">${esc(p.d)}</div></div>${btn('preset:' + p.id, ui.confirm === 'p:' + p.id, ui.confirm === 'p:' + p.id ? 'Confirm' : 'Load')}</div>`).join('');
  return `<div class="card beta"><div class="row"><div class="grow"><div class="t">Beta tools</div><div class="d">Testing helpers — will be removed in the final release.</div></div><span class="tag" style="color:var(--warn)">Beta</span></div><div class="d" style="margin-top:8px"><b>Game speed</b> — scales production, flights and timers while open (offline stays ×1).</div><div class="spd">${sp}</div>${freeRow}<div class="d" style="margin:6px 0 4px;padding-top:8px;border-top:1px solid var(--line)"><b>Test saves</b> — replaces your current save (tap twice to confirm).</div>${rows}</div>`;
}
/* ---------- end BETA TOOLS ---------- */

/* ---------- canvas maps ---------- */
const PLANETS = [ /* L0: mean longitude at J2000 (deg), period in days, inc: inclination (deg), node: ascending node (deg) */
  {n:'Mercury',au:0.39,c:'#b5a99a',L0:252.25,P:87.969,inc:7.0,node:48.3,yr:'88 d',info:'no moons'},
  {n:'Venus',au:0.72,c:'#e8c27a',L0:181.98,P:224.701,inc:3.39,node:76.7,yr:'225 d',info:'surface about 465 °C'},
  {n:'Earth',au:1,c:'#4c9bff',L0:100.46,P:365.256,inc:0,node:0,yr:'365 d',info:'home'},
  {n:'Mars',au:1.52,c:'#e0633c',L0:355.45,P:686.98,inc:1.85,node:49.6,yr:'687 d',info:'2 moons'},
  {n:'Ceres',au:2.77,c:'#9aa0a8',L0:null,P:1680,inc:10.6,node:80.3,yr:'4.6 yr',info:'dwarf planet'},
  {n:'Jupiter',au:5.2,c:'#d9a878',L0:34.40,P:4332.59,inc:1.31,node:100.5,yr:'11.9 yr',info:'largest planet'},
  {n:'Saturn',au:9.54,c:'#e6cf8f',L0:49.94,P:10759.2,inc:2.49,node:113.7,yr:'29.5 yr',info:'rings mostly water ice'},
  {n:'Uranus',au:19.2,c:'#8fd8d8',L0:313.23,P:30688.5,inc:0.77,node:74.0,yr:'84 yr',info:'tipped on its side'},
  {n:'Neptune',au:30.1,c:'#5577ee',L0:304.88,P:60182,inc:1.77,node:131.8,yr:'165 yr',info:'found by calculation, 1846'},
];
function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d);
  if (cv.width !== w) { cv.width = w; cv.height = w; }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, r.width, r.width);
  return [c, r.width];
}
/* Shared look of both maps: thin rings and axes, grey bodies, gold Sun, labels that never overlap. */
const MAP_SUN = '#b8893f';
function mapGrid3D(c, proj, rings, maxR, zAxisLen) {
  c.strokeStyle = TC.line; c.lineWidth = 1;
  for (const [r] of rings) { c.globalAlpha = 0.85; drawRing3D(c, proj, r, 0, 80); }
  c.globalAlpha = 0.65;
  drawLine3D(c, proj, -maxR - 6, 0, 0, maxR + 6, 0, 0);
  drawLine3D(c, proj, 0, -maxR - 6, 0, 0, maxR + 6, 0);
  /* subtle ecliptic/equatorial pole axis (+Z / -Z) */
  if (zAxisLen > 0) {
    c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.acc; c.globalAlpha = 0.35;
    drawLine3D(c, proj, 0, 0, -zAxisLen * 0.55, 0, 0, zAxisLen);
    c.restore();
    const pn = proj(0, 0, zAxisLen);
    c.fillStyle = TC.acc; c.globalAlpha = 0.55; c.font = '8.5px CourierPrime, monospace'; c.textAlign = 'center';
    c.fillText('+Z', pn[0], pn[1] - 4);
  }
  c.globalAlpha = 1;
  c.fillStyle = TC.mute; c.textAlign = 'left'; c.font = '9px CourierPrime, monospace';
  const boxes = [];
  for (const [r, text] of rings) if (text) {
    const pt = proj(0, r, 0);
    c.fillText(text, pt[0] + 4, pt[1] - 3);
    boxes.push([pt[0] + 4, pt[1] - 12, c.measureText(text).width, 11]);
  }
  return boxes;
}
function mapDot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
/* Tries right, left, above, below. Returns null when every spot is taken (unless forced). */
function mapLabel(c, taken, w, x, y, gap, lines, force) {
  const sizes = lines.map(l => { c.font = l.font; return c.measureText(l.text).width; });
  const tw = Math.max(...sizes), th = lines.length * 12;
  const spots = [[x + gap, y - 6], [x - gap - tw, y - 6], [x - tw / 2, y - gap - th], [x - tw / 2, y + gap]];
  const free = ([px, py]) => px >= 2 && px + tw <= w - 2 && py >= 2 && py + th <= w - 2 && !taken.some(t => px < t[0] + t[2] && px + tw > t[0] && py < t[1] + t[3] && py + th > t[1]);
  let spot = spots.find(free);
  if (!spot) { if (!force) return null; spot = [Math.max(2, Math.min(w - tw - 2, x + gap)), Math.max(2, y - 6)]; }
  c.textAlign = 'left';
  lines.forEach((l, i) => { c.font = l.font; c.fillStyle = l.col; c.fillText(l.text, spot[0], spot[1] + 9 + i * 12); });
  taken.push([spot[0], spot[1], tw, th]);
  return spot;
}
function mapRoute(c, x0, y0, x1, y1, f, col) {
  c.strokeStyle = col; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
  const ang = Math.atan2(y1 - y0, x1 - x0);
  c.save(); c.translate(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); c.rotate(ang);
  c.fillStyle = col; c.beginPath(); c.moveTo(7, 0); c.lineTo(-5, -6); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore();
}
/* Sun–Earth Lagrange points. L3, L4 and L5 sit at their true angles on Earth's orbit.
   L1 and L2 are only 0.01 AU from Earth, far below the map scale, so they appear beside it when zoomed in. */
function drawLagrange(c, proj, r, earth, v, taken, w, sunP) {
  const pts = [['L3', Math.PI], ['L4', Math.PI / 3], ['L5', -Math.PI / 3]].map(([n, d]) => {
    const pt = proj(Math.cos(earth + d) * r, Math.sin(earth + d) * r, 0);
    return [n, pt[0], pt[1]];
  });
  if (v.z >= 2.5) {
    const e = proj(Math.cos(earth) * r, Math.sin(earth) * r, 0);
    const len = Math.hypot(e[0] - sunP[0], e[1] - sunP[1]) || 1;
    const ux = (e[0] - sunP[0]) / len, uy = (e[1] - sunP[1]) / len;
    pts.push(['L1 · SOHO', e[0] - ux * 18, e[1] - uy * 18], ['L2 · JWST', e[0] + ux * 18, e[1] + uy * 18]);
  }
  for (const [n, x, y] of pts) {
    c.strokeStyle = TC.acc; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x - 3, y - 3); c.lineTo(x + 3, y + 3); c.moveTo(x + 3, y - 3); c.lineTo(x - 3, y + 3); c.stroke();
    if (x > -4 && x < w + 4 && y > -4 && y < w + 4) mapLabel(c, taken, w, x, y, 6, [{text: n, font: '9px CourierPrime, monospace', col: TC.acc}], v.z >= 2.5);
  }
}
/* Base card to light up after jumping to it from a planet card. */
let flash = {id: null, until: 0};
/* Date shown on the Sol map: today plus the slider offset. */
let skyDays = 0;
const SKY_RANGE = 1826; /* five years each way */
const SKY_PX = 4; /* finger travel on the date ruler for one day */
const skyTicks = () => `background-position-x:calc(50% + ${-skyDays * SKY_PX}px)`;
const skyTime = () => now() + skyDays * DAY_MS;
const skyLabel = () => new Date(skyTime()).toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric'}) + (skyDays ? '' : ' · today');
function setSkyDays(d) {
  skyDays = Math.max(-SKY_RANGE, Math.min(SKY_RANGE, Math.round(d)));
  const label = $('#skydate'), tape = $('#skytape'), cv = $('canvas[data-map=solar]');
  if (label) label.textContent = skyLabel();
  if (tape) { tape.setAttribute('style', skyTicks()); tape.setAttribute('aria-valuetext', skyLabel()); }
  if (cv) drawSolar(cv);
}
/* Drag the ruler like a tape: left goes forward in time, right goes back. */
let skyDrag = null;
document.addEventListener('pointerdown', e => {
  const tape = e.target.closest && e.target.closest('#skytape');
  if (!tape || !e.isPrimary) return;
  skyDrag = {id: e.pointerId, x: e.clientX, days: skyDays};
  try { tape.setPointerCapture(e.pointerId); } catch (err) {}
});
addEventListener('pointermove', e => { if (skyDrag && e.pointerId === skyDrag.id) setSkyDays(skyDrag.days - (e.clientX - skyDrag.x) / SKY_PX); });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (skyDrag && e.pointerId === skyDrag.id) skyDrag = null; });
document.addEventListener('keydown', e => {
  if (e.target.id !== 'skytape' || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault(); setSkyDays(skyDays + (e.key === 'ArrowRight' ? 1 : -1));
});
function findEForAngle(o, targetAng) {
  let bestE = 0, bestD = 9;
  for (let i = 0; i < 64; i++) {
    const E = (i / 64) * Math.PI * 2;
    const pt = orbitPoint(o, E);
    let d = Math.abs(Math.atan2(pt[1], pt[0]) - targetAng);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d < bestD) { bestD = d; bestE = E; }
  }
  let step = Math.PI / 64;
  for (let k = 0; k < 5; k++) {
    for (const cand of [bestE - step, bestE + step]) {
      const pt = orbitPoint(o, cand);
      let d = Math.abs(Math.atan2(pt[1], pt[0]) - targetAng);
      if (d > Math.PI) d = Math.PI * 2 - d;
      if (d < bestD) { bestD = d; bestE = cand; }
    }
    step *= 0.5;
  }
  return bestE;
}
function drawSolar(cv, misOpt) {
  let c, w, h, topPad = 0, botPad = 0;
  if (misOpt) {
    const F = fitR(cv, 0.8); if (!F) return;
    [c, w, h] = F; topPad = 38; botPad = 28;
    drawFrame(c, w, h);
  } else {
    [c, w] = fit(cv); h = w;
  }
  const usableH = h - topPad - botPad;
  const cx = w / 2, cy = topPad + usableH / 2;
  const m = Math.min(w / 2, usableH / 2);
  const v = zoomOf(cv);
  v.top = topPad; v.bot = botPad;
  const proj = mapProj(v, cx, cy, m);

  const f = misOpt ? misOpt.f : null;
  const via = f ? (f.via || []) : [];
  const tb = f && f.body ? planetOf(f.body) : null;
  const aT = f ? (tb ? tb.au : f.a) : 30.1;
  const maxAU = misOpt ? Math.max(30.1, Math.min(130, aT * 1.08)) : 30.1;
  const maxR = Math.max(36, m - 14);
  const R = a => 16 + Math.pow(Math.max(0, a) / maxAU, 0.45) * (maxR - 16);
  const invR = r => maxAU * Math.pow(Math.max(0, (r - 16) / (maxR - 16)), 1 / 0.45);
  const inView = (x, y) => x > -6 && x < w + 6 && y > topPad - 6 && y < h - botPad + 6;
  const baseMs = misOpt ? misOpt.mis.start : skyTime();
  const tilted = is3D() && Math.abs(v.pitch) > 0.08;
  /* real direction from the Sun, distance compressed so every orbit fits */
  const place = ([x, y, z]) => { const d = Math.hypot(x, y, z) || 1, k = R(d) / d; return [x * k, y * k, z * k]; };

  /* Mission planning on the exact same elliptical coordinates */
  let mp = null, activeGA = null;
  if (misOpt) {
    const p = misOpt.p;
    const N = via.length, sweep = (185 + 32 * N) * DEG2, g = q => 1 - Math.pow(1 - q, 1.25);
    const pk = via.map((_, k) => N === 1 ? 0.42 : 0.26 + 0.44 * k / (N - 1));
    const Tv = Math.min(25, 0.5 * Math.pow((1 + aT) / 2, 1.5) * (N ? 0.6 : 1)) * 365.25;
    const oE = elementsAt('Earth', baseMs), eRaw = planetXYZ('Earth', baseMs), eW = place(eRaw);
    const thE = Math.atan2(eRaw[1], eRaw[0]), E_E = findEForAngle(oE, thE);
    const enc = {Earth: {p: 0, E: E_E, o: oE}};
    const rPts = [Math.hypot(eW[0], eW[1])], zPts = [eW[2]];
    via.forEach((n, k) => {
      const thK = thE + sweep * g(pk[k]), oK = elementsAt(n, baseMs), EK = findEForAngle(oK, thK);
      const wK = place(orbitPoint(oK, EK));
      enc[n] = {p: pk[k], E: EK, o: oK, k};
      rPts.push(Math.hypot(wK[0], wK[1]) + 4.5);
      zPts.push(wK[2]);
    });
    if (tb) {
      const thT = thE + sweep, oT = elementsAt(tb.n, baseMs), ET = findEForAngle(oT, thT);
      const wT = place(orbitPoint(oT, ET));
      enc[tb.n] = {p: 1, E: ET, o: oT, isT: true};
      rPts.push(Math.hypot(wT[0], wT[1]));
      zPts.push(wT[2]);
    } else {
      rPts.push(R(Math.min(aT, maxAU)));
      zPts.push(0);
    }
    const rr = pchipFn([0, ...pk, 1], rPts), zz = pchipFn([0, ...pk, 1], zPts);
    const traj3 = q => { const r = rr(q), th = thE + sweep * g(q); return [Math.cos(th) * r, Math.sin(th) * r, zz(q)]; };
    const pTraj = q => { const [wx, wy, wz] = traj3(q); return proj(wx, wy, wz); };
    for (let k = 0; k < pk.length; k++) if (Math.abs(p - pk[k]) < 0.055) activeGA = via[k];
    mp = {p, pk, Tv, enc, rr, traj3, pTraj, dispMs: baseMs + Tv * p * DAY_MS};
  }
  const dispMs = mp ? mp.dispMs : baseMs;
  cv.skyMs = dispMs;

  if (mp) {
    const p = mp.p;
    const elapsed = fmtElapsed(Math.max(0, p * (misOpt.mis.end - misOpt.mis.start)));
    const phase = p < 0.06 ? 'TRANS-INJECTION BURN' : activeGA ? `PERIAPSIS · ${activeGA.toUpperCase()}` : p > 0.92 ? 'TARGET APPROACH' : 'HELIOCENTRIC CRUISE';
    drawHeader(c, w, misOpt.m.n, phase, `T+${elapsed}`, 'SOL SYSTEM · ECLIPTIC J2000', activeGA ? TC.ok : TC.acc);
  }

  c.strokeStyle = TC.line; c.lineWidth = 0.85;
  const ringAU = maxAU > 60 ? [1, 5.2, 30.1, 120] : maxAU > 35 ? [1, 5.2, 30.1, 39.5] : [1, 5.2, 30.1];
  const ringText = mapGrid3D(c, proj, ringAU.map(au => [R(au), Math.round(au) + ' AU']), maxR, tilted ? maxR * 0.42 : 0);

  /* elliptical orbits in each planet's color (same as Bases map) */
  c.save();
  for (const p of PLANETS) {
    const o = elementsAt(p.n, baseMs);
    const isT = tb && tb.n === p.n;
    c.strokeStyle = p.c;
    c.lineWidth = isT ? 1.25 : 0.8;
    c.globalAlpha = isT ? 0.72 : 0.28;
    c.beginPath();
    for (let i = 0; i <= 96; i++) {
      const pt = proj(...place(orbitPoint(o, i / 96 * Math.PI * 2)));
      if (i) c.lineTo(pt[0], pt[1]); else c.moveTo(pt[0], pt[1]);
    }
    c.stroke();
  }
  c.restore();

  /* main asteroid belt (2.2–3.2 AU), decorative */
  c.fillStyle = TC.mute;
  for (let i = 0; i < 240; i++) {
    const a = i * 2.39996, r = R(2.2 + (i * 0.618 % 1) * 1.1);
    const z = (((i * 0.371) % 1) - 0.5) * 9;
    const pt = proj(Math.cos(a) * r, Math.sin(a) * r, z);
    if (!inView(pt[0], pt[1])) continue;
    c.globalAlpha = 0.2 + Math.max(0, Math.min(0.28, (pt[2] + maxR) / (2 * maxR) * 0.28));
    c.fillRect(pt[0], pt[1], 1.15, 1.15);
  }
  c.globalAlpha = 1;

  const sunP = proj(0, 0, 0);

  /* mission transfer trajectory overlaid directly onto the Sol map */
  if (mp) {
    const {p, traj3, pTraj} = mp;
    const [swx, swy, swz] = traj3(p);
    const sp = proj(swx, swy, swz), sFoot = proj(swx, swy, 0);
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.35; c.setLineDash([2, 3]); c.lineWidth = 0.85;
    c.beginPath(); c.moveTo(sunP[0], sunP[1]); c.lineTo(sp[0], sp[1]); c.stroke();
    if (tilted && Math.abs(swz) > 1.2) {
      c.strokeStyle = TC.acc; c.globalAlpha = 0.45;
      c.beginPath(); c.moveTo(sFoot[0], sFoot[1]); c.lineTo(sp[0], sp[1]); c.stroke();
    }
    c.restore();
    if (tilted) {
      c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.22; c.lineWidth = 0.8;
      c.beginPath();
      for (let i = 0; i <= 90; i++) {
        const [wx, wy] = traj3(i / 90), pt = proj(wx, wy, 0);
        if (i) c.lineTo(pt[0], pt[1]); else c.moveTo(pt[0], pt[1]);
      }
      c.stroke(); c.restore();
    }
    c.save(); c.setLineDash([2.5, 3.5]); c.strokeStyle = TC.mute; c.globalAlpha = 0.6; c.lineWidth = 1.05;
    c.beginPath();
    for (let i = 0; i <= 140; i++) { const pt = pTraj(i / 140); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke(); c.restore();
    c.strokeStyle = TC.acc; c.lineWidth = 1.7;
    c.beginPath();
    const n = Math.max(2, Math.ceil(p * 160));
    for (let i = 0; i <= n; i++) { const pt = pTraj(p * i / n); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke();
    const d0 = pTraj(0);
    c.strokeStyle = TC.mute; c.lineWidth = 0.9;
    c.beginPath(); c.arc(d0[0], d0[1], 3, 0, Math.PI * 2); c.stroke();
    for (let q = 0.25; q < p && q < 0.99; q += 0.25) {
      const qp = pTraj(q);
      c.fillStyle = TC.acc; c.beginPath(); c.arc(qp[0], qp[1], 1.5, 0, Math.PI * 2); c.fill();
    }
  }

  const items = [{kind: 'sun', pt: sunP, d: sunP[2]}];
  const bodies = [];
  let earthRaw = null;
  for (const p of PLANETS) {
    let raw;
    if (mp && mp.enc[p.n]) {
      const eInfo = mp.enc[p.n];
      raw = orbitPoint(eInfo.o, eInfo.E + 2 * Math.PI * mp.Tv * (mp.p - eInfo.p) / p.P);
    } else {
      raw = planetXYZ(p.n, dispMs);
    }
    if (p.n === 'Earth') earthRaw = raw;
    const [wx, wy, wz] = place(raw);
    const pt = proj(wx, wy, wz), foot = proj(wx, wy, 0);
    const owned = BASES.some(b => (b.body === p.n || (p.n === 'Earth' && b.body === 'Earth orbit')) && (S.st[b.st] || (p.n === 'Earth' && S.st.gate)));
    const gaK = mp ? via.indexOf(p.n) : -1;
    const isT = !!(mp && tb && tb.n === p.n);
    items.push({kind: 'planet', p, wx, wy, wz, pt, foot, owned, gaK, isT, d: pt[2]});
  }
  items.sort((a, b) => a.d - b.d);

  const taken = [[sunP[0] - 8, sunP[1] - 8, 16, 16], ...ringText];
  cv.hits = [];
  for (const it of items) {
    if (it.kind === 'sun') {
      const sr = Math.max(4, Math.min(9.5, 5.8 * Math.min(1.8, Math.pow(v.z, 0.3))));
      c.strokeStyle = 'rgba(230,200,131,0.45)'; c.lineWidth = 0.9;
      c.beginPath(); c.arc(it.pt[0], it.pt[1], sr + 3.2, 0, Math.PI * 2); c.stroke();
      mapDot(c, it.pt[0], it.pt[1], sr, MAP_SUN);
    } else {
      const {p, wx, wy, wz, pt, foot, owned, gaK, isT} = it;
      if (tilted && Math.abs(wz) > 0.6) {
        c.save(); c.strokeStyle = owned ? TC.acc : TC.mute; c.globalAlpha = 0.38; c.lineWidth = 0.8; c.setLineDash([2, 2]);
        c.beginPath(); c.moveTo(foot[0], foot[1]); c.lineTo(pt[0], pt[1]); c.stroke();
        c.restore();
        mapDot(c, foot[0], foot[1], 1.2, TC.mute);
      }
      const pr = Math.max(2.6, (p.au > 5 && p.au < 10 ? 4.4 : p.au > 10 ? 3.8 : 3.3) * Math.min(1.6, Math.max(0.75, pt[3] / v.z)));
      if (p.n === 'Saturn') {
        c.save(); c.strokeStyle = '#e6cf8f'; c.globalAlpha = 0.68; c.lineWidth = 1.2;
        c.beginPath();
        for (let i = 0; i <= 28; i++) {
          const sa = (i / 28) * Math.PI * 2;
          const rx = Math.cos(sa) * pr * 2.15, ry = Math.sin(sa) * pr * 2.15;
          const rp = proj(wx + rx, wy + ry * Math.cos(0.46), wz + ry * Math.sin(0.46));
          if (i) c.lineTo(rp[0], rp[1]); else c.moveTo(rp[0], rp[1]);
        }
        c.stroke(); c.restore();
      }
      if (gaK >= 0 && mp) {
        const d = mp.p - mp.pk[gaK], active = Math.abs(d) < 0.055;
        c.save(); c.setLineDash([2, 2]); c.lineWidth = active ? 1.25 : 0.9;
        c.strokeStyle = active || d > 0 ? TC.ok : TC.blue;
        c.globalAlpha = active ? 0.95 : 0.7;
        c.beginPath(); c.arc(pt[0], pt[1], pr + 7, 0, Math.PI * 2); c.stroke();
        c.restore();
        if (active) {
          c.strokeStyle = TC.ok; c.lineWidth = 0.9;
          c.beginPath(); c.arc(pt[0], pt[1], pr + 10.5, 0, Math.PI * 2); c.stroke();
        }
      }
      if (isT) {
        c.strokeStyle = TC.acc; c.lineWidth = 1;
        c.beginPath();
        c.arc(pt[0], pt[1], pr + 6, 0, Math.PI * 2);
        c.moveTo(pt[0] - pr - 9.5, pt[1]); c.lineTo(pt[0] - pr - 4.5, pt[1]);
        c.moveTo(pt[0] + pr + 4.5, pt[1]); c.lineTo(pt[0] + pr + 9.5, pt[1]);
        c.stroke();
      }
      mapDot(c, pt[0], pt[1], pr, owned ? TC.text : (p.c || TC.mute));
      if (owned && !isT) { c.strokeStyle = TC.acc; c.lineWidth = 1.1; c.beginPath(); c.arc(pt[0], pt[1], pr + 4.2, 0, 7); c.stroke(); }
      taken.push([pt[0] - 5, pt[1] - 5, 10, 10]);
      cv.hits.push([p.n, pt[0], pt[1]]);
      bodies.push([p, pt[0], pt[1], owned, gaK, isT]);
    }
  }
  for (const [p, x, y, owned, gaK, isT] of bodies) if (inView(x, y)) {
    const lines = [{text: p.n, font: '10px CourierPrime, monospace', col: TC.text}];
    if (gaK >= 0 && mp) {
      const doneGA = mp.p - mp.pk[gaK] >= -0.055;
      lines.push({text: `GA${gaK + 1}`, font: '9px CourierPrime, monospace', col: doneGA ? TC.ok : TC.blue});
    }
    mapLabel(c, taken, w, x, y, (owned || isT || gaK >= 0) ? 11 : 8, lines, true);
  }
  if (earthRaw) {
    drawLagrange(c, proj, R(Math.hypot(...earthRaw)), Math.atan2(earthRaw[1], earthRaw[0]), v, taken, w, sunP);
  }
  if (mp) {
    const {p, traj3, pTraj, rr} = mp;
    if (!tb) {
      const tp = pTraj(1);
      c.strokeStyle = TC.acc; c.lineWidth = 1.1;
      c.beginPath(); c.moveTo(tp[0], tp[1] - 5); c.lineTo(tp[0] + 5, tp[1]); c.lineTo(tp[0], tp[1] + 5); c.lineTo(tp[0] - 5, tp[1]); c.closePath(); c.stroke();
      const tLbl = aT > maxAU ? `${f.name} · ${fmt(aT)} AU` : f.name;
      mapLabel(c, taken, w, tp[0], tp[1], 8, [{text: tLbl, font: '9.5px CourierPrime, monospace', col: TC.acc}], true);
    }
    const [swx, swy, swz] = traj3(p), sp = proj(swx, swy, swz);
    const pa = pTraj(Math.max(0, p - 0.005)), pb = pTraj(Math.min(1, p + 0.005));
    craftMarker(c, sp[0], sp[1], Math.atan2(pb[1] - pa[1], pb[0] - pa[0]), 0.9, {
      color: TC.text,
      acc: activeGA ? TC.ok : TC.acc,
      thrust: p < 0.06 ? 1 - p / 0.06 : 0,
      vLen: 11
    });
    const rBase = invR(rr(p));
    const rAu = aT > maxAU && p > 0.6 ? rBase + (aT - maxAU) * Math.pow((p - 0.6) / 0.4, 2) : rBase;
    const vKms = visVivaKms(rAu, aT, via.length, p);
    const assistStr = via.length ? via.map((n, k) => `${n.slice(0, 3).toUpperCase()}${p > mp.pk[k] + 0.055 ? '✓' : ''}`).join(' → ') : 'DIRECT HOHMANN';
    drawFooter(c, w, h, [
      ['HELIOCENTRIC r', `${fmtAu(rAu)} AU`],
      ['EST. SPEED v', `${vKms.toFixed(1)} km/s`],
      ['CORRIDOR', assistStr, activeGA ? TC.ok : TC.text]
    ]);
  } else {
    if (S.mis) {
      const p = (now() - S.mis.start) / (S.mis.end - S.mis.start);
      c.font = '10px CourierPrime, monospace'; c.fillStyle = TC.acc; c.textAlign = 'left';
      c.fillText('▲ ' + MISSIONS.find(x => x.id === S.mis.id).n + ' ' + Math.floor(Math.min(1, p) * 100) + '%', 10, h - 10);
    }
    drawViewGizmo(c, v, 24, 24, 13);
    zoomTag(c, v, w - 8, w - 8);
  }
}

const SPC = {O:'#9bb8ff',B:'#aabfff',A:'#cad7ff',F:'#f8f7ff',G:'#fff0c8',K:'#ffd2a1',M:'#ff9d7a',D:'#dfe6ff'};
const starR = (ly, m) => Math.min(1, Math.log(1 + ly / 6) / Math.log(1 + 80 / 6)) * (m - 18);
function starXYZ(s, m) {
  if (s.id === 'sol') return [0, 0, 0];
  const d3 = Math.hypot(s.x, s.y, s.z || 0) || 1, r = starR(s.ly, m);
  return [s.x / d3 * r, s.y / d3 * r, (s.z || 0) / d3 * r];
}
/* Star screen position on the 3D rotated & zoomed map. */
function starAt(s, m, v) {
  const proj = mapProj(v, m, m, m);
  const [wx, wy, wz] = starXYZ(s, m);
  return proj(wx, wy, wz);
}
/* Plan view: a schematic, not to scale. Direction around Sol follows the sky, spread out so names never pile up;
   distance from Sol grows with light-years. The far expedition sits in its own corner. */
const SHORT = {proxima:'Proxima', barnard:'Barnard', lalande:'Lalande', teegarden:'Teegarden', tauceti:'Tau Ceti', gj876:'Gliese 876', gj581:'Gliese 581', trappist:'TRAPPIST-1'};
const PLAN_ORDER = SYSTEMS.filter(s => s.ly <= DEEP_LY).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
function planXY(s, m) {
  if (s.id === 'sol') return [0, 0];
  if (s.ly > DEEP_LY) return [m * 0.66, m * 0.82];
  const a = PLAN_ORDER.indexOf(s) / PLAN_ORDER.length * Math.PI * 2;
  const r = m * (0.24 + 0.56 * Math.log(s.ly / 4) / Math.log(55 / 4));
  return [Math.cos(a) * r, Math.sin(a) * r];
}
function drawPlan(cv) {
  const [c, w] = fit(cv), m = w / 2, v = zoomOf(cv);
  v.top = 0; v.bot = 0;
  const proj = mapProj(v, m, m, m);
  const pos = s => proj(...planXY(s, m));
  const line = (a, b, col, width, dash, alpha = 1) => {
    const p = pos(a), q = pos(b);
    c.save(); c.strokeStyle = col; c.lineWidth = width; c.globalAlpha = alpha; c.setLineDash(dash || []);
    c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); c.restore();
  };
  const routes = new Map(SYSTEMS.map(s => [s.id, G.route(s)]));
  const targetId = S.voy ? S.voy.id : ui.sys, way = routes.get(targetId);
  /* only the last jump of each route: a tree from Sol, not every possible pair */
  for (const s of SYSTEMS) {
    const r = routes.get(s.id);
    if (!r || s.ly > DEEP_LY) continue;
    const from = r.path[r.path.length - 2], to = r.path[r.path.length - 1];
    if (S.col[s.id]) line(from, to, TC.ok, 1.4, null, 0.75);
    else line(from, to, TC.acc, 1, [3, 4], 0.7);
  }
  if (way) for (let i = 1; i < way.path.length; i++) line(way.path[i - 1], way.path[i], TC.text, 2.2, S.col[way.path[i].id] ? null : [6, 4]);

  const taken = [];
  const sol = proj(0, 0);
  mapDot(c, sol[0], sol[1], 7, MAP_SUN);
  taken.push([sol[0] - 9, sol[1] - 9, 18, 18]);
  for (const s of SYSTEMS) {
    const [x, y] = pos(s), own = !!S.col[s.id], open = !!routes.get(s.id);
    if (own) mapDot(c, x, y, 6, TC.ok);
    else { c.strokeStyle = open ? TC.text : TC.mute; c.globalAlpha = open ? 1 : 0.6; c.lineWidth = open ? 1.6 : 1; c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke(); c.globalAlpha = 1; }
    if (s.id === targetId) { c.strokeStyle = TC.text; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, 11, 0, 7); c.stroke(); }
    if ((S.gov || {})[s.id]) mapDot(c, x, y, 2.2, MAP_SUN);
    taken.push([x - 7, y - 7, 14, 14]);
  }
  c.lineWidth = 1;
  const rank = s => s.id === targetId ? 0 : routes.get(s.id) && !S.col[s.id] ? 1 : S.col[s.id] ? 2 : 3;
  mapLabel(c, taken, w, sol[0], sol[1], 10, [{text:'SOL', font:'600 11px CourierPrime, monospace', col:MAP_SUN}], true);
  for (const s of [...SYSTEMS].sort((a, b) => rank(a) - rank(b))) {
    const [x, y] = pos(s);
    if (x < -4 || x > w + 4 || y < -4 || y > w + 4) continue;
    const off = !routes.get(s.id);
    const lines = [{text:SHORT[s.id] || s.name, font:(s.id === targetId ? '600 11px' : '11px') + ' CourierPrime, monospace', col:off ? TC.mute : TC.text}];
    if (s.id === targetId || !S.col[s.id]) lines.push({text:`${s.ly} ly`, font:'9px CourierPrime, monospace', col:TC.mute});
    mapLabel(c, taken, w, x, y, 9, lines, true);
  }
  if (S.voy) {
    const t = SYSTEMS.find(s => s.id === S.voy.id), path = (routes.get(t.id) || {path:[{id:'sol'}, t]}).path;
    const p = Math.max(0, Math.min(1, (now() - S.voy.start) / (S.voy.end - S.voy.start))), q = S.voy.ret ? 1 - p : p;
    const pts = path.map(pos), lens = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
    let left = q * lens.reduce((a, b) => a + b, 0), i = 0;
    while (i < lens.length - 1 && left > lens[i]) left -= lens[i++];
    const f = lens[i] ? left / lens[i] : 0;
    mapDot(c, pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f, 4, MAP_SUN);
  }
  zoomTag(c, v, w - 8, w - 8);
}
function drawStars(cv) {
  if (prefs.starPlan) return drawPlan(cv);
  const [c, w] = fit(cv), m = w / 2;
  const v = zoomOf(cv);
  v.top = 0; v.bot = 0;
  const proj = mapProj(v, m, m, m);
  const maxR = starR(40, m);
  const tilted = is3D() && Math.abs(v.pitch) > 0.08;

  /* 3D equatorial reference grid rings (Z = 0) + polar axis */
  const ringText = mapGrid3D(c, proj, [10, 20, 40].map(ly => [starR(ly, m), ly + ' ly']), starR(40, m), tilted ? maxR * 0.65 : 0);

  /* Faint background HYG catalog stars in true 3D for rich celestial depth */
  if (typeof STARS !== 'undefined' && STARS.length) {
    const stride = Math.max(1, Math.floor(STARS.length / 180));
    for (let i = 0; i < STARS.length; i += stride) {
      const st = STARS[i];
      const ly = Math.hypot(st[0], st[1], st[2]);
      if (ly < 2 || ly > 90) continue;
      const r = starR(ly, m), ux = st[0] / ly, uy = st[1] / ly, uz = st[2] / ly;
      const pt = proj(ux * r, uy * r, uz * r);
      if (pt[0] < 0 || pt[0] > w || pt[1] < 0 || pt[1] > w) continue;
      c.fillStyle = SPC[String(st[3])[0]] || TC.mute;
      c.globalAlpha = 0.14 + Math.max(0, Math.min(0.24, (pt[2] + maxR) / (2 * maxR) * 0.24));
      c.fillRect(pt[0], pt[1], 1.2, 1.2);
    }
    c.globalAlpha = 1;
  }

  /* Colony trade links in true 3D */
  for (const l of G.links()) {
    const [ax, ay, az] = starXYZ(l.a, m), [bx, by, bz] = starXYZ(l.b, m);
    const pa = proj(ax, ay, az), pb = proj(bx, by, bz);
    c.strokeStyle = TC.ok; c.globalAlpha = l.open ? 0.65 : 0.24; c.lineWidth = l.open ? 1.2 : 0.9;
    c.beginPath(); c.moveTo(pa[0], pa[1]); c.lineTo(pb[0], pb[1]); c.stroke();
    c.globalAlpha = 1; c.lineWidth = 1;
  }

  const solP = proj(0, 0, 0), ox = solP[0], oy = solP[1];
  const targetId = S.voy ? S.voy.id : ui.sys, taken = [[ox - 30, oy - 18, 36, 24], ...ringText];

  const stars = SYSTEMS.map(s => {
    const [wx, wy, wz] = starXYZ(s, m);
    const pt = proj(wx, wy, wz);
    const foot = proj(wx, wy, 0);
    return { s, wx, wy, wz, x: pt[0], y: pt[1], d: pt[2], sc: pt[3], fx: foot[0], fy: foot[1], target: targetId === s.id };
  }).sort((a, b) => a.d - b.d);

  /* Vertical drop-lines to the equatorial plane (Z = 0) so 3D altitude pops immediately */
  if (tilted) {
    c.save(); c.lineWidth = 0.75;
    for (const o of stars) {
      if (Math.abs(o.wz) < 1.5) continue;
      const isCol = !!S.col[o.s.id];
      c.strokeStyle = o.target ? TC.acc : isCol ? TC.ok : TC.mute;
      c.globalAlpha = o.target ? 0.65 : isCol ? 0.4 : 0.2;
      c.beginPath(); c.moveTo(o.fx, o.fy); c.lineTo(o.x, o.y); c.stroke();
      c.globalAlpha = o.target ? 0.7 : 0.25;
      c.fillStyle = o.target ? TC.acc : TC.mute;
      c.fillRect(o.fx - 0.9, o.fy - 0.9, 1.8, 1.8);
    }
    c.restore();
  }

  const sel = SYSTEMS.find(s => s.id === targetId), way = sel && sel.ly <= DEEP_LY && G.route(sel);
  if (way && way.path.length > 2) {
    c.save(); c.strokeStyle = TC.acc; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath();
    way.path.forEach((n, i) => { const p = n.id === 'sol' ? solP : proj(...starXYZ(n, m)); c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
    c.stroke(); c.restore();
  }

  if (S.voy) {
    const t = stars.find(o => o.target);
    if (t) {
      const p = Math.min(1, (now() - S.voy.start) / (S.voy.end - S.voy.start));
      mapRoute(c, ox, oy, t.x, t.y, S.voy.ret ? 1 - p : p, S.voy.ret ? TC.ok : TC.mute);
    }
  }

  /* Draw Sol + depth-sorted stars */
  const solDrawn = { drawn: false };
  const drawSol = () => {
    mapDot(c, ox, oy, 5.5, MAP_SUN);
    c.strokeStyle = 'rgba(230,200,131,0.45)'; c.lineWidth = 0.9;
    c.beginPath(); c.arc(ox, oy, 8.5, 0, Math.PI * 2); c.stroke();
    c.font = '600 11px CourierPrime, monospace'; c.fillStyle = MAP_SUN; c.textAlign = 'right';
    c.fillText('SOL', ox - 8, oy - 8);
    solDrawn.drawn = true;
  };
  for (const o of stars) {
    if (!solDrawn.drawn && o.d >= solP[2]) drawSol();
    const { s, x, y, target, d } = o;
    const depthF = Math.max(0.45, Math.min(1, 0.72 + (d / (maxR * 1.6)) * 0.35));
    const col = target || S.col[s.id] ? TC.text : (SPC[s.spec[0]] || TC.mute);
    const rad = (target ? 4.4 : S.col[s.id] ? 3.8 : 3.2) * Math.max(0.75, Math.min(1.45, o.sc / v.z));
    c.globalAlpha = target || S.col[s.id] ? 1 : depthF;
    mapDot(c, x, y, rad, col);
    c.globalAlpha = 1;
    if (S.col[s.id]) { c.strokeStyle = TC.ok; c.lineWidth = 1; c.beginPath(); c.arc(x, y, rad + 3.2, 0, 7); c.stroke(); }
    if (target) {
      c.strokeStyle = TC.text; c.lineWidth = 1.4;
      c.beginPath(); c.arc(x, y, rad + 5.5, 0, 7);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        c.moveTo(x + dx * (rad + 2.5), y + dy * (rad + 2.5));
        c.lineTo(x + dx * (rad + 9.5), y + dy * (rad + 9.5));
      }
      c.stroke(); c.lineWidth = 1;
      taken.push([x - 14, y - 14, 28, 28]);
    } else {
      taken.push([x - 5, y - 5, 10, 10]);
    }
  }
  if (!solDrawn.drawn) drawSol();

  /* Target first, then colonies, then nearest */
  const rank = o => o.target ? 0 : S.col[o.s.id] ? 1 : 2;
  for (const o of [...stars].sort((a, b) => rank(a) - rank(b) || a.s.ly - b.s.ly)) {
    const lines = [{text: o.s.name, font: (o.target ? '600 11px' : '10px') + ' CourierPrime, monospace', col: TC.text}];
    if (o.target) lines.push({text: (!S.voy ? 'TARGET · ' + o.s.ly + ' LY' : S.voy.ret ? 'RETURNING TO SOL' : 'TRANSIT IN PROGRESS') + (o.s.z !== undefined ? ` · Z${o.s.z >= 0 ? '+' : ''}${o.s.z.toFixed(1)}` : ''), font: '9px CourierPrime, monospace', col: TC.mute});
    if (o.x > -4 && o.x < w + 4 && o.y > -4 && o.y < w + 4) mapLabel(c, taken, w, o.x, o.y, o.target ? 16 : 9, lines, o.target);
  }
  drawViewGizmo(c, v, 24, 24, 13);
  zoomTag(c, v, w - 8, w - 8);
}
/* Rough signal delay to the ship in flight: the share of the way it has covered. */
function shipDelay() {
  const all = S.mis && missionLight(S.mis.id, now());
  if (!all) return '';
  const p = Math.max(0, Math.min(1, (now() - S.mis.start) / (S.mis.end - S.mis.start)));
  return `<br>Signal from your ship: about ${fmtLight(all * p)}`;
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
    else if (o.nodeName === 'CANVAS') { if (o.getAttribute('data-map') !== n.getAttribute('data-map')) from.replaceChild(n.cloneNode(true), o); continue; }
    else if (o.nodeName === 'INPUT') continue;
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
  base:['Base','M3 11l9-7 9 7M5 10v10h14V10M9 20v-6h6v6'],
  map:['Map','M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 12c0-6 20-6 20 0s-20 6-20 0M19 6h.01'],
  ship:['Ship','M12 2c4 3 5 8 4 13H8C7 10 8 5 12 2zM8 12l-4 4v3l4-3M16 12l4 4v3l-4-3M10 18v3M14 18v3M12 9h.01'],
  lab:['Lab','M9 3h6M10 3v6L4 19a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3L14 9V3M7 15h10'],
  hq:['HQ','M4 21V3h11v18M15 9h5v12M2 21h20M7 7h2M11 7h1M7 11h2M11 11h1M7 15h2M11 15h1M17 13h1M17 17h1']
};
const TABS = Object.keys(ICONS);
const SECTION = {'base.fac':'Facilities', 'base.mine':'Mining operation', 'base.up':'Upgrades', 'map.mis':'Flight operations', 'map.sol':'Outposts', 'map.star':'Ephemeris', base:'Base', map:'Map', ship:'Engineering', lab:'Research', hq:'Headquarters'};
const VIEWS = {base:vBase, map:vMap, ship:vShip, lab:vLab, hq:rt => vHQ(rt, 'hq'), sys:rt => vHQ(rt, 'sys')};

function launchButton(rt) {
  const c = G.charge(now()), ready = c >= 1, cd = G.payloadCd();
  const top = ready ? Object.entries(G.payload(rt)).slice(0, 3).map(([k, v]) => `<span style="color:${rCol(k)}">+${fmt(v)} ${RES[k].s}</span>`).join(' · ') : `<span style="color:${rCol('cr')}">+${fmt(G.tapValue(rt))} CR</span> per tap`;
  const sub = ready ? `${G.payloadSeconds()} s of all production` : `Heavy payload in ${Math.ceil((1 - c) * cd)} s`;
  return `<button class="launch ${ready ? 'ready' : ''}" data-a="tap"><i style="width:${(c * 100).toFixed(0)}%"></i><span>${ready ? 'LAUNCH PAYLOAD' : 'LAUNCH'}</span><small>${top} · ${sub}</small></button>`;
}
function render() {
  if (CONTRACTS_ON) G.ctUpdate(now());
  const rt = G.rates();
  const show = ['cr','metal','ice','sci','he3','am'].filter(k => k === 'cr' || k === 'sci' || S.life[k] > 0 || (k === 'metal' && S.done.leo) || (k === 'ice' && S.done.leo));
  const betaTag = BETA_ON ? [gameSpeed !== 1 && '×' + gameSpeed, G.free && 'FREE'].filter(Boolean).join(' · ') : '';
  paint($('#res'), show.map(k => {
    const idle = S.res[k] <= 0 && rt.r[k] <= 0;
    const code = k === 'am' ? 'AM' : RES[k].s.toUpperCase();
    return `<div class="r${idle ? ' zero' : ''}" title="${RES[k].n}" style="--rc:${rCol(k)}"><div class="rh"><span class="rk">${code}</span><i>+${fmtD(rt.r[k])}/s</i></div><b>${fmt(S.res[k])}</b></div>`;
  }).join(''));
  $('#res').classList.toggle('two', show.length <= 2);
  const fly = S.mis ? `<small>Mission</small>${fmtT((S.mis.end - now()) / 1000)}`
    : S.training ? `<small>Skill</small>${fmtT((S.training.end - now()) / 1000)}` : '';
  paint($('#goal'), `<b>NEXT</b><span>${G.objective()}</span><em>${S.boost > now() ? '<small>Flare</small>×2' : fly}</em>`);
  paint($('#dock'), ui.tab === 'base' ? launchButton(rt) : '');
  document.body.classList.toggle('docked', ui.tab === 'base');
  // dots: something you can do here right now. Repeatable purchases (ship modules, base modules) only count when comfortably affordable.
  const easy = c => G.can(c) && Object.keys(c).every(k => c[k] <= (S.res[k] || 0) * 0.25);
  const arkNow = ARK[S.ark], md0 = G.mods();
  const dots = {
    base: G.upgradesAvailable().some(u => G.can(u.cost)) || droneAlert() || FAC.some(f => !S.fac[f.id] && G.zoneOpen(f.z) && G.facQuote(f.id, 1).ok),
    map: MISSIONS.some(m => G.missionState(m) === 'ok') || basesDot() || starsDot(),
    ship: !!(G.engineNext() && S.tech[G.engineNext().tech] && G.can(G.engineNext().cost)) || MODULES.some(m => { const q = G.modQuote(m.id); return q.ok && easy(q.cost); }) ||
      !!(arkNow && S.done.helio && (!arkNow.tech || S.tech[arkNow.tech]) && G.can(arkNow.cost)),
    lab: Object.keys(TECH).some(id => G.techState(id) === 'ok') || (!S.training && G.skillAnyReady()),
    hq: crewDot(md0) || legacyDot(md0) || (CONTRACTS_ON && G.ctReady())};
  const tNow = now();
  const pctOf = o => o ? Math.max(0, Math.min(1, (tNow - o.start) / Math.max(1, o.end - o.start))) : null;
  const navProg = {
    map: pctOf(S.mis || S.voy),
    lab: pctOf(S.training && SKILL[S.training.id] ? S.training : null)
  };
  const inSys = ui.tab === 'sys';
  const topLeft = inSys
    ? `<button class="topback" data-a="sysback" aria-label="Back"><svg viewBox="0 0 24 24"><path d="${BACK_ICON}"/></svg><span>Back</span></button>`
    : `<div class="brand"><span>LAGRANGE IDLE <s>//</s> MISSION CONTROL</span><small>v${APP_VERSION} // ${(SECTION[ui.tab + '.' + ui.sub[ui.tab]] || SECTION[ui.tab]).toUpperCase()}${betaTag ? `<em>${betaTag}</em>` : ''}</small></div>`;
  const topRight = `<div class="topacts">` +
    `<button class="topbtn ${inSys && ui.sub.sys === 'help' ? 'on' : ''}" data-a="helpgo" aria-label="Help and FAQ" title="Help"><svg viewBox="0 0 24 24"><path d="${SUBI.help}"/></svg></button>` +
    `<button class="topbtn ${inSys && ui.sub.sys !== 'help' ? 'on' : ''}" data-a="gear" aria-label="Settings and Stats" title="Settings"><svg viewBox="0 0 24 24"><path d="${GEAR}"/></svg></button>` +
    `</div>`;
  paint($('#topbar'), topLeft + topRight);
  paint($('#nav'), Object.entries(ICONS).map(([id, [n, d]]) => {
    const p = navProg[id];
    const prog = p != null ? `<span class="nprog ${id}"><i style="width:${(p * 100).toFixed(1)}%"></i></span>` : '';
    return `<button class="${ui.tab === id ? 'on' : ''}" data-a="tab:${id}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${n}${dots[id] ? '<em class="dot"></em>' : ''}${prog}</button>`;
  }).join(''));
  const view = $('#view'), key = ui.tab + ui.sub[ui.tab];
  // the guide goes under the sub-tab bar
  let html = VIEWS[ui.tab](rt);
  const at = html.indexOf('<div class="sub">'), end = html.indexOf('</div>', at) + 6;
  html = html.slice(0, end) + guideCard() + html.slice(end);
  if (view.dataset.key !== key) {
    view.innerHTML = html; view.dataset.key = key; view.scrollTop = 0; ui.guide = false;
    view.classList.remove('slide-l', 'slide-r');
    if (swipeDir) { void view.offsetWidth; view.classList.add(swipeDir > 0 ? 'slide-l' : 'slide-r'); swipeDir = 0; }
  } else paint(view, html);
  for (const cv of view.querySelectorAll('canvas')) {
    const k = cv.getAttribute('data-map');
    (k === 'solar' ? drawSolar : k === 'stars' ? drawStars : drawFlight)(cv);
  }
}

/* ---------- feedback ---------- */
function toast(msg, type = '') {
  const box = $('#toasts'), t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg; box.appendChild(t);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => t.remove(), 3200);
}
const modalQ = [];
function openModal(item) {
  const html = typeof item === 'string' ? item : item.html;
  if (item && item.onShow) item.onShow();
  $('#modal>div').innerHTML = html + '<button class="buy wide ok" data-a="close"><strong>Continue</strong></button>';
  $('#modal').style.display = 'grid';
}
function modal(html, onShow) {
  if (Cloud.st.conflict) return;
  const item = onShow ? {html, onShow} : html;
  if ($('#modal').style.display === 'grid') modalQ.push(item);
  else openModal(item);
}
function markVersion() { try { localStorage.setItem(VER_KEY, APP_VERSION); } catch (e) {} }
function showChangelog() {
  if (!CHANGELOG.length) return;
  const latest = CHANGELOG[0], prev = CHANGELOG.slice(1);
  const latestBody = `<div class="d">${esc(latest.title)}</div><ul class="cl-list">${latest.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const prevHtml = prev.length
    ? `<button class="buy wide cl-toggle" data-a="clhist" data-n="${prev.length}">Previous versions (${prev.length})</button>` +
      `<div class="cl-prev">${prev.map((e, i) =>
        `<details class="cl-old"${i === 0 ? ' open' : ''}><summary><b>v${esc(e.v)}</b><span>${esc(e.title)}</span></summary>` +
        `<ul class="cl-list">${e.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`
      ).join('')}</div>`
    : '';
  const html = `<div class="cl-ver"><span class="tag" style="color:var(--acc)">v${esc(latest.v)}</span></div><h3>What’s new</h3>${latestBody}${prevHtml}`;
  modal(html, markVersion);
}
function checkUpdate() {
  let prev = null;
  try { prev = localStorage.getItem(VER_KEY); } catch (e) { return; }
  if (fresh) { markVersion(); return; }
  if (prev === APP_VERSION || Cloud.st.conflict) return;
  showChangelog();
}
function drain() {
  for (const e of G.events) {
    if (e.type === 'mission') {
      const m = MISSIONS.find(m => m.id === e.msg);
      const nt = Object.values(TECH).filter(t => t.req === m.id && !S.tech[t.id]);
      const lab = nt.length ? `<p class="d">Lab unlocked: <b style="color:var(--ok)">${nt.map(t => t.n).join(', ')}</b></p>` : '';
      buzz('done');
      if (!prefs.popups) toast(`${m.n} reached`, 'big');
      else modal(`<h3>${m.n} reached</h3><p>${gotHTML(e.reward)}</p><p>All production +4%, permanently</p>${lab}<div class="fact" style="text-align:left">${m.fact}</div>`);
      if (prefs.nMis) sendNotif('Lagrange Idle — Mission complete', `${m.n} reached! +4% all production permanently.`, `mis-${S.eras}-${m.id}`);
      scheduleNotifs();
    } else if (e.type === 'colony') {
      const s = SYSTEMS.find(s => s.id === e.msg);
      const nt = Object.keys(S.col).length === 1 ? Object.values(TECH).filter(t => t.req === 'col' && !S.tech[t.id]) : [];
      const lab = nt.length ? `<p class="d">Lab unlocked: <b style="color:var(--ok)">${nt.map(t => t.n).join(', ')}</b></p>` : '';
      const retNote = S.voy && S.voy.ret && S.voy.id === s.id ? `<p class="d">The Ark is returning to Sol (${fmtT((S.voy.end - now()) / 1000)}) before its next launch.</p>` : '';
      buzz('done');
      if (!prefs.popups) toast(`Ark arrived at ${s.name}`, 'big');
      else modal(`<h3>${s.name}</h3><p>The Ark has arrived, ${s.ly} light-years from home. Colony level ${S.col[s.id]}.</p><p>+${8 * s.planets.length}% all production per level</p>${(S.colSpec || {})[s.id] ? '' : '<p class="d">No specialisation yet. Send a payload next time.</p>'}${lab}${retNote}`);
      if (prefs.nVoy) sendNotif('Lagrange Idle — Ark arrived', `${s.name} reached (colony level ${S.col[s.id]}). Returning to Sol.`, `col-${S.eras}-${s.id}-${S.col[s.id]}`);
      scheduleNotifs();
    } else if (e.type === 'arkback') {
      const s = e.msg ? SYSTEMS.find(x => x.id === e.msg) : null;
      buzz('done');
      toast(`Ark returned to Sol${s ? ' from ' + s.name : ''}`, 'big');
      if (prefs.nVoy) sendNotif('Lagrange Idle — Ark returned', `Back at Sol${s ? ' from ' + s.name : ''} and ready for its next voyage.`, `ark-ret-${S.eras}-${Date.now()}`);
      scheduleNotifs();
    } else if (e.type === 'skill') {
      const s = SKILL[e.msg];
      buzz('done');
      toast(`Skill trained: ${s.n} ${e.lv}/${s.max}${e.inactive ? ' (activate in Skills)' : ''}`, 'big');
      if (prefs.nSkill) sendNotif('Lagrange Idle — Skill trained', `${s.n} reached rank ${e.lv} of ${s.max}.`, `sk-${s.id}-${e.lv}`, false, 'lab', 'skill');
      scheduleNotifs();
    } else toast(e.msg, e.type);
  }
  G.events.length = 0;
}

/* ---------- input ---------- */
/* A pulse when a purchase crosses a ×2 milestone. */
function milestone(count, buy) {
  const before = count(); buy(); const after = count();
  if (MILES.some(m => before < m && after >= m)) buzz('signal');
}
/* Bring the colony card into view once it has been drawn */
const showSys = () => setTimeout(() => { const el = $('#syscard'); if (el) el.scrollIntoView({block: 'start', behavior: 'smooth'}); }, 30);
const ACTIONS = {
  starview:v => { setPref('starPlan', v === '1'); },
  rock:v => { const a = ROCKS.find(x => x.id === v); if (a) modal(rockCard(a)); },
  sky:v => { setSkyDays(+v ? skyDays + +v : 0); },
  gobase:v => { ACTIONS.close(); flash = {id: v, until: now() + 2600}; ui.tab = 'map'; ui.sub.map = 'sol'; setTimeout(() => { const el = $('#b-' + v); if (el) el.scrollIntoView({block: 'center'}); }, 60); },
  opt:v => { setPref(v, !prefs[v]); },
  tab:v => { ui.tab = v; }, sub:v => { ui.sub[ui.tab] = v; }, br:v => { ui.branch = v; }, skbr:v => { ui.skBranch = v; },
  sksel:v => { if (SKILL[v]) ui.skSel[SKILL[v].b] = v; },
  skjump:v => { const s = SKILL[v]; if (s) { ui.skBranch = s.b; ui.skSel[s.b] = s.id; } },
  skdoc:v => { if (G.activateDoctrine(v)) save(); },
  mode:v => { ui.mode = v === 'max' ? v : +v; },
  goskill:v => { ui.tab = 'lab'; ui.sub.lab = 'skill'; if (SKILL[v]) { ui.skBranch = SKILL[v].b; ui.skSel[SKILL[v].b] = v; } else if (v) ui.skBranch = v; },
  sys:v => { ui.sys = v; ui.govPick = null; showSys(); },
  tank:() => { if (G.buyTank()) { buzz('done'); save(); } }, govpick:v => { ui.govPick = v || null; },
  gov:(v, c) => { if (c !== 'gov:' + v) return 'gov:' + v; const [s, id] = v.split('.'); if (G.sendGovernor(s, id, now())) { buzz('soft'); ui.govPick = null; save(); } },
  fac:v => milestone(() => S.fac[v] || 0, () => G.buyFac(v, ui.mode)), up:v => { if (G.buyUp(v)) buzz('soft'); }, drone:() => milestone(() => S.drones, () => G.buyDrone(ui.mode)), add:v => G.assign(v, 1), rm:v => G.assign(v, -1), auto:() => G.autoFill(), aprio:v => G.setAutoPrio(v),
  go:v => { if (G.launch(v, now())) { buzz('payload'); toast('Liftoff!'); scheduleNotifs(); } }, eng:() => { if (G.upgradeEngine()) buzz('done'); }, mod:v => G.buyMod(v), st:v => G.buildStation(v), ark:v => { if (G.buildArk(v)) buzz('big'); }, refit:v => { const [i, o] = v.split('.'); if (G.refit(+i, o)) { buzz('done'); ui.arkOpen = null; } }, arkopen:v => { ui.arkOpen = ui.arkOpen === +v ? null : +v; },
  ev:v => { const [i, c] = v.split('.'); if (G.voyChoose(+i, c, now())) { buzz('soft'); save(); scheduleNotifs(); } },
  spec:v => { const [id, x] = v.split('.'); if (G.setSpec(id, x)) { buzz('soft'); save(); } },
  ctc:v => { const got = G.ctClaim(v); if (!got) return; buzz('signal'); toast('Contract complete: ' + Object.entries(got).slice(0, 3).map(([k, x]) => `+${fmt(x)} ${RES[k].s}`).join(' '), 'big'); save(); return true; },
  load:v => { const [s, id] = v.split('.'); if (!id || G.loadoutReady(id)) ui.load = {sys:s, id:id || null}; else toast('Missing crew or skill for this payload'); }, specopen:v => { ui.refit = v || null; },
  voy:v => { if (G.depart(v, now(), loadFor(SYSTEMS.find(y => y.id === v)))) { buzz('big'); toast('The Ark is under way'); scheduleNotifs(); } }, res:v => { if (G.research(v)) buzz('soft'); }, rep:() => G.buyRepeat(),
  skbuy:v => { if (G.unlockSkill(v)) save(); },
  sktrain:v => { const sw = !!(S.training && now() < S.training.end); if (G.startSkill(v, now())) { toast(`${sw ? 'Switched to' : 'Training'}: ${SKILL[v].n}`); save(); scheduleNotifs(); } },
  skq:v => { if (G.enqueue(v, now())) { toast(`Queued: ${SKILL[v].n}`); save(); scheduleNotifs(); } },
  skqrm:v => { if (G.dequeue(+v)) { save(); scheduleNotifs(); } },
  skqup:v => { if (G.queueUp(+v)) { save(); scheduleNotifs(); } },
  skqgo:() => { if (G.startQueue(now())) { save(); scheduleNotifs(); } },
  skstop:() => { if (G.pauseSkill(now())) { toast('Skill training paused'); save(); scheduleNotifs(); } },
  rec:() => G.recruit(), train:v => G.train(v), perk:v => G.buyPerk(v),
  bye:(v, c) => { if (c === v) G.dismiss(v); else return v; },
  era:(v, c) => { if (!G.canEra()) return; if (c === 'era') { G.newEra(now()); buzz('big'); ui.tab = 'base'; save(); scheduleNotifs(); } else return 'era'; },
  wipe:(v, c) => { if (c !== 'wipe') return 'wipe'; wiped = true; Cloud.forget(); try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); },
  ssave:(v, c) => { if (slotRead(+v) && c !== 'ssave:' + v) return 'ssave:' + v; try { localStorage.setItem(slotKey(+v), JSON.stringify(packSave())); toast('Saved to slot ' + v); } catch (e) { toast('This device is blocking storage'); } },
  sload:(v, c) => { if (c !== 'sload:' + v) return 'sload:' + v; const d = slotRead(+v); if (d && applySave(d.state)) toast('Slot ' + v + ' loaded'); },
  fsave:() => { exportFile(); },
  fload:(v, c) => { if (c !== 'fload') return 'fload'; importFile(); },
  code:() => { ui.codeOpen = !ui.codeOpen; },
  export:() => { const t = $('#io'); t.value = btoa(unescape(encodeURIComponent(JSON.stringify(S)))); t.select(); try { document.execCommand('copy'); toast('Save code copied'); } catch (e) {} },
  import:() => { try { const s = JSON.parse(decodeURIComponent(escape(atob($('#io').value.trim())))); if (s.v !== 1) throw 0; Cloud.forget(); Object.assign(S, newState(now()), s); toast('Save loaded'); save(); scheduleNotifs(); } catch (e) { toast('That code is not valid'); } },
  theme:v => { applyTheme(v); backdrop(); },
  notif:() => { toggleNotif(); },
  notiftest:() => { notifMsg = ''; if (sendNotif('Lagrange Idle', 'Notifications are working.', '', true)) toast(hasNative() ? 'Test arrives in 5 s. Leave the app to see it.' : 'Test notification sent'); },
  speed:v => { setSpeed(v); },
  free:() => { toggleFree(); },
  preset:(v, c) => { if (!BETA_ON) return; if (c === 'p:' + v) loadPreset(v); else return 'p:' + v; },
  changelog:() => { showChangelog(); },
  updchk:() => { checkAppUpdate(true); },
  updget:() => { if (upd.url && typeof Native !== 'undefined' && Native.openRelease) Native.openRelease(upd.url); },
  clhist:() => { const p = $('#modal .cl-prev'), b = $('#modal .cl-toggle'); if (!p || !b) return; const open = p.classList.toggle('open'); b.classList.toggle('open', open); b.textContent = open ? 'Hide previous versions' : `Previous versions (${b.getAttribute('data-n')})`; },
  close:() => { if (modalQ.length && !Cloud.st.conflict) openModal(modalQ.shift()); else $('#modal').style.display = 'none'; },
  pinfo:() => { panelInfo = !panelInfo; try { localStorage.setItem(INFO_KEY, panelInfo ? '1' : '0'); } catch (e) {} },
  helpgo:() => { if (ui.tab === 'sys' && ui.sub.sys === 'help') ui.tab = ui.back || 'base'; else { if (ui.tab !== 'sys') ui.back = ui.tab; ui.tab = 'sys'; ui.sub.sys = 'help'; } ui.confirm = null; },
  gear:() => { if (ui.tab === 'sys' && ui.sub.sys !== 'help') ui.tab = ui.back || 'base'; else { if (ui.tab !== 'sys') ui.back = ui.tab; ui.tab = 'sys'; ui.sub.sys = 'set'; } ui.confirm = null; },
  sysback:() => { ui.tab = ui.back || 'base'; ui.confirm = null; },
  faqo:v => { ui.faqOpen = String(ui.faqOpen) === v ? null : (isNaN(v) ? v : +v); },
  about:() => { ui.guide = true; }, gotit:() => { S.seen[guideKey()] = 1; ui.guide = false; },
  gin:() => { Cloud.signIn(); }, gopen:() => Cloud.openPage(), gcancel:() => Cloud.cancel(), gsync:() => { Cloud.sync(); }, gout:() => Cloud.signOut(),
  gconf:() => { const id = $('#gid').value.trim(), secret = $('#gsecret').value.trim(); if (id && secret) Cloud.configure(id, secret); else toast('Paste both values'); },
  gcloud:() => { ACTIONS.close(); Cloud.resolve(true); }, gdevice:() => { ACTIONS.close(); Cloud.resolve(false); }
};
function act(el, x, y) {
  const raw = el.getAttribute('data-a'), ci = raw.indexOf(':');
  const a = ci < 0 ? raw : raw.slice(0, ci), v = ci < 0 ? undefined : raw.slice(ci + 1);
  if (a === 'tap') {
    const r = G.tap(now()), f = document.createElement('div');
    if (prefs.floats) {
      f.className = 'float'; f.textContent = r.heavy ? 'Payload delivered' : '+' + fmt(r.got.cr);
      f.style.left = Math.min(x - 14, innerWidth - (r.heavy ? 140 : 70)) + 'px'; f.style.top = (y - 30) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 800);
    }
    if (r.heavy) buzz('payload'); else if (prefs.tapBuzz) buzz('tap');
  } else {
    ui.confirm = ACTIONS[a](v, ui.confirm) || null;
  }
  drain(); render();
}
let sw = null, swipeAt = 0, swipeDir = 0;
function initSwipe() {
  const view = $('#view');
  view.addEventListener('animationend', () => view.classList.remove('slide-l', 'slide-r'));
  const clear = () => {
    if (!sw) return;
    if (sw.drag) {
      view.classList.remove('dragging');
      try { if (view.hasPointerCapture && view.hasPointerCapture(sw.id)) view.releasePointerCapture(sw.id); } catch (e) {}
    }
    sw = null;
  };
  view.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return clear();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!prefs.swipe) return clear();
    const map = e.target.closest('canvas[data-map]');
    if (map && (zoomed(map) || (e.pointerType === 'mouse' && is3D()))) return clear(); /* dragging moves the map, not the tab */
    if ($('#modal').style.display === 'grid' || e.target.closest('input, textarea, select, #skytape')) return clear();
    if (e.clientX > view.getBoundingClientRect().left + view.clientWidth) return clear();
    sw = {id: e.pointerId, x: e.clientX, y: e.clientY, t: now(), type: e.pointerType, drag: false};
  });
  addEventListener('pointermove', e => {
    if (!sw || sw.id !== e.pointerId) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.drag && sw.type === 'mouse' && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
      sw.drag = true;
      view.classList.add('dragging');
      try { if (view.setPointerCapture) view.setPointerCapture(e.pointerId); } catch (err) {}
    }
  }, {passive: true});
  addEventListener('pointerup', e => {
    if (!sw || sw.id !== e.pointerId) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y, dt = now() - sw.t;
    clear();
    if (dt > 900 || Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    const i = TABS.indexOf(ui.tab), next = i + (dx < 0 ? 1 : -1);
    if (i < 0 || next < 0 || next >= TABS.length) return;
    swipeDir = dx < 0 ? 1 : -1;
    swipeAt = now();
    ui.tab = TABS[next];
    ui.confirm = null;
    render();
  });
  addEventListener('pointercancel', e => { if (sw && sw.id === e.pointerId) clear(); });
  addEventListener('blur', clear);
}
document.addEventListener('input', e => { if (e.target.id === 'faqq') { ui.faq = e.target.value; render(); } });
document.addEventListener('click', e => {
  if (Date.now() - zoomAt < 350 && e.target.closest('canvas[data-map]')) return;
  if (now() - swipeAt < 350 && e.target.closest('#view')) return;
  const el = e.target.closest('[data-a]');
  if (el) return act(el, e.clientX, e.clientY);
  const sol = e.target.closest('canvas[data-map=solar],canvas[data-map=flight]');
  if (sol) {
    const r = sol.getBoundingClientRect();
    let best = null, bd = 24;
    for (const [n, x, y] of sol.hits || []) { const d = Math.hypot(x - e.clientX + r.left, y - e.clientY + r.top); if (d < bd) { bd = d; best = n; } }
    if (best) modal(planetCard(best, sol.skyMs || skyTime()));
    return;
  }
  const cv = e.target.closest('canvas[data-map=stars]');
  if (cv) {
    const r = cv.getBoundingClientRect(), m = r.width / 2;
    let best = null, bd = 28;
    for (const s of SYSTEMS) { const [x, y] = prefs.starPlan ? mapProj(zoomOf(cv), m, m, m)(...planXY(s, m)) : starAt(s, m, zoomOf(cv)), d = Math.hypot(x - e.clientX + r.left, y - e.clientY + r.top); if (d < bd) { bd = d; best = s.id; } }
    if (best) { ui.sys = best; ui.govPick = null; render(); showSys(); }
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
$('#signal').onclick = () => { if (!sigKind) return; buzz('signal'); toast(G.claimSignal(sigKind), 'big'); sigKind = null; $('#signal').style.display = 'none'; render(); };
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
  for (let i = 0; i < 170; i++) { c.globalAlpha = 0.15 + r() * 0.6; c.fillStyle = r() < 0.15 ? TC.star2 : TC.star1; c.fillRect(r() * cv.width, r() * cv.height, r() < 0.06 ? 2 : 1, 1); }
}
addEventListener('resize', backdrop);

function welcomeBack(o) {
  if (!o) return;
  const got = Object.entries(o.got).map(([k, v]) => `<p style="color:${rCol(k)}">+${fmt(v)} ${RES[k].n}</p>`).join('');
  const sk = (o.skills || []).filter(x => SKILL[x.id]).map(x => `<p style="color:var(--ok)">Skill trained: <b>${SKILL[x.id].n} ${x.lv}/${SKILL[x.id].max}</b></p>`).join('');
  if ((got || sk) && prefs.welcome) modal(`<h3>Welcome back, Director</h3><p>Away ${fmtT(o.away)}. Your crews worked ${fmtT(o.counted)} at ${Math.round(o.eff * 100)}%.</p>${got}${sk}`);
}

let lastSave = 0, lastFact = now(), lastCloud = 0;
function loop() {
  const t = now();
  if (t - S.last > 60e3) welcomeBack(G.offline(t));
  else if (BETA_ON && gameSpeed > 1) {
    const dtMs = Math.max(0, t - S.last), extra = dtMs * (gameSpeed - 1);
    if (S.boost > S.last && S.boost < S.last + dtMs * gameSpeed) {
      const mid = S.last + (S.boost - S.last) / gameSpeed;
      G.tick(mid, gameSpeed); S.boost = 0; G.tick(t, gameSpeed);
    } else {
      G.tick(t, gameSpeed);
      if (S.boost > t) S.boost = Math.max(t - 1, S.boost - extra);
    }
    const cd = G.payloadCd() * 1000;
    if (t - S.pay < cd) S.pay = Math.max(t - cd, S.pay - extra);
    if (S.mis) { S.mis.start -= extra; S.mis.end -= extra; }
    if (S.voy) { S.voy.start -= extra; S.voy.end -= extra; }
    if (S.training) { S.training.start -= extra; S.training.end -= extra; }
    if (!sigKind) sigAt -= extra;
    G.resolve(t); G.checkAch();
  } else G.tick(t);
  signals(t); drain(); render();
  if (hasNative() && notifActive() && !(BETA_ON && gameSpeed !== 1)) {
    const misE = prefs.nMis && S.mis ? Math.round(S.mis.end) : 0;
    const voyE = prefs.nVoy && S.voy ? Math.round(S.voy.end) : 0;
    const skE = prefs.nSkill && S.training ? Math.round(S.training.end) : 0;
    if (Math.abs(misE - lastSyncEnds.mis) > 1500 || Math.abs(voyE - lastSyncEnds.voy) > 1500 || Math.abs(skE - lastSyncEnds.skill) > 1500) syncNative();
  }
  if (t - lastSave > 5000) { save(); lastSave = t; }
  if (t - lastCloud > 60e3 && !document.hidden) { lastCloud = t; Cloud.sync(); }
  if (prefs.facts && t - lastFact > 240e3) { toast(FACTS[Math.floor(Math.random() * FACTS.length)]); lastFact = t; }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) window.gameSave(); else { Cloud.poll(); loop(); } });
addEventListener('pagehide', save);
applyTheme(curTheme, false);
applyPrefs();
backdrop();
initSwipe();
initZoom();
welcomeBack(G.offline(now()));
if (fresh) modal('<h3>LAGRANGE IDLE</h3><p>You run a young space agency. Start with one ground station. Finish with people living around other stars.</p><p>Tap <b>LAUNCH</b> to earn credits. Every 60 seconds it carries a heavy payload. Build facilities that earn while you are away, and follow the <b style="color:var(--acc)">NEXT</b> line at the top.</p>');
drain(); checkUpdate(); scheduleNotifs(); render();
setTimeout(() => checkAppUpdate(false), 3000);
setInterval(loop, 250);
