// One pin where you start. Streets take you back; where there are none, the way you walked and any extra pins do. All on the phone.
import * as Steps from './steps.js';
let X, S = null, D = 0, cum = [], view = null, step = '', stream = null, video, cam = null, off = null, prog = null, near = null, urls = {}, marks = [], markMap = null, busy = null, reached = new Set(), idle = 0, dark = false, ghost = false, turnAsked = 0, lastText = '', tipSeen = false, resume = false;
const $ = s => document.querySelector(s), RAD = Math.PI / 180, wrap = d => ((d + 540) % 360) - 180;

/* ---------- saved on the phone ---------- */
let dbp; const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('offline-map-trail', 1); r.onupgradeneeded = () => { r.result.createObjectStore('trail'); r.result.createObjectStore('photos'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; });
const run = async (s, m, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, m), q = f(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onabort = t.onerror = () => no(t.error); }); };
const save = () => run('trail', 'readwrite', o => S ? o.put(S, 'now') : o.delete('now')).catch(() => X.toast('The trail could not be saved. Your phone may be out of space.'));

/* ---------- no GPS: steps and compass ---------- */
// fix: last good GPS place. at: where the steps say you are. todo: steps since the fix, used if GPS stays away.
const W = { on: false, at: null, fix: null, todo: [], n: 0, far: 0, from: 0, stride: .7, lean: null, ref: null, hid: 0, lock: null };
const inCity = p => !(S && S.rel) && !W.on && X.streets(p), active = () => S && S.state !== 'kept';
const north = () => cam == null ? null : (cam + (W.lean ?? X.tilt()) + 360) % 360, plusMinus = () => Math.round(5 + W.far * .08);
const ahead = (p, m, h) => [p[0] + m * Math.sin(h * RAD) / (111320 * Math.cos(p[1] * RAD)), p[1] + m * Math.cos(h * RAD) / 111320];
export function motion() { Steps.listen(walked); }
function walked(n) {
  if (!active() || document.hidden) return; const h = north(); if (h == null) return;
  if (W.ref) { W.ref.n += n; W.ref.x += n * Math.sin(cam * RAD); W.ref.y += n * Math.cos(cam * RAD); }
  if (!W.on) { W.todo.push([n, h]); W.n += n; return; }
  W.n += n; W.far += n * W.stride; W.at = ahead(W.at, n * W.stride, h); X.est(W.at, plusMinus());
}
// Every GPS reading comes here first. While counting steps, only a good one is believed.
export function fix(f) {
  if (!active()) { W.on = false; W.fix = f; return true; }
  if (W.on && W.fresh && f.acc <= 150) { leave(f); return true; } // asked to look again, or back after a break: believe GPS
  if (W.on) { W.seen = f.acc <= 100 ? (W.seen || 0) + 1 : 0; if (f.acc > Math.max(50, plusMinus() * 1.5) && W.seen < 4) return false; leave(f); return true; }
  if (f.acc <= 100) { W.fix = f; W.todo = []; W.n = 0; learn(f); } return true;
}
// While GPS works, learn how long this person's steps are, and how far the compass is off
function learn(f) {
  if (f.acc > 20) return; const r = W.ref, d = r ? X.metres(r.at, f.at) : 0; if (r && d < 40 && r.n < 150) return;
  if (r && r.n >= 30 && Math.hypot(r.x, r.y) / r.n > .92) { const s = d / r.n, e = wrap(X.bearing(r.at, f.at) - Math.atan2(r.x, r.y) / RAD), o = W.lean ?? X.tilt(); if (s > .4 && s < 1.1) W.stride += (s - W.stride) * .4; if (Math.abs(e) < 45) W.lean = o + wrap(e - o) * .4; run('trail', 'readwrite', q => q.put({ stride: W.stride, lean: W.lean }, 'walk')).catch(() => {}); }
  W.ref = { at: f.at, n: 0, x: 0, y: 0 };
}
function enter(from, say) {
  W.on = true; W.fresh = false; W.seen = 0; W.sure = false; W.at = from; W.far = 0; W.from = S ? S.pts.length : 0; near = null; const q = W.todo; W.todo = []; for (const [n, h] of q) { W.far += n * W.stride; W.at = ahead(W.at, n * W.stride, h); }
  X.toast(say || 'No GPS. Counting your steps. Hold the phone in front of you.'); X.est(W.at, plusMinus());
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { W.lock = l; }).catch(() => {});
}
function leave(f) {
  const moved = !S.rel && X.metres(W.at, f.at) > Math.max(150, W.far); W.fresh = false; // taken far away in between: do not bend the trail to it
  const dx = moved ? 0 : f.at[0] - W.at[0], dy = moved ? 0 : f.at[1] - W.at[1], P = S.pts; // spread the error over the part that was counted
  if (S.rel) for (const p of P) { p[0] += dx; p[1] += dy; }
  else for (let i = Math.max(1, W.from), s0 = cum[i - 1] || 0, all = Math.max(1, D - s0); S.state === 'out' && i < P.length; i++) { const k = (cum[i] - s0) / all; P[i][0] += dx * k; P[i][1] += dy * k; }
  for (const p of S.pins) { const q = P.find(x => x[2] === p.t); if (q) p.at = [q[0], q[1]]; else if (S.rel) p.at = [p.at[0] + dx, p.at[1] + dy]; }
  W.on = false; W.fix = f; W.todo = []; W.n = 0; W.ref = null; near = null; if (S.rel) { S.rel = false; blank(); } if (W.lock) W.lock.release().catch(() => {}); W.lock = null;
  measure(); save(); draw.key = ''; draw(); X.toast('GPS is back.');
}
// With no GPS at all, the shape of the walk is right but its place on the map is unknown, so the map is hidden
function blank() {
  const m = X.map(), off = !!(S && S.rel); document.body.classList.toggle('blank', off); if (!m || !m.getSource('trail') || blank.on === off && blank.map === m) return; blank.on = off; blank.map = m;
  for (const l of m.getStyle().layers) if (!/^(trail|trail-gap|acc)$/.test(l.id)) m.setLayoutProperty(l.id, 'visibility', off && l.type !== 'background' ? 'none' : 'visible');
}
export const walking = () => !!active();
export const counting = () => W.on;
const word = r => Math.abs(r) < 30 ? 'Go straight' : Math.abs(r) > 140 ? 'Turn around' : `Turn ${r > 0 ? 'right' : 'left'}`;

