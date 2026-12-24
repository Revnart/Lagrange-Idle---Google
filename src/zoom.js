/* ---------- map zoom: pinch, drag, double tap, mouse wheel ---------- */
const ZOOM_MAX = 8, ZOOM_TAP = 2.5;
const zooms = {};
let zoomAt = 0; /* last drag or pinch, so that it does not count as a tap */
const zoomKey = cv => { const k = cv.getAttribute('data-map'); return k === 'flight' && S.mis ? k + ':' + S.mis.id : k === 'voyage' && S.voy ? k + ':' + S.voy.id : k; };
const zoomOf = cv => zooms[zoomKey(cv)] || (zooms[zoomKey(cv)] = {z:1, x:0, y:0, top:0, bot:0});
const zoomed = cv => zoomOf(cv).z > 1;
/* Keeps the picture covering the view. top/bot are the fixed header and footer of the flight screens. */
function zoomClamp(cv, v) {
  const r = cv.getBoundingClientRect(), bot = r.height - v.bot;
  v.z = Math.max(1, Math.min(ZOOM_MAX, v.z));
  v.x = Math.max(r.width * (1 - v.z), Math.min(0, v.x));
  v.y = Math.max(bot * (1 - v.z), Math.min(v.top * (1 - v.z), v.y));
}
/* Zooms by factor k around the point (px, py), given in CSS pixels of the canvas. */
function zoomBy(cv, k, px, py) {
  const v = zoomOf(cv), z = Math.max(1, Math.min(ZOOM_MAX, v.z * k)), f = z / v.z;
  v.x = px - (px - v.x) * f; v.y = py - (py - v.y) * f; v.z = z;
}
function zoomApply(cv) {
  zoomClamp(cv, zoomOf(cv));
  cv.style.touchAction = zoomed(cv) ? 'none' : 'pan-y';
  const k = cv.getAttribute('data-map');
  (k === 'solar' ? drawSolar : k === 'stars' ? drawStars : drawFlight)(cv);
}
function zoomTag(c, v, x, y) {
  if (v.z <= 1) return;
  c.save(); c.font = '10px CourierPrime, monospace'; c.fillStyle = TC.mute; c.textAlign = 'right';
  c.fillText('×' + v.z.toFixed(1), x, y); c.restore();
}

function initZoom() {
  const mapAt = e => e.target.closest && e.target.closest('canvas[data-map]');
  const local = (cv, t) => { const r = cv.getBoundingClientRect(); return [t.clientX - r.left, t.clientY - r.top]; };
  let g = null, tap = null;
  const points = (cv, list) => {
    const [ax, ay] = local(cv, list[0]);
    if (list.length < 2) return {x:ax, y:ay, d:0, n:1};
    const [bx, by] = local(cv, list[1]);
    return {x:(ax + bx) / 2, y:(ay + by) / 2, d:Math.hypot(bx - ax, by - ay), n:2};
  };
  const move = (cv, p) => {
    const v = zoomOf(cv);
    if (p.n === 2 && g.p.d > 0) zoomBy(cv, p.d / g.p.d, g.p.x, g.p.y);
    v.x += p.x - g.p.x; v.y += p.y - g.p.y; g.p = p;
    zoomAt = Date.now();
    zoomApply(cv);
  };
  addEventListener('touchstart', e => {
    const cv = mapAt(e); if (!cv) return;
    const p = points(cv, e.targetTouches);
    g = {cv, p, x0:p.x, y0:p.y, moved:p.n > 1};
  }, {passive: true});
  addEventListener('touchmove', e => {
    if (!g || mapAt(e) !== g.cv) return;
    const p = points(g.cv, e.targetTouches);
    if (p.n !== g.p.n) { g.p = p; return; }
    if (Math.hypot(p.x - g.x0, p.y - g.y0) > 8) g.moved = true;
    if (p.n < 2 && !zoomed(g.cv)) return; /* one finger on an unzoomed map scrolls the page */
    if (e.cancelable) e.preventDefault();
    move(g.cv, p);
  }, {passive: false});
  const end = e => {
    if (!g || mapAt(e) !== g.cv) return;
    const cv = g.cv;
    if (e.targetTouches.length) { g.p = points(cv, e.targetTouches); return; }
    if (e.type === 'touchend' && !g.moved) {
      const t = Date.now();
      if (tap && tap.cv === cv && t - tap.t < 300 && Math.hypot(g.p.x - tap.x, g.p.y - tap.y) < 30) {
        const v = zoomOf(cv);
        if (v.z > 1) { v.z = 1; v.x = v.y = 0; } else zoomBy(cv, ZOOM_TAP, g.p.x, g.p.y);
        tap = null; zoomAt = t; zoomApply(cv);
      } else tap = {cv, t, x:g.p.x, y:g.p.y};
    }
    g = null;
  };
  addEventListener('touchend', end);
  addEventListener('touchcancel', end);
  /* browser: drag with the mouse, zoom with the wheel */
  addEventListener('mousedown', e => {
    const cv = mapAt(e); if (!cv || e.button !== 0 || !zoomed(cv)) return;
    const p = points(cv, [e]); g = {cv, p, x0:p.x, y0:p.y, mouse:true};
  });
  addEventListener('mousemove', e => { if (g && g.mouse) { const p = points(g.cv, [e]); if (Math.hypot(p.x - g.x0, p.y - g.y0) > 4) move(g.cv, p); } });
  addEventListener('mouseup', () => { if (g && g.mouse) g = null; });
  addEventListener('wheel', e => {
    const cv = mapAt(e); if (!cv || (e.deltaY > 0 && !zoomed(cv))) return;
    e.preventDefault();
    zoomBy(cv, Math.exp(-e.deltaY * 0.002), ...local(cv, e));
    zoomApply(cv);
  }, {passive: false});
}
