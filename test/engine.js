// Finds routes and addresses on the phone, away from the screen's own work. No network is used.
import { get } from './store.js';
const RAD = Math.PI / 180, WORLD = 32768 * 4096;
const lon = x => x / WORLD * 360 - 180, lat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / WORLD))) / RAD;
const gx = v => (v + 180) / 360 * WORLD, gy = v => (1 - Math.asinh(Math.tan(v * RAD)) / Math.PI) / 2 * WORLD;
const CLASS = ['motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian', 'footway', 'sidewalk', 'crossing', 'path', 'cycleway', 'track', 'steps', 'bridleway', 'pier', 'indoor'];
const KMH = [95, 50, 75, 45, 48, 40, 42, 38, 38, 34, 34, 28, 12, 13]; // typical, with stops; there is no live traffic
const WALK = CLASS.map((_, k) => k === 21 ? .7 : 1.35);
const LIKE = CLASS.map((_, k) => k <= 3 ? 1.6 : k <= 5 ? 1.25 : k <= 7 ? 1.12 : k === 20 || k === 22 ? 1.2 : k === 24 ? 3 : 1); // walking prefers quiet streets
let R = null, S = null;
const need = async (m, n) => { const b = await get('pieces', `${m.city}/${m.version}/${n}`); if (!b) throw new Error('missing'); return new Uint8Array(b); };
const reader = u => { let p = 0; const v = () => { let r = 0, s = 0, b; do { b = u[p++]; r |= (b & 127) << s; s += 7; } while (b > 127); return r >>> 0; }; return { v, z() { const n = v(); return n >>> 1 ^ -(n & 1); }, b: () => u[p++] }; };

