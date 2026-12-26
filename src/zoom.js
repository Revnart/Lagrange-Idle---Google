/* ---------- map 3D camera: orbit rotation, pinch/wheel zoom, pan, damping ---------- */
const ZOOM_MIN = 0.55, ZOOM_MAX = 12, ZOOM_TAP = 2.4;
const PITCH_MAX = 1.48; /* ~85 deg above/below ecliptic/equatorial plane */
const MAP_DEFAULTS = {
  solar:  { yaw: 0.42,  pitch: 0.72, z: 1 },
  stars:  { yaw: 0.48,  pitch: 0.68, z: 1 },
  flight: { yaw: 0.34,  pitch: 0.60, z: 1 },
  voyage: { yaw: -0.26, pitch: 0.42, z: 1 },
};
const zooms = {};
let zoomAt = 0; /* last drag, rotate, or pinch so it does not count as a tap/click */
let zoomRaf = 0, zoomLastT = 0;

const zoomType = cv => cv.getAttribute('data-map') || 'solar';
const zoomKey = cv => {
  const k = zoomType(cv);
  return k === 'stars' && prefs.starPlan ? 'plan' : k === 'flight' && S.mis ? k + ':' + S.mis.id : k === 'voyage' && S.voy ? k + ':' + S.voy.id : k;
};
const is3D = () => typeof prefs === 'undefined' ? true : prefs.maps3d !== false;
/* Some views (the Kármán altitude chart, the narrow interstellar voyage strip) always stay flat. */
const d3of = v => is3D() && !v.flat;
const mapDef = k => MAP_DEFAULTS[k] || MAP_DEFAULTS.solar;

function zoomOf(cv) {
  const key = zoomKey(cv);
  if (!zooms[key]) {
    const d = mapDef(zoomType(cv));
    const flat = key === 'plan' || key === 'flight:karman' || zoomType(cv) === 'voyage';
    const d3 = is3D() && !flat;
    zooms[key] = {
      flat,
      z: d.z, tz: d.z,
      x: 0, tx: 0,
      y: 0, ty: 0,
      yaw: d3 ? d.yaw : 0, tyaw: d3 ? d.yaw : 0,
      pitch: d3 ? d.pitch : 0, tpitch: d3 ? d.pitch : 0,
      vyaw: 0, vpitch: 0,
      top: 0, bot: 0,
      defYaw: d.yaw, defPitch: d.pitch, defZ: d.z,
    };
  }
  return zooms[key];
}

const zoomed = cv => {
  const v = zoomOf(cv);
  return v.z > 1.01 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
};
const isTilted = v => d3of(v) && (Math.abs(v.pitch) > 0.02 || Math.abs(v.yaw) > 0.02);

function zoomClamp(cv, v) {
  const r = cv.getBoundingClientRect();
  const rw = r.width || 320, rh = r.height || rw;
  if (!d3of(v)) {
    const minZ = 1;
    const h = rh - v.top - v.bot;
    v.z = Math.max(minZ, Math.min(ZOOM_MAX, v.z));
    v.tz = Math.max(minZ, Math.min(ZOOM_MAX, v.tz));
    v.yaw = v.tyaw = v.vyaw = 0;
    v.pitch = v.tpitch = v.vpitch = 0;
    const maxPanX = rw * 0.5 * Math.max(0, v.z - 1);
    const maxPanY = h * 0.5 * Math.max(0, v.z - 1);
    const maxPanTX = rw * 0.5 * Math.max(0, v.tz - 1);
    const maxPanTY = h * 0.5 * Math.max(0, v.tz - 1);
    v.x = Math.max(-maxPanX, Math.min(maxPanX, v.x));
    v.tx = Math.max(-maxPanTX, Math.min(maxPanTX, v.tx));
    v.y = Math.max(-maxPanY, Math.min(maxPanY, v.y));
    v.ty = Math.max(-maxPanTY, Math.min(maxPanTY, v.ty));
    return;
  }
  const maxPanX = rw * (0.48 + Math.max(0, v.tz - 1) * 0.55);
  const maxPanY = (rh - v.top - v.bot) * (0.48 + Math.max(0, v.tz - 1) * 0.55);
  v.z = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v.z));
  v.tz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, v.tz));
  v.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, v.pitch));
  v.tpitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, v.tpitch));
  v.x = Math.max(-maxPanX, Math.min(maxPanX, v.x));
  v.tx = Math.max(-maxPanX, Math.min(maxPanX, v.tx));
  v.y = Math.max(-maxPanY, Math.min(maxPanY, v.y));
  v.ty = Math.max(-maxPanY, Math.min(maxPanY, v.ty));
}

