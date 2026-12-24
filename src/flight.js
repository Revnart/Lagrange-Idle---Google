/* ---------- scientific flight telemetry ----------
   Missions: ecliptic polar trajectory plots with SOI rings, velocity vectors, and vis-viva telemetry.
   Near-Earth: atmospheric altitude profile (Kármán), orbital insertion cross-section (LEO), and rotating-frame free-return (Moon).
   Ark voyages: astrometric corridor with wireframe vessel schematic, attitude flip indicator, and live β(t) / a(t) kinematic plot.
   Tied to the real clock: progress = (now - start) / (end - start). */
const J2000 = Date.UTC(2000, 0, 1, 12);
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const dSmooth = x => { if (x <= 0 || x >= 1) return 0; return 6 * x * (1 - x); };
const MONO = 'CourierPrime, ui-monospace, monospace';
const HEAD = 'CourierPrime, monospace';
const DEG = Math.PI / 180;

/* via = bodies used for a gravity assist; a = target distance in AU when the target is not a planet */
const FLY = {
  neo:{a:1.25, name:'Asteroid', note:'Direct heliocentric transfer to a near-Earth asteroid, comparable to OSIRIS-REx.'},
  mars:{body:'Mars', note:'Hohmann transfer ellipse between Earth and Mars. Synodic launch windows occur every 26 months.'},
  belt:{a:2.8, name:'Main Belt', via:['Mars'], note:'Mars gravity assist raises aphelion into the main belt, as flown by NASA’s Dawn.'},
  mercury:{body:'Mercury', via:['Venus'], note:'Inner-planet braking via Venus flyby lowers orbital energy for Mercury capture (BepiColombo).'},
  jupiter:{body:'Jupiter', note:'Direct high-energy transfer past the asteroid belt, similar to Pioneer 10 (21-month transit).'},
  saturn:{body:'Saturn', via:['Jupiter'], note:'Jupiter gravity assist bends the trajectory outward toward Saturn (Pioneer 11, Voyager 1).'},
  uranus:{body:'Uranus', via:['Jupiter', 'Saturn'], note:'Dual outer-planet gravity assist corridor flown by Voyager 2 (1979–1986).'},
  neptune:{body:'Neptune', via:['Jupiter', 'Saturn', 'Uranus'], note:'Grand Tour alignment occurring roughly once every 175 years across all four gas giants.'},
  pluto:{a:39.5, name:'Pluto', via:['Jupiter'], note:'High-C₃ trajectory with a Jupiter flyby reducing Kuiper Belt transit time by ~3 years.'},
  helio:{a:120, name:'Heliopause', via:['Jupiter', 'Saturn'], note:'Solar escape trajectory crossing the heliopause boundary near ~120 AU.'},
  oort:{a:2000, name:'Oort Cloud', via:['Jupiter', 'Saturn'], note:'Hyperbolic solar escape coasting toward the inner Oort Cloud (~2,000 AU).'}
};
const LOCAL_NOTE = {
  karman:'Suborbital ballistic ascent across atmospheric strata to the 100 km Kármán line.',
  leo:'Pitch-over gravity turn minimizing gravity and drag losses until 7.67 km/s circular orbit.',
  moon:'Circumlunar free-return path through the Earth–Moon system using lunar gravity for return.'
};
const flightNote = id => (FLY[id] ? FLY[id].note + ' Ephemeris aligned to launch window.' : LOCAL_NOTE[id]) || '';

function fitR(cv, ratio) {
  const r = cv.getBoundingClientRect(); if (!r.width) return null;
  const d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.width * ratio * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, r.width, r.width * ratio);
  return [c, r.width, r.width * ratio];
}

