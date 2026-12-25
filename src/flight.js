/* ---------- scientific flight telemetry ----------
   Missions: ecliptic polar trajectory plots with SOI rings, velocity vectors, and vis-viva telemetry.
   Near-Earth: atmospheric altitude profile (Kármán), orbital insertion cross-section (LEO), and rotating-frame free-return (Moon).
   Ark voyages: astrometric corridor with wireframe vessel schematic, attitude flip indicator, and live β(t) / a(t) kinematic plot.
   Tied to the real clock: progress = (now - start) / (end - start). */
const J2000 = Date.UTC(2000, 0, 1, 12);
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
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
  /* viewport clip between header and footer; 3D projection handles orbit/tilt/zoom cleanly */
  const v = zoomOf(c.canvas), h = c.canvas.getBoundingClientRect().height;
  v.top = 36; v.bot = 25; zoomClamp(c.canvas, v);
  c.save(); c.beginPath(); c.rect(1, v.top, w - 2, h - v.top - v.bot); c.clip();
}
function drawFooter(c, w, h, cols) {
  c.restore();
  const v = zoomOf(c.canvas);
  drawViewGizmo(c, v, 24, 58, 11);
  zoomTag(c, v, w - 8, h - 30);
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
  if (!S.mis) return;
  const mis = S.mis, m = MISSIONS.find(x => x.id === mis.id); if (!m) return;
  const p = Math.max(0, Math.min(1, cv.dataset.p !== undefined ? +cv.dataset.p : (now() - mis.start) / (mis.end - mis.start)));
  if (FLY[m.id] && typeof drawSolar === 'function') return drawSolar(cv, {mis, m, p, f: FLY[m.id]});
  const F = fitR(cv, 0.8); if (!F) return;
  const [c, w, h] = F;
  drawFrame(c, w, h);
  if (!FLY[m.id]) return drawLocal(c, w, h, m, p);
  const topPad = 38, botPad = 28;
  const P = missionPlan(m.id, mis, w, h, topPad, botPad);
  const v = zoomOf(cv);
  const proj = mapProj(v, P.cx, P.cy, P.Rmax * 1.1);
  const d3 = is3D();
  const tilted = d3 && Math.abs(v.pitch) > 0.08;
  const rAu = P.inv(P.rr(p));
  const vKms = visVivaKms(rAu, P.aT, P.via.length, p);
  const elapsed = fmtElapsed(Math.max(0, p * (mis.end - mis.start)));

  /* 3D world helpers: map original 2D polar coordinates (r, thDeg) + optional z */
  const wPos = (r, thDeg, z = 0) => [Math.cos(thDeg * DEG) * r, Math.sin(thDeg * DEG) * r, z];
  const traj3 = q => {
    const r = P.rr(q), th = P.thE + P.sweep * P.g(q);
    return wPos(r, th, 0); /* transfers are drawn in the ecliptic: no invented height */
  };
  const pTraj = q => { const [wx, wy, wz] = traj3(q); return proj(wx, wy, wz); };

  let activeGA = null;
  for (let k = 0; k < P.pk.length; k++) if (Math.abs(p - P.pk[k]) < 0.055) activeGA = P.via[k];
  const phase = p < 0.06 ? 'TRANS-INJECTION BURN' : activeGA ? `PERIAPSIS · ${activeGA.toUpperCase()}` : p > 0.92 ? 'TARGET APPROACH' : 'HELIOCENTRIC CRUISE';
  drawHeader(c, w, m.n, phase, `T+${elapsed}`, `FRAME: ECLIPTIC J2000`, activeGA ? TC.ok : TC.acc);

  // 3D polar coordinate graticule
  c.save();
  c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.55;
  drawLine3D(c, proj, -P.Rmax - 6, 0, 0, P.Rmax + 6, 0, 0);
  drawLine3D(c, proj, 0, -P.Rmax - 6, 0, 0, P.Rmax + 6, 0);
  if (tilted) {
    c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.acc; c.globalAlpha = 0.35;
    drawLine3D(c, proj, 0, 0, -P.Rmax * 0.25, 0, 0, P.Rmax * 0.38);
    c.restore();
  }
  drawRing3D(c, proj, P.Rmax + 2, 0, 96);
  c.beginPath();
  for (let deg = 0; deg < 360; deg += 15) {
    const a = deg * DEG, len = deg % 90 === 0 ? 5 : deg % 45 === 0 ? 3.5 : 2;
    const p0 = proj(Math.cos(a) * (P.Rmax + 2), Math.sin(a) * (P.Rmax + 2), 0);
    const p1 = proj(Math.cos(a) * (P.Rmax + 2 + len), Math.sin(a) * (P.Rmax + 2 + len), 0);
    c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]);
  }
  c.stroke();
  c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute; c.globalAlpha = 0.65;
  const p0d = proj(P.Rmax + 10, 0, 0), p90d = proj(0, P.Rmax + 10, 0);
  c.textAlign = 'center'; c.fillText('0°', p0d[0], p0d[1] + 2.5); c.fillText('90°', p90d[0], p90d[1] + 2.5);
  c.globalAlpha = 1; c.restore();

  // 3D main asteroid belt band (2.2–3.2 AU) if inside frame
  if (P.a0 <= 3.2 && P.Amax >= 2.2) {
    const r1 = P.R(Math.max(P.a0, 2.2)), r2 = P.R(Math.min(P.Amax, 3.2));
    if (r2 > r1 + 1) {
      c.save(); c.fillStyle = TC.mute;
      for (let i = 0; i < 120; i++) {
        const a = i * 2.39996, rr = r1 + ((i * 0.61803) % 1) * (r2 - r1);
        const z = d3 ? (((i * 0.371) % 1) - 0.5) * 8 : 0;
        const pt = proj(Math.cos(a) * rr, Math.sin(a) * rr, z);
        c.globalAlpha = d3 ? 0.16 + Math.max(0, Math.min(0.24, (pt[2] + P.Rmax) / (2 * P.Rmax) * 0.24)) : 0.24;
        c.fillRect(pt[0], pt[1], 1.1, 1.1);
      }
      c.restore();
    }
  }

  // planetary orbits in 3D
  c.lineWidth = 0.75;
  for (const b of PLANETS) {
    if (b.L0 === null || b.au < P.a0 * 0.98 || b.au > P.Amax * 1.02) continue;
    const isT = P.tb && P.tb.n === b.n, r = P.R(b.au);
    c.strokeStyle = isT ? TC.acc : TC.line;
    c.globalAlpha = isT ? 0.58 : 0.85;
    drawRing3D(c, proj, r, 0, 72);
    c.globalAlpha = 1;
  }

  // barycentric Sun marker
  const sunP = proj(0, 0, 0);
  c.strokeStyle = '#d8b774'; c.lineWidth = 0.9;
  c.beginPath(); c.arc(sunP[0], sunP[1], 5.5, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#e6c883'; c.beginPath(); c.arc(sunP[0], sunP[1], 2.4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(230,200,131,0.45)';
  c.beginPath();
  c.moveTo(sunP[0] - 8.5, sunP[1]); c.lineTo(sunP[0] - 4, sunP[1]);
  c.moveTo(sunP[0] + 4, sunP[1]); c.lineTo(sunP[0] + 8.5, sunP[1]);
  c.moveTo(sunP[0], sunP[1] - 8.5); c.lineTo(sunP[0], sunP[1] - 4);
  c.moveTo(sunP[0], sunP[1] + 4); c.lineTo(sunP[0], sunP[1] + 8.5);
  c.stroke();

  // radial range line from Sun to spacecraft + ecliptic drop line
  const [swx, swy, swz] = traj3(p);
  const sp = proj(swx, swy, swz), sFoot = proj(swx, swy, 0);
  const sx = sp[0], sy = sp[1];
  c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.35; c.setLineDash([2, 3]); c.lineWidth = 0.85;
  c.beginPath(); c.moveTo(sunP[0], sunP[1]); c.lineTo(sx, sy); c.stroke();
  if (tilted && Math.abs(swz) > 1.5) {
    c.strokeStyle = TC.acc; c.globalAlpha = 0.45;
    c.beginPath(); c.moveTo(sFoot[0], sFoot[1]); c.lineTo(sx, sy); c.stroke();
  }
  c.restore();

  // ecliptic shadow arc of transfer trajectory when tilted
  if (tilted) {
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.22; c.lineWidth = 0.8;
    c.beginPath();
    for (let i = 0; i <= 90; i++) {
      const [wx, wy] = traj3(i / 90);
      const pt = proj(wx, wy, 0);
      if (i) c.lineTo(pt[0], pt[1]); else c.moveTo(pt[0], pt[1]);
    }
    c.stroke(); c.restore();
  }

  // nominal 3D transfer trajectory (dashed)
  c.save(); c.setLineDash([2, 3.5]); c.strokeStyle = TC.mute; c.globalAlpha = 0.55; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 140; i++) { const pt = pTraj(i / 140); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
  c.stroke(); c.restore();

  // flown 3D trajectory (crisp calibrated line)
  c.strokeStyle = TC.acc; c.lineWidth = 1.65;
  c.beginPath();
  const n = Math.max(2, Math.ceil(p * 160));
  for (let i = 0; i <= n; i++) { const pt = pTraj(p * i / n); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
  c.stroke();

  // departure & epoch nodes
  const d0 = pTraj(0);
  c.strokeStyle = TC.mute; c.lineWidth = 0.9;
  c.beginPath(); c.arc(d0[0], d0[1], 3, 0, Math.PI * 2); c.stroke();
  for (let q = 0.25; q < p && q < 0.99; q += 0.25) {
    const qp = pTraj(q);
    c.fillStyle = TC.acc; c.beginPath(); c.arc(qp[0], qp[1], 1.5, 0, Math.PI * 2); c.fill();
  }

  // planets with SOI rings for gravity-assist encounters (depth-sorted)
  c.font = `400 9.5px ${MONO}`;
  const bList = [];
  for (const b of PLANETS) {
    if (b.L0 === null || b.au < P.a0 * 0.98 || b.au > P.Amax * 1.02) continue;
    const [wx, wy, wz] = wPos(P.R(b.au), P.bodyTh(b, p), 0);
    const pt = proj(wx, wy, wz);
    bList.push({ b, pt, k: P.via.indexOf(b.n), isT: P.tb && P.tb.n === b.n });
  }
  bList.sort((a, b) => a.pt[2] - b.pt[2]);
  for (const { b, pt, k, isT } of bList) {
    const x = pt[0], y = pt[1];
    const rad = Math.max(2.2, (b.au > 5 && b.au < 10 ? 3.8 : b.au > 10 ? 3.2 : 2.6) * Math.min(1.5, Math.max(0.75, pt[3] / v.z)));
    if (k >= 0) {
      const d = p - P.pk[k], active = Math.abs(d) < 0.055;
      c.save(); c.setLineDash([2, 2]); c.lineWidth = active ? 1.2 : 0.85;
      c.strokeStyle = active ? TC.ok : d > 0 ? TC.ok : TC.blue;
      c.globalAlpha = active ? 0.95 : 0.65;
      c.beginPath(); c.arc(x, y, rad + 6.5, 0, Math.PI * 2); c.stroke();
      c.restore();
      if (active) {
        c.strokeStyle = TC.ok; c.lineWidth = 0.85;
        c.beginPath(); c.arc(x, y, rad + 10.5, 0, Math.PI * 2); c.stroke();
      }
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
    c.fillStyle = b.c; c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 0.7; c.stroke();
    c.textAlign = 'center';
    c.fillStyle = k >= 0 || isT ? TC.text : TC.mute;
    c.fillText(b.n.toUpperCase(), Math.max(24, Math.min(w - 24, x)), y - rad - 7);
  }
  if (!P.tb) {
    const tp = pTraj(1);
    c.strokeStyle = TC.acc; c.lineWidth = 1;
    c.beginPath(); c.moveTo(tp[0], tp[1] - 5); c.lineTo(tp[0] + 5, tp[1]); c.lineTo(tp[0], tp[1] + 5); c.lineTo(tp[0] - 5, tp[1]); c.closePath(); c.stroke();
    c.textAlign = 'center'; c.fillStyle = TC.text; c.font = `400 9.5px ${MONO}`;
    c.fillText(P.f.name.toUpperCase(), Math.max(30, Math.min(w - 30, tp[0])), tp[1] - 9);
  }

  // spacecraft precision marker + projected tangent velocity vector
  const pa = pTraj(Math.max(0, p - 0.005)), pb = pTraj(Math.min(1, p + 0.005));
  craftMarker(c, sx, sy, Math.atan2(pb[1] - pa[1], pb[0] - pa[0]), 0.9, {
    color: TC.text,
    acc: activeGA ? TC.ok : TC.acc,
    thrust: p < 0.06 ? 1 - p / 0.06 : 0,
    vLen: 11
  });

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
  const cv = c.canvas, v = zoomOf(cv);
  const cx = w / 2, cy = 38 + (h - 66) / 2;
  const proj = mapProj(v, cx, cy, Math.min(w, h - 66) * 0.56);
  const d3 = d3of(v);
  const tilted = d3 && Math.abs(v.pitch) > 0.08;

  if (m.id === 'karman') {
    const phase = p < 0.48 ? 'POWERED ASCENT' : p < 0.85 ? 'MECO · BALLISTIC COAST' : 'EXOSPHERIC ENTRY';
    drawHeader(c, w, m.n, phase, `T+${elapsed}`, 'PROFILE: ALTITUDE / DOWNRANGE', p < 0.48 ? TC.acc : TC.blue);
    const pw = w - 68, ph = h - 92;
    const altAt = q => 100 * Math.pow(q, 1.55) * (q < 0.9 ? 1 : 1 + 0.03 * Math.sin((q - 0.9) * Math.PI * 5));
    const wxOf = q => (q - 0.5) * pw * 0.9;
    const wzOf = km => (km / 115 - 0.46) * ph;
    const p3 = d3
      ? (q, km, yOff = 0) => proj(wxOf(q), yOff, wzOf(km))
      : (q, km) => proj(wxOf(q), wzOf(km), 0);

    // 3D ground datum plane + atmospheric strata slabs
    if (d3) {
      const slabD = Math.min(54, pw * 0.22);
      c.save(); c.strokeStyle = TC.line; c.lineWidth = 0.7; c.globalAlpha = 0.42;
      for (let i = 0; i <= 4; i++) {
        const q = i / 4, a = p3(q, 0, -slabD), b = p3(q, 0, slabD);
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      }
      for (const yOff of [-slabD, 0, slabD]) {
        const a = p3(0, 0, yOff), b = p3(1, 0, yOff);
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      }
      c.restore();
    }

    // atmospheric altitude strata
    const layers = [[12, 'TROP'], [50, 'STRAT'], [85, 'MESO'], [100, 'KÁRMÁN']];
    c.font = `400 9px ${MONO}`;
    for (let km = 0; km <= 100; km += 20) {
      const a = p3(0, km, 0), b = p3(1, km, 0);
      c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.55;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      c.globalAlpha = 1; c.fillStyle = TC.mute; c.textAlign = 'right';
      c.fillText(`${km}`, a[0] - 5, a[1] + 2.5);
    }
    for (const [km, lbl] of layers) {
      const isK = km === 100;
      const a = p3(0, km, 0), b = p3(1, km, 0);
      c.save(); c.strokeStyle = isK ? TC.acc : TC.mute; c.lineWidth = isK ? 1.1 : 0.65;
      c.globalAlpha = isK ? 0.85 : 0.35; c.setLineDash(isK ? [4, 3] : [2, 4]);
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      c.restore();
      c.textAlign = 'right'; c.fillStyle = isK ? TC.acc : TC.mute;
      c.fillText(isK ? '100 km · KÁRMÁN' : lbl, b[0] - 2, b[1] - 3);
    }
    const g0 = p3(0, 0, 0), g1 = p3(1, 0, 0);
    c.strokeStyle = TC.blue; c.lineWidth = 1.25;
    c.beginPath(); c.moveTo(g0[0], g0[1]); c.lineTo(g1[0], g1[1]); c.stroke();

    // vertical drop curtain under flown curve
    c.save(); c.strokeStyle = TC.acc; c.globalAlpha = 0.22; c.lineWidth = 0.8;
    for (let i = 0; i <= 14; i++) {
      const q = p * (i / 14);
      const top = p3(q, Math.min(106, altAt(q)), 0), bot = p3(q, 0, 0);
      c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(bot[0], bot[1]); c.stroke();
    }
    c.restore();

    // nominal dashed curve
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.45; c.setLineDash([2, 3]); c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= 80; i++) { const q = i / 80, pt = p3(q, Math.min(106, altAt(q)), 0); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke(); c.restore();

    // flown line
    c.strokeStyle = TC.acc; c.lineWidth = 1.75;
    c.beginPath();
    for (let i = 0; i <= 80; i++) { const q = p * i / 80, pt = p3(q, Math.min(106, altAt(q)), 0); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke();

    const sp = p3(p, Math.min(106, altAt(p)), 0);
    const np = p3(Math.min(1, p + 0.01), Math.min(106, altAt(Math.min(1, p + 0.01))), 0);
    const gp = p3(p, 0, 0);
    c.save(); c.strokeStyle = TC.acc; c.globalAlpha = 0.4; c.setLineDash([2, 2]); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(sp[0], sp[1]); c.lineTo(gp[0], gp[1]); c.stroke(); c.restore();
    craftMarker(c, sp[0], sp[1], Math.atan2(np[1] - sp[1], np[0] - sp[0]), 0.9, {thrust: p < 0.48 ? 1 - 0.3 * p : 0, vLen: 12});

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

    const maxR = Math.min(w, h - 72) * 0.43;
    const Re = maxR * 0.58, Rk = Re * 1.12, Ro = Re * 1.42;
    const incl = d3 ? 28.5 * Math.PI / 180 : 0;
    const orb3 = (r, th) => [r * Math.cos(th), r * Math.sin(th) * Math.cos(incl), r * Math.sin(th) * Math.sin(incl)];

    // equatorial reference crosshair & ring
    c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.52;
    drawLine3D(c, proj, -maxR * 1.1, 0, 0, maxR * 1.1, 0, 0);
    drawLine3D(c, proj, 0, -maxR * 1.1, 0, 0, maxR * 1.1, 0);
    drawRing3D(c, proj, Rk, 0, 64);
    if (d3) {
      c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.acc; c.globalAlpha = 0.35;
      drawLine3D(c, proj, 0, 0, -Re * 1.35, 0, 0, Re * 1.45);
      c.restore();
    }

    // true 3D wireframe Earth
    drawSphere3D(c, proj, 0, 0, 0, Re, { fill: '#163052', stroke: TC.blue, atm: true, spin: p * 1.4 });

    // 28.5° inclined target orbit ring
    c.save(); c.setLineDash([4, 3]); c.strokeStyle = inOrbit ? TC.ok : TC.blue; c.globalAlpha = 0.75; c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const [wx, wy, wz] = orb3(Ro, a);
      const pt = proj(wx, wy, wz);
      i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]);
    }
    c.stroke(); c.restore();

    const lblP = proj(0, Ro * Math.cos(incl) + 8, Ro * Math.sin(incl));
    c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'center';
    c.fillText('400 km · 28.5° ORBIT', lblP[0], lblP[1] - 4);

    const pos3 = q => {
      const r = Re + (Ro - Re) * smooth(q / 0.48);
      const th = -Math.PI / 2 + 2 * Math.PI * 1.25 * q;
      return orb3(r, th);
    };
    const pPos = q => { const [wx, wy, wz] = pos3(q); return proj(wx, wy, wz); };

    // planned arc
    c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.mute; c.globalAlpha = 0.45; c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i <= 140; i++) { const pt = pPos(i / 140); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke(); c.restore();
    // flown arc
    c.strokeStyle = inOrbit ? TC.ok : TC.acc; c.lineWidth = 1.75;
    c.beginPath();
    for (let i = 0; i <= 140; i++) { const pt = pPos(p * i / 140); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke();
    // SECO node marker
    const op = pPos(0.48);
    c.strokeStyle = TC.ok; c.lineWidth = 0.9; c.beginPath(); c.arc(op[0], op[1], 3, 0, Math.PI * 2); c.stroke();

    const sp = pPos(p), np = pPos(Math.min(1, p + 0.008)), ctr = proj(0, 0, 0);
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.4; c.setLineDash([2, 2]);
    c.beginPath(); c.moveTo(ctr[0], ctr[1]); c.lineTo(sp[0], sp[1]); c.stroke(); c.restore();
    craftMarker(c, sp[0], sp[1], Math.atan2(np[1] - sp[1], np[0] - sp[0]), 0.9, {acc: inOrbit ? TC.ok : TC.acc, thrust: inOrbit ? 0 : 0.85, vLen: 12});

    const curAlt = 400 * smooth(p / 0.48);
    const vOrb = inOrbit ? 7.67 : 0.4 + 7.27 * smooth(p / 0.48);
    drawFooter(c, w, h, [
      ['ALTITUDE', `${Math.round(curAlt)} km`],
      ['ORBITAL v', `${vOrb.toFixed(2)} km/s`],
      ['STATE', inOrbit ? 'CIRCULAR' : 'ASCENT', inOrbit ? TC.ok : TC.acc]
    ]);
    return;
  }

  // Moon: 3D rotating-frame Earth–Moon figure-8 free-return trajectory
  const fly = p > 0.43 && p < 0.57;
  const phase = p < 0.08 ? 'TRANS-LUNAR INJECTION' : fly ? 'PERILUNE · FAR SIDE' : p < 0.43 ? 'CISLUNAR OUTBOUND' : 'TRANS-EARTH RETURN';
  drawHeader(c, w, m.n, phase, `T+${elapsed}`, 'FRAME: EARTH–MOON ROTATING', fly ? TC.ok : TC.acc);

  const emDist = w * 0.58;
  const ex = -emDist * 0.5, mx = emDist * 0.5;
  const Re = Math.min(w, h) * 0.072;
  const Rm = Math.max(6, Re * 0.36), ra = Rm * 2.55;
  const l1x = ex + emDist * 0.849, xc = ex + emDist * 0.74;

  // baseline axis & distance ticks
  c.strokeStyle = TC.line; c.lineWidth = 0.75; c.globalAlpha = 0.65;
  drawLine3D(c, proj, ex - Re * 2, 0, 0, mx + ra + 16, 0, 0);
  for (let i = 1; i <= 3; i++) {
    const tx = ex + emDist * (i / 4);
    drawLine3D(c, proj, tx, -4, 0, tx, 4, 0);
  }
  c.globalAlpha = 1;

  // Moon Hill sphere ring(s)
  c.save(); c.setLineDash([2, 2]); c.strokeStyle = fly ? TC.ok : TC.blue; c.globalAlpha = 0.42; c.lineWidth = 0.8;
  const hR = Rm * 3.5;
  const hPlanes = d3 ? [[0, 1], [1, 0.7]] : [[0, 1]];
  for (const [plane, colA] of hPlanes) {
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const pt = plane === 0
        ? proj(mx + Math.cos(a) * hR, Math.sin(a) * hR, 0)
        : proj(mx + Math.cos(a) * hR, 0, Math.sin(a) * hR);
      i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]);
    }
    c.globalAlpha = 0.45 * colA; c.stroke();
  }
  c.restore();

  // L1 Lagrange crosshair marker
  const l1p = proj(l1x, 0, 0);
  c.strokeStyle = TC.gold || '#c9ab6b'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(l1p[0] - 4, l1p[1]); c.lineTo(l1p[0] + 4, l1p[1]); c.moveTo(l1p[0], l1p[1] - 4); c.lineTo(l1p[0], l1p[1] + 4); c.stroke();
  c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'center';
  c.fillText('L1', l1p[0], l1p[1] - 7);

  // Depth-sorted 3D Earth & Moon spheres
  const eC = proj(ex, 0, 0), mC = proj(mx, 0, 0);
  const drawE = () => {
    const ep = drawSphere3D(c, proj, ex, 0, 0, Re, { fill: '#163052', stroke: TC.blue, atm: true, spin: p * 1.1 });
    c.fillStyle = TC.mute; c.font = `400 9px ${MONO}`; c.textAlign = 'center';
    c.fillText('EARTH', ep[0], ep[1] + Re * ep[3] + 12);
  };
  const drawM = () => {
    const mp = drawSphere3D(c, proj, mx, 0, 0, Rm, { fill: '#6c717a', stroke: TC.mute, gridCol: 'rgba(220,226,235,0.22)' });
    c.fillStyle = TC.mute; c.font = `400 9px ${MONO}`; c.textAlign = 'center';
    c.fillText('MOON', mp[0], mp[1] - Rm * mp[3] - 12);
  };
  if (eC[2] <= mC[2]) { drawE(); drawM(); } else { drawM(); drawE(); }

  // 3D figure-8 free-return trajectory
  const A0 = [ex + Re * 0.72, -Re * 0.69], A1 = [ex + emDist * 0.28, -emDist * 0.34], A2 = [ex + emDist * 0.59, -emDist * 0.24];
  const X = [xc, 0], tx = X[0] - A2[0], ty = X[1] - A2[1], k = 0.55;
  const B1 = [X[0] + k * tx, X[1] + k * ty], B2 = [mx + ra, ra * 1.15], PP = [mx + ra, 0];
  const mir = P => [P[0], -P[1]];
  const cub = (q, P0, P1, P2, P3) => {
    const u = 1 - q, u2 = u * u, q2 = q * q;
    return [
      u2 * u * P0[0] + 3 * u2 * q * P1[0] + 3 * u * q2 * P2[0] + q2 * q * P3[0],
      u2 * u * P0[1] + 3 * u2 * q * P1[1] + 3 * u * q2 * P2[1] + q2 * q * P3[1]
    ];
  };
  const pos3 = q => {
    const [wx, wy] = q < 0.36 ? cub(q / 0.36, A0, A1, A2, X)
      : q < 0.5 ? cub((q - 0.36) / 0.14, X, B1, B2, PP)
      : q < 0.64 ? cub((q - 0.5) / 0.14, PP, mir(B2), mir(B1), X)
      : cub((q - 0.64) / 0.36, X, mir(A2), mir(A1), mir(A0));
    const wz = 0; /* drawn in the Earth–Moon plane */
    return [wx, wy, wz];
  };
  const pPos = q => { const [wx, wy, wz] = pos3(q); return proj(wx, wy, wz); };

  if (tilted) {
    c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.2; c.lineWidth = 0.7;
    c.beginPath();
    for (let i = 0; i <= 120; i++) { const [wx, wy] = pos3(i / 120), pt = proj(wx, wy, 0); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
    c.stroke(); c.restore();
  }
  c.save(); c.setLineDash([2, 3]); c.strokeStyle = TC.mute; c.globalAlpha = 0.5; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 200; i++) { const pt = pPos(i / 200); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
  c.stroke(); c.restore();

  c.strokeStyle = fly ? TC.ok : TC.acc; c.lineWidth = 1.65;
  c.beginPath();
  for (let i = 0; i <= 200; i++) { const pt = pPos(p * i / 200); i ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]); }
  c.stroke();

  const pp = pPos(0.5);
  c.strokeStyle = TC.mute; c.globalAlpha = 0.75; c.lineWidth = 0.8;
  c.beginPath(); c.arc(pp[0], pp[1], 2.2, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
  c.font = `400 8.5px ${MONO}`; c.fillStyle = TC.mute; c.textAlign = 'left';
  c.fillText('PERILUNE', pp[0] + 4.5, pp[1] + 2.5);

  const [swx, swy, swz] = pos3(p), sp = proj(swx, swy, swz), p1 = pPos(Math.max(0, p - 0.005)), p2 = pPos(Math.min(1, p + 0.005));
  craftMarker(c, sp[0], sp[1], Math.atan2(p2[1] - p1[1], p2[0] - p1[0]), 0.9, {acc: fly ? TC.ok : TC.acc, thrust: p < 0.08 ? 1 - p / 0.08 : 0, vLen: 12});

  const distFrac = Math.hypot(swx - ex, swy, swz) / emDist;
  const distKm = Math.round(384400 * distFrac);
  const vKms = fly ? 2.48 : Math.max(0.88, 10.9 * Math.pow(Math.max(0.08, 1 - 0.85 * Math.min(1, distFrac)), 0.72));
  drawFooter(c, w, h, [
    ['RANGE r', `${distKm.toLocaleString('en-US')} km`],
    ['VELOCITY v', `${vKms.toFixed(2)} km/s`],
    ['MODE', fly ? 'LUNAR SOI' : 'FREE-RETURN', fly ? TC.ok : TC.text]
  ]);
}

