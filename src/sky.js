/* ---------- real sky: planet positions, light delay, body cards ---------- */
/* Keplerian elements and rates per century, J2000 ecliptic: [a, e, I, L, long. of perihelion, long. of node].
   Source: JPL "Approximate Positions of the Planets", table for 1800–2050. */
const ELEMENTS = {
  Mercury:[[0.38709927,0.20563593,7.00497902,252.25032350,77.45779628,48.33076593],[0.00000037,0.00001906,-0.00594749,149472.67411175,0.16047689,-0.12534081]],
  Venus:[[0.72333566,0.00677672,3.39467605,181.97909950,131.60246718,76.67984255],[0.00000390,-0.00004107,-0.00078890,58517.81538729,0.00268329,-0.27769418]],
  Earth:[[1.00000261,0.01671123,-0.00001531,100.46457166,102.93768193,0],[0.00000562,-0.00004392,-0.01294668,35999.37244981,0.32327364,0]],
  Mars:[[1.52371034,0.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891],[0.00001847,0.00007882,-0.00813131,19140.30268499,0.44441088,-0.29257343]],
  Jupiter:[[5.20288700,0.04838624,1.30439695,34.39644051,14.72847983,100.47390909],[-0.00011607,-0.00013253,-0.00183714,3034.74612775,0.21252668,0.20469106]],
  Saturn:[[9.53667594,0.05386179,2.48599187,49.95424423,92.59887831,113.66242448],[-0.00125060,-0.00050991,0.00193609,1222.49362201,-0.41897216,-0.28867794]],
  Uranus:[[19.18916464,0.04725744,0.77263783,313.23810451,170.95427630,74.01692503],[-0.00196176,-0.00004397,-0.00242939,428.48202785,0.40805281,0.04240589]],
  Neptune:[[30.06992276,0.00859048,1.77004347,-55.12002969,44.96476227,131.78422574],[0.00026291,0.00005105,0.00035372,218.45945325,-0.32241464,-0.00508664]],
  Pluto:[[39.48211675,0.24882730,17.14001206,238.92903833,224.06891629,110.30393684],[-0.00031596,0.00005170,0.00004818,145.20780515,-0.04062942,-0.01183482]],
};
const DEG2 = Math.PI / 180, DAY_MS = 86400e3, J2000_MS = Date.UTC(2000, 0, 1, 12);