function redrawMapCanvas(cv) {
  const k = zoomType(cv);
  if (k === 'solar') drawSolar(cv);
  else if (k === 'stars') drawStars(cv);
  else drawFlight(cv);
}

/* Smoothly zooms around CSS pixel point (px, py) relative to the canvas */
function zoomBy(cv, k, px, py, instant) {
  const v = zoomOf(cv), r = cv.getBoundingClientRect();
  const minZ = d3of(v) ? ZOOM_MIN : 1;
  const cx = r.width / 2, cy = v.top + (r.height - v.top - v.bot) / 2;
  const nz = Math.max(minZ, Math.min(ZOOM_MAX, v.tz * k));
  const f = nz / v.tz;
  const dx = px - (cx + v.tx), dy = py - (cy + v.ty);
  v.tx = px - cx - dx * f;
  v.ty = py - cy - dy * f;
  v.tz = nz;
  if (instant) { v.z = v.tz; v.x = v.tx; v.y = v.ty; }
  zoomClamp(cv, v);
}

function zoomApply(cv, immediate) {
  const v = zoomOf(cv);
  zoomClamp(cv, v);
  if (immediate || document.documentElement.classList.contains('still')) {
    v.z = v.tz; v.x = v.tx; v.y = v.ty; v.yaw = v.tyaw; v.pitch = v.tpitch;
    v.vyaw = 0; v.vpitch = 0;
  }
  cv.style.touchAction = zoomed(cv) ? 'none' : 'pan-y';
  syncMapCtlUI(cv);
  redrawMapCanvas(cv);
  ensureZoomLoop();
}

function zoomReset(cv) {
  const v = zoomOf(cv), d3 = d3of(v);
  v.vyaw = 0; v.vpitch = 0;
  v.tz = v.defZ; v.tx = 0; v.ty = 0;
  v.tyaw = d3 ? v.defYaw : 0; v.tpitch = d3 ? v.defPitch : 0;
  zoomApply(cv, false);
}

function syncMapsMode() {
  for (const key in zooms) {
    const v = zooms[key], d3 = d3of(v);
    v.vyaw = 0; v.vpitch = 0;
    v.yaw = v.tyaw = d3 ? v.defYaw : 0;
    v.pitch = v.tpitch = d3 ? v.defPitch : 0;
    v.z = v.tz = 1; v.x = v.tx = v.y = v.ty = 0;
  }
  for (const cv of document.querySelectorAll('canvas[data-map]')) {
    syncMapCtlUI(cv);
    zoomApply(cv, true);
  }
}

/* Keeps the 2D/3D button label and page scrolling in step with the camera */
function syncMapCtlUI(cv) {
  const bar = document.querySelector(`.mapctl[data-for="${zoomType(cv)}"]`);
  const btn = bar && bar.querySelector('[data-mc="dim"]');
  if (btn) {
    btn.textContent = is3D() ? '2D' : '3D';
    btn.hidden = !!zoomOf(cv).flat;
  }
  cv.style.touchAction = zoomed(cv) ? 'none' : 'pan-y';
}

