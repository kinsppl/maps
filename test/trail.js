// The camera trail: remember the way out, with photos, and lead back along it. All on the phone.
let X, S = null, D = 0, cum = [], view = null, step = '', stream = null, video, cam = null, off = null, prog = null, near = null, urls = {}, marks = [], markMap = null, lock = null, idle = 0, dark = false, ghost = false, turnAsked = 0, lastText = '';
const $ = s => document.querySelector(s), RAD = Math.PI / 180, wrap = d => ((d + 540) % 360) - 180;

/* ---------- saved on the phone ---------- */
let dbp; const db = () => dbp ||= new Promise((ok, no) => { const r = indexedDB.open('offline-map-trail', 1); r.onupgradeneeded = () => { r.result.createObjectStore('trail'); r.result.createObjectStore('photos'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; });
const run = async (s, m, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction(s, m), q = f(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onabort = t.onerror = () => no(t.error); }); };
const save = () => run('trail', 'readwrite', o => S ? o.put(S, 'now') : o.delete('now')).catch(() => X.toast('The trail could not be saved. Your phone may be out of space.'));

/* ---------- the path ---------- */
function measure() { cum = [0]; for (let i = 1; i < S.pts.length; i++) cum.push(cum[i - 1] + X.metres(S.pts[i - 1], S.pts[i])); D = cum[cum.length - 1] || 0; }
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
  const me = X.me(); if (!S || !me) return;
  if (S.state === 'out' && me.acc <= 40) {
    const l = S.pts[S.pts.length - 1], d = l ? X.metres(l, me.at) : Infinity;
    if (l && d > 60 && d / Math.max(1, (me.t - l[2]) / 1000) > 45) return paint(); // a GPS jump, not a walk
    if (d >= Math.max(8, Math.min(20, me.acc * .7))) {
      const gap = l && me.t - l[2] > 120000 && d > 80; S.pts.push([me.at[0], me.at[1], me.t, gap ? 1 : 0]); measure(); save(); draw();
      const n = S.pts.length; // a turn is a good place for a photo
      if (n > 4 && !view) { const a = X.bearing(S.pts[n - 5], S.pts[n - 3]), b = X.bearing(S.pts[n - 3], S.pts[n - 1]), last = S.photos[S.photos.length - 1]; if (Math.abs(wrap(b - a)) > 50 && D - turnAsked > 60 && (!last || D - last.s > 30)) { turnAsked = D; X.toast('You turned. Save this corner with a photo?'); $('#trailbtn').classList.add('ask'); setTimeout(() => $('#trailbtn').classList.remove('ask'), 9000); } }
    }
  }
  if (S.state === 'back' && S.pts.length) {
    let q = prog == null ? onLine(me.at) : onLine(me.at, prog - 200, prog + 40); if (q.d > 45) { const g = onLine(me.at); if (g.d < q.d - 15) q = g; }
    prog = q.s; near = q;
  }
  paint();
}
// Where to walk next on the way back
function lead() {
  const me = X.me(); if (!me || !S || !S.pts.length) return null; if (!near) { near = onLine(me.at); prog = near.s; }
  const lost = near.d > Math.max(40, me.acc * 1.5), home = X.metres(me.at, S.pts[0]);
  if (home < Math.max(18, Math.min(35, me.acc)) && prog < 60) return { done: true, left: 0 };
  const to = lost ? at(prog) : at(prog - Math.max(22, Math.min(40, me.acc))), ahead = S.photos.filter(p => p.s <= prog + 12).sort((a, b) => b.s - a.s)[0];
  return { lost, off: near.d, left: prog, b: X.bearing(me.at, to), photo: ahead, far: ahead ? Math.max(0, prog - ahead.s) : 0 };
}

