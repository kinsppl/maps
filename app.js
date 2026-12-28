import * as S from './store.js';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const CITY = {
  toronto: { name: 'Toronto', centre: [-79.383, 43.653], bounds: [-79.80, 43.40, -78.90, 44.10], miles: false, mb: 91 },
  dallas: { name: 'Dallas', centre: [-96.797, 32.777], bounds: [-97.55, 32.50, -96.38, 33.25], miles: true, mb: 153 }
};
const P = {
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  pin: '<path d="M12 21s7-6.5 7-11.5A7 7 0 0 0 5 9.500C5 14.500 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3.500 2.700-5.500 6-5.500s6 2 6 5.500"/><path d="M15.500 5.500a3 3 0 0 1 0 5M18 14.200c1.900.8 3 2.500 3 4.800"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  cross: '<path d="M12 5v14M5 12h14"/>',
  help: '<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M12 8.500v7M8.500 12h7"/>',
  pill: '<rect x="3" y="8.500" width="18" height="7" rx="3.500" transform="rotate(-45 12 12)"/><path d="m9.500 9.500 5 5"/>',
  food: '<path d="M3 5h2l2.500 10h10L20 8H6"/><circle cx="9" cy="19" r="1.300"/><circle cx="16" cy="19" r="1.300"/>',
  water: '<path d="M12 4s6 6.500 6 10.500a6 6 0 0 1-12 0C6 10.500 12 4 12 4Z"/>',
  phone: '<path d="M6 4h3l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2Z"/>',
  save: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/>',
  near: '<path d="M20 4 4 11l7 2 2 7z"/>',
  edit: '<path d="m5 19 1-4L16 5l3 3L9 18zM14 7l3 3"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', arrow: '<path d="M12 20V5m0 0-6 6m6-6 6 6"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const TYPE = {
  home: { label: 'Home', icon: 'home', color: '#101828' },
  near: { label: 'Meeting place near home', icon: 'people', color: '#6938ef' },
  far: { label: 'Meeting place outside the area', icon: 'people', color: '#6938ef' },
  supply: { label: 'Supplies', icon: 'box', color: '#93370d' },
  other: { label: 'Other', icon: 'pin', color: '#475467' }
};
const HELP = {
  hospital: { label: 'Hospitals', one: 'Hospital', icon: 'cross', color: '#c4162a' },
  pharmacy: { label: 'Pharmacies', one: 'Pharmacy', icon: 'pill', color: '#117a3d' },
  food: { label: 'Food', one: 'Food store', icon: 'food', color: '#b54708' },
  water: { label: 'Water', one: 'Drinking water', icon: 'water', color: '#0b6bcb' }
};
const TABS = [['go', 'home', 'Get Home'], ['places', 'pin', 'My places'], ['help', 'help', 'Help'], ['contacts', 'phone', 'Contacts'], ['offline', 'save', 'Offline']];

let mine = { places: [], contacts: [], city: 'toronto', gps: false, browser: false };
let city = 'toronto', tab = null, view = null, kind = 'hospital', help = [], me = null, gpsError = null, target = null, placing = null, appOk = { ok: false, why: 'saving' }, kept = false, watch = null, follow = false, map = null, pins = [], updates = {};
const saveMine = () => S.put('mine', 'data', mine).catch(() => toast('This could not be saved. Your phone may be out of space.'));