/* ---------- the path ---------- */
function measure() { cum = [0]; for (let i = 1; i < S.pts.length; i++) cum.push(cum[i - 1] + X.metres(S.pts[i - 1], S.pts[i])); D = cum[cum.length - 1] || 0; (S.pins || []).forEach(p => { const i = S.pts.findIndex(q => q[2] === p.t && !(q[3] === 2 && !q[4])); if (i >= 0) p.s = cum[i]; }); }
// The phone was locked for a stretch, so nothing was recorded there. Follow the streets on the saved map instead of cutting through buildings.
// p[3]: 1 not recorded yet, 2 follows streets, 3 no street route found, so it stays a straight line
let filling = false;
async function fill() {
  if (filling || !S) return; filling = true;
  try {
    for (;;) {
      const mine = S, i = S ? S.pts.findIndex((p, k) => k && p[3] === 1) : -1; if (i < 1) break; const a = S.pts[i - 1], b = S.pts[i]; let r = null; try { r = await X.walk(a.slice(0, 2), b.slice(0, 2)); } catch {}
      if (S !== mine) continue; const k = S.pts.indexOf(b); if (k < 1) continue; const good = r && !r.fail && r.gap < 60 && r.coords.length > 1 && r.dist < X.metres(a, b) * 1.6 + 40;
      b[3] = good ? 2 : 3; b[4] = 1; if (good) S.pts.splice(k, 0, ...r.coords.map(c => [c[0], c[1], a[2], 2])); measure(); near = null; if (S.state === 'back') prog = null; await save(); draw(); if (S.state === 'back') gps(); else paint();
    }
  } finally { filling = false; }
}
function onLine(p, lo = -1, hi = Infinity) { // nearest place on the trail, as metres from the start
  let b = { d: Infinity, s: 0 }; const k = Math.cos(p[1] * RAD) * 111320, m = 111320;
  if (S.pts.length === 1) return { d: X.metres(p, S.pts[0]), s: 0 };
  for (let i = 1; i < S.pts.length; i++) {
    if (cum[i] < lo || cum[i - 1] > hi) continue; const a = S.pts[i - 1], c = S.pts[i], dx = (c[0] - a[0]) * k, dy = (c[1] - a[1]) * m, px = (p[0] - a[0]) * k, py = (p[1] - a[1]) * m, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, (px * dx + py * dy) / l)) : 0, d = Math.hypot(px - t * dx, py - t * dy);
    if (d < b.d) b = { d, s: cum[i - 1] + t * (cum[i] - cum[i - 1]) };
  }
  return b;
}
function at(s) { s = Math.max(0, Math.min(D, s)); let i = cum.findIndex(c => c >= s); if (i <= 0) return S.pts[0].slice(0, 2); const a = S.pts[i - 1], b = S.pts[i], t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; }
const heard = () => S && S.pts.length > 1 ? (() => { const e = S.pts[S.pts.length - 1]; let i = S.pts.length - 2; while (i > 0 && D - cum[i] < 20) i--; return D - cum[i] > 12 ? X.bearing(S.pts[i], e) : null; })() : null;

export function gps() {
  const me = X.me(); if (step === 'route') paint(); else if (step === 'pick') scene(); if (!S || !me) return;
  if (S.state === 'out' && me.est) { const l = S.pts[S.pts.length - 1]; if (!l || X.metres(l, me.at) >= 5) { S.pts.push([me.at[0], me.at[1], me.t, 4]); measure(); save(); draw(); } }
  else if (S.state === 'out' && me.acc <= 40) {
    const l = S.pts[S.pts.length - 1], d = l ? X.metres(l, me.at) : Infinity;
    if (l && d > 60 && d / Math.max(1, (me.t - l[2]) / 1000) > 45) return paint(); // a GPS jump, not a walk
    if (d >= Math.max(8, Math.min(20, me.acc * .7))) {
      // far from the last reading and seconds later: the phone was closed in between
      const gap = l && d > 60 && me.t - l[2] > 4000; S.pts.push([me.at[0], me.at[1], me.t, gap ? 1 : 0]); measure(); save(); draw(); if (gap) fill();
      const n = S.pts.length, last = S.pins[S.pins.length - 1]; // a turn is a good place for a pin
      if (n > 4 && !view && !busy && !inCity(me.at)) { const a = X.bearing(S.pts[n - 5], S.pts[n - 3]), b = X.bearing(S.pts[n - 3], S.pts[n - 1]); if (Math.abs(wrap(b - a)) > 50 && D - turnAsked > 60 && (!last || D - last.s > 30)) { turnAsked = D; X.toast('You turned. Drop a pin here?'); $('#tdrop').classList.add('ask'); setTimeout(() => $('#tdrop').classList.remove('ask'), 9000); } }
    }
  }
  if (S.state === 'back' && S.by !== 'streets' && S.pts.length) {
    let q = prog == null ? onLine(me.at) : onLine(me.at, prog - 200, prog + 40); if (q.d > 45) { const g = onLine(me.at); if (g.d < q.d - 15) q = g; }
    prog = q.s; near = q;
    S.pins.forEach((p, i) => { if (!reached.has(p.id) && (me.est ? prog < p.s - 8 : X.metres(me.at, p.at) < Math.max(18, Math.min(35, me.acc)))) { reached.add(p.id); if (!me.est) X.toast(`Pin ${i + 1}. Keep going.`); } });
  }
  paint();
}
// Where to walk next on the way back
function lead() {
  const me = X.me(); if (!me || !S || !S.pts.length) return null; if (!near) { near = onLine(me.at); prog = near.s; }
  const lost = near.d > Math.max(40, me.acc * 1.5), home = X.metres(me.at, S.pts[0]);
  if (home < (me.est ? 6 : Math.max(18, Math.min(35, me.acc))) && prog < 60) return { done: true, left: 0, maybe: me.est && !W.sure };
  const to = lost ? at(prog) : at(prog - (me.est ? 6 : Math.max(22, Math.min(40, me.acc)))), down = (a, b) => b.s - a.s, ahead = S.pins.filter(p => p.photo && p.s <= prog + 12).sort(down)[0], nx = S.pins.filter(p => p.s < prog + (me.est ? 9 : -12) && !reached.has(p.id)).sort(down)[0];
  const seg = cum.findIndex(c => c >= prog - 1), raw = seg > 0 && [1, 3].includes(S.pts[seg][3]);
  return { lost, raw, off: near.d, left: prog, b: X.bearing(me.at, to), next: nx ? `pin ${S.pins.indexOf(nx) + 1}` : 'your start', to: nx ? Math.max(0, prog - nx.s) : prog, pin: nx, photo: ahead, far: ahead ? Math.max(0, prog - ahead.s) : 0 };
}