/* ---------- which way the camera points ---------- */
export function turn(e) {
  if (e.alpha == null || e.beta == null) return; const a = e.alpha * RAD, b = e.beta * RAD, g = e.gamma * RAD, { sin, cos } = Math;
  const back = Math.atan2(-(cos(a) * sin(g) + cos(g) * sin(a) * sin(b)), -(sin(a) * sin(g) - cos(a) * cos(g) * sin(b))) / RAD, top = Math.atan2(-cos(b) * sin(a), cos(a) * cos(b)) / RAD, h = e.webkitCompassHeading;
  if (h != null && h >= 0 && e.beta > -20 && e.beta < 62 && Math.abs(e.gamma) < 40) { const o = wrap(h - top); off = off == null ? o : off + wrap(o - off) * .15; }
  else if (h == null && e.absolute) off = 0;
  const up = Math.abs(e.beta) > 35 && Math.abs(e.beta) < 145, raw = off != null ? (up ? back : top) + off : h != null && h >= 0 ? h : null; if (raw == null) return;
  cam = cam == null ? (raw + 360) % 360 : (cam + wrap(raw - cam) * .35 + 360) % 360;
  if (view && Date.now() - (turn.t || 0) > 60) { turn.t = Date.now(); aim(); follow(); }
  return cam;
}
function follow() { const m = X.map(), me = X.me(); if (m && me && view && !m.isMoving()) m.jumpTo({ center: me.at, bearing: cam ?? 0 }); }

/* ---------- on the map ---------- */
export const sources = { trail: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } };
export const layers = light => [
  { id: 'trail-edge', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': light ? '#fff' : '#000', 'line-width': 10 } },
  { id: 'trail', type: 'line', source: 'trail', filter: ['!', ['has', 'gap']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#e8590c', 'line-width': 6 } },
  { id: 'trail-gap', type: 'line', source: 'trail', filter: ['has', 'gap'], paint: { 'line-color': '#e8590c', 'line-width': 5, 'line-dasharray': [1, 1.2] } }];
export function draw() {
  const m = X.map(); if (!m || !m.getSource('trail')) return; const fs = []; let c = [];
  const end = () => { if (c.length > 1) fs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: c }, properties: {} }); };
  if (S) { for (const p of S.pts) { if (p[3] && c.length) { const l = c[c.length - 1]; end(); fs.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [l, [p[0], p[1]]] }, properties: { gap: 1 } }); c = []; } c.push([p[0], p[1]]); } end(); }
  m.getSource('trail').setData({ type: 'FeatureCollection', features: fs });
  const key = S ? S.id + S.photos.map(p => p.id) + !!S.pts.length : ''; if (markMap === m && draw.key === key) return; marks.forEach(k => k.remove()); marks = []; markMap = m; draw.key = key; if (!S || !S.pts.length) return;
  const e = document.createElement('div'); e.className = 'tstart'; e.textContent = 'Start'; marks.push(new maplibregl.Marker({ element: e }).setLngLat(S.pts[0].slice(0, 2)).addTo(m));
  S.photos.forEach((p, i) => { const b = document.createElement('button'); b.className = 'tphoto'; b.dataset.t = 'photo'; b.dataset.id = p.id; b.setAttribute('aria-label', `Photo ${i + 1}`); pic(p.id).then(u => { if (u) b.style.backgroundImage = `url(${u})`; }); marks.push(new maplibregl.Marker({ element: b }).setLngLat(p.at).addTo(m)); });
}
const pic = async id => urls[id] ||= await run('photos', 'readonly', o => o.get(id)).then(b => b ? URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })) : null).catch(() => null);