function elementsAt(name, ms) {
  if (name === 'Ceres') { /* two-body orbit from the elements at JD 2460200.5 (13 Sep 2023) */
    const d = (ms - (2460200.5 - 2440587.5) * DAY_MS) / DAY_MS;
    return {a:2.767, e:0.0789, I:10.59, node:80.25, w:73.42, M:60.08 + d * 0.985607669 / Math.pow(2.767, 1.5)};
  }
  const [el, rate] = ELEMENTS[name], T = (ms - J2000_MS) / (36525 * DAY_MS);
  const [a, e, I, L, peri, node] = el.map((x, i) => x + rate[i] * T);
  return {a, e, I, node, w: peri - node, M: L - peri};
}
/* Point of the orbit at eccentric anomaly E (radians), heliocentric ecliptic AU. */
function orbitPoint(o, E) {
  const x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
  const cw = Math.cos(o.w * DEG2), sw = Math.sin(o.w * DEG2), cn = Math.cos(o.node * DEG2), sn = Math.sin(o.node * DEG2);
  const ci = Math.cos(o.I * DEG2), si = Math.sin(o.I * DEG2);
  return [
    (cw * cn - sw * sn * ci) * x + (-sw * cn - cw * sn * ci) * y,
    (cw * sn + sw * cn * ci) * x + (-sw * sn + cw * cn * ci) * y,
    sw * si * x + cw * si * y,
  ];
}
function planetXYZ(name, ms) {
  const o = elementsAt(name, ms), M = ((o.M % 360 + 540) % 360 - 180) * DEG2;
  let E = M + o.e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
  return orbitPoint(o, E);
}
function earthDistance(name, ms) {
  const a = planetXYZ(name, ms), b = planetXYZ('Earth', ms);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/* ---------- light delay (one way) ---------- */
const AU_LIGHT_S = 499.004784, MOON_LIGHT_S = 1.28;
function fmtLight(s) {
  if (s < 0.01) return `${Math.max(1, Math.round(s * 1000))} ms`;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${Math.round(s - m * 60) % 60} s`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}
/* Delay from Earth to a place named like the BASES bodies. */
function lightFromEarth(body, ms) {
  if (body === 'Earth orbit') return 400 / 299792;
  if (body === 'Moon') return MOON_LIGHT_S;
  return earthDistance(body, ms) * AU_LIGHT_S;
}
/* Delay to a mission destination today. Asteroid targets have no single position. */
function missionLight(id, ms) {
  const near = {karman:100 / 299792, leo:400 / 299792, moon:MOON_LIGHT_S};
  if (near[id] !== undefined) return near[id];
  const body = {mars:'Mars', mercury:'Mercury', jupiter:'Jupiter', saturn:'Saturn', uranus:'Uranus', neptune:'Neptune', pluto:'Pluto'}[id];
  if (body) return earthDistance(body, ms) * AU_LIGHT_S;
  if (id === 'belt') return earthDistance('Ceres', ms) * AU_LIGHT_S;
  if (id === 'helio') return 120 * AU_LIGHT_S;
  return null;
}

/* ---------- planet cards ---------- */
/* Diameter, gravity, temperature and day length: NASA planetary fact sheets. Moon counts as of 2026. */
const PLANET_FACTS = {
  Mercury:{km:4879, g:3.7, t:'167 °C average', day:'176 Earth days', yr:'88 days', moons:0, fact:'One sunrise to the next takes two Mercury years.'},
  Venus:{km:12104, g:8.9, t:'464 °C', day:'117 Earth days', yr:'225 days', moons:0, fact:'The hottest planet. Its thick air holds the heat in.'},
  Earth:{km:12756, g:9.8, t:'15 °C average', day:'24 h', yr:'365 days', moons:1, fact:'Home. Every mission starts here.'},
  Mars:{km:6792, g:3.7, t:'−65 °C average', day:'24.7 h', yr:'687 days', moons:2, fact:'Its day is only a little longer than ours.'},
  Ceres:{km:939, g:0.28, t:'about −105 °C', day:'9.1 h', yr:'4.6 years', moons:0, fact:'Largest body in the asteroid belt. NASA’s Dawn orbited it from 2015.'},
  Jupiter:{km:142984, g:23.1, t:'−110 °C at 1 bar', day:'9.9 h', yr:'11.9 years', moons:115, fact:'The largest planet, with the shortest day.'},
  Saturn:{km:120536, g:9.0, t:'−140 °C at 1 bar', day:'10.7 h', yr:'29.4 years', moons:293, fact:'Its rings are mostly water ice.'},
  Uranus:{km:51118, g:8.7, t:'−195 °C at 1 bar', day:'17.2 h', yr:'84 years', moons:29, fact:'It orbits tipped on its side.'},
  Neptune:{km:49528, g:11.0, t:'−200 °C at 1 bar', day:'16.1 h', yr:'164 years', moons:16, fact:'Found in 1846 where calculation said it would be.'},
};
const factRows = rows => '<div class="facts">' + rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('') + '</div>';
function planetCard(name, ms) {
  const f = PLANET_FACTS[name], away = name === 'Earth' ? null : earthDistance(name, ms);
  const bodies = name === 'Earth' ? ['Earth orbit', 'Moon'] : [name];
  const bases = BASES.filter(b => bodies.includes(b.body)).map(b => {
    const x = STATIONS.find(s => s.id === b.st), open = S.done[x.at];
    return `<button class="buy wide" data-a="gobase:${x.id}"><strong>${x.n}</strong> ${open ? `${G.stQuote(x.id).lv} / ${x.mods.length} modules` : 'locked'}</button>`;
  }).join('');
  return `<h3>${name}</h3>` + factRows([
    ['Diameter', `${f.km.toLocaleString('en-US')} km`], ['Gravity', `${f.g} m/s²`], ['Temperature', f.t],
    ['Day', f.day], ['Year', f.yr], ['Moons', f.moons],
    ...(away === null ? [] : [['From Earth', `${away.toFixed(2)} AU`], ['Light delay', fmtLight(away * AU_LIGHT_S)]]),
  ]) + `<p>${f.fact}</p>${bases}`;
}

/* ---------- asteroid cards ---------- */
const ROCK_FACTS = {
  eros:{found:'1898, Carl Gustav Witt', visit:'NEAR Shoemaker: orbit 2000, landing 2001', fact:'The first near-Earth asteroid ever found, and the first one a spacecraft orbited.'},
  bennu:{found:'1999, LINEAR survey', visit:'OSIRIS-REx: samples on Earth in 2023', fact:'A dark, carbon-rich rubble pile that spins once every 4.3 hours.'},
  ryugu:{found:'1999, LINEAR survey', visit:'Hayabusa2: samples on Earth in 2020', fact:'Shaped like a spinning top, and very dark.'},
  ceres:{found:'1801, Giuseppe Piazzi', visit:'Dawn: orbit 2015–2018', fact:'The first asteroid discovered, now classed as a dwarf planet.'},
  vesta:{found:'1807, Heinrich Olbers', visit:'Dawn: orbit 2011–2012', fact:'It has a basalt crust, like a small rocky planet.'},
  pallas:{found:'1802, Heinrich Olbers', visit:'No spacecraft yet', fact:'Its orbit is steeply tilted, about 35° to the plane of the planets.'},
  hygiea:{found:'1849, Annibale de Gasparis', visit:'No spacecraft yet', fact:'The fourth largest body in the belt, and nearly round.'},
  psyche:{found:'1852, Annibale de Gasparis', visit:'NASA Psyche: launched 2023, arrives 2029', fact:'Rich in metal. It may be part of the core of an early planet.'},
  hektor:{found:'1907, August Kopff', visit:'No spacecraft yet', fact:'The largest Jupiter trojan. It has a small moon, Skamandrios.'},
  chiron:{found:'1977, Charles Kowal', visit:'No spacecraft yet', fact:'The first centaur found. It has rings and at times a comet-like coma.'},
  arrokoth:{found:'2014, New Horizons team with Hubble', visit:'New Horizons: flyby 1 January 2019', fact:'Two lobes joined at a narrow neck, the most distant object visited up close.'},
};
function rockCard(a) {
  const f = ROCK_FACTS[a.id], yr = Math.pow(a.au, 1.5);
  return `<h3>${a.n}</h3><div class="rockbig"><i class="pic art-rock-${a.id}"></i></div><div class="d">Illustration, not a photograph</div>` + factRows([
    ['Type', a.t], ['Size', `${a.km} km`], ['Orbit', `${a.au} AU`], ['Year', `${yr < 10 ? yr.toFixed(1) : Math.round(yr)} Earth years`],
    ['Found', f.found], ['Visited', f.visit],
  ]) + `<p>${f.fact}</p>`;
}