/* Lightweight animation damper: only runs while a map camera is still moving/coasting */
function ensureZoomLoop() {
  if (zoomRaf) return;
  zoomLastT = performance.now();
  const step = t => {
    const dt = Math.min(0.05, Math.max(0.001, (t - zoomLastT) / 1000));
    zoomLastT = t;
    const damp = 1 - Math.exp(-12 * dt);
    const fric = Math.exp(-5.5 * dt);
    let active = false;
    const cvs = document.querySelectorAll('canvas[data-map]');
    for (const cv of cvs) {
      const v = zoomOf(cv), d3 = d3of(v);
      let dirty = false;
      if (d3 && (Math.abs(v.vyaw) > 0.002 || Math.abs(v.vpitch) > 0.002)) {
        v.tyaw += v.vyaw * dt;
        v.tpitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, v.tpitch + v.vpitch * dt));
        v.vyaw *= fric;
        v.vpitch *= fric;
        if (Math.abs(v.vyaw) <= 0.002) v.vyaw = 0;
        if (Math.abs(v.vpitch) <= 0.002) v.vpitch = 0;
        dirty = true;
      }
      if (Math.abs(v.tz - v.z) > 0.0015) { v.z += (v.tz - v.z) * damp; dirty = true; } else v.z = v.tz;
      if (Math.abs(v.tx - v.x) > 0.12) { v.x += (v.tx - v.x) * damp; dirty = true; } else v.x = v.tx;
      if (Math.abs(v.ty - v.y) > 0.12) { v.y += (v.ty - v.y) * damp; dirty = true; } else v.y = v.ty;
      if (d3) {
        if (Math.abs(v.tyaw - v.yaw) > 0.0012) { v.yaw += (v.tyaw - v.yaw) * damp; dirty = true; } else v.yaw = v.tyaw;
        if (Math.abs(v.tpitch - v.pitch) > 0.0012) { v.pitch += (v.tpitch - v.pitch) * damp; dirty = true; } else v.pitch = v.tpitch;
      } else {
        v.yaw = v.tyaw = 0; v.pitch = v.tpitch = 0;
      }
      if (dirty) {
        active = true;
        zoomClamp(cv, v);
        syncMapCtlUI(cv);
        redrawMapCanvas(cv);
      }
    }
    if (active) zoomRaf = requestAnimationFrame(step);
    else zoomRaf = 0;
  };
  zoomRaf = requestAnimationFrame(step);
}

/* ---------- 3D projection & geometry helpers ---------- */
function mapProj(v, cx, cy, halfSpan) {
  const ox = cx + v.x, oy = cy + v.y;
  const z = v.z;
  if (!d3of(v)) {
    /* Pure crisp 2D zoom & pan: coordinates scale, fonts and strokes stay constant CSS px */
    return (wx, wy, wz = 0) => [ox + wx * z, oy - wy * z, wz, z];
  }
  const cyw = Math.cos(v.yaw), syw = Math.sin(v.yaw);
  const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
  const camDist = Math.max(260, halfSpan * 4.2);
  return (wx, wy, wz = 0) => {
    const rx = wx * cyw - wy * syw;
    const ry = wx * syw + wy * cyw;
    const sx3 = rx;
    const sy3 = ry * cp + wz * sp;
    const sz3 = -ry * sp + wz * cp;
    const denom = Math.max(camDist * 0.2, camDist - sz3 * 0.9);
    const ps = camDist / denom;
    return [ox + sx3 * ps * z, oy - sy3 * ps * z, sz3, ps * z];
  };
}

function drawRing3D(c, proj, r, wz = 0, segs = 72, a0 = 0, a1 = Math.PI * 2) {
  c.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = a0 + (a1 - a0) * (i / segs);
    const p = proj(Math.cos(a) * r, Math.sin(a) * r, wz);
    if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]);
  }
  c.stroke();
}

function drawLine3D(c, proj, ax, ay, az, bx, by, bz) {
  const p0 = proj(ax, ay, az), p1 = proj(bx, by, bz);
  c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
}