/* ---------- words and buttons over the map ---------- */
function paint() {
  const b = $('#trailbtn'), bar = $('#tbar'); if (!b) return; const on = S && S.state === 'out';
  b.className = on ? 'on' : ''; b.hidden = !!(S && S.state === 'back'); b.innerHTML = X.icon('trail') + (on ? `Trail on, ${X.far(D)}` : 'Leave a trail');
  if (S && S.state === 'back') {
    const l = lead(), dir = l && !l.done ? `<div class="dir" id="tdir">${X.icon('arrow')}</div>` : `<div class="dir wait">${X.icon(l ? 'tick' : 'near')}</div>`;
    const html = `<div class="top">${dir}<div class="gt"><b>${l && l.done ? 'You made it' : 'Back to your start'}</b><span class="big">${!l ? 'Finding you…' : l.done ? 'This is your start' : l.lost ? `${X.far(l.off)} off your trail` : `${X.far(l.left)} left`}</span><span>${!l ? X.esc(X.gpsError() || 'Go outside if you can') : l.done ? 'Your trail is still saved' : l.lost ? 'Follow the arrow to your orange line' : 'Follow your orange line'}</span></div><button class="round" data-t="stopback" aria-label="Stop">${X.icon('x')}</button></div>${l && l.done ? '' : `<button class="main" data-t="camera">${X.icon('camera')}Open camera</button>`}`;
    if (html !== lastText) { bar.innerHTML = html; lastText = html; } bar.hidden = false;
  } else { bar.hidden = true; lastText = ''; }
  aim(); if (view) scene(); if (X.tab() === 'trail') X.refresh();
}
function aim() {
  const l = S && S.state === 'back' ? lead() : null, d = $('#tdir'), m = X.map(); if (d && l) d.style.transform = `rotate(${l.b - (m ? m.getBearing() : 0)}deg)`;
  if (!view) return; const ar = $('#arrow'), side = $('#aside');
  let goal = null; if (step === 'back' && l && !l.done) goal = l.b; if (step === 'around') goal = S.want;
  if (goal == null || cam == null) { ar.hidden = true; side.hidden = true; if (step === 'back' && l && !l.done) say(`Go ${X.compass(l.b)}`, 'No compass on this phone. Use the map below.'); return; }
  const r = wrap(goal - cam), wide = Math.abs(r) > 50; ar.hidden = wide || step === 'around'; side.hidden = !wide && step !== 'around' || (step === 'around' && Math.abs(r) < 35);
  ar.firstElementChild.style.transform = `rotateX(56deg) rotateZ(${r}deg)`; side.className = r > 0 ? 'r' : 'l';
  if (step === 'around') { const good = Math.abs(r) < 35; $('#ar').classList.toggle('good', good); say(good ? 'Good. Take the photo' : 'Turn around', good ? 'You will see this on the way back' : 'Point the camera where you came from'); }
  if (step === 'back' && l) say(wide ? `Turn ${r > 0 ? 'right' : 'left'}` : 'Go straight', l.lost ? `${X.far(l.off)} off your trail` : l.photo ? (l.far < 25 ? 'Does it look like your photo?' : `Next photo in ${X.far(l.far)}`) : `${X.far(l.left)} left`);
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
  const b = $('#shoot'), t = $('#arthumb'), l = step === 'back' ? lead() : null;
  b.hidden = step === 'back'; b.querySelector('span').textContent = step === 'around' ? 'Take photo' : 'Save this corner';
  if (step === 'walk') say(`Trail on, ${X.far(D)}`, X.me() ? `${S.photos.length} photo${S.photos.length === 1 ? '' : 's'} saved` : X.gpsError() || 'Finding where you are…');
  if (l && l.done) { say('You made it', 'This is your start'); t.hidden = true; $('#arrow').hidden = $('#aside').hidden = true; return; }
  if (step === 'back' && !l) say('Finding you…', X.gpsError() || 'Go outside if you can');
  t.hidden = !(l && l.photo); if (l && l.photo) { t.classList.toggle('close', l.far < 25); if (t.dataset.id !== l.photo.id) { t.dataset.id = l.photo.id; const id = l.photo.id; pic(id).then(u => { if (t.dataset.id === id && u) { t.querySelector('img').src = u; $('#ghost').src = u; } }); } t.querySelector('span').textContent = l.far < 25 ? 'Here' : X.far(l.far); }
  $('#ghost').hidden = !(ghost && l && l.photo);
}
async function shoot() {
  bump();
  if (step === 'walk') { const h = heard(); S.want = ((h ?? cam ?? 0) + 180) % 360; step = 'around'; scene(); say('Turn around', 'Point the camera where you came from'); return aim(); }
  const me = X.me(); if (!me) return X.toast(X.gpsError() || 'Wait a moment. Your phone is still finding where you are.');
  if (!video.videoWidth) return X.toast('The camera is not ready yet.');
  const k = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .72)), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (!S.pts.length || X.metres(S.pts[S.pts.length - 1], me.at) > 5) { S.pts.push([me.at[0], me.at[1], me.t, 0]); measure(); }
  try { const buf = await blob.arrayBuffer(); await run('photos', 'readwrite', o => o.put(buf, id)); } catch { return X.toast('The photo could not be saved. Your phone may be out of space.'); }
  S.photos.push({ id, at: me.at.slice(), s: D, h: cam, t: Date.now() }); await save(); draw(); navigator.vibrate && navigator.vibrate(40);
  closeCamera(); X.toast(`Corner ${S.photos.length} saved. Keep walking.`);
}