/* ---------- which way the camera points ---------- */
export function turn(e) {
  if (e.alpha == null || e.beta == null) return; const a = e.alpha * RAD, b = e.beta * RAD, g = e.gamma * RAD, { sin, cos } = Math;
  const back = Math.atan2(-(cos(a) * sin(g) + cos(g) * sin(a) * sin(b)), -(sin(a) * sin(g) - cos(a) * cos(g) * sin(b))) / RAD, top = Math.atan2(-cos(b) * sin(a), cos(a) * cos(b)) / RAD, h = e.webkitCompassHeading;
  if (h != null && h >= 0 && e.beta > -20 && e.beta < 62 && Math.abs(e.gamma) < 40) { const o = wrap(h - top); off = off == null ? o : off + wrap(o - off) * .15; }
  else if (h == null && e.absolute) off = 0;
  const up = Math.abs(e.beta) > 35 && Math.abs(e.beta) < 145, raw = off != null ? (up ? back : top) + off : h != null && h >= 0 ? h : null; if (raw == null) return;
  cam = cam == null ? (raw + 360) % 360 : (cam + wrap(raw - cam) * .35 + 360) % 360;
  if (W.on && !view && S && S.state === 'back' && Date.now() - (turn.p || 0) > 300) { turn.p = Date.now(); paint(); }
  if (view && Date.now() - (turn.t || 0) > 60) { turn.t = Date.now(); aim(); follow(); }
  return cam;
}
function follow() { const m = X.map(), me = X.me(); if (m && me && view && !m.isMoving()) m.jumpTo({ center: me.at, bearing: cam ?? 0 }); }

/* ---------- on the map ---------- */
export const sources = { trail: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } };
export const layers = light => [
  { id: 'trail-edge', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': light ? '#fff' : '#000', 'line-width': 10 } },
  { id: 'trail', type: 'line', source: 'trail', filter: ['!', ['has', 'gap']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': light ? '#000d33' : '#fff', 'line-width': 6 } },
  { id: 'trail-gap', type: 'line', source: 'trail', filter: ['has', 'gap'], paint: { 'line-color': light ? '#000d33' : '#fff', 'line-width': 5, 'line-dasharray': [1, 1.2] } }];
export function draw() {
  const m = X.map(); if (!m || !m.getSource('trail')) return; blank(); if (resume && S) { resume = false; setTimeout(DO.streets); } const fs = []; let c = [];
  if (S) { let was = null; const end = () => { if (c.length > 1) fs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: c }, properties: was ? { gap: 1 } : {} }); }; S.pts.forEach((p, i) => { const g = !!p[3], q = [p[0], p[1]]; if (i && was !== null && g !== was) { const l = c[c.length - 1]; end(); c = [l]; } if (i) was = g; c.push(q); }); end(); }
  m.getSource('trail').setData({ type: 'FeatureCollection', features: fs });
  const key = S ? S.id + S.pins.map(p => p.id + (p.photo || '')) + !!S.pts.length : ''; if (markMap === m && draw.key === key) return; marks.forEach(k => k.remove()); marks = []; markMap = m; draw.key = key; if (!S || !S.pts.length) return;
  const e = document.createElement('div'); e.className = 'tstart'; e.textContent = 'Start'; marks.push(new maplibregl.Marker({ element: e }).setLngLat(S.pts[0].slice(0, 2)).addTo(m));
  S.pins.forEach((p, i) => { const b = document.createElement('button'); b.className = 'tpin'; b.dataset.t = 'pin'; b.dataset.id = p.id; b.textContent = i + 1; b.setAttribute('aria-label', `Pin ${i + 1}`); marks.push(new maplibregl.Marker({ element: b }).setLngLat(p.at).addTo(m)); });
}
const pic = async id => urls[id] ||= await run('photos', 'readonly', o => o.get(id)).then(b => b ? URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })) : null).catch(() => null);