/* ---------- distance and direction ---------- */
const rad = d => d * Math.PI / 180;
const metres = (a, b) => { const x = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)); };
const bearing = (a, b) => { const d = rad(b[0] - a[0]), y = Math.sin(d) * Math.cos(rad(b[1])), x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(d); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const compass = d => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(d / 45) % 8];
const far = m => { if (CITY[city].miles) { const f = m * 3.28084; return f < 1000 ? `${Math.round(f / 10) * 10} ft` : `${(m / 1609.34).toFixed(m < 16093 ? 1 : 0)} mi`; } return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`; };
const mb = b => `${Math.round(b / 1e6)} MB`;
const day = v => new Date(`${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T12:00:00`).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
const inside = (c, p) => { const b = CITY[c].bounds; return p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]; };
let toastT; const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 4500); };

/* ---------- map ---------- */
const protocol = new pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', protocol.tile);
const FONT = ['Helvetica Neue', 'Arial', 'sans-serif'], BOLD = ['Helvetica Neue Bold', 'Arial', 'sans-serif'];
const empty = { type: 'FeatureCollection', features: [] };
function style(m) {
  const saved = new S.SavedMap(m); protocol.add(new pmtiles.PMTiles(saved));
  const layers = basemaps.layers('base', basemaps.namedFlavor('light'), { lang: 'en' }).filter(l => !/poi|shield/.test(l.id)).map(l => {
    if (l.type !== 'symbol') return l;
    l = structuredClone(l); for (const k of Object.keys(l.layout)) if (k.startsWith('icon')) delete l.layout[k];
    l.layout['text-font'] = /locality|region|country/.test(l.id) ? BOLD : FONT; return l;
  });
  return { version: 8, sources: {
    base: { type: 'vector', url: 'pmtiles://' + saved.getKey(), attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, Protomaps' },
    help: { type: 'geojson', data: empty }, line: { type: 'geojson', data: empty }, me: { type: 'geojson', data: empty } },
    layers: [...layers,
      { id: 'acc', type: 'fill', source: 'me', paint: { 'fill-color': '#1570ef', 'fill-opacity': .15 } },
      { id: 'line', type: 'line', source: 'line', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#101828', 'line-width': 4, 'line-dasharray': [.2, 2] } },
      { id: 'help', type: 'circle', source: 'help', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 13, 8, 16, 11], 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
      { id: 'help-name', type: 'symbol', source: 'help', minzoom: 14, layout: { 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 9 }, paint: { 'text-color': ['get', 'color'], 'text-halo-color': '#fff', 'text-halo-width': 1.5 } }]
  };
}
async function showCity(c, keepView) {
  city = c; mine.city = c; saveMine(); help = [];
  document.querySelectorAll('[data-city]').forEach(b => b.setAttribute('aria-pressed', b.dataset.city === c));
  if (map && !keepView) { map.remove(); map = null; pins = []; meDot = null; }
  const m = S.packs[c].active;
  if (!m) { $('#map').classList.add('none'); target = null; drawGuide(); pill(); if (!placing) open('offline'); return; }
  $('#map').classList.remove('none');
  try { help = await S.helpPlaces(m); } catch { S.packs[c].state = 'broken'; }
  if (city !== c) return;
  const b = CITY[c].bounds;
  map = new maplibregl.Map({ container: 'map', style: style(m), center: CITY[c].centre, zoom: 12, minZoom: 8, maxZoom: 19, maxBounds: [[b[0] - .3, b[1] - .3], [b[2] + .3, b[3] + .3]], dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false });
  window.__map = map;
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
  map.addControl(new maplibregl.ScaleControl({ unit: CITY[c].miles ? 'imperial' : 'metric' }), 'top-left');
  map.on('dragstart', () => { follow = false; });
  map.on('error', e => { if (/missing map piece/.test(e.error && e.error.message)) { S.loadPack(c).then(pill); } });
  map.on('click', e => {
    if (placing) return;
    const p = [e.point.x, e.point.y], f = map.queryRenderedFeatures([[p[0] - 12, p[1] - 12], [p[0] + 12, p[1] + 12]], { layers: ['help'] })[0];
    if (f) open('spot', help[f.properties.i]);
  });
  map.on('load', () => { drawHelp(); drawMe(); drawGuide(); });
  drawPins(); pill();
}
function drawPins() {
  pins.forEach(p => p.remove()); pins = [];
  if (!map) return;
  for (const p of mine.places) {
    const e = document.createElement('button'); e.className = 'mark'; e.style.background = TYPE[p.type].color; if (p.type === 'home') e.style.zIndex = 2; e.innerHTML = icon(TYPE[p.type].icon); e.setAttribute('aria-label', p.name);
    e.onclick = ev => { ev.stopPropagation(); if (!placing) open('place', p); };
    pins.push(new maplibregl.Marker({ element: e }).setLngLat([p.lon, p.lat]).addTo(map));
  }
}
function drawHelp() {
  if (!map || !map.getSource('help')) return;
  const on = tab === 'help' || tab === 'spot';
  map.getSource('help').setData({ type: 'FeatureCollection', features: on ? help.flatMap((h, i) => h[0] === kind ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [h[2], h[3]] }, properties: { i, name: h[1], color: HELP[kind].color } }] : []) : [] });
}
let meDot = null;
function drawMe() {
  if (!map || !me || !map.getSource('me')) return;
  const r = me.acc / 111320, k = Math.cos(rad(me.at[1])), ring = [];
  for (let i = 0; i <= 48; i++) ring.push([me.at[0] + r / k * Math.cos(i / 24 * Math.PI), me.at[1] + r * Math.sin(i / 24 * Math.PI)]);
  map.getSource('me').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} });
  if (!meDot) { const e = document.createElement('div'); e.className = 'me'; meDot = new maplibregl.Marker({ element: e }).setLngLat(me.at).addTo(map); } else meDot.setLngLat(me.at);
}

/* ---------- where I am ---------- */
function startGps() {
  if (!navigator.geolocation) { gpsError = 'This phone does not share its location.'; return refresh(); }
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  gpsError = null;
  watch = navigator.geolocation.watchPosition(p => {
    const first = !me; me = { at: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, t: p.timestamp }; gpsError = null;
    if (!mine.gps) { mine.gps = true; saveMine(); }
    drawMe(); if (follow) goMe(first); drawGuide(); if (['go', 'help'].includes(tab)) refresh();
  }, e => {
    gpsError = e.code === 1 ? 'Location is off for this app. Turn it on in Settings, Privacy & Security, Location Services, Safari Websites.' : 'No GPS signal yet. Move near a window or go outside.';
    if (e.code === 1) { mine.gps = false; saveMine(); }
    if (follow || tab === 'go') { toast(gpsError); refresh(); } drawGuide();
  }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 });
}
async function goMe(announce) {
  if (!me) return;
  if (!inside(city, me.at)) {
    const other = Object.keys(CITY).find(c => inside(c, me.at));
    follow = false;
    if (!other) return toast('You are outside both saved maps.');
    if (!S.packs[other].active) return toast(`You are in ${CITY[other].name}. Download that map first.`);
    await showCity(other);
  }
  map && map.easeTo({ center: me.at, zoom: Math.max(map.getZoom(), 15), padding: pad() });
  if (announce) toast(`Accurate to about ${far(me.acc)}`);
}
const pad = () => { const s = $('#sheet'); if (s.hidden) return { top: 0, bottom: 0, left: 0, right: 0 }; const land = innerWidth > innerHeight && innerHeight < 560; return { top: 0, right: 0, left: land ? s.offsetWidth : 0, bottom: land ? 0 : s.offsetHeight }; };

/* ---------- direction to a place (never a route) ---------- */
function drawGuide() {
  const g = $('#guide'), src = map && map.getSource('line');
  if (!target) { g.hidden = true; src && src.setData(empty); return; }
  g.hidden = false;
  const head = `<div class="gt"><b>${esc(target.name)}</b>`, x = `<button class="round" data-do="stop" aria-label="Stop">${icon('x')}</button>`;
  if (!me) { g.innerHTML = `<div class="dir wait">${icon('near')}</div>${head}<span>${esc(gpsError || 'Finding where you are…')}</span></div>${x}`; src && src.setData(empty); return; }
  const d = metres(me.at, target.at), b = bearing(me.at, target.at), old = Date.now() - me.t > 90000;
  g.innerHTML = `<div class="dir" style="transform:rotate(${b}deg)">${icon('arrow')}</div>${head}<span class="big">${far(d)} ${compass(b)}</span><span>Straight line, not a route. Top of the map is north.${old ? ` Your location is ${Math.round((Date.now() - me.t) / 60000)} min old.` : ''}</span></div>${x}`;
  src && src.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [me.at, target.at] }, properties: {} });
}
function guide(name, at) {
  target = { name, at }; close(); if (watch === null) startGps(); drawGuide();
  if (map && me) { const b = new maplibregl.LngLatBounds(me.at, me.at).extend(at); map.fitBounds(b, { padding: { top: 230, bottom: 110, left: 60, right: 60 }, maxZoom: 16 }); }
  else if (map) map.easeTo({ center: at, zoom: 14 });
}

/* ---------- sheets ---------- */
const sheetHead = (t, sub) => `<div class="head"><div><h2>${esc(t)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button class="round" data-do="close" aria-label="Close">${icon('x')}</button></div>`;
const row = (o) => `<button class="row" ${o.attr}><i style="background:${o.color}">${icon(o.icon)}</i><span><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.end ? `<em>${esc(o.end)}</em>` : ''}</button>`;
const order = Object.keys(TYPE);
const placeRow = (p, act) => row({ attr: `data-do="${act}" data-id="${esc(p.id)}"`, color: TYPE[p.type].color, icon: TYPE[p.type].icon, title: p.name, sub: TYPE[p.type].label === p.name ? p.note : [TYPE[p.type].label, p.note].filter(Boolean).join(' · '), end: me ? far(metres(me.at, [p.lon, p.lat])) : '' });
const sorted = () => [...mine.places].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || (me ? metres(me.at, [a.lon, a.lat]) - metres(me.at, [b.lon, b.lat]) : 0));

const VIEWS = {
  go() {
    const homes = sorted().filter(p => p.type === 'home'), meet = sorted().filter(p => p.type === 'near' || p.type === 'far');
    return sheetHead('Get Home', 'Shows the direction and distance. It is not a route.') + (gpsError ? `<p class="note">${esc(gpsError)}</p>` : '') +
      (homes.length ? homes.map(p => placeRow(p, 'guide')).join('') : `<button class="main" data-do="add" data-type="home">Add your home</button>`) +
      (meet.length ? `<h3>Or meet your family</h3>` + meet.map(p => placeRow(p, 'guide')).join('') : '');
  },
  places() {
    const has = t => mine.places.some(p => p.type === t);
    const ask = [['home', 'Add your home'], ['near', 'Add a meeting place near home'], ['far', 'Add a meeting place outside the area']].filter(([t]) => !has(t));
    return sheetHead('My places', 'Saved only on this phone') + sorted().map(p => placeRow(p, 'place')).join('') +
      ask.map(([t, l]) => `<button class="row add" data-do="add" data-type="${t}"><i>${icon('cross')}</i><span><b>${l}</b></span></button>`).join('') +
      `<button class="main" data-do="add" data-type="${has('home') ? 'other' : 'home'}">Add a place</button>
      <h3>Backup</h3><p class="soft">Keep a copy of your places and contacts.</p><div class="two"><button class="second" data-do="export">Save a copy</button><button class="second" data-do="import">Load a copy</button></div>`;
  },
  place() { const p = view; return sheetHead(p.name, TYPE[p.type].label) + (p.note ? `<p class="body">${esc(p.note)}</p>` : '') + `<button class="main" data-do="guide" data-id="${esc(p.id)}">Show direction</button><div class="two"><button class="second" data-do="edit" data-id="${esc(p.id)}">Edit</button><button class="second" data-do="move" data-id="${esc(p.id)}">Move the pin</button></div><button class="text" data-do="remove" data-id="${esc(p.id)}">Delete this place</button>`; },
  form() {
    const p = view; return sheetHead(p.id ? 'Edit place' : 'Save this place') + `<form data-form="place"><label>What is it?<select name="type">${order.map(t => `<option value="${t}" ${p.type === t ? 'selected' : ''}>${TYPE[t].label}</option>`).join('')}</select></label>
      <label>Name<input name="name" maxlength="60" value="${esc(p.name)}" placeholder="${esc(TYPE[p.type].label)}" autocomplete="off"></label>
      <label>Note<textarea name="note" maxlength="500" rows="2" placeholder="Buzzer code, floor, what is stored">${esc(p.note)}</textarea></label><button class="main">Save</button></form>`;
  },
  help() {
    if (!S.packs[city].active) return sheetHead('Help nearby') + `<p class="body">Download the ${CITY[city].name} map first.</p><button class="main" data-tab="offline">Go to downloads</button>`;
    const from = me && inside(city, me.at) ? me.at : map ? map.getCenter().toArray() : CITY[city].centre;
    const list = help.map((h, i) => [h, i]).filter(([h]) => h[0] === kind).map(([h, i]) => [h, i, metres(from, [h[2], h[3]])]).sort((a, b) => a[2] - b[2]).slice(0, 25);
    return sheetHead('Help nearby', from === (me && me.at) ? 'Nearest to you' : 'Nearest to the middle of the map') +
      `<div class="chips">${Object.entries(HELP).map(([k, h]) => `<button data-kind="${k}" aria-pressed="${k === kind}">${h.label}</button>`).join('')}</div>
      <p class="note">Stored on ${day(S.packs[city].active.version)}, not live. A place may be closed, and not every place is listed.</p>` +
      list.map(([h, i, d]) => row({ attr: `data-spot="${i}"`, color: HELP[kind].color, icon: HELP[kind].icon, title: h[1] || HELP[kind].one, end: far(d) })).join('');
  },
  spot() { const h = view; return sheetHead(h[1] || HELP[h[0]].one, HELP[h[0]].one + (me ? ` · ${far(metres(me.at, [h[2], h[3]]))} away` : '')) + `<p class="note">Stored on ${day(S.packs[city].active.version)}, not live. It may be closed.</p><button class="main" data-do="spotguide">Show direction</button><button class="second wide" data-do="spotsave">Save to My places</button>`; },
  contacts() {
    const c = [...mine.contacts].sort((a, b) => (b.away ? 1 : 0) - (a.away ? 1 : 0) || a.name.localeCompare(b.name));
    return sheetHead('Contacts', 'Calls and texts need a phone signal') +
      c.map(p => `<div class="card"><div class="who"><span><b>${esc(p.name)}</b><small>${esc([p.away ? 'Out of town' : '', p.note].filter(Boolean).join(' · '))}</small><span class="num">${esc(p.phone)}</span></span><button class="round" data-do="editc" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">${icon('edit')}</button></div><div class="two"><a class="second" href="tel:${tel(p.phone)}">Call</a><a class="second" href="sms:${tel(p.phone)}">Text</a></div></div>`).join('') +
      (c.some(p => p.away) ? '' : `<button class="row add" data-do="addc" data-away="1"><i>${icon('cross')}</i><span><b>Add someone out of town</b><small>One person your whole family can reach</small></span></button>`) +
      `<button class="main" data-do="addc">Add a contact</button>`;
  },
  contactForm() {
    const p = view; return sheetHead(p.id ? 'Edit contact' : 'Add a contact') + `<form data-form="contact"><label>Name<input name="name" required maxlength="60" value="${esc(p.name)}" autocomplete="off"></label><label>Phone<input name="phone" required type="tel" maxlength="30" value="${esc(p.phone)}" autocomplete="off"></label><label>Note<input name="note" maxlength="200" value="${esc(p.note)}" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="away" ${p.away ? 'checked' : ''}><span>Lives out of town</span></label><button class="main">Save</button></form>${p.id ? `<button class="text" data-do="removec" data-id="${esc(p.id)}">Delete this contact</button>` : ''}`;
  },
  offline() {
    const all = appOk.ok && Object.values(S.packs).every(p => p.state === 'ready');
    const packs = Object.keys(CITY).map(c => {
      const s = S.packs[c], m = s.active || s.pending, total = (s.pending || s.active || {}).total || CITY[c].mb * 1e6, pct = Math.min(100, Math.round(s.done / total * 100));
      const why = { network: 'No internet. Your progress is saved.', full: `Not enough space. Free up about ${mb(Math.max(total - s.done, 0) * 1.1)} on your phone.`, damaged: 'Some files arrived damaged. Try again to replace them.', storage: 'Your phone refused to save the map. Try again.' }[s.error] || '';
      const line = { none: `${mb(total)} on your phone`, paused: `Stopped at ${pct}%`, loading: `Downloading ${pct}%`, checking: 'Checking every file…', ready: `Offline Ready · ${mb(m ? m.total : 0)} · map from ${m ? day(m.version) : ''}`, broken: 'Some files are missing' }[s.state];
      const btn = { none: `Download ${CITY[c].name}`, paused: 'Continue', broken: 'Repair', loading: '', checking: '', ready: updates[c] ? 'Update map' : '' }[s.state];
      return `<div class="card" data-pack="${c}"><div class="who"><span><b>${CITY[c].name}</b><small class="${s.state === 'ready' ? 'ok' : ['broken', 'paused'].includes(s.state) ? 'bad' : ''}">${line}</small></span>${s.state === 'ready' ? `<i class="okay">${icon('tick')}</i>` : ''}</div>${['loading', 'paused'].includes(s.state) ? `<div class="bar"><div style="width:${pct}%"></div></div>` : ''}${why ? `<p class="soft bad">${why}</p>` : ''}${btn ? `<button class="main" data-do="download" data-c="${c}">${btn}</button>` : ''}${s.state === 'ready' ? `<button class="text left" data-do="recheck" data-c="${c}">Check the files again</button>` : ''}</div>`;
    }).join('');
    return sheetHead(all ? 'Offline Ready' : 'Get ready for offline', all ? 'Everything is saved and checked' : 'Use Wi-Fi and keep the app open') +
      `<div class="card"><div class="who"><span><b>The app</b><small class="${appOk.ok ? 'ok' : ''}">${appOk.ok ? 'Offline Ready' : { saving: 'Saving…', missing: 'Some files are missing. Open the app once with internet.', unsupported: 'This browser cannot save the app.' }[appOk.why]}</small></span>${appOk.ok ? `<i class="okay">${icon('tick')}</i>` : ''}</div></div>` + packs +
      `<p class="soft" id="room"></p><p class="soft">${kept ? 'Your phone agreed to keep these files.' : 'Your phone may delete saved files if it runs very low on space.'} Open the app now and then to check it still says Offline Ready.</p>`;
  }
};
const tel = p => encodeURIComponent(String(p).replace(/[^\d+*#,]/g, ''));
function open(name, v) {
  tab = name; view = v ?? null; const s = $('#sheet'); s.hidden = false; s.innerHTML = VIEWS[name](); s.scrollTop = 0; tabs(); drawHelp();
  document.body.classList.add('open'); if (name === 'offline') room();
  if (name === 'spot' && map) map.easeTo({ center: [v[2], v[3]], zoom: Math.max(map.getZoom(), 15), padding: pad() });
  if (name === 'place' && map && inside(city, [v.lon, v.lat])) map.easeTo({ center: [v.lon, v.lat], zoom: Math.max(map.getZoom(), 15), padding: pad() });
}
function close() { tab = view = null; $('#sheet').hidden = true; document.body.classList.remove('open'); tabs(); drawHelp(); }
function refresh() { if (tab && !['form', 'contactForm'].includes(tab)) { const s = $('#sheet'), y = s.scrollTop; s.innerHTML = VIEWS[tab](); s.scrollTop = y; if (tab === 'offline') room(); } pill(); }
async function room() { const r = await S.space(), e = $('#room'); if (e && r) e.textContent = `Space this app can use: about ${r.free > 1e9 ? (r.free / 1e9).toFixed(0) + ' GB' : mb(r.free)}`; }
function tabs() { const on = { place: 'places', form: 'places', spot: 'help', contactForm: 'contacts' }[tab] || tab; $('#tabs').innerHTML = TABS.map(([k, i, l]) => `<button data-tab="${k}" ${on === k ? 'aria-current="page"' : ''}>${icon(i)}<span>${l}</span></button>`).join(''); }
function pill() {
  const s = S.packs[city].state, e = $('#pill'), ok = s === 'ready' && appOk.ok;
  e.className = ok ? 'ok' : ''; e.innerHTML = ok ? `${icon('tick')}Offline Ready` : { none: 'Not downloaded', loading: 'Downloading', checking: 'Checking', paused: 'Not finished', broken: 'Needs repair', ready: 'Saving app' }[s];
}

/* ---------- adding a place ---------- */
function place(p) { placing = p; close(); target = null; drawGuide(); if (!map) { placing = null; toast('Download this map first.'); return open('offline'); }
  $('#cross').hidden = false; const s = $('#sheet'); s.hidden = false; document.body.classList.add('placing');
  s.innerHTML = `<h2>${p.type === 'home' ? 'Where is your home?' : 'Where is it?'}</h2><p class="body">Move the map until the pin is on the right spot.</p><button class="main" data-do="here">Use this spot</button><div class="two"><button class="second" data-do="mespot">Go to where I am</button><button class="second" data-do="cancel">Cancel</button></div>`;
  if (p.lon != null) map.jumpTo({ center: [p.lon, p.lat], zoom: 16 });
}
function endPlacing() { placing = null; $('#cross').hidden = true; document.body.classList.remove('placing'); }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- backup ---------- */
async function exportMine() {
  const data = JSON.stringify({ app: 'offline-map', format: 1, saved: new Date().toISOString(), places: mine.places, contacts: mine.contacts }, null, 1);
  const f = new File([data], `offline-map-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function importMine(file) {
  try {
    const d = JSON.parse(await file.text()); if (d.app !== 'offline-map' || !Array.isArray(d.places) || !Array.isArray(d.contacts)) throw 0;
    const t = (v, n) => String(v ?? '').slice(0, n), id = v => t(v, 40) || uid();
    const places = d.places.filter(p => Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 85).map(p => ({ id: id(p.id), type: Object.hasOwn(TYPE, p.type) ? p.type : 'other', name: t(p.name, 60) || 'Place', note: t(p.note, 500), lon: p.lon, lat: p.lat }));
    const contacts = d.contacts.map(c => ({ id: id(c.id), name: t(c.name, 60), phone: t(c.phone, 30), note: t(c.note, 200), away: !!c.away }));
    const merge = (a, b) => [...new Map([...a, ...b].map(x => [x.id, x])).values()];
    mine.places = merge(mine.places, places); mine.contacts = merge(mine.contacts, contacts); await saveMine(); drawPins(); refresh();
    toast(`Loaded ${places.length} places and ${contacts.length} contacts`);
  } catch { toast('This file is not a backup from this app.'); }
}

/* ---------- taps ---------- */
const byId = (l, id) => mine[l].find(x => x.id === id);
const DO = {
  close, stop() { target = null; drawGuide(); },
  guide(e) { const p = byId('places', e.dataset.id), at = [p.lon, p.lat], c = Object.keys(CITY).find(k => inside(k, at)); (c && c !== city && S.packs[c].active ? showCity(c) : Promise.resolve()).then(() => guide(p.name, at)); },
  place(e) { const p = byId('places', e.dataset.id), c = Object.keys(CITY).find(k => inside(k, [p.lon, p.lat])); (c && c !== city && S.packs[c].active ? showCity(c) : Promise.resolve()).then(() => open('place', p)); },
  add(e) { place({ type: e.dataset.type, name: '', note: '' }); },
  move(e) { const p = byId('places', e.dataset.id); place({ ...p }); },
  edit(e) { open('form', { ...byId('places', e.dataset.id) }); },
  remove(e) { if (!confirm('Delete this place?')) return; mine.places = mine.places.filter(p => p.id !== e.dataset.id); saveMine(); drawPins(); open('places'); },
  here() { const r = map.getContainer().getBoundingClientRect(), tip = $('#cross').getBoundingClientRect(), c = map.unproject([tip.left + tip.width / 2 - r.left, tip.bottom - r.top]), p = { ...placing, lon: +c.lng.toFixed(6), lat: +c.lat.toFixed(6) }; endPlacing(); open('form', p); },
  mespot() { follow = true; if (me) goMe(true); else { toast('Finding where you are…'); startGps(); } },
  cancel() { endPlacing(); open('places'); },
  spotguide() { guide(view[1] || HELP[view[0]].one, [view[2], view[3]]); },
  spotsave() { open('form', { type: 'other', name: view[1] || HELP[view[0]].one, note: '', lon: view[2], lat: view[3] }); },
  addc(e) { open('contactForm', { name: '', phone: '', note: '', away: !!e.dataset.away }); },
  editc(e) { open('contactForm', { ...byId('contacts', e.dataset.id) }); },
  removec(e) { if (!confirm('Delete this contact?')) return; mine.contacts = mine.contacts.filter(c => c.id !== e.dataset.id); saveMine(); open('contacts'); },
  export: exportMine, import() { $('#file').click(); },
  async download(e) { const c = e.dataset.c; const had = S.packs[c].active; await S.download(c, refresh); kept = await S.keepStorage(); if (S.packs[c].state === 'ready') { delete updates[c]; if (c === city || !S.packs[city].active) { const t = tab; await showCity(c); if (t) open(t); } } refresh(); },
  recheck(e) { S.recheck(e.dataset.c, refresh); },
  browser() { mine.browser = true; saveMine(); $('#install').hidden = true; }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.do) return DO[b.dataset.do](b);
  if (b.dataset.city) { if (placing) endPlacing(); close(); target = null; if (b.dataset.city !== city) showCity(b.dataset.city); return; }
  if (b.dataset.tab) { if (placing) endPlacing(); if (b.dataset.tab === 'go' && watch === null) startGps(); return tab === b.dataset.tab ? close() : open(b.dataset.tab); }
  if (b.dataset.kind) { kind = b.dataset.kind; return open('help'); }
  if (b.dataset.spot) return open('spot', help[+b.dataset.spot]);
  if (b.id === 'locate') { follow = true; if (me && watch !== null && !gpsError) goMe(true); else { toast('Finding where you are…'); startGps(); } }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), t = e.target.dataset.form;
  if (t === 'place') { const p = { id: view.id || uid(), type: f.type, name: f.name.trim() || TYPE[f.type].label, note: f.note.trim(), lon: view.lon, lat: view.lat }; mine.places = [...mine.places.filter(x => x.id !== p.id), p]; saveMine(); drawPins(); open('places'); }
  else { const c = { id: view.id || uid(), name: f.name.trim(), phone: f.phone.trim(), note: f.note.trim(), away: !!f.away }; mine.contacts = [...mine.contacts.filter(x => x.id !== c.id), c]; saveMine(); open('contacts'); }
});
$('#file').onchange = e => { if (e.target.files[0]) importMine(e.target.files[0]); e.target.value = ''; };
addEventListener('online', () => Object.values(S.packs).forEach(p => { if (p.error === 'network' && ['paused', 'broken'].includes(p.state)) DO.download({ dataset: { c: p.city } }); }));

/* ---------- first visit: put it on the home screen ---------- */
function installGuide() {
  const step = (n, t, art) => `<li><div class="art">${art}</div><p><b>${n}</b>${t}</p></li>`;
  const share = '<svg viewBox="0 0 120 64"><rect width="120" height="64" rx="14" fill="#eaecf0"/><rect x="44" y="12" width="32" height="40" rx="9" fill="#fff"/><g fill="none" stroke="#1570ef" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M60 35V20m0 0-4.500 4.500M60 20l4.500 4.500"/><path d="M55 29h-2v13h14V29h-2"/></g></svg>';
  const add = '<svg viewBox="0 0 120 64"><rect width="120" height="64" rx="14" fill="#eaecf0"/><rect x="8" y="19" width="104" height="26" rx="8" fill="#fff"/><text x="15" y="35.500" font-size="8" font-family="-apple-system,Helvetica,Arial" fill="#101828">Add to Home Screen</text><g fill="none" stroke="#101828" stroke-width="1.500" stroke-linecap="round"><rect x="98" y="27" width="10" height="10" rx="2.500"/><path d="M103 29.500v5M100.500 32h5"/></g></svg>';
  const tap = '<svg viewBox="0 0 120 64"><rect width="120" height="64" rx="14" fill="#eaecf0"/><g fill="#d0d5dd"><rect x="14" y="19" width="26" height="26" rx="7"/><rect x="80" y="19" width="26" height="26" rx="7"/></g><image href="icons/icon-180.png" x="45" y="16" width="30" height="30"/><rect x="45" y="16" width="30" height="30" rx="7" fill="none"/></svg>';
  $('#install').innerHTML = `<div><img src="icons/icon-180.png" alt="" width="72" height="72"><h1>Put this map on your iPhone</h1><p class="body">It then opens with no internet.</p><ol>${step(1, 'Tap Share. On newer iPhones, tap ••• first.', share)}${step(2, 'Tap Add to Home Screen, then Add.', add)}${step(3, 'Open Offline Map from your home screen and download your cities there.', tap)}</ol><button class="text" data-do="browser">Continue in the browser</button></div>`;
  $('#install').hidden = false;
}

/* ---------- start ---------- */
(async () => {
  $('#locate').innerHTML = icon('near'); tabs();
  try { mine = { ...mine, ...(await S.get('mine', 'data') || {}) }; } catch { toast('This browser blocks saved data. Turn off Private Browsing.'); }
  for (const c of Object.keys(CITY)) try { await S.loadPack(c); } catch { S.packs[c] = { city: c, state: 'none', done: 0 }; }
  const alone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!alone && !mine.browser) installGuide();
  await showCity(CITY[mine.city] ? mine.city : 'toronto');
  if (mine.gps) startGps();
  kept = await S.keepStorage();
  if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('sw.js'); } catch {} }
  for (let i = 0; i < 40 && !(appOk = await S.checkApp()).ok; i++) await new Promise(r => setTimeout(r, i < 10 ? 500 : 3000));
  refresh();
  if (navigator.onLine) for (const c of Object.keys(CITY)) { const a = S.packs[c].active; if (a) S.remoteManifest(c).then(m => { if (m.version > a.version) { updates[c] = 1; refresh(); } }).catch(() => {}); }
})();
setInterval(() => { if (target) drawGuide(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && watch !== null) startGps(); });