/* ---------- the panel ---------- */
export function sheet() {
  const strip = S && S.photos.length ? `<div class="strip">${S.photos.map((p, i) => `<button data-t="photo" data-id="${p.id}" class="tphoto big" data-bg="${p.id}" aria-label="Photo ${i + 1}"></button>`).join('')}</div>` : ''; setTimeout(() => document.querySelectorAll('[data-bg]').forEach(e => pic(e.dataset.bg).then(u => { if (u) e.style.backgroundImage = `url(${u})`; })));
  if (!S) return X.head('Leave a trail', 'Find your way back with no internet') + `<ol class="how"><li><i>1</i><span>Walk. The app draws a line behind you.</span></li><li><i>2</i><span>At each corner, turn around and take a photo.</span></li><li><i>3</i><span>Tap "Take me back" to follow it home.</span></li></ol><button class="main" data-t="start">Start here</button><p class="soft">Keep the app open while you walk. If you lock your phone, it misses that part.</p>`;
  if (S.state === 'out') return X.head('Trail on', `${X.far(D)}, ${S.photos.length} photo${S.photos.length === 1 ? '' : 's'}`) + strip + `<button class="main" data-t="camera">${X.icon('camera')}Save a corner</button><button class="second wide" data-t="back">Take me back</button><button class="text" data-t="stop">Stop the trail</button><p class="soft">Keep the app open while you walk.</p>`;
  return X.head('Your last trail', `${X.far(D)}, ${S.photos.length} photo${S.photos.length === 1 ? '' : 's'}`) + strip + `<button class="main" data-t="back">Take me back</button><button class="second wide" data-t="start">Start a new trail</button><button class="text" data-t="delete">Delete this trail</button>`;
}
async function wipe() { if (S) for (const p of S.photos) { await run('photos', 'readwrite', o => o.delete(p.id)).catch(() => {}); if (urls[p.id]) URL.revokeObjectURL(urls[p.id]); delete urls[p.id]; } S = null; prog = near = null; cum = []; D = 0; await save(); draw(); }
async function awake() { try { if (S && S.state !== 'kept' && document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } else if (lock && (!S || S.state === 'kept')) lock.release(); } catch {} }