/* ---------- words and buttons over the map ---------- */
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const count = () => `${S.pins.length} pin${S.pins.length === 1 ? '' : 's'}`;
export const sync = () => { if (X) paint(); };
const start = () => S.pts[0].slice(0, 2), away = () => { const m = X.me(); return S && S.pts.length && m ? X.metres(m.at, S.pts[0]) : 0; };
// Two ways back: along the streets, or the same way you walked
export const pick = by => `<div class="modes tabs" role="group" aria-label="Way back">${[['streets', 'walk', 'Streets'], ['same', 'trail', 'Same way']].map(([k, i, l]) => `<button data-t="${k}" aria-pressed="${by === k}">${X.icon(i)}<span class="t">${l}</span></button>`).join('')}</div>`;
function finish() { S.state = away() < (W.on ? 8 : 40) ? 'kept' : 'out'; near = null; save(); }
function paint() {
  if (S && S.state === 'kept') W.on = false;
  if (S && S.state === 'back' && S.by === 'streets' && !resume && !X.guiding()) finish();
  const dock = $('#tdock'), bar = $('#tbar'); if (!dock) return; const on = S && S.state === 'out', back = S && S.state === 'back', street = back && S.by === 'streets';
  $('#tdrop').innerHTML = busy ? `<i class="spin"></i><span class="t">${busy}</span>` : X.icon('pin') + '<span class="t">Drop a pin</span>'; $('#tdrop').disabled = !!busy;
  $('#tback').hidden = !on || !!busy || !S.pins.length && D < 30 && away() < 30; const chip = $('#tchip'); chip.hidden = !S || !!busy; if (S) chip.innerHTML = `<span class="t">${on && W.on ? `No GPS, ${W.n} steps` : on ? (S.pins.length ? `${count()}, ${X.far(D)}` : D < 30 ? 'Start saved' : `Start saved, ${X.far(D)}`) : 'Your last trail'}</span>${DOWN}`;
  if (back && !street) {
    const l = lead(), w = W.on && l && !l.done && !l.lost ? cam == null ? `Go ${X.compass(l.b)}` : word(wrap(l.b - north())) : '', dir = l && !l.done ? `<div class="dir" id="tdir">${X.icon('arrow')}</div>` : `<div class="dir wait">${X.icon(l ? 'tick' : 'near')}</div>`, ph = l && l.pin && l.pin.photo;
    const html = `<div class="top">${dir}<div class="gt"><b>${!l ? 'Take me back' : l.done ? l.maybe ? 'You should be close' : 'You made it' : l.lost ? 'Off your trail' : w && l.to < 6 ? 'Look around' : w || `Next: ${l.next}`}</b><span class="big">${!l ? 'Finding you…' : l.done ? l.maybe ? 'Look for your start' : 'This is your start' : l.lost ? X.far(l.off) : w ? l.to < 6 ? `Look for ${l.next}` : `About ${Math.max(1, Math.round(l.to / W.stride))} steps` : X.far(l.to)}</span><span>${!l ? X.esc(X.gpsError() || 'Go outside if you can') : l.done ? l.maybe ? `No GPS, so it can be ${X.far(plusMinus())} off` : 'Your trail is still saved' : l.lost ? 'Follow the arrow to your trail' : w ? l.to < 6 ? 'You should be close to it' : `To ${l.next}. No GPS` : l.raw ? 'Straight line. Use the streets on the map' : l.pin ? `${X.far(l.left)} to your start` : S.pins.length ? 'This is the last part' : 'Follow your dark line on the map'}</span></div>${ph ? `<button class="tphoto big small" data-t="photo" data-id="${l.pin.id}" data-bg="${l.pin.photo}" aria-label="See your photo"></button>` : ''}<button class="btn secondary round tap" data-t="stopback" aria-label="Stop">${X.icon('x')}</button></div>${w || l && l.maybe ? `<button class="second btn secondary wide tap" data-t="here" data-id="${l.pin ? l.pin.id : ''}"><span class="t">I am at ${l.done ? 'my start' : l.next.replace('your', 'my')}</span></button>` : ''}${l && l.done || !W.on && !S.pins.some(p => p.photo) ? '' : `<button class="second btn secondary wide tap" data-t="camera"><span class="t">Show the arrow on my camera</span></button>`}${l && !l.done && inCity(S.pts[0]) ? pick('same') : ''}`;
    if (html !== lastText) { bar.innerHTML = html; lastText = html; paintPics(); } bar.hidden = false;
  } else { bar.hidden = true; lastText = ''; }
  cta(); aim(); if (view) scene(); if (X.tab() === 'trail') X.refresh();
}
// One white button at a time: it is always the next thing to do.
export function cta() {
  const dock = $('#tdock'), b = $('#arcam'); if (!dock || !b) return; const goal = X.goal(), back = S && S.state === 'back', on = S && S.state === 'out', next = !!goal || !!back;
  dock.hidden = !!goal && goal.by === 'drive'; b.hidden = !!busy; $('#clear').hidden = !S || !!busy || next; $('#tdrop').hidden = !!back; $('#tchip').hidden = !S || !!busy || next;
  const home = next || !on || !!busy || !S.pins.length && D < 30 && away() < 30; $('#tback').hidden = home; dock.classList.toggle('duo', !home);
  const room = (Math.min(320, innerWidth - 96) - 158) / 8.5, name = goal && !goal.trail ? goal.name : '', say = back || goal && goal.trail ? 'Guide me to my start' : !goal ? 'Guide me' : name.length <= room ? `Guide me to ${name}` : 'Guide me there';
  const html = X.icon('guide') + `<span class="t">${X.esc(say)}</span>`; if (b.dataset.say !== say) { b.dataset.say = say; b.innerHTML = html; }
  b.className = 'btn tap ' + (next ? 'primary' : 'secondary'); $('#tdrop').className = 'btn tap ' + (home && !next ? 'primary' : 'secondary') + ($('#tdrop').classList.contains('ask') ? ' ask' : '');
}
const paintPics = () => document.querySelectorAll('[data-bg]').forEach(e => pic(e.dataset.bg).then(u => { if (u) e.style.backgroundImage = `url(${u})`; }));