/* Scientific 3D wireframe sphere with latitude parallels, meridians, fill, and terminator */
function drawSphere3D(c, proj, ox, oy, oz, rad, opts) {
  const o = opts || {};
  const center = proj(ox, oy, oz);
  const sr = Math.max(2, rad * center[3]);
  const fill = o.fill || '#1d3c63';
  const stroke = o.stroke || TC.blue;
  const gridCol = o.gridCol || 'rgba(180,210,245,0.22)';
  const atm = o.atm;

  c.save();
  if (atm) {
    c.strokeStyle = stroke; c.globalAlpha = 0.25; c.lineWidth = 1.8;
    c.beginPath(); c.arc(center[0], center[1], sr + 2, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1;
  }
  c.fillStyle = fill;
  c.beginPath(); c.arc(center[0], center[1], sr, 0, Math.PI * 2); c.fill();

  /* Clip interior for wireframe lines & subtle shading */
  c.beginPath(); c.arc(center[0], center[1], sr, 0, Math.PI * 2); c.clip();

  /* Sunlit hemisphere highlight */
  const g = c.createRadialGradient(
    center[0] - sr * 0.34, center[1] - sr * 0.34, sr * 0.08,
    center[0], center[1], sr * 1.15
  );
  g.addColorStop(0, o.light || 'rgba(220,235,255,0.22)');
  g.addColorStop(0.55, 'rgba(0,0,0,0)');
  g.addColorStop(1, o.shade || 'rgba(0,0,0,0.52)');
  c.fillStyle = g;
  c.fillRect(center[0] - sr - 1, center[1] - sr - 1, sr * 2 + 2, sr * 2 + 2);

  if (is3D()) {
    c.strokeStyle = gridCol; c.lineWidth = 0.75;
    /* Latitude parallels */
    for (const lat of [-0.55, 0, 0.55]) {
      const lr = rad * Math.cos(lat), lz = rad * Math.sin(lat);
      const segs = 32;
      c.beginPath();
      let pen = false;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const p = proj(ox + Math.cos(a) * lr, oy + Math.sin(a) * lr, oz + lz);
        if (p[2] >= center[2] - rad * 0.08) {
          if (!pen) { c.moveTo(p[0], p[1]); pen = true; } else c.lineTo(p[0], p[1]);
        } else pen = false;
      }
      c.stroke();
    }
    /* Meridians */
    const spin = o.spin || 0;
    for (let m = 0; m < 4; m++) {
      const lon = spin + m * Math.PI / 2;
      const cl = Math.cos(lon), sl = Math.sin(lon);
      c.beginPath();
      let pen = false;
      for (let i = 0; i <= 28; i++) {
        const lat = -Math.PI / 2 + (i / 28) * Math.PI;
        const lr = rad * Math.cos(lat), lz = rad * Math.sin(lat);
        const p = proj(ox + lr * cl, oy + lr * sl, oz + lz);
        if (p[2] >= center[2] - rad * 0.08) {
          if (!pen) { c.moveTo(p[0], p[1]); pen = true; } else c.lineTo(p[0], p[1]);
        } else pen = false;
      }
      c.stroke();
    }
  }
  c.restore();

  /* Limb outline */
  c.strokeStyle = stroke; c.lineWidth = o.limbW || 1;
  c.beginPath(); c.arc(center[0], center[1], sr, 0, Math.PI * 2); c.stroke();
  return center;
}

/* Tiny live-rotating 3D orientation triad compass in the corner */
function drawViewGizmo(c, v, x, y, size) {
  if (!d3of(v)) return;
  const s = size || 16;
  const cyw = Math.cos(v.yaw), syw = Math.sin(v.yaw);
  const cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
  const axes = [
    [1, 0, 0, 'X', TC.mute],
    [0, 1, 0, 'Y', TC.mute],
    [0, 0, 1, 'Z', TC.acc],
  ].map(([ax, ay, az, lbl, col]) => {
    const rx = ax * cyw - ay * syw;
    const ry = ax * syw + ay * cyw;
    const sx = rx;
    const sy = -(ry * cp + az * sp);
    const sz = -ry * sp + az * cp;
    return { sx, sy, sz, lbl, col };
  }).sort((a, b) => a.sz - b.sz);

  c.save();
  c.strokeStyle = TC.line; c.globalAlpha = 0.45; c.lineWidth = 0.8;
  c.beginPath(); c.arc(x, y, s + 3, 0, Math.PI * 2); c.stroke();
  c.globalAlpha = 1;
  c.font = '600 8px CourierPrime, monospace';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const a of axes) {
    const px = x + a.sx * s, py = y + a.sy * s;
    c.strokeStyle = a.col; c.globalAlpha = a.sz >= -0.05 ? 0.95 : 0.4;
    c.lineWidth = a.lbl === 'Z' ? 1.3 : 1;
    c.beginPath(); c.moveTo(x, y); c.lineTo(px, py); c.stroke();
    c.fillStyle = a.col;
    c.fillText(a.lbl, x + a.sx * (s + 8.5), y + a.sy * (s + 8.5));
  }
  c.fillStyle = TC.text; c.beginPath(); c.arc(x, y, 1.5, 0, Math.PI * 2); c.fill();
  c.restore();
}