const DO = {
  async start() { if (S && !confirm('Start a new trail? Your last trail and its photos will be deleted.')) return; X.startCompass(); X.gpsOn(true); await wipe(); S = { id: Date.now().toString(36), state: 'out', pts: [], photos: [] }; turnAsked = 0; const me = X.me(); if (me && me.acc <= 40 && Date.now() - me.t < 15000) S.pts.push([me.at[0], me.at[1], me.t, 0]); measure(); save(); awake(); X.close(); draw(); paint(); X.toast('Trail started. Walk, and save each corner.'); },
  open() { X.open('trail'); }, camera() { openCamera(S.state === 'back' ? 'back' : 'walk'); },
  back() { if (!S.pts.length) return X.toast('Your trail has no points yet. Walk a little first.'); X.startCompass(); S.state = 'back'; prog = D; near = null; X.gpsOn(true); save(); awake(); X.close(); gps(); paint(); const m = X.map(); if (m) X.fit(S.pts.map(p => [p[0], p[1]])); },
  stop() { S.state = S.pts.length ? 'kept' : 'none'; if (S.state === 'none') return wipe().then(() => { awake(); X.close(); paint(); }); save(); awake(); paint(); X.open('trail'); }, stopback() { S.state = 'kept'; near = null; save(); awake(); paint(); X.open('trail'); },
  delete() { if (confirm('Delete this trail and its photos?')) wipe().then(() => { paint(); X.open('trail'); }); },
  shoot, exit: closeCamera, ghost() { ghost = !ghost; bump(); scene(); },
  light() { bump(); const tr = stream && stream.getVideoTracks()[0]; if (!tr) return; DO.lit = !DO.lit; tr.applyConstraints({ advanced: [{ torch: DO.lit }] }).then(() => $('#light').classList.toggle('on', DO.lit)).catch(() => { $('#light').hidden = true; }); },
  async photo(e) { const u = await pic(e.dataset.id), i = S.photos.findIndex(p => p.id === e.dataset.id); if (!u) return; $('#big').innerHTML = `<img src="${u}" alt="Photo ${i + 1}"><button class="round" data-t="hide" aria-label="Close">${X.icon('x')}</button><p>Corner ${i + 1}, ${X.far(S.photos[i].s)} from your start</p>`; $('#big').hidden = false; }, hide() { $('#big').hidden = true; }
};
export async function init(ctx) {
  X = ctx; const add = (t, id, html = '', c = '') => { let e = document.getElementById(id); if (!e) { e = document.createElement(t); e.id = id; document.body.append(e); } e.innerHTML = html; if (c) e.className = c; return e; };
  const b = add('button', 'trailbtn'); b.dataset.t = 'open'; add('div', 'tbar').hidden = true; add('div', 'big').hidden = true;
  add('div', 'ar', `<video playsinline muted autoplay></video><div id="nocam"><b>No camera</b><span id="camwhy"></span></div><img id="ghost" alt="" hidden><div id="arrow" hidden><svg viewBox="0 0 200 260"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="34"><path d="M40 90 100 32l60 58M40 160l60-58 60 58M40 230l60-58 60 58"/></g><g stroke="#e8590c" stroke-width="21"><path d="M40 90 100 32l60 58M40 160l60-58 60 58M40 230l60-58 60 58"/></g></g></svg></div><div id="aside" hidden>${X.icon('arrow')}</div><div id="arsay" role="status"></div><button id="arx" class="round" data-t="exit" aria-label="Close camera">${X.icon('x')}</button><button id="light" class="round" data-t="light" hidden aria-label="Light">${X.icon('bolt')}</button><button id="arthumb" data-t="ghost" hidden aria-label="Lay your photo over the camera"><img alt=""><span></span></button><button id="shoot" data-t="shoot"><i>${X.icon('camera')}</i><span></span></button>`).hidden = true;
  video = $('#ar video'); video.muted = true; video.setAttribute('playsinline', '');
  document.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t) { e.stopPropagation(); DO[t.dataset.t](t); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) closeCamera(); else awake(); });
  setInterval(() => { if (!view) return; if (Date.now() - idle > 180000) { closeCamera(); return X.toast('Camera off to save battery'); }
    if (video.videoWidth) { const c = scene.c ||= Object.assign(document.createElement('canvas'), { width: 16, height: 16 }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(video, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; dark = s / 256 < 28; aim(); } }, 1500);
  try { S = await run('trail', 'readonly', o => o.get('now')) || null; } catch { S = null; } if (S) { measure(); if (S.state === 'back') prog = null; if (S.state !== 'kept') { X.gpsOn(); awake(); } } draw(); paint();
}