async function names(m) {
  if (S && S.key === m.city + m.version) return S;
  S = null; const j = JSON.parse(new TextDecoder().decode(await need(m, 'search.json')));
  return S = { key: m.city + m.version, ...j };
}
async function roads(m) {
  if (R && R.key === m.city + m.version) return R;
  R = null; const r = reader(await need(m, 'roads.bin')), x0 = r.v(), y0 = r.v(), N = r.v(), E = r.v(), T = r.v();
  const x = new Int32Array(N), y = new Int32Array(N), a = new Uint32Array(E), b = new Uint32Array(E), k = new Uint8Array(E), nm = new Uint32Array(E), g = new Uint32Array(E + 1), px = new Int32Array(T), py = new Int32Array(T), len = new Float32Array(E);
  for (let i = 0, u = 0, w = 0; i < N; i++) { x[i] = u += r.z(); y[i] = w += r.z(); }
  const M = 40075016.686 * Math.cos(lat(y0 + y[N >> 1] * 4) * RAD) / WORLD * 4;
  for (let e = 0, pa = 0, pn = 0, t = 0; e < E; e++) {
    a[e] = pa += r.v(); b[e] = pa + r.z(); k[e] = r.b(); nm[e] = pn += r.z(); const c = r.v(); let u = x[a[e]], w = y[a[e]], l = 0;
    for (let i = 0; i < c; i++, t++) { const nx = u + r.z(), ny = w + r.z(); l += Math.hypot(nx - u, ny - w); px[t] = u = nx; py[t] = w = ny; }
    len[e] = Math.max(.5, (l + Math.hypot(x[b[e]] - u, y[b[e]] - w)) * M); g[e + 1] = t;
  }
  const at = new Uint32Array(N + 1); for (let e = 0; e < E; e++) { at[a[e] + 1]++; at[b[e] + 1]++; } for (let i = 0; i < N; i++) at[i + 1] += at[i];
  const f = at.slice(), ad = new Uint32Array(2 * E); for (let e = 0; e < E; e++) { ad[f[a[e]]++] = e; ad[f[b[e]]++] = e; }
  return R = { key: m.city + m.version, x0, y0, N, E, x, y, a, b, k, nm, g, px, py, len, at, ad, M, best: new Float32Array(N), from: new Int32Array(N), seen: new Uint32Array(N), run: 0 };
}
// e.k holds the road class in 5 bits, then: may walk, may drive forward, may drive back
const may = (k, mode, fwd) => mode === 'walk' ? k & 32 : k & (fwd ? 64 : 128);
function snap(G, p, mode) {
  const X = (gx(p[0]) - G.x0) / 4, Y = (gy(p[1]) - G.y0) / 4, mask = mode === 'walk' ? 32 : 192; let d = Infinity, r = null;
  for (let e = 0; e < G.E; e++) {
    if (!(G.k[e] & mask)) continue; const ax = G.x[G.a[e]], ay = G.y[G.a[e]], L = G.len[e] / G.M;
    if (Math.abs(ax - X) - L > d || Math.abs(ay - Y) - L > d) continue;
    if (mode === 'drive' && (G.k[e] & 31) < 2) continue; // never start on a motorway
    let u = ax, w = ay, run = 0;
    for (let i = G.g[e]; i <= G.g[e + 1]; i++) {
      const v = i < G.g[e + 1] ? G.px[i] : G.x[G.b[e]], z = i < G.g[e + 1] ? G.py[i] : G.y[G.b[e]], dx = v - u, dy = z - w, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((X - u) * dx + (Y - w) * dy) / l)) : 0, h = Math.hypot(u + t * dx - X, w + t * dy - Y), s = Math.sqrt(l);
      if (h < d) { d = h; r = { e, i, t: (run + t * s) * G.M / G.len[e], x: u + t * dx, y: w + t * dy }; } run += s; u = v; w = z;
    }
  }
  return r && { ...r, t: Math.min(1, r.t), off: d * G.M };
}
function path(G, s, t, mode) {
  const { x, y, a, b, k, len, at, ad, best, from, seen } = G, run = ++G.run, drive = mode === 'drive';
  const sp = drive ? KMH.map(v => v / 3.6) : WALK, top = drive ? 95 / 3.6 : 1.35, cost = e => { const c = k[e] & 31; return len[e] / sp[c] * (drive ? 1 : LIKE[c]); };
  const h = n => Math.hypot(x[n] - t.x, y[n] - t.y) * G.M / top;
  let hn = [], hc = []; const push = (n, c) => { let i = hn.length; while (i) { const p = i - 1 >> 1; if (hc[p] <= c) break; hn[i] = hn[p]; hc[i] = hc[p]; i = p; } hn[i] = n; hc[i] = c; };
  const pop = () => { const n = hn[0], ln = hn.pop(), lc = hc.pop(), L = hn.length; if (L) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= L) break; if (q + 1 < L && hc[q + 1] < hc[q]) q++; if (hc[q] >= lc) break; hn[i] = hn[q]; hc[i] = hc[q]; i = q; } hn[i] = ln; hc[i] = lc; } return n; };
  const set = (n, c, e) => { if (seen[n] !== run || c < best[n]) { seen[n] = run; best[n] = c; from[n] = e; push(n, c + h(n)); } };
  let end = Infinity, how = -1; const c0 = cost(s.e), c1 = cost(t.e);
  if (s.e === t.e && may(k[s.e], mode, t.t >= s.t)) { end = Math.abs(t.t - s.t) * c0; how = -2; }
  if (may(k[s.e], mode, true)) set(b[s.e], (1 - s.t) * c0, -1); if (may(k[s.e], mode, false)) set(a[s.e], s.t * c0, -1);
  const done = new Uint8Array(G.N);
  while (hn.length) {
    if (hc[0] >= end) break; const n = pop(); if (done[n]) continue; done[n] = 1; const c = best[n];
    if (n === a[t.e] && may(k[t.e], mode, true) && c + t.t * c1 < end) { end = c + t.t * c1; how = n; }
    if (n === b[t.e] && may(k[t.e], mode, false) && c + (1 - t.t) * c1 < end) { end = c + (1 - t.t) * c1; how = n; }
    const pe = from[n];
    for (let i = at[n]; i < at[n + 1]; i++) { const e = ad[i], fwd = a[e] === n; if (!may(k[e], mode, fwd)) continue; const m = fwd ? b[e] : a[e]; if (done[m]) continue; set(m, c + cost(e) + (drive && pe >= 0 && G.nm[pe] !== G.nm[e] ? 6 : 0), e); }
  }
  if (end === Infinity) return null;
  const es = []; if (how >= 0) for (let n = how; from[n] >= 0;) { const e = from[n], fwd = b[e] === n; es.push([e, fwd]); n = fwd ? a[e] : b[e]; }
  return { es: es.reverse(), how };
}
const line = (G, e, fwd) => { const p = [[G.x[G.a[e]], G.y[G.a[e]]]]; for (let i = G.g[e]; i < G.g[e + 1]; i++) p.push([G.px[i], G.py[i]]); p.push([G.x[G.b[e]], G.y[G.b[e]]]); return fwd ? p : p.reverse(); };
function cut(G, q, toEnd, fwd) { // part of the first or last road
  const p = line(G, q.e, true), i = q.i - G.g[q.e] + 1, c = [q.x, q.y]; return toEnd ? (fwd ? [c, ...p.slice(i)] : [c, ...p.slice(0, i).reverse()]) : (fwd ? [...p.slice(0, i), c] : [...p.slice(i).reverse(), c]);
}
const dir = (p, q) => (Math.atan2(q[0] - p[0], p[1] - q[1]) / RAD + 360) % 360;
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
async function route({ m, from, to, mode }) {
  const [G, N] = [await roads(m), await names(m)], s = snap(G, from, mode), t = snap(G, to, mode);
  if (!s || !t || s.off > 3000 || t.off > 3000) return { fail: 'far' };
  const r = path(G, s, t, mode); if (!r) return { fail: 'none' };
  const parts = [];
  if (r.how === -2) { const p = line(G, s.e, true), i = s.i - G.g[s.e] + 1, j = t.i - G.g[s.e] + 1; parts.push([s.e, t.t >= s.t ? [[s.x, s.y], ...p.slice(i, j), [t.x, t.y]] : [[s.x, s.y], ...p.slice(j, i).reverse(), [t.x, t.y]]]); }
  else {
    const first = r.es.length ? (r.es[0][1] ? G.a[r.es[0][0]] : G.b[r.es[0][0]]) : r.how; parts.push([s.e, cut(G, s, true, G.b[s.e] === first && (G.a[s.e] !== first || s.t > .5))]);
    for (const [e, f] of r.es) parts.push([e, line(G, e, f)]);
    parts.push([t.e, cut(G, t, false, G.a[t.e] === r.how && (G.b[t.e] !== r.how || t.t < .5))]);
  }
  const drive = mode === 'drive', coords = [], legs = []; let dist = 0, time = 0;
  for (const [e, p] of parts) {
    let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * G.M; if (l < .3 && parts.length > 1) continue;
    const c = G.k[e] & 31, sec = l / (drive ? KMH[c] / 3.6 : WALK[c]), start = coords.length ? coords.length - 1 : 0;
    for (const q of coords.length ? p.slice(1) : p) coords.push(q);
    legs.push({ name: N.names[G.nm[e]], c, l, sec, start, end: coords.length - 1 }); dist += l; time += sec;
  }
  // short unnamed links between two stretches of the same street belong to that street
  for (let i = 1; i < legs.length - 1; i++) if (!legs[i].name && legs[i].l < 40) { const n = legs[i - 1].name; let j = i, tot = 0; while (j < legs.length && !legs[j].name && tot < 40) tot += legs[j++].l; if (n && j < legs.length && legs[j].name === n) for (; i < j; i++) legs[i].name = n; }
  const steps = []; const look = (i, d) => { let j = i, l = 0; while (coords[j + d] && l < 12) { l += Math.hypot(coords[j + d][0] - coords[j][0], coords[j + d][1] - coords[j][1]) * G.M; j += d; } return d > 0 ? dir(coords[i], coords[j]) : dir(coords[j], coords[i]); };
  const called = g => g.name.replace(/;/g, ' / ') || (g.c === 21 ? 'the steps' : g.c === 1 || g.c === 3 || g.c === 5 ? 'the ramp' : g.c >= 14 ? 'the path' : 'the unnamed road');
  for (const g of legs) {
    const last = steps[steps.length - 1]; if (!last) { steps.push({ at: g.start, l: g.l, name: called(g), text: `Go ${WAY[Math.round(look(g.start, 1) / 45) % 8]} on ${called(g)}` }); continue; }
    const turn = (look(g.start, 1) - look(g.start, -1) + 540) % 360 - 180, T = Math.abs(turn), same = last.name === called(g);
    if (same && (T < 50 || g.name) || (!g.name && g.l < 12)) { last.l += g.l; continue; }
    const side = turn > 0 ? 'right' : 'left', on = called(g);
    steps.push({ at: g.start, l: g.l, name: on, turn, text: g.c === 1 && T < 60 ? `Take the ramp${g.name ? ' to ' + called(g) : ''}` : T < 25 ? `Continue on ${on}` : T < 50 ? `Keep ${side} on ${on}` : T > 155 ? `Turn around on ${on}` : `Turn ${side} on ${on}` });
  }
  for (let i = 1; i < steps.length; i++) if (steps[i].l < 10 && i < steps.length - 1 && Math.abs(steps[i].turn) < 25) { steps[i - 1].l += steps[i].l; steps.splice(i--, 1); }
  steps.push({ at: coords.length - 1, l: 0, text: 'Arrive' });
  const done = []; for (let i = 0, l = 0; i < coords.length; i++) { if (i) l += Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]) * G.M; done.push(Math.round(l)); }
  return { dist, time, steps, done, gap: t.off, coords: coords.map(q => [+lon(G.x0 + q[0] * 4).toFixed(6), +lat(G.y0 + q[1] * 4).toFixed(6)]) };
}