function zoomTag(c, v, x, y) {
  if (Math.abs(v.z - 1) <= 0.01) return;
  c.save();
  c.font = '9.5px CourierPrime, monospace';
  c.fillStyle = TC.mute;
  c.textAlign = 'right';
  c.globalAlpha = 0.9;
  c.fillText(`×${v.z.toFixed(1)}`, x, y);
  c.restore();
}

/* Controls under every map: 2D/3D and Reset. Everything else is done with fingers. */
function mapCtlBar(key) {
  const flat = (key === 'stars' && prefs.starPlan) || key === 'voyage' || (key === 'flight' && S.mis && S.mis.id === 'karman');
  return `<div class="mapctl" data-for="${key}">` +
    `<button type="button" data-mc="dim" title="Switch between flat and 3D maps"${flat ? ' hidden' : ''}>${is3D() ? '2D' : '3D'}</button>` +
    `<button type="button" data-mc="reset" title="Reset view">Reset</button>` +
    `</div>`;
}

function initZoom() {
  const mapAt = e => e.target && e.target.closest && e.target.closest('canvas[data-map]');
  const local = (cv, t) => { const r = cv.getBoundingClientRect(); return [t.clientX - r.left, t.clientY - r.top]; };
  let g = null, tap = null;

  const points = (cv, list) => {
    const [ax, ay] = local(cv, list[0]);
    if (list.length < 2) return { x: ax, y: ay, d: 0, n: 1 };
    const [bx, by] = local(cv, list[1]);
    return { x: (ax + bx) / 2, y: (ay + by) / 2, d: Math.hypot(bx - ax, by - ay), n: 2 };
  };

  const applyDrag = (cv, p, isPan, nowT) => {
    const v = zoomOf(cv), d3 = d3of(v);
    const dx = p.x - g.p.x, dy = p.y - g.p.y;
    const dt = Math.max(0.008, (nowT - g.t) / 1000);
    const two = p.n === 2;
    const rotate = d3 && (two || !isPan);
    if (two && g.p.d > 0) zoomBy(cv, p.d / g.p.d, g.p.x, g.p.y, true);
    if (rotate) {
      const dyaw = dx * 0.0085, dpitch = dy * 0.0085;
      v.tyaw += dyaw; v.yaw = v.tyaw;
      v.tpitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, v.tpitch + dpitch));
      v.pitch = v.tpitch;
      /* coasting only after a mouse spin */
      v.vyaw = two ? 0 : Math.max(-5, Math.min(5, dyaw / dt * 0.65));
      v.vpitch = two ? 0 : Math.max(-4, Math.min(4, dpitch / dt * 0.65));
    } else {
      v.tx += dx; v.ty += dy; v.x = v.tx; v.y = v.ty;
      v.vyaw = 0; v.vpitch = 0;
    }
    /* zoomed out or at full view: stay centred, so one finger can scroll the page again */
    if (two && v.tz <= 1.01) { v.x = v.tx = v.y = v.ty = 0; }
    g.p = p; g.t = nowT;
    zoomAt = Date.now();
    zoomClamp(cv, v);
    syncMapCtlUI(cv);
    redrawMapCanvas(cv);
  };

  /* Control bar buttons */
  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest && e.target.closest('.mapctl button[data-mc]');
    if (!btn) return;
    e.preventDefault();
    const key = btn.closest('.mapctl').getAttribute('data-for');
    const cv = document.querySelector(`canvas[data-map="${key}"]`);
    if (!cv) return;
    if (btn.getAttribute('data-mc') === 'dim') { setPref('maps3d', !prefs.maps3d); render(); }
    else zoomReset(cv);
  });

  /* Prevent native context menu on map right-drag pan */
  document.addEventListener('contextmenu', e => {
    if (mapAt(e)) e.preventDefault();
  });

  /* Touch: one finger scrolls the page (or moves a zoomed map); two fingers zoom, and rotate in 3D */
  addEventListener('touchstart', e => {
    const cv = mapAt(e); if (!cv) return;
    const p = points(cv, e.targetTouches);
    const v = zoomOf(cv);
    v.vyaw = 0; v.vpitch = 0;
    g = { cv, p, x0: p.x, y0: p.y, t: performance.now(), moved: p.n > 1, pan: true };
  }, { passive: true });

  addEventListener('touchmove', e => {
    if (!g || mapAt(e) !== g.cv) return;
    const p = points(g.cv, e.targetTouches);
    if (p.n < 2 && !zoomed(g.cv)) {
      if (Math.hypot(p.x - g.x0, p.y - g.y0) > 6) g.moved = true; /* a scroll, not a tap */
      g.p = p; return;
    }
    if (e.cancelable) e.preventDefault();
    if (p.n !== g.p.n) { g.p = p; g.t = performance.now(); g.moved = true; return; }
    if (Math.hypot(p.x - g.x0, p.y - g.y0) > 6) g.moved = true;
    if (g.moved) applyDrag(g.cv, p, true, performance.now());
  }, { passive: false });

  const endTouch = e => {
    if (!g || g.mouse) return;
    const cv = g.cv;
    if (e.targetTouches && e.targetTouches.length) {
      g.p = points(cv, e.targetTouches); g.t = performance.now(); return;
    }
    if (e.type === 'touchend' && !g.moved) {
      const t = Date.now();
      if (tap && tap.cv === cv && t - tap.t < 300 && Math.hypot(g.p.x - tap.x, g.p.y - tap.y) < 28) {
        const v = zoomOf(cv);
        if (v.z > 1.05) zoomReset(cv);
        else { zoomBy(cv, ZOOM_TAP, g.p.x, g.p.y, false); zoomApply(cv, false); }
        tap = null; zoomAt = t;
      } else tap = { cv, t, x: g.p.x, y: g.p.y };
    } else if (g.moved) {
      zoomAt = Date.now();
      ensureZoomLoop();
    }
    g = null;
  };
  addEventListener('touchend', endTouch);
  addEventListener('touchcancel', endTouch);

  /* Mouse: in 3D left-drag rotates (or pans in Pan mode); in 2D left-drag pans when zoomed; right-drag / Shift+drag pans; double-click toggles zoom */
  addEventListener('mousedown', e => {
    const cv = mapAt(e); if (!cv) return;
    if (e.button !== 0 && e.button !== 2) return;
    const v = zoomOf(cv), d3 = d3of(v);
    if (!d3 && !zoomed(cv)) return;
    v.vyaw = 0; v.vpitch = 0;
    const p = points(cv, [e]);
    const isPan = !d3 || e.button === 2 || e.shiftKey;
    g = { cv, p, x0: p.x, y0: p.y, t: performance.now(), mouse: true, moved: false, pan: isPan };
    if (e.button === 2) e.preventDefault();
  });

  addEventListener('mousemove', e => {
    if (!g || !g.mouse) return;
    const p = points(g.cv, [e]);
    if (!g.moved && Math.hypot(p.x - g.x0, p.y - g.y0) > 3) g.moved = true;
    if (g.moved) applyDrag(g.cv, p, g.pan, performance.now());
  });

  addEventListener('mouseup', () => {
    if (!g || !g.mouse) return;
    if (g.moved) { zoomAt = Date.now(); ensureZoomLoop(); }
    g = null;
  });

  addEventListener('dblclick', e => {
    const cv = mapAt(e); if (!cv) return;
    e.preventDefault();
    const v = zoomOf(cv);
    if (v.z > 1.05 || Math.abs(v.x) > 4 || Math.abs(v.y) > 4) {
      zoomReset(cv);
    } else {
      zoomBy(cv, ZOOM_TAP, ...local(cv, e), false);
      zoomApply(cv, false);
    }
    zoomAt = Date.now();
  });

  /* Mouse wheel: smooth zoom centered on cursor (in 2D, wheel-down at 1× lets the page scroll normally) */
  addEventListener('wheel', e => {
    const cv = mapAt(e); if (!cv) return;
    if (!d3of(zoomOf(cv)) && e.deltaY > 0 && !zoomed(cv)) return;
    e.preventDefault();
    const factor = Math.exp(-e.deltaY * 0.0022);
    zoomBy(cv, factor, ...local(cv, e), false);
    zoomApply(cv, false);
  }, { passive: false });
}