/* ---------- dropping a pin ---------- */
// Checks the location several times and keeps a weighted middle, so one bad reading matters less.
function settle(max) {
  return new Promise(done => {
    const got = [], t0 = Date.now(); let over = false; const end = r => { if (!over) { over = true; clearInterval(tick); done(r); } };
    const live = () => { const m = X.me(); if (m && !m.est) add({ coords: { longitude: m.at[0], latitude: m.at[1], accuracy: m.acc }, timestamp: m.t }); };
    const add = p => { const c = p.coords, age = Math.max(0, (Date.now() - p.timestamp) / 1000); if (age < 120 && !got.some(g => g.t === p.timestamp)) got.push({ at: [c.longitude, c.latitude], acc: Math.max(3, c.accuracy) + (age > 15 ? age * 1.4 : 0), t: p.timestamp }); };
    const poll = () => navigator.geolocation.getCurrentPosition(add, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }); poll();
    const tick = setInterval(() => {
      const s = (Date.now() - t0) / 1000; if (s > max) return end(null); live(); if (got.length < 6) poll(); if (s > 8 && !got.length && busy) { busy = 'Looking for GPS…'; paint(); }
      if (got.length && (s >= 6 || got.length >= 5 && s >= 4)) { const best = Math.min(...got.map(g => g.acc)), ok = got.filter(g => g.acc <= best * 2), w = ok.map(g => 1 / g.acc ** 2), W = w.reduce((a, b) => a + b, 0); end({ at: [0, 1].map(k => ok.reduce((a, g, i) => a + g.at[k] * w[i], 0) / W), acc: best, t: Date.now() }); }
    }, 1000);
  });
}
async function drop() {
  if (busy) return; if (!navigator.geolocation) return X.toast('This phone does not share its location.');
  if (S && S.state === 'kept') { X.startCompass(); return X.sure({ title: 'Start a new trail?', sub: 'Your last trail will be deleted.', yes: 'Start new', back: () => X.open('trail'), async run() { X.close(); await wipe(); drop(); } }); }
  if (!S && !tipSeen) return X.open('pins');
  const first = !S; X.startCompass(); X.gpsOn(first); busy = 'Stand still…'; paint(); let p = W.on ? { at: W.at, acc: plusMinus(), t: Date.now() } : await settle(Steps.seen && cam != null ? 15 : 90), rel = false; busy = null;
  if (!p && Steps.seen && cam != null) { // no GPS here: go on with steps and compass
    if (!first && W.fix) enter(W.fix.at); else if (first) { rel = !(W.fix && Date.now() - W.fix.t < 120000); W.todo = []; W.n = 0; enter(rel ? X.middle() : W.fix.at, 'Start saved with no GPS. Walk, and hold the phone in front of you.'); }
    if (W.on) p = { at: W.at, acc: plusMinus(), t: Date.now() };
  }
  if (!p) { paint(); return X.toast(X.gpsError() || 'Your phone could not find you. Go outside and try again.'); }
  if (first) { S = { id: Date.now().toString(36), state: 'out', pts: [], pins: [], rel }; W.ref = null; W.from = 0; if (rel) blank(); turnAsked = 0; reached.clear(); }
  const l = S.pts[S.pts.length - 1], far = l ? X.metres(l, p.at) : 0, here = S.pins[S.pins.length - 1];
  if (!first && X.metres(here ? here.at : S.pts[0], p.at) < (W.on ? 3 : 8)) { paint(); return X.toast(here ? `You are still at pin ${S.pins.length}. Walk a little first.` : 'Your start is already saved here. Now just walk.'); }
  S.pts.push([p.at[0], p.at[1], p.t, W.on ? 4 : l && far > 60 ? 1 : 0]); measure();
  if (!first) S.pins.push({ id: Date.now().toString(36), at: p.at, acc: p.acc, s: D, t: p.t });
  await save(); draw(); paint(); fill(); const m = X.map(); if (m && !document.body.classList.contains('open')) m.easeTo({ center: p.at, zoom: Math.max(m.getZoom(), 15.5) });
  if (!(first && W.on)) X.toast(`${first ? inCity(p.at) ? 'Start saved. Now just walk.' : 'Start saved. Drop a pin at each turn.' : `Pin ${S.pins.length} saved.`}${W.on ? ' Add a photo if you can.' : p.acc > 25 ? ` It may be ${X.far(p.acc)} off.` : ''}`);
}
function aim() {
  const route = step === 'route', l = route ? X.ahead() : S && S.state === 'back' ? lead() : null, d = $('#tdir'), m = X.map(); if (d && l) d.style.transform = `rotate(${W.on && cam != null ? wrap(l.b - north()) : l.b - (m ? m.getBearing() : 0)}deg)`;
  if (!view) return; const ar = $('#arrow'), side = $('#aside');
  let goal = null; if ((route || step === 'back') && l && !l.done) goal = l.b; if (step === 'around') goal = S.want;
  if (goal == null || cam == null) { ar.hidden = true; side.hidden = true; if ((route || step === 'back') && l && !l.done) say(`Go ${X.compass(l.b)}`, 'No compass on this phone. Use the map below.'); return; }
  const r = wrap(goal - (step === 'around' ? cam : north())), wide = Math.abs(r) > 50; ar.hidden = wide || step === 'around'; side.hidden = !wide && step !== 'around' || (step === 'around' && Math.abs(r) < 35);
  ar.firstElementChild.style.transform = `rotateX(56deg) rotateZ(${r}deg)`; side.className = r > 0 ? 'r' : 'l';
  if (step === 'around') { const good = Math.abs(r) < 35; $('#ar').classList.toggle('good', good); say(good ? 'Good. Take the photo' : 'Turn around', good ? 'You will see this on the way back' : 'Point the camera where you came from'); }
  if (route && l) say(wide ? `Turn ${r > 0 ? 'right' : 'left'}` : 'Go straight', l.text);
  if (step === 'back' && l) say(wide ? `Turn ${r > 0 ? 'right' : 'left'}` : 'Go straight', l.lost ? `${X.far(l.off)} off your trail` : l.photo && l.far < 25 ? 'Does it look like your photo?' : W.on ? l.to < 6 ? `Look for ${l.next}` : `About ${Math.max(1, Math.round(l.to / W.stride))} steps to ${l.next}` : `${X.far(l.to)} to ${l.next}`);
}
const say = (a, b) => { const e = $('#arsay'), h = `<b>${X.esc(a)}</b><span>${X.esc(dark && step !== 'around' ? 'Too dark to see. Follow the arrow and map.' : b)}</span>`; if (say.h !== h) e.innerHTML = say.h = h; };