/* ---------- search ---------- */
const SHORT = { st: 'street', ave: 'avenue', av: 'avenue', rd: 'road', blvd: 'boulevard', dr: 'drive', cres: 'crescent', cr: 'crescent', ln: 'lane', pkwy: 'parkway', pky: 'parkway', hwy: 'highway', fwy: 'freeway', expy: 'expressway', expwy: 'expressway', ct: 'court', crt: 'court', pl: 'place', sq: 'square', ter: 'terrace', terr: 'terrace', trl: 'trail', cir: 'circle', gdns: 'gardens', n: 'north', s: 'south', e: 'east', w: 'west', ne: 'northeast', nw: 'northwest', se: 'southeast', sw: 'southwest', mt: 'mount', ft: 'fort' };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function streets(m, N) {
  if (N.streets) return N;
  const r = reader(await need(m, 'addr.bin')), x0 = r.v(), y0 = r.v(), n = r.v(); N.streets = [];
  for (let i = 0; i < n; i++) {
    const id = r.v(), c = r.v(), at = new Int32Array(2 * c); let x = x0, y = y0; for (let j = 0; j < c; j++) { at[2 * j] = x += r.z(); at[2 * j + 1] = y += r.z(); }
    const h = r.v(), num = new Int32Array(h), pos = new Int32Array(2 * h); for (let j = 0, q = 0; j < h; j++) { num[j] = q += r.v(); pos[2 * j] = x += r.z(); pos[2 * j + 1] = y += r.z(); }
    N.streets.push({ name: N.names[id], key: ' ' + plain(N.names[id]), at, num, pos });
  }
  N.poiKey = N.pois.map(p => ' ' + plain(p[0])); N.placeKey = N.places.map(p => ' ' + plain(p[0])); return N;
}
const sayKind = k => k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
async function places({ m, kinds }) { const N = await names(m), K = new Set(kinds.map(k => N.kinds.indexOf(k))); return N.pois.filter(p => K.has(p[1])).map(p => [p[0], +lon(p[2]).toFixed(6), +lat(p[3]).toFixed(6)]); }
async function search({ m, q, near }) {
  const N = await streets(m, await names(m)), X = gx(near[0]), Y = gy(near[1]), M = 40075016.686 * Math.cos(near[1] * RAD) / WORLD, away = (x, y) => Math.hypot(x - X, y - Y) * M;
  const words = plain(q.split(',')[0]).split(' ').filter(Boolean); if (!words.length || words.join('').length < 2) return [];
  const no = /^\d+$/.test(words[0]) && words.length > 1 ? +words[0] : 0, opt = (no ? words.slice(1) : words).map((w, i, all) => SHORT[w] && (i || all.length > 1) ? [w, SHORT[w]] : [w]);
  const hit = key => opt.every(o => o.some(w => key.includes(' ' + w))), whole = opt.map(o => o[o.length - 1]).join(' ');
  // The word for a kind of place, like hospital: list the real ones first, nearest first
  const one = whole.replace(/ies$/, 'y').replace(/s$/, ''), kind = one.length > 3 ? N.kinds.findIndex(k => plain(k).startsWith(one) && /^(hospital|pharmacy|clinic|police|fire_station|library|community_centre|supermarket|drinking_water|shelter|toilets)$/.test(k)) : -1;
  const rate = key => key === ' ' + whole ? 0 : key.startsWith(' ' + whole) ? 1 : 2, out = [];
  for (const s of N.streets) {
    if (!hit(s.key)) continue; let b = null;
    if (no && s.num.length) { let gap = Infinity; for (let i = 0; i < s.num.length; i++) { const g = Math.abs(s.num[i] - no); if (g > gap || g > 60) continue; const d = away(s.pos[2 * i] * 16, s.pos[2 * i + 1] * 16);
      if (g === 0) out.push({ name: `${no} ${s.name}`, x: s.pos[2 * i] * 16, y: s.pos[2 * i + 1] * 16, d, r: rate(s.key) - 3, t: 'Address' }); else if (g < gap || d < b.d) b = { name: `${s.num[i]} ${s.name}`, x: s.pos[2 * i] * 16, y: s.pos[2 * i + 1] * 16, d, r: rate(s.key), t: `Closest number to ${no}` }; gap = g; } if (gap === 0) continue; if (b) { out.push(b); continue; } }
    for (let i = 0; i < s.at.length; i += 2) { const d = away(s.at[i] * 16, s.at[i + 1] * 16); if (!b || d < b.d) b = { name: s.name, x: s.at[i] * 16, y: s.at[i + 1] * 16, d, r: rate(s.key) + (no ? 2 : 0), t: 'Street' }; } if (b) out.push(b);
  }
  if (!no) {
    if (kind >= 0) for (const p of N.pois) if (p[1] === kind) out.push({ name: p[0], x: p[2], y: p[3], d: away(p[2], p[3]), r: -9, t: sayKind(N.kinds[kind]) });
    N.poiKey.forEach((k, i) => { if (hit(k)) { const p = N.pois[i]; out.push({ name: p[0], x: p[2], y: p[3], d: away(p[2], p[3]), r: rate(k) + (/bus_stop|entrance|rental|parking|bicycle|heliport|helipad|memorial|platform|information|administrative/.test(N.kinds[p[1]]) ? 1.5 : /hospital|clinic|police|fire_station/.test(N.kinds[p[1]]) ? -.5 : 0), t: sayKind(N.kinds[p[1]]) }); } });
    N.placeKey.forEach((k, i) => { if (hit(k)) { const p = N.places[i]; out.push({ name: p[0], x: p[2], y: p[3], d: away(p[2], p[3]), r: rate(k) - .5, t: 'Area' }); } });
  }
  out.sort((a, b) => a.r - b.r || a.d - b.d); const got = []; for (const o of out) { if (got.length === 25) break; if (!got.some(g => g.name === o.name && Math.hypot(g.x - o.x, g.y - o.y) * M < 400)) got.push(o); }
  return got.map(o => { let a = '', bd = 4000; for (const p of N.places) { const d = Math.hypot(p[2] - o.x, p[3] - o.y) * M; if (d < bd && p[0] !== o.name) { bd = d; a = p[0]; } } return { name: o.name, at: [lon(o.x), lat(o.y)], sub: [o.t, a && 'near ' + a].filter(Boolean).join(', ') }; });
}
onmessage = async e => { const { id, job, ...a } = e.data; try { postMessage({ id, ok: await { route, search, places }[job](a) }); } catch (x) { postMessage({ id, err: x.message }); } };