/* ---------- Ark interstellar voyage: flip-and-burn telemetry ---------- */
/* Constant proper acceleration: the proper velocity u = γβ changes linearly with Sol time. p = share of flight time. */
const fbRamp = p => p < FB.burn ? Math.max(0, p) / FB.burn : p > FB.coast ? Math.max(0, 1 - p) / (1 - FB.coast) : 1;
const fbU = beta => beta / Math.sqrt(1 - beta * beta);
const fbSpeed = (p, beta) => { const u = fbU(beta) * fbRamp(p); return u / Math.sqrt(1 + u * u) / beta; }; /* share of cruise speed */
const fbAccel = p => p < FB.burn ? 1 : p > FB.coast ? -1 : 0; /* share of the maximum */
const fbDist = (p, beta) => { /* share of the distance */
  const q = Math.max(0, Math.min(1, p)), U = fbU(beta), burnt = r => FB.burn * (Math.sqrt(1 + U * U * r * r) - 1) / U;
  const x = q < FB.burn ? burnt(q / FB.burn) : q <= FB.coast ? burnt(1) + (q - FB.burn) * beta : 2 * burnt(1) + (FB.coast - FB.burn) * beta - burnt((1 - q) / (1 - FB.coast));
  return x / (beta * fbAvg(beta));
};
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
  const cruise = (ENGINES[S.ship.engine] && ENGINES[S.ship.engine].speed) || 0.1;
  const d = fbDist(p, cruise), sp = fbSpeed(p, cruise), ac = fbAccel(p);
  const beta = cruise * sp;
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

  // Upper viewport: 3D astrometric flight corridor (rotatable & zoomable)
  const zc = zoomOf(cv);
  const topY = 38, corH = Math.round((h - 66) * 0.52), cy = topY + corH * 0.52;
  const halfLen = (w - 68) * 0.5;
  const proj = mapProj(zc, w / 2, cy, halfLen * 1.15);

  const d3 = d3of(zc);
  // 3D starfield parallax around flight axis
  const parDir = isRet ? -1 : 1;
  c.save(); c.beginPath(); c.rect(10, topY, w - 20, corH); c.clip();
  for (const s of FB_BG) {
    const ux = ((((s.x - parDir * d * 0.08 * s.z) % 1) + 1) % 1 - 0.5) * halfLen * 2.3;
    const uy = (s.y - 0.5) * corH * 1.25;
    const uz = d3 ? (s.z - 0.6) * corH * 1.05 : 0;
    const pt = proj(ux, uy, uz);
    c.globalAlpha = 0.14 + 0.34 * s.z;
    c.fillStyle = TC.star1;
    c.fillRect(pt[0], pt[1], 1.1, 1.1);
  }

  // perpendicular 3D corridor gate rings along the Sol → Target axis
  if (d3) {
    c.strokeStyle = TC.line; c.lineWidth = 0.7;
    for (let i = 0; i <= 5; i++) {
      const gx = -halfLen + (halfLen * 2) * (i / 5);
      c.globalAlpha = i === 0 || i === 5 ? 0.55 : 0.25;
      c.beginPath();
      const rGate = corH * 0.26;
      for (let j = 0; j <= 24; j++) {
        const a = (j / 24) * Math.PI * 2;
        const pt = proj(gx, Math.cos(a) * rGate, Math.sin(a) * rGate);
        j ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]);
      }
      c.stroke();
    }
  }
  c.globalAlpha = 1;

  // galactic distance baseline axis
  const solP = proj(-halfLen, 0, 0), dstP = proj(halfLen, 0, 0);
  c.strokeStyle = TC.line; c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(solP[0], solP[1]); c.lineTo(dstP[0], dstP[1]); c.stroke();

  // covered distance segment along leg direction
  const frac = isRet ? 1 - 2 * d : 2 * d - 1; /* star to star, same scale as the graph below */
  const shipWX = frac * halfLen;
  const shipP = proj(shipWX, 0, 0);
  c.strokeStyle = legCol; c.lineWidth = 1.4; c.globalAlpha = 0.7;
  const startP = isRet ? dstP : solP;
  c.beginPath(); c.moveTo(startP[0], startP[1]); c.lineTo(shipP[0], shipP[1]); c.stroke(); c.globalAlpha = 1;

  // origin & target star markers
  c.fillStyle = '#e6c883'; c.beginPath(); c.arc(solP[0], solP[1], 3, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#e6c883'; c.lineWidth = 0.85; c.beginPath(); c.arc(solP[0], solP[1], 6.5, 0, Math.PI * 2); c.stroke();
  const tCol = SPC[sys.spec[0]] || '#ff9d7a';
  c.fillStyle = tCol; c.beginPath(); c.arc(dstP[0], dstP[1], 3.4, 0, Math.PI * 2); c.fill();
  c.strokeStyle = tCol; c.lineWidth = 0.85; c.beginPath(); c.arc(dstP[0], dstP[1], 7.5, 0, Math.PI * 2); c.stroke();

  c.font = `400 9px ${MONO}`; c.fillStyle = TC.mute;
  c.textAlign = 'center'; c.fillText('SOL', solP[0], solP[1] + 17);
  c.fillText(sys.name.length > 10 ? sys.spec : sys.name.toUpperCase(), dstP[0], dstP[1] + 17); /* long names are in the header */

  // 3D gyroscopic gimbal ring around the Ark (single crisp ring in flat 2D)
  if (d3) {
    const gimR = 20;
    c.strokeStyle = flipping ? '#e0a84a' : TC.line; c.lineWidth = 0.8; c.globalAlpha = flipping ? 0.75 : 0.55;
    for (let mode = 0; mode < 2; mode++) {
      c.beginPath();
      for (let j = 0; j <= 28; j++) {
        const a = (j / 28) * Math.PI * 2;
        const pt = mode === 0
          ? proj(shipWX + Math.cos(a) * gimR, Math.sin(a) * gimR, 0)
          : proj(shipWX + Math.cos(a) * gimR, 0, Math.sin(a) * gimR);
        j ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1]);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // attitude angle: outbound 0° -> 180°, return 180° -> 0°
  const baseAng = isRet ? Math.PI : 0;
  const ang = isRet ? Math.PI * (1 - flip) : Math.PI * flip;
  const axisAng = Math.atan2(dstP[1] - solP[1], dstP[0] - solP[0]);
  arkVector(c, shipP[0], shipP[1], ang + axisAng, 0.92, burning ? 1 : 0, retro, legCol, flipping, baseAng + axisAng);
  c.textAlign = 'center'; c.font = `400 9px ${MONO}`; c.fillStyle = phaseCol;
  c.fillText(`ATT ${Math.round(ang * 180 / Math.PI)}°`, shipP[0], shipP[1] - 27);
  c.restore();

  // Lower viewport: β and a plotted along the route, Sol always left, so the cursor sits under the ship on both legs
  const gT = topY + corH + 6, gH = h - 30 - gT, gL = 34, gR = w - 34, gW = gR - gL;
  const gB = gT + gH - 12, plotH = Math.max(24, gB - gT - 6);

  c.strokeStyle = TC.line; c.lineWidth = 0.75;
  c.beginPath(); c.moveTo(10, gT - 3.5); c.lineTo(w - 10, gT - 3.5); c.stroke();
  // phase shading bands
  const sxOf = q => gL + gW * (isRet ? 1 - fbDist(q, cruise) : fbDist(q, cruise)); /* q = share of flight time */
  const band = (a, b) => c.fillRect(Math.min(sxOf(a), sxOf(b)), gB - plotH, Math.abs(sxOf(b) - sxOf(a)), plotH);
  c.fillStyle = TC.acc; c.globalAlpha = 0.08;
  band(0, FB.burn);
  c.fillStyle = '#e0a84a'; c.globalAlpha = 0.08;
  band(FB.coast, 1);
  band(FB.flipA, FB.flipB);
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
  const aY = a => gB - plotH * 0.5 - a * plotH * 0.42;
  c.save(); c.strokeStyle = TC.mute; c.globalAlpha = 0.7; c.setLineDash([2, 2]); c.lineWidth = 0.9;
  c.beginPath();
  [[0, 0], [0, 1], [FB.burn, 1], [FB.burn, 0], [FB.coast, 0], [FB.coast, -1], [1, -1], [1, 0]].forEach(([q, a], i) => i ? c.lineTo(sxOf(q), aY(a)) : c.moveTo(sxOf(q), aY(a)));
  c.stroke(); c.restore();

  // velocity curve β(t) (full dashed + active solid)
  c.save(); c.strokeStyle = TC.blue; c.globalAlpha = 0.45; c.lineWidth = 1;
  c.beginPath();
  for (let i = 0; i <= 200; i++) {
    const q = i / 200, y = gB - fbSpeed(q, cruise) * plotH;
    i ? c.lineTo(sxOf(q), y) : c.moveTo(sxOf(q), y);
  }
  c.stroke(); c.restore();
  c.strokeStyle = legCol; c.lineWidth = 1.65;
  c.beginPath();
  for (let i = 0; i <= 200; i++) {
    const q = p * i / 200, y = gB - fbSpeed(q, cruise) * plotH;
    i ? c.lineTo(sxOf(q), y) : c.moveTo(sxOf(q), y);
  }
  c.stroke();

  // active playhead crosshair + data dot
  const px = sxOf(p), py = gB - sp * plotH;
  c.strokeStyle = phaseCol; c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(px, gB - plotH); c.lineTo(px, gB); c.stroke();
  c.fillStyle = 'rgba(10, 14, 20, 0.95)'; c.beginPath(); c.arc(px, py, 3, 0, Math.PI * 2); c.fill();
  c.strokeStyle = phaseCol; c.lineWidth = 1.4; c.stroke();

  // the same moment on the acceleration curve
  c.fillStyle = TC.mute; c.beginPath(); c.arc(px, aY(ac), 2.2, 0, Math.PI * 2); c.fill();

  // curve names, so the two lines can be told apart
  c.font = `400 9px ${MONO}`; c.textAlign = 'left';
  c.textAlign = isRet ? 'right' : 'left';
  c.fillStyle = legCol; c.fillText('v', sxOf(FB.burn) + (isRet ? -5 : 5), gB - plotH + 11);
  c.textAlign = 'left';
  c.fillStyle = TC.mute; c.textAlign = 'center'; c.fillText('a', sxOf(FB.burn * 0.7), gB - plotH * 0.82); c.textAlign = 'left';
  c.fillText('a = 0', gR + 3, gB - plotH * 0.5 + 3);


  // compact phase labels along graph axis
  c.font = `400 8.5px ${MONO}`; c.fillStyle = TC.mute;
  c.textAlign = 'center';
  c.fillText('ACCEL', (sxOf(0) + sxOf(FB.burn)) / 2, gB + 8.5);
  c.fillText(isRet ? '← COAST · FLIP' : 'COAST · FLIP →', sxOf(0.5), gB + 8.5);
  c.fillText('DECEL', (sxOf(FB.coast) + sxOf(1)) / 2, gB + 8.5);

  // bottom numeric readout
  const distStr = `${(d * sys.ly).toFixed(sys.ly < 100 ? 2 : 1)} / ${sys.ly} ly`;
  const aStr = `${ac > 0 ? '+' : ac < 0 ? '−' : ''}${Math.abs(ac).toFixed(2)} aₘ`;
  drawFooter(c, w, h, [
    [isRet ? 'RETURN DIST' : 'OUTBOUND DIST', distStr],
    ['ACCEL', aStr, retro ? '#e0a84a' : burning ? legCol : TC.mute],
    ['PROGRESS', `${(p * 100).toFixed(1)}%`, phaseCol]
  ]);
  // legend: a dashed stroke beside the ACCEL readout
  c.save(); c.font = `400 9px ${MONO}`; c.strokeStyle = TC.mute; c.setLineDash([2, 2]); c.lineWidth = 1;
  const lx = w / 2 - c.measureText('ACCEL').width / 2 - 5;
  c.beginPath(); c.moveTo(lx - 14, h - 17.5); c.lineTo(lx, h - 17.5); c.stroke(); c.restore();
}

function drawFlight(cv) { if (cv.getAttribute('data-map') === 'voyage') drawVoyage(cv); else drawMission(cv); }
let flightT = 0;
(function flightLoop(t) {
  requestAnimationFrame(flightLoop);
  if (t - flightT < 33 || document.hidden || document.documentElement.classList.contains('still')) return; /* still: redrawn by render() only */
  flightT = t;
  try { for (const cv of document.querySelectorAll('canvas[data-map=flight],canvas[data-map=voyage]')) drawFlight(cv); } catch (e) {}
})(0);