/* ---------- the camera view ---------- */
async function openCamera(kind) {
  if (view) return; view = 'on'; step = kind; ghost = false; dark = false; say.h = ''; document.body.classList.add('ar'); $('#ar').hidden = false; X.close(); bump();
  const m = X.map(); if (m) { m.resize(); m.jumpTo({ zoom: 17, center: X.me() ? X.me().at : m.getCenter() }); }
  scene(); aim();
  await X.startCompass(); X.gpsOn();
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (!view) return halt(); video.srcObject = stream; await video.play().catch(() => {}); $('#ar').classList.remove('nocam');
    const tr = stream.getVideoTracks()[0]; $('#light').hidden = !(tr.getCapabilities && tr.getCapabilities().torch); tr.onended = () => { if (view) $('#ar').classList.add('nocam'); };
  } catch (e) { $('#ar').classList.add('nocam'); $('#camwhy').textContent = e.name === 'NotAllowedError' ? 'The camera is off for this app. Close the app, open it again and tap Allow.' : 'The camera did not open. Close the app and open it again.'; }
  scene(); aim();
}
function halt() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (video) video.srcObject = null; }
function closeCamera() { if (!view) return; view = null; step = ''; halt(); $('#ar').hidden = true; $('#ar').className = ''; document.body.classList.remove('ar'); const m = X.map(); if (m) { m.resize(); m.jumpTo({ bearing: 0, zoom: Math.min(m.getZoom(), 16) }); X.turned(); } paint(); }
const bump = () => { idle = Date.now(); };
function scene() {
  choices(); if (step === 'pick') { say('Where to?', X.me() ? 'Choose a place' : X.gpsError() || 'Finding you…'); $('#shoot').hidden = $('#arthumb').hidden = $('#arrow').hidden = $('#aside').hidden = $('#ghost').hidden = true; return; }
  const b = $('#shoot'), t = $('#arthumb'), l = step === 'route' ? X.ahead() : step === 'back' ? lead() : null;
  b.hidden = step !== 'around'; b.querySelector('span').textContent = 'Take photo'; if (step === 'around' && cam == null) say('Turn around', 'Point the camera where you came from');
  if (l && l.done) { if (step === 'route') say('You are there', l.text); else say('You made it', 'This is your start'); t.hidden = true; $('#arrow').hidden = $('#aside').hidden = true; return; }
  if (step !== 'around' && !l) say('Finding you…', X.gpsError() || 'Go outside if you can');
  t.hidden = !(l && l.photo); if (l && l.photo) { t.classList.toggle('close', l.far < 25); if (t.dataset.id !== l.photo.photo) { t.dataset.id = l.photo.photo; const id = l.photo.photo; pic(id).then(u => { if (t.dataset.id === id && u) { t.querySelector('img').src = u; $('#ghost').src = u; } }); } t.querySelector('span').textContent = l.far < 25 ? 'Here' : X.far(l.far); }
  $('#ghost').hidden = !(ghost && l && l.photo);
}
async function shoot() {
  bump(); const pin = S.pins.find(p => p.id === S.shot); if (!pin) return closeCamera(); if (!video.videoWidth) return X.toast('The camera is not ready yet.');
  const k = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  const buf = await (await new Promise(r => c.toBlob(r, 'image/jpeg', .72))).arrayBuffer(), id = 'p' + Date.now().toString(36), old = pin.photo;
  try { await run('photos', 'readwrite', o => o.put(buf, id)); } catch { return X.toast('The photo could not be saved. Your phone may be out of space.'); }
  pin.photo = id; if (old) run('photos', 'readwrite', o => o.delete(old)).catch(() => {}); await save(); draw(); closeCamera(); X.toast(`Photo added to pin ${S.pins.indexOf(pin) + 1}`);
}

/* ---------- the panel ---------- */
export const noStreets = () => { X.toast('No street route from here. Follow the way you walked.'); DO.same(); };
export const tip = () => X.head('When to drop a pin', 'Works with no internet') + [['walk', 'On city streets', 'One pin, where you start.'], ['pin', 'Outside the map, or in a park', 'Drop one at each turn.'], ['steps', 'No GPS, like underground', 'Drop one at each turn. The app counts your steps, so keep the screen on. A camera arrow shows the way back.']].map(([i, a, b]) => `<div class="row"><i>${X.icon(i)}</i><span><b>${a}</b><small>${b}</small></span></div>`).join('') + `<button class="main btn primary wide tap" data-t="tipgo"><span class="t">${S ? 'Got it' : 'Save my start'}</span></button>`;
export function sheet() {
  if (!S) return X.head('Find your way back', 'Works with no internet') + '<p class="body">Tap "Drop a pin" where you start, and again at each corner.</p>'; setTimeout(paintPics);
  const noGps = Steps.seen && performance.now() > 25000 && !W.on && (!W.fix || Date.now() - W.fix.t > 60000) && S.state !== 'kept', last = S.pins[S.pins.length - 1], me = X.me(), nearby = last && me && X.metres(me.at, last.at) < 60, on = S.state === 'out';
  const rows = S.pins.map((p, i) => `<button class="row tap" data-t="pin" data-id="${p.id}"><i class="num">${i + 1}</i><span><b>Pin ${i + 1}</b><small>${X.far(p.s)} from your start${p.acc > 25 ? `, may be ${X.far(p.acc)} off` : ''}</small></span>${p.photo ? `<u class="tphoto" data-bg="${p.photo}"></u>` : ''}</button>`).reverse().join('');
  return X.head(on ? 'Your trail' : 'Your last trail', `${count()}, ${X.far(D)}`) + (S.rel ? '<p class="note">Made with no GPS. The shape is about right, but the app does not know where it is on the map.</p>' : '') + (noGps ? `<p class="note">No GPS right now. Standing at a pin you know? Tap it.</p><button class="row tap" data-t="here"><i>${X.icon('pin')}</i><span><b>I am at my start</b></span></button>${S.pins.map((p, i) => `<button class="row tap" data-t="here" data-id="${p.id}"><i class="num">${i + 1}</i><span><b>I am at pin ${i + 1}</b></span></button>`).join('')}` : '') + `<button class="main btn primary wide tap" data-t="back"><span class="t">Take me back</span></button>` + (on && nearby ? `<button class="second btn secondary wide tap" data-t="addphoto"><span class="t">${last.photo ? 'Change the photo of' : 'Add a photo to'} pin ${S.pins.length}</span></button>` : '') + (rows ? `<h3>Pins</h3>${rows}` : '') +
    (on ? `${last ? '<button class="second btn secondary wide tap" data-t="undo"><span class="t">Remove the last pin</span></button>' : ''}<button class="second btn secondary wide tap" data-do="fresh"><span class="t">Start fresh</span></button><button class="second btn secondary wide tap" data-t="stop"><span class="t">Finish this trail</span></button><button class="second btn secondary wide tap" data-t="tip"><span class="t">When to use a pin</span></button><p class="soft">You can lock your phone. Dotted parts were not recorded, so they follow the streets on your map.</p>` : `<button class="text btn secondary danger wide tap" data-t="delete"><span class="t">Delete this trail</span></button>`);
}
async function wipe() { W.on = false; W.todo = []; W.ref = null;  if (S) for (const { photo: p } of S.pins) if (p) { await run('photos', 'readwrite', o => o.delete(p)).catch(() => {}); delete urls[p]; } S = null; prog = near = null; cum = []; D = 0; await save(); draw(); blank(); }