/* ---------- shared instrument primitives ---------- */
function drawFrame(c, w, h) {
  // subtle corner registration ticks
  const L = 7;
  c.strokeStyle = TC.line; c.lineWidth = 1; c.globalAlpha = 0.9;
  c.beginPath();
  c.moveTo(0.5, L); c.lineTo(0.5, 0.5); c.lineTo(L, 0.5);
  c.moveTo(w - L, 0.5); c.lineTo(w - 0.5, 0.5); c.lineTo(w - 0.5, L);
  c.moveTo(0.5, h - L); c.lineTo(0.5, h - 0.5); c.lineTo(L, h - 0.5);
  c.moveTo(w - L, h - 0.5); c.lineTo(w - 0.5, h - 0.5); c.lineTo(w - 0.5, h - L);
  c.stroke();
  c.globalAlpha = 1;
}
function drawHeader(c, w, title, phase, rightTop, rightSub, phaseCol) {
  c.textBaseline = 'top';
  c.textAlign = 'left';
  c.font = `600 11px ${HEAD}`;
  c.fillStyle = TC.text;
  c.fillText(title.toUpperCase(), 10, 8);
  c.font = `500 10px ${MONO}`;
  c.fillStyle = phaseCol || TC.acc;
  c.fillText(phase, 10, 22);
  c.textAlign = 'right';
  c.font = `500 10px ${MONO}`;
  c.fillStyle = TC.text;
  c.fillText(rightTop, w - 10, 8);
  if (rightSub) {
    c.font = `400 9.5px ${MONO}`;
    c.fillStyle = TC.mute;
    c.fillText(rightSub, w - 10, 21);
  }
  c.strokeStyle = TC.line; c.lineWidth = 1;
  c.beginPath(); c.moveTo(10, 35.5); c.lineTo(w - 10, 35.5); c.stroke();
  c.textBaseline = 'alphabetic';
  /* everything between header and footer follows the map zoom */
  const v = zoomOf(c.canvas), h = c.canvas.getBoundingClientRect().height;
  v.top = 36; v.bot = 25; zoomClamp(c.canvas, v);
  c.save(); c.beginPath(); c.rect(1, v.top, w - 2, h - v.top - v.bot); c.clip();
  c.translate(v.x, v.y); c.scale(v.z, v.z);
}
function drawFooter(c, w, h, cols) {
  c.restore();
  zoomTag(c, zoomOf(c.canvas), w - 8, h - 30);
  const yTop = h - 24.5;
  c.strokeStyle = TC.line; c.lineWidth = 1;
  c.beginPath(); c.moveTo(10, yTop); c.lineTo(w - 10, yTop); c.stroke();
  const n = cols.length;
  cols.forEach((col, i) => {
    const x = n === 1 ? 10 : i === 0 ? 10 : i === n - 1 ? w - 10 : w * (i / (n - 1));
    c.textAlign = i === 0 ? 'left' : i === n - 1 ? 'right' : 'center';
    c.font = `400 9px ${MONO}`;
    c.fillStyle = TC.mute;
    c.fillText(col[0], x, h - 14.5);
    c.font = `500 10px ${MONO}`;
    c.fillStyle = col[2] || TC.text;
    c.fillText(col[1], x, h - 5.5);
  });
}
function craftMarker(c, x, y, ang, scale, opts) {
  const o = opts || {}, s = scale || 1, col = o.color || TC.text, acc = o.acc || TC.acc;
  const thrust = o.thrust || 0, retro = !!o.retro, vLen = o.vLen || 0;
  c.save();
  c.translate(x, y);
  // outer tracking reticle aligned to screen axes
  if (o.reticle !== false) {
    c.strokeStyle = acc; c.lineWidth = 0.85; c.globalAlpha = 0.7;
    c.beginPath(); c.arc(0, 0, 8 * s, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(-11 * s, 0); c.lineTo(-7.5 * s, 0);
    c.moveTo(7.5 * s, 0); c.lineTo(11 * s, 0);
    c.moveTo(0, -11 * s); c.lineTo(0, -7.5 * s);
    c.moveTo(0, 7.5 * s); c.lineTo(0, 11 * s);
    c.stroke();
    c.globalAlpha = 1;
  }
  c.rotate(ang);
  // prograde velocity vector arrow
  if (vLen > 0) {
    c.strokeStyle = acc; c.lineWidth = 1;
    c.beginPath(); c.moveTo(5 * s, 0); c.lineTo((5 + vLen) * s, 0);
    c.moveTo((5 + vLen - 3.5) * s, -2.5 * s); c.lineTo((5 + vLen) * s, 0); c.lineTo((5 + vLen - 3.5) * s, 2.5 * s);
    c.stroke();
  }
  // calibrated thrust/Δv vector bars (no random flicker)
  if (thrust > 0.02) {
    const dir = retro ? 1 : -1;
    const len = (7 + 12 * thrust) * s;
    const tcol = retro ? '#e0a84a' : acc;
    c.strokeStyle = tcol; c.lineWidth = 1.25; c.globalAlpha = 0.85;
    c.beginPath();
    c.moveTo(dir * 5.5 * s, 0); c.lineTo(dir * (5.5 * s + len), 0);
    c.moveTo(dir * 5.5 * s, -2.2 * s); c.lineTo(dir * (5.5 * s + len * 0.72), 0);
    c.moveTo(dir * 5.5 * s, 2.2 * s); c.lineTo(dir * (5.5 * s + len * 0.72), 0);
    c.stroke();
    c.globalAlpha = 1;
  }
  // crisp aerospace chevron (probe symbol)
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(5.5 * s, 0);
  c.lineTo(-4 * s, -3.4 * s);
  c.lineTo(-2.2 * s, 0);
  c.lineTo(-4 * s, 3.4 * s);
  c.closePath();
  c.fill();
  c.restore();
}
function pchipFn(xs, ys) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const planetOf = n => PLANETS.find(p => p.n === n);
function fmtAu(au) { return au < 1 ? au.toFixed(2) : au < 10 ? au.toFixed(2) : au < 100 ? au.toFixed(1) : Math.round(au).toLocaleString('en-US'); }
function visVivaKms(rAu, aT, viaCount, p) {
  // realistic heliocentric speed estimate in km/s (Earth circular ≈ 29.78 km/s)
  const r = Math.max(0.28, rAu);
  const aSemi = Math.max(0.45, (1 + Math.min(aT, 45)) / 2);
  let v = 29.78 * Math.sqrt(Math.max(0.08, 2 / r - 1 / aSemi));
  if (aT >= 100) v = Math.max(16.2, 42 * Math.pow(r, -0.36) + (viaCount ? 2.5 * p : 0));
  return v;
}
function fmtElapsed(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
function earthDisc(c, x, y, r, sunAng) {
  // scientific schematic planet disc with atmosphere ring & geometric terminator
  c.save();
  c.strokeStyle = TC.blue; c.globalAlpha = 0.28; c.lineWidth = 2;
  c.beginPath(); c.arc(x, y, r + 1.5, 0, Math.PI * 2); c.stroke();
  c.globalAlpha = 1;
  c.fillStyle = '#1d3c63';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  // clipped dayside + subtle meridian graticule
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.strokeStyle = 'rgba(180,210,245,0.16)'; c.lineWidth = 0.75;
  for (let i = -2; i <= 2; i++) {
    c.beginPath(); c.moveTo(x - r, y + i * r * 0.34); c.lineTo(x + r, y + i * r * 0.34); c.stroke();
    c.beginPath(); c.ellipse(x, y, Math.max(1, r * Math.abs(i) * 0.36), r, 0, 0, Math.PI * 2); c.stroke();
  }
  const sa = sunAng === undefined ? -Math.PI : sunAng;
  c.fillStyle = 'rgba(0,0,0,0.48)';
  c.beginPath(); c.arc(x, y, r + 1, sa + Math.PI / 2, sa - Math.PI / 2, true); c.fill();
  c.restore();
  c.strokeStyle = TC.blue; c.lineWidth = 1;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}
function moonDisc(c, x, y, r) {
  c.save();
  c.fillStyle = '#6f747d';
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = 'rgba(220,226,235,0.32)';
  c.beginPath(); c.arc(x - r * 0.35, y - r * 0.1, r * 0.9, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath(); c.arc(x, y, r + 1, Math.PI / 2, -Math.PI / 2, true); c.fill();
  c.restore();
  c.strokeStyle = TC.mute; c.lineWidth = 0.85;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
}

/* ---------- heliocentric plan ---------- */
function missionPlan(id, mis, w, h, topPad, botPad) {
  const f = FLY[id], via = f.via || [], tb = f.body ? planetOf(f.body) : null, aT = tb ? tb.au : f.a;
  const Amax = Math.max(aT, 1, ...via.map(n => planetOf(n).au)) * 1.18;
  const a0 = Math.min(1, aT, ...via.map(n => planetOf(n).au)) * 0.58;
  const usableH = h - topPad - botPad;
  const cx = w / 2, cy = topPad + usableH / 2;
  const Rmax = Math.min(w / 2 - 22, usableH / 2 - 14), Rin = 14;
  const R = a => Rin + (Rmax - Rin) * Math.log(Math.max(a, a0) / a0) / Math.log(Amax / a0);
  const inv = r => a0 * Math.exp(Math.log(Amax / a0) * (r - Rin) / (Rmax - Rin));
  const days0 = (mis.start - J2000) / 86400e3, earth = planetOf('Earth'), thE = earth.L0 + 360 * days0 / earth.P;
  const N = via.length, sweep = 185 + 32 * N, g = p => 1 - Math.pow(1 - p, 1.25);
  const pk = via.map((_, k) => N === 1 ? 0.42 : 0.26 + 0.44 * k / (N - 1));
  const rr = pchipFn([0, ...pk, 1], [R(1), ...via.map(n => R(planetOf(n).au) + 6), R(aT)]);
  const enc = {Earth:{p:0, th:thE}};
  via.forEach((n, k) => { enc[n] = {p:pk[k], th:thE + sweep * g(pk[k])}; });
  if (tb) enc[tb.n] = {p:1, th:thE + sweep};
  const Tv = Math.min(25, 0.5 * Math.pow((1 + aT) / 2, 1.5) * (N ? 0.6 : 1)) * 365.25;
  const bodyTh = (b, p) => enc[b.n] ? enc[b.n].th + 360 * Tv * (p - enc[b.n].p) / b.P : b.L0 + 360 * (days0 + Tv * p) / b.P;
  const xy = (r, th) => [cx + Math.cos(th * DEG) * r, cy - Math.sin(th * DEG) * r];
  const pos = p => xy(rr(p), thE + sweep * g(p));
  return {R, inv, rr, pos, xy, bodyTh, pk, via, tb, aT, a0, Amax, f, thE, sweep, g, cx, cy, Rmax};
}

function drawMission(cv) {
  const F = fitR(cv, 0.8); if (!F || !S.mis) return;
  const [c, w, h] = F, mis = S.mis, m = MISSIONS.find(x => x.id === mis.id); if (!m) return;
  const p = Math.max(0, Math.min(1, cv.dataset.p !== undefined ? +cv.dataset.p : (now() - mis.start) / (mis.end - mis.start)));
  drawFrame(c, w, h);
  if (!FLY[m.id]) return drawLocal(c, w, h, m, p);
  const topPad = 38, botPad = 28;
  const P = missionPlan(m.id, mis, w, h, topPad, botPad);
  const rAu = P.inv(P.rr(p));
  const vKms = visVivaKms(rAu, P.aT, P.via.length, p);
  const elapsed = fmtElapsed(Math.max(0, p * (mis.end - mis.start)));

  let activeGA = null;
  for (let k = 0; k < P.pk.length; k++) if (Math.abs(p - P.pk[k]) < 0.055) activeGA = P.via[k];
  const phase = p < 0.06 ? 'TRANS-INJECTION BURN' : activeGA ? `PERIAPSIS · ${activeGA.toUpperCase()}` : p > 0.92 ? 'TARGET APPROACH' : 'HELIOCENTRIC CRUISE';
  drawHeader(c, w, m.n, phase, `T+${elapsed}`, `FRAME: ECLIPTIC J2000`, activeGA ? TC.ok : TC.acc);

  // polar coordinate graticule
  c.save();
  c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.55;
  c.beginPath();
  c.moveTo(P.cx - P.Rmax - 6, P.cy); c.lineTo(P.cx + P.Rmax + 6, P.cy);
  c.moveTo(P.cx, P.cy - P.Rmax - 6); c.lineTo(P.cx, P.cy + P.Rmax + 6);
  c.stroke();
  // degree ticks on outer calibration ring
  c.beginPath(); c.arc(P.cx, P.cy, P.Rmax + 2, 0, Math.PI * 2); c.stroke();
  c.beginPath();
  for (let deg = 0; deg < 360; deg += 15) {
    const a = deg * DEG, len = deg % 90 === 0 ? 5 : deg % 45 === 0 ? 3.5 : 2;
    c.moveTo(P.cx + Math.cos(a) * (P.Rmax + 2), P.cy - Math.sin(a) * (P.Rmax + 2));
    c.lineTo(P.cx + Math.cos(a) * (P.Rmax + 2 + len), P.cy - Math.sin(a) * (P.Rmax + 2 + len));
  }
  c.stroke();
  c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute; c.globalAlpha = 0.65;
  c.textAlign = 'left'; c.fillText('0°', P.cx + P.Rmax + 9, P.cy + 2.5);
  c.textAlign = 'center'; c.fillText('90°', P.cx, P.cy - P.Rmax - 9);
  c.globalAlpha = 1; c.restore();

  // subtle main asteroid belt band (2.2–3.2 AU) if inside frame
  if (P.a0 <= 3.2 && P.Amax >= 2.2) {
    const r1 = P.R(Math.max(P.a0, 2.2)), r2 = P.R(Math.min(P.Amax, 3.2));
    if (r2 > r1 + 1) {
      c.save(); c.fillStyle = TC.mute; c.globalAlpha = 0.28;
      for (let i = 0; i < 120; i++) {
        const a = i * 2.39996, rr = r1 + ((i * 0.61803) % 1) * (r2 - r1);
        c.fillRect(P.cx + Math.cos(a) * rr, P.cy + Math.sin(a) * rr, 1, 1);
      }
      c.restore();
    }
  }

  // planetary orbits + small AU axis ticks
  c.lineWidth = 0.75;
  for (const b of PLANETS) {
    if (b.L0 === null || b.au < P.a0 * 0.98 || b.au > P.Amax * 1.02) continue;
    const isT = P.tb && P.tb.n === b.n, r = P.R(b.au);
    c.strokeStyle = isT ? TC.acc : TC.line;
    c.globalAlpha = isT ? 0.55 : 0.85;
    c.beginPath(); c.arc(P.cx, P.cy, r, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1;
  }
  // barycentric Sun marker (precision crosshair disc, no soft cartoon glow)
  c.strokeStyle = '#d8b774'; c.lineWidth = 0.9;
  c.beginPath(); c.arc(P.cx, P.cy, 5.5, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#e6c883'; c.beginPath(); c.arc(P.cx, P.cy, 2.4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(230,200,131,0.45)';
  c.beginPath();
  c.moveTo(P.cx - 8.5, P.cy); c.lineTo(P.cx - 4, P.cy); c.moveTo(P.cx + 4, P.cy); c.lineTo(P.cx + 8.5, P.cy);
  c.moveTo(P.cx, P.cy - 8.5); c.lineTo(P.cx, P.cy - 4); c.moveTo(P.cx, P.cy + 4); c.lineTo(P.cx, P.cy + 8.5);
  c.stroke();

  // radial range line from Sun to spacecraft
  const [sx, sy] = P.pos(p);
  c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.35; c.setLineDash([2, 3]); c.lineWidth = 0.85;
  c.beginPath(); c.moveTo(P.cx, P.cy); c.lineTo(sx, sy); c.stroke();
  c.restore();

  // nominal transfer trajectory (dashed)
  c.save(); c.setLineDash([2, 3.5]); c.strokeStyle = TC.mute; c.globalAlpha = 0.55; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 140; i++) { const [x, y] = P.pos(i / 140); i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke(); c.restore();

  // flown trajectory (crisp calibrated line)
  c.strokeStyle = TC.acc; c.lineWidth = 1.65;
  c.beginPath();
  const n = Math.max(2, Math.ceil(p * 160));
  for (let i = 0; i <= n; i++) { const [x, y] = P.pos(p * i / n); i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();

  // departure & epoch nodes
  const [dx0, dy0] = P.pos(0);
  c.strokeStyle = TC.mute; c.lineWidth = 0.9;
  c.beginPath(); c.arc(dx0, dy0, 3, 0, Math.PI * 2); c.stroke();
  for (let q = 0.25; q < p && q < 0.99; q += 0.25) {
    const [qx, qy] = P.pos(q);
    c.fillStyle = TC.acc; c.beginPath(); c.arc(qx, qy, 1.5, 0, Math.PI * 2); c.fill();
  }

  // planets with SOI rings for gravity-assist encounters
  c.font = `400 9.5px ${MONO}`;
  for (const b of PLANETS) {
    if (b.L0 === null || b.au < P.a0 * 0.98 || b.au > P.Amax * 1.02) continue;
    const [x, y] = P.xy(P.R(b.au), P.bodyTh(b, p)), k = P.via.indexOf(b.n), isT = P.tb && P.tb.n === b.n;
    const rad = b.au > 5 && b.au < 10 ? 3.8 : b.au > 10 ? 3.2 : 2.6;
    if (k >= 0) {
      const d = p - P.pk[k], active = Math.abs(d) < 0.055;
      // Hill / SOI ring
      c.save(); c.setLineDash([2, 2]); c.lineWidth = active ? 1.2 : 0.85;
      c.strokeStyle = active ? TC.ok : d > 0 ? TC.ok : TC.blue;
      c.globalAlpha = active ? 0.95 : 0.65;
      c.beginPath(); c.arc(x, y, rad + 6.5, 0, Math.PI * 2); c.stroke();
      c.restore();
      if (active) {
        c.strokeStyle = TC.ok; c.lineWidth = 0.85;
        c.beginPath(); c.arc(x, y, rad + 10.5, 0, Math.PI * 2); c.stroke();
      }
      // tiny GA index tag
      c.textAlign = 'center'; c.fillStyle = active || d > 0 ? TC.ok : TC.blue;
      c.fillText(`GA${k + 1}`, Math.max(18, Math.min(w - 18, x)), y + rad + 15);
    }
    if (isT) {
      c.strokeStyle = TC.acc; c.lineWidth = 0.9;
      c.beginPath();
      c.arc(x, y, rad + 5.5, 0, Math.PI * 2);
      c.moveTo(x - rad - 9, y); c.lineTo(x - rad - 4, y);
      c.moveTo(x + rad + 4, y); c.lineTo(x + rad + 9, y);
      c.stroke();
    }
    // crisp solid disc + ring
    c.fillStyle = b.c; c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 0.7; c.stroke();
    // non-overlapping uppercase label
    c.textAlign = 'center';
    c.fillStyle = k >= 0 || isT ? TC.text : TC.mute;
    c.fillText(b.n.toUpperCase(), Math.max(24, Math.min(w - 24, x)), y - rad - 7);
  }
  if (!P.tb) {
    const [x, y] = P.pos(1);
    c.strokeStyle = TC.acc; c.lineWidth = 1;
    c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.closePath(); c.stroke();
    c.textAlign = 'center'; c.fillStyle = TC.text; c.font = `400 9.5px ${MONO}`;
    c.fillText(P.f.name.toUpperCase(), Math.max(30, Math.min(w - 30, x)), y - 9);
  }

  // spacecraft precision marker + tangent velocity vector
  const [ax, ay] = P.pos(Math.max(0, p - 0.005)), [bx, by] = P.pos(Math.min(1, p + 0.005));
  craftMarker(c, sx, sy, Math.atan2(by - ay, bx - ax), 0.9, {
    color: TC.text,
    acc: activeGA ? TC.ok : TC.acc,
    thrust: p < 0.06 ? 1 - p / 0.06 : 0,
    vLen: 11
  });

  // scale bar note near bottom-right of plot
  const assistStr = P.via.length ? P.via.map((n, k) => `${n.slice(0, 3).toUpperCase()}${p > P.pk[k] + 0.055 ? '✓' : ''}`).join(' → ') : 'DIRECT HOHMANN';
  drawFooter(c, w, h, [
    ['HELIOCENTRIC r', `${fmtAu(rAu)} AU`],
    ['EST. SPEED v', `${vKms.toFixed(1)} km/s`],
    ['CORRIDOR', assistStr, activeGA ? TC.ok : TC.text]
  ]);
}

/* ---------- near-Earth telemetry profiles ---------- */
function drawLocal(c, w, h, m, p) {
  const elapsed = fmtElapsed(Math.max(0, p * (S.mis.end - S.mis.start)));
  if (m.id === 'karman') {
    const phase = p < 0.48 ? 'POWERED ASCENT' : p < 0.85 ? 'MECO · BALLISTIC COAST' : 'EXOSPHERIC ENTRY';
    drawHeader(c, w, m.n, phase, `T+${elapsed}`, 'PROFILE: ALTITUDE / DOWNRANGE', p < 0.48 ? TC.acc : TC.blue);
    const padL = 36, padR = 14, padT = 48, padB = 34;
    const pw = w - padL - padR, ph = h - padT - padB;
    const yOf = km => padT + ph * (1 - km / 115);
    const xOf = q => padL + pw * (0.08 + 0.84 * q);

    // atmospheric strata hairline grid
    const layers = [[12, 'TROP'], [50, 'STRAT'], [85, 'MESO'], [100, 'KÁRMÁN']];
    c.font = `400 9px ${MONO}`;
    for (let km = 0; km <= 100; km += 20) {
      const y = yOf(km);
      c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.6;
      c.beginPath(); c.moveTo(padL, y); c.lineTo(w - padR, y); c.stroke();
      c.globalAlpha = 1; c.fillStyle = TC.mute; c.textAlign = 'right';
      c.fillText(`${km}`, padL - 5, y + 2.5);
    }
    for (const [km, lbl] of layers) {
      const y = yOf(km), isK = km === 100;
      c.save(); c.strokeStyle = isK ? TC.acc : TC.mute; c.lineWidth = isK ? 1 : 0.65;
      c.globalAlpha = isK ? 0.85 : 0.35; c.setLineDash(isK ? [4, 3] : [2, 4]);
      c.beginPath(); c.moveTo(padL, y); c.lineTo(w - padR, y); c.stroke();
      c.restore();
      c.textAlign = 'right'; c.fillStyle = isK ? TC.acc : TC.mute;
      c.globalAlpha = isK ? 1 : 0.75;
      c.fillText(isK ? '100 km · KÁRMÁN LINE' : lbl, w - padR - 2, y - 3);
      c.globalAlpha = 1;
    }
    // subtle ground axis
    c.strokeStyle = TC.blue; c.lineWidth = 1.25;
    c.beginPath(); c.moveTo(padL, yOf(0)); c.lineTo(w - padR, yOf(0)); c.stroke();
    // Y-axis label
    c.save(); c.fillStyle = TC.mute; c.textAlign = 'left'; c.fillText('ALT (km)', padL, padT - 4); c.restore();

    // ballistic profile curve
    const altAt = q => 100 * Math.pow(q, 1.55) * (q < 0.9 ? 1 : 1 + 0.03 * Math.sin((q - 0.9) * Math.PI * 5));
    const pt = q => [xOf(q), yOf(Math.min(106, altAt(q)))];
    // nominal dashed curve
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.45; c.setLineDash([2, 3]); c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= 80; i++) { const [x, y] = pt(i / 80); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke(); c.restore();
    // flown line
    c.strokeStyle = TC.acc; c.lineWidth = 1.75;
    c.beginPath();
    for (let i = 0; i <= 80; i++) { const [x, y] = pt(p * i / 80); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();

    const [sx, sy] = pt(p), [nx, ny] = pt(Math.min(1, p + 0.01));
    // live crosshair drop lines
    c.save(); c.strokeStyle = TC.acc; c.globalAlpha = 0.4; c.setLineDash([2, 2]); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(padL, sy); c.lineTo(sx, sy); c.moveTo(sx, sy); c.lineTo(sx, yOf(0)); c.stroke();
    c.restore();

    craftMarker(c, sx, sy, Math.atan2(ny - sy, nx - sx), 0.9, {thrust: p < 0.48 ? 1 - 0.3 * p : 0, vLen: 12});
    const curAlt = Math.min(100, altAt(p)), vKms = (1.42 * (1 - 0.55 * Math.pow(p, 1.4)) * (p < 0.48 ? (0.2 + p / 0.48 * 0.8) : 1));
    const qBar = p < 0.12 ? 'LAUNCH' : p < 0.32 ? 'MAX-Q' : p < 0.48 ? 'MECO PREP' : 'COAST';
    drawFooter(c, w, h, [
      ['ALTITUDE', `${curAlt.toFixed(1)} km`],
      ['VELOCITY', `${vKms.toFixed(2)} km/s`],
      ['EVENT', qBar, p < 0.48 ? TC.acc : TC.ok]
    ]);
    return;
  }

  if (m.id === 'leo') {
    const inOrbit = p >= 0.48;
    const phase = p < 0.12 ? 'VERTICAL ASCENT' : p < 0.48 ? 'GRAVITY TURN · SECO PREP' : 'ORBITAL INSERTION · 400 km';
    drawHeader(c, w, m.n, phase, `T+${elapsed}`, 'INCL: 28.5° · CIRCULAR', inOrbit ? TC.ok : TC.acc);

    const cx = w / 2, cy = 38 + (h - 66) / 2, maxR = Math.min(w, h - 72) * 0.44;
    const Re = maxR * 0.62, Rk = Re * 1.12, Ro = Re * 1.38;

    // faint polar crosshair
    c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.55;
    c.beginPath();
    c.moveTo(cx - maxR * 1.08, cy); c.lineTo(cx + maxR * 1.08, cy);
    c.moveTo(cx, cy - maxR * 1.08); c.lineTo(cx, cy + maxR * 1.08);
    c.stroke(); c.globalAlpha = 1;

    // Kármán atmosphere boundary + target orbit ring
    c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.mute; c.globalAlpha = 0.4; c.lineWidth = 0.8;
    c.beginPath(); c.arc(cx, cy, Rk, 0, Math.PI * 2); c.stroke(); c.restore();
    c.save(); c.setLineDash([4, 3]); c.strokeStyle = inOrbit ? TC.ok : TC.blue; c.globalAlpha = 0.65; c.lineWidth = 0.9;
    c.beginPath(); c.arc(cx, cy, Ro, 0, Math.PI * 2); c.stroke(); c.restore();

    // orbit tick marks (0/90/180/270)
    c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'center';
    c.fillText('400 km TARGET ORBIT', cx, cy - Ro - 6);

    earthDisc(c, cx, cy, Re, -Math.PI * 0.85);

    const pos = q => {
      const r = Re + (Ro - Re) * smooth(q / 0.48);
      const th = -Math.PI / 2 + 2 * Math.PI * 1.2 * q;
      return [cx + Math.cos(th) * r, cy + Math.sin(th) * r];
    };
    // planned arc
    c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.mute; c.globalAlpha = 0.45; c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= 140; i++) { const [x, y] = pos(i / 140); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke(); c.restore();
    // flown arc
    c.strokeStyle = inOrbit ? TC.ok : TC.acc; c.lineWidth = 1.75;
    c.beginPath();
    for (let i = 0; i <= 140; i++) { const [x, y] = pos(p * i / 140); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    // SECO node marker
    const [ox, oy] = pos(0.48);
    c.strokeStyle = TC.ok; c.lineWidth = 0.9; c.beginPath(); c.arc(ox, oy, 3, 0, Math.PI * 2); c.stroke();

    const [sx, sy] = pos(p), [nx, ny] = pos(Math.min(1, p + 0.008));
    // radial altitude vector
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.4; c.setLineDash([2, 2]);
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(sx, sy); c.stroke(); c.restore();

    craftMarker(c, sx, sy, Math.atan2(ny - sy, nx - sx), 0.9, {acc: inOrbit ? TC.ok : TC.acc, thrust: inOrbit ? 0 : 0.85, vLen: 12});

    const curAlt = 400 * smooth(p / 0.48);
    const vOrb = inOrbit ? 7.67 : 0.4 + 7.27 * smooth(p / 0.48);
    drawFooter(c, w, h, [
      ['ALTITUDE', `${Math.round(curAlt)} km`],
      ['ORBITAL v', `${vOrb.toFixed(2)} km/s`],
      ['STATE', inOrbit ? 'CIRCULAR' : 'ASCENT', inOrbit ? TC.ok : TC.acc]
    ]);
    return;
  }

  // Moon: rotating-frame Earth–Moon figure-8 free-return trajectory (Apollo-style)
  const fly = p > 0.43 && p < 0.57;
  const phase = p < 0.08 ? 'TRANS-LUNAR INJECTION' : fly ? 'PERILUNE · FAR SIDE' : p < 0.43 ? 'CISLUNAR OUTBOUND' : 'TRANS-EARTH RETURN';
  drawHeader(c, w, m.n, phase, `T+${elapsed}`, 'FRAME: EARTH–MOON ROTATING', fly ? TC.ok : TC.acc);

  const ex = w * 0.16, ey = 38 + (h - 66) * 0.5, Re = Math.min(w, h) * 0.068;
  const mx = w * 0.78, my = ey, Rm = Math.max(6, Re * 0.34), ra = Rm * 2.55;
  const emDist = mx - ex;
  const l1x = ex + emDist * 0.849;
  const xc = ex + emDist * 0.74;

  // baseline axis & distance ticks
  c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.65;
  c.beginPath(); c.moveTo(ex, ey); c.lineTo(mx + ra + 16, ey); c.stroke();
  for (let i = 1; i <= 3; i++) {
    const tx = ex + emDist * (i / 4);
    c.beginPath(); c.moveTo(tx, ey - 3); c.lineTo(tx, ey + 3); c.stroke();
  }
  c.globalAlpha = 1;
  // lunar orbit arc + Hill sphere (SOI)
  c.save(); c.setLineDash([2, 4]); c.strokeStyle = TC.line; c.lineWidth = 0.85;
  c.beginPath(); c.arc(ex, ey, emDist, -0.78, 0.78); c.stroke(); c.restore();
  c.save(); c.setLineDash([2, 2]); c.strokeStyle = fly ? TC.ok : TC.blue; c.globalAlpha = 0.55; c.lineWidth = 0.85;
  c.beginPath(); c.arc(mx, my, Rm * 3.5, 0, Math.PI * 2); c.stroke(); c.restore();

  // L1 Lagrange crosshair marker
  c.strokeStyle = TC.gold || '#c9ab6b'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(l1x - 3.5, ey); c.lineTo(l1x + 3.5, ey); c.moveTo(l1x, ey - 3.5); c.lineTo(l1x, ey + 3.5); c.stroke();
  c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'center';
  c.fillText('L1', l1x, ey - 7);

  earthDisc(c, ex, ey, Re, 0);
  moonDisc(c, mx, my, Rm);
  c.fillStyle = TC.mute; c.font = `400 9px ${MONO}`;
  c.fillText('EARTH', ex, ey + Re + 12);
  c.fillText('MOON', mx, my - Rm * 3.5 - 10);

  // C1-smooth symmetric figure-8: prograde departure (below), crosses axis near L1, retrograde far-side perilune, returns (above)
  const A0 = [ex + Re * 0.72, ey + Re * 0.69];
  const A1 = [ex + emDist * 0.28, ey + emDist * 0.34];
  const A2 = [ex + emDist * 0.59, ey + emDist * 0.24];
  const X  = [xc, ey];
  const tx = X[0] - A2[0], ty = X[1] - A2[1];
  const k  = 0.55;
  const B1 = [X[0] + k * tx, X[1] + k * ty];
  const B2 = [mx + ra, ey - ra * 1.15];
  const PP = [mx + ra, ey];
  const mir = P => [P[0], 2 * ey - P[1]];
  const cub = (q, P0, P1, P2, P3) => {
    const u = 1 - q, u2 = u * u, q2 = q * q;
    return [
      u2 * u * P0[0] + 3 * u2 * q * P1[0] + 3 * u * q2 * P2[0] + q2 * q * P3[0],
      u2 * u * P0[1] + 3 * u2 * q * P1[1] + 3 * u * q2 * P2[1] + q2 * q * P3[1]
    ];
  };
  // non-uniform timing: fast near Earth, slows near L1 crossing & climbs toward Moon, wraps perilune cleanly
  const pos = q => q < 0.36 ? cub(q / 0.36, A0, A1, A2, X)
    : q < 0.5 ? cub((q - 0.36) / 0.14, X, B1, B2, PP)
    : q < 0.64 ? cub((q - 0.5) / 0.14, PP, mir(B2), mir(B1), X)
    : cub((q - 0.64) / 0.36, X, mir(A2), mir(A1), mir(A0));

  // dashed nominal figure-8 free-return trajectory
  c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.mute; c.globalAlpha = 0.5; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 220; i++) { const [x, y] = pos(i / 220); i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke(); c.restore();
  // flown curve
  c.strokeStyle = fly ? TC.ok : TC.acc; c.lineWidth = 1.65;
  c.beginPath();
  for (let i = 0; i <= 220; i++) { const [x, y] = pos(p * i / 220); i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();

  // subtle crossing & perilune reference dots
  c.strokeStyle = TC.mute; c.globalAlpha = 0.7; c.lineWidth = 0.8;
  c.beginPath(); c.arc(PP[0], PP[1], 2.2, 0, Math.PI * 2); c.stroke();
  c.globalAlpha = 1;
  c.font = `400 8.5px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'left';
  c.fillText('PERILUNE', PP[0] + 4.5, PP[1] + 2.5);

  const [sx, sy] = pos(p), [x1, y1] = pos(Math.max(0, p - 0.005)), [x2, y2] = pos(Math.min(1, p + 0.005));
  craftMarker(c, sx, sy, Math.atan2(y2 - y1, x2 - x1), 0.9, {acc: fly ? TC.ok : TC.acc, thrust: p < 0.08 ? 1 - p / 0.08 : 0, vLen: 12});

  const distFrac = Math.hypot(sx - ex, sy - ey) / emDist;
  const distKm = Math.round(384400 * distFrac);
  const vKms = fly ? 2.48 : Math.max(0.88, 10.9 * Math.pow(Math.max(0.08, 1 - 0.85 * Math.min(1, distFrac)), 0.72));
  drawFooter(c, w, h, [
    ['RANGE r', `${distKm.toLocaleString('en-US')} km`],
    ['VELOCITY v', `${vKms.toFixed(2)} km/s`],
    ['MODE', fly ? 'LUNAR SOI' : 'FREE-RETURN', fly ? TC.ok : TC.text]
  ]);
}

/* ---------- Ark interstellar voyage: brachistochrone flip-and-burn telemetry ---------- */
const FB = {burn:0.35, coast:0.65, flipA:0.47, flipB:0.53};
const fbSpeed = p => p < FB.burn ? smooth(p / FB.burn) : p > FB.coast ? smooth((1 - p) / (1 - FB.coast)) : 1;
const fbAccel = p => p < FB.burn ? dSmooth(p / FB.burn) / FB.burn : p > FB.coast ? -dSmooth((1 - p) / (1 - FB.coast)) / (1 - FB.coast) : 0;
const FB_TAB = (() => { const N = 400, a = [0]; for (let i = 1; i <= N; i++) a[i] = a[i - 1] + fbSpeed((i - 0.5) / N) / N; return a.map(x => x / a[N]); })();
const fbDist = p => { const x = Math.max(0, Math.min(1, p)) * 400, i = Math.min(399, Math.floor(x)); return FB_TAB[i] + (FB_TAB[i + 1] - FB_TAB[i]) * (x - i); };
const FB_BG = (() => { let s = 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({length:75}, () => ({x:r(), y:r(), z:0.2 + r() * 0.8})); })();

function arkVector(c, x, y, ang, scale, thrust, retro, accCol, flipping, baseAng) {
  c.save();
  c.translate(x, y);
  // outer precision attitude gimbal ring with 4 cardinal ticks
  const R = 21 * scale;
  c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.85;
  c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke();
  c.beginPath();
  c.moveTo(-R - 3, 0); c.lineTo(-R + 2, 0);
  c.moveTo(R - 2, 0); c.lineTo(R + 3, 0);
  c.moveTo(0, -R - 3); c.lineTo(0, -R + 2);
  c.moveTo(0, R - 2); c.lineTo(0, R + 3);
  c.stroke();
  // live sweep arc while rotating 180°
  if (flipping && Math.abs(ang - baseAng) > 0.03) {
    c.strokeStyle = '#e0a84a'; c.lineWidth = 1.25; c.globalAlpha = 0.9;
    c.beginPath();
    c.arc(0, 0, R, baseAng, ang, ang < baseAng);
    c.stroke();
  }
  c.globalAlpha = 1;

  c.rotate(ang);
  // clean single-axis thrust / Δv vector arrow behind the craft (no cartoon flame cone)
  if (thrust > 0.03) {
    const col = retro ? '#e0a84a' : accCol;
    const x0 = -7.5 * scale, len = (7 + 12 * thrust) * scale;
    c.strokeStyle = col; c.lineWidth = 1.15; c.globalAlpha = 0.92;
    c.beginPath();
    c.moveTo(x0, 0); c.lineTo(x0 - len, 0);
    c.moveTo(x0 - len + 3.5 * scale, -2.4 * scale);
    c.lineTo(x0 - len, 0);
    c.lineTo(x0 - len + 3.5 * scale, 2.4 * scale);
    c.stroke();
    c.lineWidth = 0.8; c.globalAlpha = 0.5;
    c.beginPath();
    c.moveTo(x0 - 2.5 * scale, -2.2 * scale); c.lineTo(x0 - 2.5 * scale, 2.2 * scale);
    c.stroke();
    c.globalAlpha = 1;
  }
  // unified aerospace chevron marker (same silhouette as mission flight animations)
  const cs = 1.65 * scale;
  c.fillStyle = TC.text;
  c.beginPath();
  c.moveTo(5.5 * cs, 0);
  c.lineTo(-4 * cs, -3.4 * cs);
  c.lineTo(-2.2 * cs, 0);
  c.lineTo(-4 * cs, 3.4 * cs);
  c.closePath();
  c.fill();
  c.restore();
}

function drawVoyage(cv) {
  const F = fitR(cv, 0.5625); if (!F || !S.voy) return;
  const [c, w, h] = F, v = S.voy, sys = SYSTEMS.find(x => x.id === v.id); if (!sys) return;
  const isRet = !!v.ret;
  const p = Math.max(0, Math.min(1, cv.dataset.p !== undefined ? +cv.dataset.p : (now() - v.start) / (v.end - v.start)));
  const d = fbDist(p), sp = fbSpeed(p), ac = fbAccel(p);
  const cruise = (ENGINES[S.ship.engine] && ENGINES[S.ship.engine].speed) || 0.1;
  const beta = Math.min(0.999, cruise * sp);
  const gamma = 1 / Math.sqrt(Math.max(1e-6, 1 - beta * beta));
  const flipping = p >= FB.flipA && p <= FB.flipB;
  const flip = p < FB.flipA ? 0 : p > FB.flipB ? 1 : smooth((p - FB.flipA) / (FB.flipB - FB.flipA));
  const phase = p < FB.burn ? 'ACCEL BURN' : p < FB.flipA ? 'CRUISE COAST' : p < FB.flipB ? 'ATTITUDE FLIP 180°' : p < FB.coast ? 'INVERTED COAST' : 'RETRO-DECEL BURN';
  const burning = p < FB.burn || p > FB.coast;
  const retro = p > FB.coast;
  const legCol = isRet ? TC.ok : TC.acc;
  const phaseCol = flipping ? '#e0a84a' : retro ? '#e0a84a' : burning ? legCol : TC.blue;
  const elapsed = fmtElapsed(Math.max(0, p * (v.end - v.start)));

  drawFrame(c, w, h);
  const route = isRet ? `${sys.name} → SOL` : `SOL → ${sys.name}`;
  drawHeader(c, w, route, `${isRet ? 'LEG 2/2 · ' : 'LEG 1/2 · '}${phase}`, `β = ${beta.toFixed(4)} c`, `γ = ${gamma.toFixed(4)} · T+${elapsed}`, phaseCol);

  // Upper viewport: astrometric flight corridor
  const topY = 38, corH = Math.round((h - 66) * 0.52), cy = topY + corH * 0.52;
  const xL = 34, xR = w - 34;

  // subtle astrometric starfield (parallax matches leg direction)
  const parDir = isRet ? -1 : 1;
  c.save(); c.beginPath(); c.rect(10, topY, w - 20, corH); c.clip();
  for (const s of FB_BG) {
    const sx = 10 + ((((s.x - parDir * d * 0.08 * s.z) % 1) + 1) % 1) * (w - 20);
    const sy = topY + s.y * corH;
    c.globalAlpha = 0.14 + 0.32 * s.z;
    c.fillStyle = TC.star1;
    c.fillRect(sx, sy, 1, 1);
  }
  c.restore();

  // galactic distance baseline + ticks
  c.strokeStyle = TC.line; c.lineWidth = 0.85;
  c.beginPath(); c.moveTo(xL, cy); c.lineTo(xR, cy); c.stroke();
  for (let i = 0; i <= 5; i++) {
    const tx = xL + (xR - xL) * (i / 5);
    c.beginPath(); c.moveTo(tx, cy - 3); c.lineTo(tx, cy + 3); c.stroke();
  }
  // covered distance segment along leg direction
  const frac = isRet ? 0.86 - 0.72 * d : 0.14 + 0.72 * d;
  const shipX = xL + (xR - xL) * frac;
  c.strokeStyle = legCol; c.lineWidth = 1.25; c.globalAlpha = 0.55;
  c.beginPath(); c.moveTo(isRet ? xR : xL, cy); c.lineTo(shipX, cy); c.stroke(); c.globalAlpha = 1;

  // origin & target star crosshair symbols
  c.fillStyle = '#e6c883'; c.beginPath(); c.arc(xL, cy, 2.8, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e6c883'; c.lineWidth = 0.8; c.beginPath(); c.arc(xL, cy, 6, 0, Math.PI * 2); c.stroke();
  const tCol = SPC[sys.spec[0]] || '#ff9d7a';
  c.fillStyle = tCol; c.beginPath(); c.arc(xR, cy, 3.2, 0, Math.PI * 2); c.fill();
  c.strokeStyle = tCol; c.lineWidth = 0.8; c.beginPath(); c.arc(xR, cy, 7, 0, Math.PI * 2); c.stroke();

  c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute;
  c.textAlign = 'center'; c.fillText('SOL', xL, cy + 16);
  c.fillText(`${sys.spec}`, xR, cy + 16);

  // attitude angle: outbound 0° -> 180°, return 180° -> 0°
  const baseAng = isRet ? Math.PI : 0;
  const ang = isRet ? Math.PI * (1 - flip) : Math.PI * flip;
  arkVector(c, shipX, cy, ang, 0.92, burning ? Math.max(0.3, sp) : 0, retro, legCol, flipping, baseAng);
  c.textAlign = 'center'; c.font = `400 9px ${MONO}`; c.fillStyle = phaseCol;
  c.fillText(`ATT ${Math.round(ang * 180 / Math.PI)}°`, shipX, cy - 27);

  // Lower viewport: live kinematic graph β(t) & acceleration profile a(t)
  const gT = topY + corH + 6, gH = h - 30 - gT, gL = 34, gR = w - 14, gW = gR - gL;
  const gB = gT + gH - 12, plotH = Math.max(24, gB - gT - 6);

  c.strokeStyle = TC.line; c.lineWidth = 0.75;
  c.beginPath(); c.moveTo(10, gT - 3.5); c.lineTo(w - 10, gT - 3.5); c.stroke();
  // phase shading bands
  const sxOf = q => gL + gW * q;
  c.fillStyle = TC.acc; c.globalAlpha = 0.08;
  c.fillRect(sxOf(0), gB - plotH, sxOf(FB.burn) - sxOf(0), plotH);
  c.fillStyle = '#e0a84a'; c.globalAlpha = 0.08;
  c.fillRect(sxOf(FB.coast), gB - plotH, sxOf(1) - sxOf(FB.coast), plotH);
  c.fillRect(sxOf(FB.flipA), gB - plotH, sxOf(FB.flipB) - sxOf(FB.flipA), plotH);
  c.globalAlpha = 1;

  // horizontal grid lines (0, 0.5, 1.0 cruise)
  c.strokeStyle = TC.line; c.lineWidth = 0.65;
  c.beginPath();
  c.moveTo(gL, gB); c.lineTo(gR, gB);
  c.moveTo(gL, gB - plotH * 0.5); c.lineTo(gR, gB - plotH * 0.5);
  c.moveTo(gL, gB - plotH); c.lineTo(gR, gB - plotH);
  c.stroke();

  c.font = `400 8.5px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'right';
  c.fillText(cruise.toFixed(2) + 'c', gL - 4, gB - plotH + 3);
  c.fillText('0', gL - 4, gB + 2);

  // acceleration centerline reference (signed)
  const aMax = Math.max(1e-6, ...Array.from({length:80}, (_, i) => Math.abs(fbAccel(i / 80))));
  c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.45; c.setLineDash([2, 2]); c.lineWidth = 0.9;
  c.beginPath();
  for (let i = 0; i <= 100; i++) {
    const q = i / 100, y = gB - plotH * 0.5 - (fbAccel(q) / aMax) * plotH * 0.42;
    i ? c.lineTo(sxOf(q), y) : c.moveTo(sxOf(q), y);
  }
  c.stroke(); c.restore();

  // velocity curve β(t) (full dashed + active solid)
  c.save(); c.strokeStyle = TC.blue; c.globalAlpha = 0.45; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 100; i++) {
    const q = i / 100, y = gB - fbSpeed(q) * plotH;
    i ? c.lineTo(sxOf(q), y) : c.moveTo(sxOf(q), y);
  }
  c.stroke(); c.restore();
  c.strokeStyle = legCol; c.lineWidth = 1.65;
  c.beginPath();
  for (let i = 0; i <= 100; i++) {
    const q = p * i / 100, y = gB - fbSpeed(q) * plotH;
    i ? c.lineTo(sxOf(q), y) : c.moveTo(sxOf(q), y);
  }
  c.stroke();

  // active playhead crosshair + data dot
  const px = sxOf(p), py = gB - sp * plotH;
  c.strokeStyle = phaseCol; c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(px, gB - plotH); c.lineTo(px, gB); c.stroke();
  c.fillStyle = 'rgba(10, 14, 20, 0.95)'; c.beginPath(); c.arc(px, py, 3, 0, Math.PI * 2); c.fill();
  c.strokeStyle = phaseCol; c.lineWidth = 1.4; c.stroke();

  // compact phase labels along graph axis
  c.font = `400 8.5px ${MONO}`; c.fillStyle = TC.mute;
  c.textAlign = 'center';
  c.fillText('ACCEL', (sxOf(0) + sxOf(FB.burn)) / 2, gB + 8.5);
  c.fillText('COAST · FLIP', sxOf(0.5), gB + 8.5);
  c.fillText('DECEL', (sxOf(FB.coast) + sxOf(1)) / 2, gB + 8.5);

  // bottom numeric readout
  const distStr = `${(d * sys.ly).toFixed(sys.ly < 100 ? 2 : 1)} / ${sys.ly} ly`;
  const aRel = ac / aMax;
  const aStr = `${aRel >= 0 ? '+' : '−'}${Math.abs(aRel).toFixed(2)} aₘ`;
  drawFooter(c, w, h, [
    [isRet ? 'RETURN DIST' : 'OUTBOUND DIST', distStr],
    ['ACCEL', aStr, retro ? '#e0a84a' : burning ? legCol : TC.mute],
    ['PROGRESS', `${(p * 100).toFixed(1)}%`, phaseCol]
  ]);
}

function drawFlight(cv) { if (cv.getAttribute('data-map') === 'voyage') drawVoyage(cv); else drawMission(cv); }
let flightT = 0;
(function flightLoop(t) {
  requestAnimationFrame(flightLoop);
  if (t - flightT < 33 || document.hidden || document.documentElement.classList.contains('still')) return; /* still: redrawn by render() only */
  flightT = t;
  try { for (const cv of document.querySelectorAll('canvas[data-map=flight],canvas[data-map=voyage]')) drawFlight(cv); } catch (e) {}
})(0);