// One tap takes the trail off the map. Its photos are kept until the Undo is gone.
let gone = null, goneT;
async function forget() {
  clearTimeout(goneT); gone = null; const g = await run('trail', 'readonly', o => o.get('gone')).catch(() => null); if (!g) return;
  for (const { photo: p } of g.pins || []) if (p) { await run('photos', 'readwrite', o => o.delete(p)).catch(() => {}); delete urls[p]; }
  await run('trail', 'readwrite', o => o.delete('gone')).catch(() => {});
}
async function clear() {
  if (!S || busy || clear.on) return; clear.on = true;
  try {
    await forget(); const old = S, on = W.on; await run('trail', 'readwrite', o => o.put(old, 'gone')).catch(() => {});
    S = null; W.on = false; W.todo = []; W.ref = null; prog = near = null; cum = []; D = 0; await save(); draw(); blank(); paint(); gone = { S: old, on }; X.toast('Trail deleted', 8000, 'unclear'); goneT = setTimeout(forget, 8500);
  } finally { clear.on = false; }
}
async function unclear() {
  if (!gone || S) return; clearTimeout(goneT); S = gone.S; W.on = gone.on; W.fresh = gone.on; gone = null; await run('trail', 'readwrite', o => o.delete('gone')).catch(() => {}); measure(); draw.key = ''; await save(); draw(); blank(); paint(); X.toast('Your trail is back');
}

// A trail from hours ago is over: keep it to look at, but stop following it
function stale() { const l = S && S.pts[S.pts.length - 1]; if (!active() || !l || Date.now() - Math.max(l[2], W.fix ? W.fix.t : 0) < 3 * 3600000) return; if (S.rel) { S.rel = false; blank.on = true; blank(); } S.state = 'kept'; W.on = false; near = null; save(); paint(); X.toast('Your earlier trail is finished. Drop a pin to start a new one.'); }
export const again = () => { if (W.on) W.fresh = true; };
export async function reset() { closeCamera(); await wipe(); W.fix = null; W.n = 0; reached.clear(); paint(); }
export const route = () => openCamera(S && S.state === 'back' && S.by !== 'streets' ? 'back' : 'route');
// The round camera button with no route: on the way back it shows the arrow at once, otherwise you choose
export const camera = () => openCamera(S && S.state === 'back' ? S.by === 'streets' ? 'route' : 'back' : 'pick');
let spots = [];
function choices() {
  const e = $('#arpick'); e.hidden = step !== 'pick'; if (e.hidden) { e.innerHTML = choices.was = ''; return; }
  spots = X.spots(); const chip = (t, i, name, far = '') => `<button class="gl2 tap" data-t="${t}" data-i="${i}">${X.icon(t === 'togo' ? spots[i].icon : t === 'tostart' ? 'pin' : 'find')}<span class="t">${X.esc(name)}${far ? ` <small>${far}</small>` : ''}</span></button>`;
  const html = (S && S.pts.length ? chip('tostart', 0, 'My start', X.me() ? X.far(away()) : '') : '') + spots.map((s, i) => chip('togo', i, s.short || s.name, s.far)).join('') + chip('tofind', 0, 'Another place'); if (html !== choices.was) e.innerHTML = choices.was = html;
}

const DO = {
  clear, unclear, drop, open() { X.open('trail'); }, camera() { openCamera('back'); }, addphoto() { S.shot = S.pins[S.pins.length - 1].id; S.want = ((heard() ?? cam ?? 0) + 180) % 360; openCamera('around'); },
  async back() {
    if (!S || !S.pts.length || busy) return; X.startCompass(); X.gpsOn(true); X.close(); const m = X.me(), e = S.pts[S.pts.length - 1]; if (W.on) return DO.same(); if (m && S.state === 'out' && m.acc <= 60 && X.metres(m.at, e) > 30) { S.pts.push([m.at[0], m.at[1], m.t, X.metres(m.at, e) > 60 ? 1 : 0]); measure(); save(); draw(); fill(); } let ok = inCity(S.pts[0]);
    if (ok && m) { busy = 'Finding the way…'; paint(); let r = null; try { r = await X.walk(m.at, start()); } catch {} busy = null; ok = !!r && !r.fail && r.gap < 60 && X.metres(m.at, r.coords[0]) < 80; }
    ok ? DO.streets() : DO.same();
  },
  streets() { $('#tbar').hidden = true; X.guide('Your start', start(), true); S.state = 'back'; S.by = 'streets'; save(); paint(); },
  same() { if (W.on && S.state === 'out' && X.metres(S.pts[S.pts.length - 1], W.at) > 1) { S.pts.push([W.at[0], W.at[1], Date.now(), 4]); measure(); } S.state = 'back'; S.by = 'same'; if (X.guiding()) X.unguide(); const m = X.me(); prog = D; near = null; reached.clear(); W.sure = false; const l = S.pins[S.pins.length - 1]; if (l && m && X.metres(m.at, l.at) < (W.on ? 5 : 25)) reached.add(l.id); X.gpsOn(false); save(); X.close(); gps(); paint(); if (X.map()) X.fit([...S.pts.map(p => [p[0], p[1]]), ...(m ? [m.at] : [])]); },
  here(e) { const p = S.pins.find(x => x.id === e.dataset.id), at = p ? p.at : start(); W.todo = []; if (!W.on) enter(at.slice()); W.at = at.slice(); W.far = 0; near = null; prog = p ? p.s : 0; if (p) S.pins.forEach(q => { if (q.s >= p.s) reached.add(q.id); else reached.delete(q.id); }); W.sure = !p; X.est(W.at, plusMinus()); X.toast(p ? `Good. Counting from pin ${S.pins.indexOf(p) + 1}.` : 'You made it. This is your start.'); if ($('#sheet').hidden === false) X.close(); }, 
  tipgo() { tipSeen = true; run('trail', 'readwrite', o => o.put(2, 'tip')).catch(() => {}); X.close(); if (!S) drop(); }, tip() { X.open('pins'); },
  undo() { const p = S.pins.pop(); if (!p) return; if (p.photo) run('photos', 'readwrite', o => o.delete(p.photo)).catch(() => {}); save(); draw(); paint(); X.toast(`Pin ${S.pins.length + 1} removed`); },
  stop() { S.state = 'kept'; save(); paint(); X.open('trail'); }, stopback() { finish(); paint(); if (S.state === 'kept') X.open('trail'); },
  pin(e) { const i = S.pins.findIndex(p => p.id === e.dataset.id), p = S.pins[i]; if (!p) return; if (W.on && S.state === 'back') return X.sure({ title: `Are you at pin ${i + 1}?`, sub: 'The app will count from here.', yes: `I am at pin ${i + 1}`, calm: true, back: () => X.close(), run: () => DO.here(e) }); if (p.photo) return DO.photo(e); const m = X.map(); if (m) m.easeTo({ center: p.at, zoom: Math.max(m.getZoom(), 16) }); X.toast(`Pin ${i + 1}, right to about ${X.far(p.acc || 10)}`); },
  delete() { X.sure({ title: 'Delete this trail?', sub: 'Its pins and photos will be gone too.', back: () => X.open('trail'), run: () => wipe().then(() => { paint(); X.close(); X.toast('Trail deleted'); }) }); },
  togo(e) { const s = spots[+e.dataset.i]; if (!s) return; step = 'route'; say.h = ''; X.goto(s); scene(); aim(); },
  async tostart() { step = 'route'; say.h = ''; scene(); await DO.back(); if (!view) return; step = S && S.by === 'streets' ? 'route' : 'back'; scene(); aim(); },
  tofind() { closeCamera(); X.search(); },
  shoot, exit: closeCamera, ghost() { ghost = !ghost; bump(); scene(); },
  light() { bump(); const tr = stream && stream.getVideoTracks()[0]; if (!tr) return; DO.lit = !DO.lit; tr.applyConstraints({ advanced: [{ torch: DO.lit }] }).then(() => $('#light').classList.toggle('on', DO.lit)).catch(() => { $('#light').hidden = true; }); },
  async photo(e) { const i = S.pins.findIndex(p => p.id === e.dataset.id), u = i < 0 ? null : await pic(S.pins[i].photo); if (!u) return; $('#big').innerHTML = `<img src="${u}" alt="Photo ${i + 1}"><button class="btn secondary round tap" data-t="hide" aria-label="Close">${X.icon('x')}</button><p>Pin ${i + 1}, ${X.far(S.pins[i].s)} from your start</p>`; $('#big').hidden = false; }, hide() { $('#big').hidden = true; }
};
export async function init(ctx) {
  X = ctx; const add = (t, id, html = '', c = '') => { let e = document.getElementById(id); if (!e) { e = document.createElement(t); e.id = id; document.body.append(e); } e.innerHTML = html; if (c) e.className = c; return e; };
  add('div', 'tdock', '<button id="tchip" class="btn secondary small tap" data-t="open" hidden></button><button id="tback" class="btn primary tap" data-t="back" hidden><span class="t">Take me back</span></button><button id="arcam" class="btn secondary tap" data-do="ar"></button><button id="tdrop" class="btn primary tap" data-t="drop"></button>'); add('div', 'tbar').hidden = true; add('div', 'big').hidden = true;
  add('div', 'ar', `<video playsinline muted autoplay></video><div id="nocam"><b>No camera</b><span id="camwhy"></span></div><img id="ghost" alt="" hidden><div id="arrow" hidden><svg viewBox="0 0 200 260"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="34"><path d="M40 90 100 32l60 58M40 160l60-58 60 58M40 230l60-58 60 58"/></g><g stroke="#000d33" stroke-width="21"><path d="M40 90 100 32l60 58M40 160l60-58 60 58M40 230l60-58 60 58"/></g></g></svg></div><div id="aside" hidden>${X.icon('arrow')}</div><div id="arsay" role="status"></div><button id="arx" class="round gl2 tap" data-t="exit" aria-label="Close camera">${X.icon('x')}</button><button id="light" class="round gl2 tap" data-t="light" hidden aria-label="Light">${X.icon('bolt')}</button><button id="arthumb" data-t="ghost" hidden aria-label="Lay your photo over the camera"><img alt=""><span></span></button><div id="arpick" hidden></div><button id="shoot" data-t="shoot"><i>${X.icon('camera')}</i><span></span></button>`).hidden = true;
  video = $('#ar video'); video.muted = true; video.setAttribute('playsinline', '');
  document.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) { e.stopPropagation(); DO[t.dataset.t](t); } });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { closeCamera(); W.hid = Date.now(); return; } if (!active() || Date.now() - W.hid < 20000) return;
    W.todo = []; W.n = 0; W.ref = null; if (W.on) { W.fresh = true; X.toast('Steps are not counted while the phone is locked. Looking for GPS again.'); } else W.fix = null; stale();
  });
  document.addEventListener('click', () => { if (active() && !Steps.seen) X.startCompass(); }, true); // iPhone allows the motion sensor only after a tap
  setInterval(() => { if (active() && !W.on && !busy && W.fix && Steps.seen && Date.now() - W.fix.t > (X.low() ? 45000 : 15000) && W.n >= 10) enter(W.fix.at); }, 1000);
  setInterval(() => { if (!view) return; if (Date.now() - idle > 180000) { closeCamera(); return X.toast('Camera off to save battery'); }
    if (video.videoWidth) { const c = scene.c ||= Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; dark = s / 256 < 28; aim(); } }, 1500);
  await forget(); try { S = await run('trail', 'readonly', o => o.get('now')) || null; } catch { S = null; } setTimeout(stale); tipSeen = await run('trail', 'readonly', o => o.get('tip')).catch(() => 0) === 2; Object.assign(W, await run('trail', 'readonly', o => o.get('walk')).catch(() => null) || {}); if (S) { measure(); if (S.state === 'back') prog = null; resume = S.state === 'back' && S.by === 'streets'; if (!S.pins) { S.pins = (S.photos || []).map(p => ({ id: p.id, at: p.at, s: p.s, t: p.t, acc: 10, photo: p.id })); delete S.photos; } if (S.state !== 'kept') X.gpsOn(); setTimeout(fill, 3000); } draw(); paint();
}
