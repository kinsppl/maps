import * as S from './store.js';
import { ring } from './ring.js';
import { steady } from './locate.js';
import { V, LEGAL, read } from './legal.js';
import * as T from './trail.js';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// lean: how many degrees the compass points away from true north there (east is plus), rounded
const CITY = {
  toronto: { name: "Toronto", centre: [-79.383, 43.653], bounds: [-79.8, 43.4, -78.9, 44.1], miles: false, mb: 62, lean: -10 },
  dallas: { name: "Dallas", centre: [-96.797, 32.777], bounds: [-97.55, 32.5, -96.38, 33.25], miles: true, mb: 89, lean: 2 },
  chicago: { name: "Chicago", centre: [-87.629, 41.878], bounds: [-88.15, 41.55, -87.45, 42.2], miles: true, mb: 65, lean: -4 },
  losangeles: { name: "Los Angeles", centre: [-118.25, 34.05], bounds: [-118.7, 33.65, -117.75, 34.35], miles: true, mb: 74, lean: 11 },
  newyork: { name: "New York", centre: [-73.985, 40.75], bounds: [-74.3, 40.48, -73.65, 41.0], miles: true, mb: 73, lean: -13 },
  vancouver: { name: "Vancouver", centre: [-123.117, 49.281], bounds: [-123.3, 49.0, -122.4, 49.42], miles: false, mb: 43, lean: 15 }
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
  reset: '<path d="M4 4v5.500h5.500"/><path d="M4.600 9.500A8.200 8.200 0 1 1 3.800 13.500"/>',
  saved: '<path d="M6 10.500l4.200 4.200L18.500 6.400"/><path d="M5 19.500h14" stroke="currentColor" class="base"/>',
  rest: '<circle cx="12" cy="12" r="9.500" opacity=".35"/><path d="M12 2.500a9.500 9.500 0 1 1-9.500 9.500"/><path d="M12 7.500v8.500m-3.500-3.500 3.500 3.500 3.500-3.500"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  heart: '<path d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 7.500 2.800C19.500 15.400 12 20 12 20z"/>',
  save: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/>',
  near: '<path d="M20 4 4 11l7 2 2 7z"/>',
  guide: '<path d="M3 7.5V5a2 2 0 0 1 2-2h2.500M16.500 3H19a2 2 0 0 1 2 2v2.500M21 16.500V19a2 2 0 0 1-2 2h-2.500M7.500 21H5a2 2 0 0 1-2-2v-2.500M12 17V7.500M8 11.300l4-4 4 4"/>',
  edit: '<path d="m5 19 1-4L16 5l3 3L9 18zM14 7l3 3"/>',
  trail: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h7"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  find: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.500-4.500"/>',
  layers: '<path d="m12 4 9 5-9 5-9-5zM4 13.500l8 4.500 8-4.500"/>',
  ruler: '<path d="M3 16 16 3l5 5L8 21zM7 12l2 2M10 9l3 3M13 6l2 2"/>',
  book: '<path d="M12 6c-2-1.500-5-2-8-1.500V18c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V4.500C17 4 14 4.500 12 6Zm0 0v13.500"/>',
  moon: '<path d="M19 14.500A8 8 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500Z"/>',
  wave: '<path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  walk: '<circle cx="13" cy="4.500" r="1.500"/><path d="m8 21 3-6-1-6 4 1 2 3h3M10 9l-3 2v3m5 1 3 6"/>',
  car: '<path d="M4 16v-4l2-5.500h12L20 12v4zM4 12h16M6.500 16v2.500M17.500 16v2.500"/>',
  warm: '<path d="M12 3c1 3.500 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3.300 2-4.300.3 1.300 1 2 1.800 2.300C10.300 8.500 10.500 5.500 12 3Z"/>',
  steps: '<path d="M8 4c2 0 2.600 2 2.600 4.200S10 12 8.300 12 6 10.500 6 8.200 6.300 4 8 4ZM6.500 14.500h3.300c0 2-.500 3-1.700 3s-1.600-1-1.600-3ZM16 7c1.700 0 2 1.900 2 4.200S17.300 15 15.700 15s-2.300-1.600-2.300-3.800S14 7 16 7Zm-1.800 10.500h3.300c0 2-.400 3-1.600 3s-1.700-1-1.700-3Z"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>', snow: '<path d="M12 3v18M4 7.500l16 9M20 7.500l-16 9"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.600 5.600 7 7m10 10 1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>', wind: '<path d="M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 13h15a2.500 2.500 0 1 1-2.500 2.500M3 17h7a2 2 0 1 1-2 2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', arrow: '<path d="M12 20V5m0 0-6 6m6-6 6 6"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const TYPE = {
  home: { label: 'Home', icon: 'home', color: '#000d33' },
  near: { label: 'Meeting place near home', icon: 'people', color: '#000d33' },
  far: { label: 'Meeting place outside the area', icon: 'people', color: '#000d33' },
  supply: { label: 'Supplies', icon: 'box', color: '#000d33' },
  other: { label: 'Other', icon: 'pin', color: '#000d33' }
};
const FLOOD = {
  toronto: 'Blue shows where a very large storm, like Hurricane Hazel, could flood. Grey has no flood data. Contains information made available under the Toronto and Region Conservation Authority (TRCA)’s Open Data Licence v 1.0.',
  dallas: 'Blue shows places with at least a 1 in 100 chance of flooding each year. Source: FEMA National Flood Hazard Layer.'
};
const TOPICS = [
  { name: 'Blackout', icon: 'bolt', from: 'Ontario (ontario.ca), Canada.ca, the City of Toronto and Ready.gov', parts: [['Do this first', ['Look outside or ask a neighbour. Is it only your home?', 'Unplug heaters, cooking appliances and electronics. Leave one light on, so you see when the power is back.', 'Turn the heating down to the minimum.', 'Keep the fridge and freezer closed. A fridge stays cold for about 4 hours. A full freezer lasts about 2 days, and a half-full one about 1 day.', 'Stay in one room, close the other doors and wear layers.', 'Check on older neighbours and people who live alone.', 'If home gets too cold and it is safe outside, go to a warm place.']], ['Never', ['Never use a barbecue, camp stove or generator indoors. The fumes can kill you, and you cannot smell them.', 'Never use a gas stove or oven to heat your home.', 'Stay at least 10 metres (33 feet) away from fallen wires.']], ['Call 911', ['If a carbon monoxide alarm sounds, get everyone outside, then call.', 'If someone needs a medical machine that has no power.']]] },
  { name: 'Flood', icon: 'wave', from: 'Ready.gov (ready.gov/floods)', parts: [['Do now', ['Go to higher ground or a higher floor.', 'Leave right away if officials tell you to.', 'Do not walk, swim or drive through flood water. 6 inches (15 cm) of moving water can knock you down. 1 foot (30 cm) can carry a car away.', 'Stay off bridges over fast water.']], ['If you are trapped', ['In a building, go to the highest floor. Do not go into a closed attic. Go on the roof only if you must, then signal for help.', 'In a car in fast water, stay inside. If water rises inside the car, get on the roof.']]] },
  { name: 'Tornado', icon: 'wind', from: 'Ready.gov (ready.gov/tornado) and the US National Weather Service', parts: [['Do now', ['Go to a basement, storm cellar or safe room.', 'If there is none, go to a small inside room on the lowest floor of a strong building.', 'Stay away from windows, doors and outside walls.', 'Cover your head and neck with your arms, and use blankets or furniture around you.', 'Leave a mobile home and go to the nearest strong building.']], ['In a car', ['Do not shelter under a bridge or overpass.', 'If flying debris hits you, park out of traffic, keep your seat belt on, get your head below the windows and cover it.', 'If you can safely get much lower than the road, lie there and cover your head.']], ['After', ['Stay away from fallen power lines.', 'Send texts instead of calling, and keep calls for emergencies.']]] },
  { name: 'Safe water', icon: 'water', from: 'the CDC (cdc.gov/water-emergency)', parts: [['First choice', ['Drink bottled water, and use it for cooking and brushing teeth.']], ['Boil it: the best way', ['Boil clear water hard for 1 minute.', 'Let it cool. Keep it in a clean container with a lid.']], ['If you cannot boil it', ['Use plain, unscented household bleach that says 5% to 9%.', 'Add 8 drops (0.5 mL) to 1 gallon (3.8 L) of clear water. Mix well.', 'Wait 30 minutes before you drink it.']], ['Never', ['Never mix bleach with other cleaners.', 'Never drink water from radiators or the heating boiler.', 'Boiling and bleach do not remove fuel or chemicals. If the water may have them, do not drink it.']]] },
  { name: 'Extreme cold', icon: 'snow', from: 'the US National Weather Service and CDC', parts: [['Do now', ['Stay inside. If you go out, cover your nose, ears, cheeks, chin, fingers and toes.', 'Wear warm, dry layers and a hat.', 'Never heat your home with a gas oven, barbecue or camp stove.']], ['Dangerous body cold (hypothermia)', ['Signs: shivering, very tired, confused, fumbling hands, memory loss, slurred speech, sleepy.', 'Below 95°F (35°C) is an emergency. Call 911.', 'Move the person somewhere warm. Warm the chest, neck and head first. Keep them dry and wrapped.']], ['Frozen skin (frostbite)', ['Signs: no feeling, pale or waxy skin on the face, fingers or toes.', 'Do not rub it and do not use a heating pad. Warm it with body heat and get medical help.']]] },
  { name: 'Extreme heat', icon: 'sun', from: 'Ready.gov (ready.gov/heat)', parts: [['Do now', ['Go somewhere with air conditioning, or a cooling centre.', 'Drink plenty of fluids. Take cool showers or baths.', 'Never leave people or pets in a closed car.', 'Check on older people and neighbours.']], ['Heat stroke: call 911', ['Signs: body above 103°F (39.4°C), hot red skin, fast strong pulse, dizzy, confused or passed out.', 'Move the person to a cool place and take off outer clothing.', 'Put cold wet cloths or ice packs on the head, neck, armpits and groin, or soak their clothes with cool water.']], ['Heat exhaustion', ['Signs: heavy sweating, pale skin, cramps, tired, weak, dizzy, headache, sick to the stomach.', 'Move to a cooler place, loosen clothing and sip water.', 'Get medical help if it gets worse or lasts more than 1 hour.']]] }
];
const HELP = {
  hospital: { label: 'Hospitals', one: 'Hospital', icon: 'cross', color: '#c0262d' },
  pharmacy: { label: 'Pharmacies', one: 'Pharmacy', icon: 'pill', color: '#117a3d' },
  food: { label: 'Food', one: 'Food store', icon: 'food', color: '#b54708' },
  water: { label: 'Water', one: 'Drinking water', icon: 'water', color: '#0b6bcb' },
  warm: { label: 'Warm places', one: 'Warm place', icon: 'warm', color: '#9d174d', note: 'Libraries and community centres from the saved map, not live. They may be closed or have no power too. If a phone works, call 311 to ask what is open.' }
};
const TABS = [['go', 'home', 'Get Home'], ['places', 'pin', 'My places'], ['help', 'help', 'Help'], ['contacts', 'phone', 'Contacts'], ['offline', 'save', 'Offline']];

let mine = { places: [], contacts: [], city: 'toronto', gps: false, browser: false, show: { mine: true }, off: [], low: false, by: '' };
let trip = null, tripBusy = false, tripT = 0, ruler = null, heading = null, turnWith = false, flood = null, filed = {}, q = '', found = [];
let city = 'toronto', tab = null, view = null, kind = 'hospital', help = [], me = null, gpsError = null, target = null, placing = null, appOk = { ok: false, why: 'saving' }, kept = false, watch = null, follow = false, map = null, pins = [], updates = {};
const saveMine = () => S.put('mine', 'data', mine).catch(() => toast('This could not be saved. Your phone may be out of space.'));

/* ---------- routes and search run in the background ---------- */
let worker = null, jobN = 0; const jobs = {};
const ask = (job, a) => new Promise((ok, no) => {
  if (!worker) { worker = new Worker('engine.js', { type: 'module' }); worker.onmessage = e => { const j = jobs[e.data.id]; delete jobs[e.data.id]; if (j) e.data.err ? j[1](new Error(e.data.err)) : j[0](e.data.ok); }; worker.onerror = () => { for (const k in jobs) { jobs[k][1](new Error('engine')); delete jobs[k]; } worker = null; }; }
  jobs[++jobN] = [ok, no]; const m = S.mapOf(city); worker.postMessage({ id: jobN, job, m: { city: m.city, version: m.version, live: m.live }, ...a });
});
const has = f => { const m = S.mapOf(city); return !!m && m.files.some(x => x.name === f); };

/* ---------- distance and direction ---------- */
const rad = d => d * Math.PI / 180;
const metres = (a, b) => { const x = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)); };
const bearing = (a, b) => { const d = rad(b[0] - a[0]), y = Math.sin(d) * Math.cos(rad(b[1])), x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(d); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const compass = d => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(d / 45) % 8];
const far = m => { if (CITY[city].miles) { const f = m * 3.28084; return f < 1000 ? `${Math.round(f / 10) * 10} ft` : `${(m / 1609.34).toFixed(m < 16093 ? 1 : 0)} mi`; } return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`; };
const mb = b => `${Math.round(b / 1e6)} MB`;
const day = v => new Date(`${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T12:00:00`).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
const inside = (c, p) => { const b = CITY[c].bounds; return p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]; };
let toastT; const toast = (t, ms = 4500, undo = '') => { const e = $('#toast'); e.textContent = t; e.classList.toggle('act', !!undo); if (undo) e.insertAdjacentHTML('beforeend', `<button class="tap" data-t="${undo}">Undo</button>`); e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, ms); };

/* ---------- map ---------- */
const protocol = new pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', protocol.tile);
const FONT = ['Helvetica Neue', 'Arial', 'sans-serif'], BOLD = ['Helvetica Neue Bold', 'Arial', 'sans-serif'];
const empty = { type: 'FeatureCollection', features: [] };
const plainMap = () => mine.light && !mine.low; // dark is the normal look
function style(m) {
  const saved = new S.SavedMap(m); protocol.add(new pmtiles.PMTiles(saved));
  const layers = basemaps.layers('base', plainMap() ? basemaps.namedFlavor('light') : { ...basemaps.namedFlavor('black'), highway: '#8a93a3', major: '#6b7482', minor_a: '#4b5361', minor_b: '#4b5361', minor_service: '#333a45', link: '#6b7482', other: '#333a45', water: '#0d2b45', buildings: '#15181d', roads_label_minor: '#dfe3ea', roads_label_minor_halo: '#000', roads_label_major: '#fff', roads_label_major_halo: '#000', subplace_label: '#c4c9d4', subplace_label_halo: '#000', city_label: '#fff', city_label_halo: '#000' }, { lang: 'en' }).filter(l => !/poi|shield/.test(l.id)).map(l => {
    if (l.type !== 'symbol') return l;
    l = structuredClone(l); for (const k of Object.keys(l.layout)) if (k.startsWith('icon')) delete l.layout[k];
    l.layout['text-font'] = /locality|region|country/.test(l.id) ? BOLD : FONT; return l;
  });
  return { version: 8, sources: {
    base: { type: 'vector', url: 'pmtiles://' + saved.getKey(), attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, Protomaps' },
    help: { type: 'geojson', data: empty }, flood: { type: 'geojson', data: empty }, ruler: { type: 'geojson', data: empty }, trip: { type: 'geojson', data: empty }, line: { type: 'geojson', data: empty }, me: { type: 'geojson', data: empty }, ...T.sources },
    layers: [...layers,
      { id: 'acc', type: 'fill', source: 'me', paint: { 'fill-color': '#1570ef', 'fill-opacity': .15 } },
      { id: 'flood', type: 'fill', source: 'flood', filter: ['!', ['has', 'no']], paint: { 'fill-color': plainMap() ? '#0b6bcb' : '#53b1fd', 'fill-opacity': .32 } },
      { id: 'flood-no', type: 'fill', source: 'flood', filter: ['all', ['has', 'no'], ['==', ['geometry-type'], 'Polygon']], paint: { 'fill-color': plainMap() ? '#475467' : '#98a2b3', 'fill-opacity': .38 } },
      { id: 'flood-no-name', type: 'symbol', source: 'flood', filter: ['all', ['has', 'no'], ['==', ['geometry-type'], 'Point']], layout: { 'text-field': 'No flood data here', 'text-font': BOLD, 'text-size': 13, 'text-max-width': 7 }, paint: { 'text-color': '#fff', 'text-halo-color': '#000d33', 'text-halo-width': 1.5 } },
      { id: 'trip-edge', type: 'line', source: 'trip', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': 10 } },
      { id: 'trip', type: 'line', source: 'trip', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1570ef', 'line-width': 6 } },
      ...T.layers(plainMap()),
      { id: 'ruler', type: 'line', source: 'ruler', layout: { 'line-cap': 'round' }, paint: { 'line-color': '#c0262d', 'line-width': 4 } },
      { id: 'ruler-dot', type: 'circle', source: 'ruler', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 7, 'circle-color': '#c0262d', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
      { id: 'line', type: 'line', source: 'line', layout: { 'line-cap': 'round' }, paint: { 'line-color': plainMap() ? '#1570ef' : '#53b1fd', 'line-width': 4, 'line-dasharray': [.2, 2] } },
      { id: 'help', type: 'circle', source: 'help', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 13, 8, 16, 11], 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
      { id: 'help-name', type: 'symbol', source: 'help', minzoom: 14, layout: { 'text-field': ['get', 'name'], 'text-font': BOLD, 'text-size': 12, 'text-offset': [0, 1.2], 'text-anchor': 'top', 'text-max-width': 9 }, paint: { 'text-color': plainMap() ? ['get', 'color'] : '#fff', 'text-halo-color': plainMap() ? '#fff' : '#000', 'text-halo-width': 1.5 } }]
  };
}
let unavailableCity = null;
async function showCity(c, keepView) {
  unavailableCity = null;
  city = c; mine.city = c; saveMine(); help = []; flood = null; found = []; trip = null; if (ruler) ruler = null;
  document.querySelectorAll('[data-city]').forEach(b => b.setAttribute('aria-pressed', b.dataset.city === c)); $('#logo').setAttribute('aria-label', `Bluejesus. ${CITY[c].name} map. Change city`);
  if (map && !keepView) { map.remove(); map = null; pins = []; meDot = null; }
  await S.goLive(c); if (city !== c) return;
  const m = S.mapOf(c);
  if (!m) {
    const saved = Object.keys(CITY).find(k => k !== c && S.packs[k].state === 'ready' && S.packs[k].active);
    if (saved) {
      await showCity(saved);
      if (city === saved) {
        unavailableCity = c;
        toast(`${CITY[c].name} unavailable. Showing saved ${CITY[saved].name}.`);
        if (tab === 'offline') refresh();
      }
      return;
    }
  }
  if (!m) { $('#map').classList.add('none'); target = null; drawGuide(); pill(); if (!placing) open('offline'); return; }
  $('#map').classList.remove('none');
  try { help = await S.helpPlaces(m); } catch { if (!m.live) S.packs[c].state = 'broken'; }
  if (city !== c) return;
  const b = CITY[c].bounds;
  map = new maplibregl.Map({ container: 'map', style: style(m), center: CITY[c].centre, zoom: 12, minZoom: 8, maxZoom: 19, maxBounds: [[b[0] - .3, b[1] - .3], [b[2] + .3, b[3] + .3]], pitchWithRotate: false, touchPitch: false, fadeDuration: mine.low ? 0 : 300, pixelRatio: mine.low ? 1 : devicePixelRatio, attributionControl: false });
  window.__map = map;
  map.on('rotate', turned); map.on('rotatestart', e => { if (e.originalEvent) turnWith = false; }); turned();
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-left');
  map.addControl(new maplibregl.ScaleControl({ unit: CITY[c].miles ? 'imperial' : 'metric' }), 'top-left');
  map.on('dragstart', () => { auto = follow = false; turnWith = false; turned(); });
  map.on('error', e => { if (/missing map piece/.test(e.error && e.error.message)) { S.loadPack(c).then(pill).then(heal); } });
  map.on('click', e => {
    if (placing) return;
    if (ruler) { ruler.push(e.lngLat.toArray()); return drawRuler(); }
    const p = [e.point.x, e.point.y], f = map.queryRenderedFeatures([[p[0] - 12, p[1] - 12], [p[0] + 12, p[1] + 12]], { layers: ['help'] })[0];
    if (f) open('spot', help[f.properties.i]);
  });
  map.on('load', () => { drawHelp(); drawMe(); drawGuide(); drawFlood(); T.draw(); });
  drawPins(); pill(); if (follow && me && inside(c, me.at)) goMe();
}
function drawPins() {
  pins.forEach(p => p.remove()); pins = [];
  if (!map) return;
  if (mine.show.mine) for (const p of mine.places.filter(p => !p.group || !mine.off.includes(p.group))) {
    const e = document.createElement('button'); e.className = 'mark'; e.style.background = TYPE[p.type].color; if (p.type === 'home') e.style.zIndex = 2; e.innerHTML = icon(TYPE[p.type].icon); e.setAttribute('aria-label', p.name);
    e.onclick = ev => { ev.stopPropagation(); if (ruler) { ruler.push([p.lon, p.lat]); return drawRuler(); } if (!placing) open('place', p); };
    pins.push(new maplibregl.Marker({ element: e }).setLngLat([p.lon, p.lat]).addTo(map));
  }
}
function drawHelp() {
  if (!map || !map.getSource('help')) return;
  if (mine.show.warm || kind === 'warm' && tab === 'help') loadWarm();
  const on = k => mine.show[k] || (k === kind && (tab === 'help' || tab === 'spot'));
  map.getSource('help').setData({ type: 'FeatureCollection', features: help.flatMap((h, i) => on(h[0]) ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [h[2], h[3]] }, properties: { i, name: h[1], color: HELP[h[0]].color } }] : []) });
}
// Libraries and community centres are already in the saved search file, so they need no extra download
async function loadWarm() {
  const c = city; if (loadWarm.on === c || !has('search.json') || help.some(h => h[0] === 'warm')) return; loadWarm.on = c;
  try { const r = await ask('places', { kinds: ['library', 'community_centre'] }); if (c === city) { help = [...help, ...r.map(p => ['warm', ...p])]; drawHelp(); if (tab === 'help') { refresh(); if (view === 'near') showNear(); } } } catch { toast('Warm places could not be read. Check the files in Offline.'); } loadWarm.on = null;
}
async function drawFlood() {
  if (!map || !map.getSource('flood')) return; const c = city;
  if (mine.show.flood && has('flood.json') && !flood) flood = await S.floodZones(S.mapOf(c)).catch(() => null);
  if (c === city && map && map.getSource('flood')) map.getSource('flood').setData(mine.show.flood && flood ? flood : empty);
}
let meDot = null;
function drawMe() {
  if (!map || !me || !map.getSource('me')) return;
  const r = me.acc / 111320, k = Math.cos(rad(me.at[1])), ring = [];
  for (let i = 0; i <= 48; i++) ring.push([me.at[0] + r / k * Math.cos(i / 24 * Math.PI), me.at[1] + r * Math.sin(i / 24 * Math.PI)]);
  map.getSource('me').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] }, properties: {} });
  if (meDot) { const c = meDot.getElement().classList; c.toggle('est', !!me.est || !!me.rough); c.toggle('old', Date.now() - me.t > 60000); } if (!meDot) { const e = document.createElement('div'); e.className = 'me'; e.setAttribute('role', 'img'); e.innerHTML = '<i></i>'; meDot = new maplibregl.Marker({ element: e, rotationAlignment: 'map' }).setLngLat(me.at).addTo(map); e.setAttribute('aria-label', 'You are here'); } else meDot.setLngLat(me.at);
}

/* ---------- turning the map ---------- */
function turned() {
  const b = map ? map.getBearing() : 0, n = $('#north'); n.hidden = Math.abs(b) < 1 && !turnWith; n.firstChild.style.transform = `rotate(${-b}deg)`;
  $('#locate').classList.toggle('on', turnWith); if (target) spinArrow();
}
async function startCompass() {
  const M = window.DeviceMotionEvent; if (M) (M.requestPermission ? M.requestPermission() : Promise.resolve('granted')).then(v => { if (v === 'granted') T.motion(); }).catch(() => {});
  try { if (typeof DeviceOrientationEvent === 'undefined') return false; if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return false; } catch { return false; }
  const seen = e => { const way = T.turn(e); if (document.body.classList.contains('ar')) { if (meDot && way != null) { meDot.setRotation(way); meDot.getElement().classList.add('aim'); } return; } const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null || Number.isNaN(h)) return; const v = (h + (screen.orientation ? screen.orientation.angle : window.orientation || 0) + 360) % 360, t = Date.now(); if (heading && t - heading.t < (mine.low ? 500 : 80)) return; heading = { v, t }; if (meDot) { meDot.setRotation(v); meDot.getElement().classList.add('aim'); } if (turnWith && map && !map.isMoving()) map.jumpTo({ bearing: v }); };
  if (!startCompass.on) { startCompass.on = true; addEventListener('deviceorientation', seen); addEventListener('deviceorientationabsolute', seen); } return true;
}
async function followTurn() {
  if (turnWith) { turnWith = false; move({ bearing: 0 }); return turned(); }
  if (!await startCompass()) return toast('The compass is off for this app. You can still turn the map with two fingers.');
  turnWith = true; turned(); toast('The map now turns with you'); setTimeout(() => { if (turnWith && !heading) { turnWith = false; turned(); toast('This phone gives no compass reading.'); } }, 2500);
}
const move = o => map && (mine.low ? map.jumpTo({ ...o, padding: undefined }) : map.easeTo(o));

/* ---------- measuring ---------- */
function drawRuler() {
  const src = map && map.getSource('ruler'), s = $('#sheet');
  if (src) src.setData(ruler && ruler.length ? { type: 'FeatureCollection', features: [...ruler.map(c => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: {} })), ...(ruler.length > 1 ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: ruler }, properties: {} }] : [])] } : empty);
  if (!ruler) return; let d = 0; for (let i = 1; i < ruler.length; i++) d += metres(ruler[i - 1], ruler[i]);
  tab = 'ruler'; tabs(); s.hidden = false; s.classList.remove('tall'); document.body.classList.add('open');
  s.innerHTML = `<header class="head"><div><h2>${ruler.length > 1 ? far(d) : 'Measure distance'}</h2><p>${ruler.length > 1 ? 'Straight lines between your points' : 'Tap the map to add points'}</p></div><button class="btn secondary round tap" data-do="endruler" aria-label="Close">${icon('x')}</button></header><div class="two"><button class="second btn secondary tap" data-do="undo" ${ruler.length ? '' : 'disabled'}><span class="t">Undo</span></button><button class="second btn secondary tap" data-do="clear" ${ruler.length ? '' : 'disabled'}><span class="t">Clear</span></button></div>`;
}

/* ---------- where I am ---------- */
// The map opens where the person is. It stops following once the place is good, or as soon as they do something else.
let auto = false; const here = () => { auto = Date.now(); follow = true; startGps(); };
function startGps() {
  if (!navigator.geolocation) { gpsError = 'This phone does not share its location.'; return refresh(); }
  if (watch !== null) { if (startGps.timer) clearInterval(watch); else navigator.geolocation.clearWatch(watch); } startGps.timer = !!mine.low;
  gpsError = null;
  const got = p => {
    if (!T.fix({ at: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, t: p.timestamp })) return;
    const first = !me, now = steady(me, { at: [p.coords.longitude, p.coords.latitude], acc: p.coords.accuracy, t: p.timestamp, speed: p.coords.speed }, metres); if (!now) return; me = now; gpsError = null;
    if (!mine.gps) { mine.gps = true; saveMine(); }
    drawMe(); if (follow) goMe(first && !auto); if (auto && map && (me.acc <= 60 || Date.now() - auto > 12000)) { auto = false; if (me.rough) goMe(); follow = false; } onTrip(); drawGuide(); T.gps(); if (['go', 'help', 'steps'].includes(tab)) refresh();
  }, lost = e => {
    gpsError = e.code === 1 ? 'Location is off for this app. Turn it on in Settings, Privacy & Security, Location Services, Safari Websites.' : 'No GPS signal yet. Move near a window or go outside.';
    if (e.code === 1) { mine.gps = false; saveMine(); }
    if (follow && !auto || tab === 'go') { toast(gpsError); refresh(); } if (e.code === 1) auto = follow = false; drawGuide();
  };
  if (mine.low) { const once = () => navigator.geolocation.getCurrentPosition(got, lost, { enableHighAccuracy: true, maximumAge: 5000, timeout: 25000 }); once(); watch = setInterval(() => { if (!document.hidden) once(); }, 30000); }
  else watch = navigator.geolocation.watchPosition(got, lost, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
async function goMe(announce) {
  if (!me) return;
  if (!inside(city, me.at)) {
    const other = Object.keys(CITY).find(c => inside(c, me.at));
    follow = false;
    if (!other && !auto && Object.values(S.packs).some(p => p.state === 'ready')) {
      return toast('Your location is outside the available map areas.');
    }
    if (!other) { if (!auto || !tab || tab === 'get') { if (navigator.onLine && !(auto && (mine.asked || Object.values(S.packs).some(p => p.state !== 'none')))) open('nocity'); else if (!auto) toast('You are outside the saved maps.'); } return; }
    if (!S.mapOf(other) && !navigator.onLine) return auto ? undefined : toast(`You are in ${CITY[other].name}. Download that map first.`);
    await showCity(other); if (city !== other) return; if (tab === 'get') refresh();
  }
  if (!map) return;
  move({ center: me.at, zoom: Math.max(map.getZoom(), 15), padding: pad() });
  if (me.rough && !auto) toast(`Your phone shares only a wide area, about ${far(me.acc)}. Turn on Precise Location: Settings, Privacy & Security, Location Services, Safari Websites.`, 12000);
  else if (announce) toast(me.acc > 60 ? `Only accurate to about ${far(me.acc)} right now. Go outside or near a window.` : `Accurate to about ${far(me.acc)}. Tap again to turn the map with you.`);
}
const pad = () => { const s = $('#sheet'); if (s.hidden) return { top: 0, bottom: 0, left: 0, right: 0 }; const land = innerWidth > innerHeight && innerHeight < 560; return { top: 0, right: 0, left: land ? s.offsetWidth : 0, bottom: land ? 0 : s.offsetHeight }; };

/* ---------- getting to a place ---------- */
const mins = t => t < 3600 ? `${Math.max(1, Math.round(t / 60))} min` : `${Math.floor(t / 3600)} h ${Math.round(t % 3600 / 60)} min`;
const spinArrow = () => { const e = $('#guide .dir.go'); if (e && me && target) e.style.transform = `rotate(${bearing(me.at, target.at) - (map ? map.getBearing() : 0)}deg)`; };
let endPin = null;
// Where the camera arrow can take you: your places first, then the nearest hospital and pharmacy
function spots() {
  const from = me && !me.rough && inside(city, me.at) ? me.at : null, d = at => from ? metres(from, at) : 0, near = k => from && help.filter(h => h[0] === k).sort((a, b) => d([a[2], a[3]]) - d([b[2], b[3]]))[0];
  return [...sorted().filter(p => inside(city, [p.lon, p.lat])).map(p => ({ name: p.name, at: [p.lon, p.lat], icon: TYPE[p.type].icon })).slice(0, 6), ...['hospital', 'pharmacy'].map(near).filter(Boolean).map(h => ({ name: h[1] || HELP[h[0]].one, short: `Nearest ${HELP[h[0]].one.toLowerCase()}`, at: [h[2], h[3]], icon: HELP[h[0]].icon }))].map(s => ({ ...s, far: from ? far(d(s.at)) : '' }));
}
// For the camera arrow: which way to walk now, and what comes next
function ahead() {
  if (!me || !target) return null; const d = metres(me.at, target.at);
  if (target.by === 'line') return { done: d < 25, b: bearing(me.at, target.at), text: d < 25 ? target.name : `${far(d)} to ${target.name}, straight line` };
  if (!trip) return null; const left = trip.dist - trip.on; if (left < 25) return { done: true, text: target.name };
  const at = s => { let i = trip.done.findIndex(x => x >= s); if (i < 1) i = 1; const a = trip.coords[i - 1], b = trip.coords[i] || a, k = (s - trip.done[i - 1]) / (trip.done[i] - trip.done[i - 1] || 1); return [a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]; };
  const on = at(trip.on), off = metres(me.at, on), next = trip.steps[trip.step + 1], to = off > 35 ? on : at(Math.min(trip.dist, trip.on + 22));
  return { b: bearing(me.at, to), text: off > 35 ? `${far(off)} to your route` : next && next.text !== 'Arrive' ? `${next.text} in ${far(trip.done[next.at] - trip.on)}` : `${far(left)} to ${target.name}` };
}
function drawGuide() { try { return drawCard(); } finally { T.cta(); } }
function drawCard() {
  const at = target && !target.trail && !mine.places.some(p => p.lon === target.at[0] && p.lat === target.at[1]) ? target.at : null;
  if (!at || !map) { if (endPin) endPin.remove(); endPin = null; } else if (!endPin || endPin.for !== map || endPin.getLngLat().lng !== at[0]) { if (endPin) endPin.remove(); endPin = new maplibregl.Marker({ color: '#c0262d' }).setLngLat(at).addTo(map); endPin.for = map; }
  const g = $('#guide'), src = map && map.getSource('line'), road = map && map.getSource('trip');
  const showLine = d => src && src.setData(d), showRoad = d => road && road.setData(d);
  if (!target) { g.hidden = true; showLine(empty); showRoad(empty); return T.sync(); }
  g.hidden = false; const by = target.by;
  const pick = target.trail ? T.pick('streets') : `<div class="modes tabs" role="group" aria-label="How to get there">${[['line', 'near', 'Direct'], ['walk', 'walk', 'Walk'], ['drive', 'car', 'Drive']].map(([k, i, l]) => `<button data-by="${k}" aria-pressed="${by === k}">${icon(i)}<span class="t">${l}</span></button>`).join('')}</div>`;
  const card = (dir, big, small, end = '') => { g.innerHTML = `<div class="top">${dir}<div class="gt"><b>${esc(target.name)}</b>${big ? `<span class="big">${big}</span>` : ''}<span>${small}</span></div><button class="btn secondary round tap" data-do="stop" aria-label="Stop">${icon('x')}</button></div>${end}${target.trail && trip && trip.dist - trip.on < 25 ? '' : pick}`; };
  const old = me && Date.now() - me.t > 90000 ? ` Your location is ${Math.round((Date.now() - me.t) / 60000)} min old.` : '';
  if (!me) { card(`<div class="dir wait">${icon('near')}</div>`, '', esc(gpsError || 'Finding where you are…')); showLine(empty); showRoad(empty); return; }
  if (by === 'line') {
    const d = metres(me.at, target.at), b = bearing(me.at, target.at);
    card(`<div class="dir go">${icon('arrow')}</div>`, `${far(d)} ${compass(b)}`, `Straight line, not a route.${old}`); spinArrow(); showRoad(empty);
    return showLine({ type: 'Feature', geometry: { type: 'LineString', coordinates: [me.at, target.at] }, properties: {} });
  }
  showLine(empty); const ic = `<div class="dir">${icon(by === 'walk' ? 'walk' : 'car')}</div>`;
  if (!trip) { showRoad(empty); return card(ic, '', tripBusy ? 'Finding the way…' : esc(target.fail || 'Finding the way…')); }
  const left = trip.dist - trip.on, next = trip.steps[trip.step + 1], here = trip.steps[trip.step], to = next ? trip.done[next.at] - trip.on : 0;
  if (left < 25) card(ic, target.trail ? 'You made it' : 'You are there', '');
  else card(ic, `${far(left)} · ${mins(trip.time * left / trip.dist)}`, me.est ? 'No GPS. Counting your steps.' : `Not live. Roads may be closed.${old}`, `<button class="next" data-do="steps"><span><b>${esc(trip.on < 5 ? here.text : next.text)}</b><small>${trip.on < 5 ? `for ${far(here.l)}` : next.text === 'Arrive' ? `${far(to)} left` : `in ${far(to)}`}</small></span><em>All steps</em></button>`);
  showRoad({ type: 'Feature', geometry: { type: 'LineString', coordinates: trip.coords }, properties: {} });
}
async function findTrip(fit) {
  if (!target || target.by === 'line' || !me) return;
  if (target.trail && (!has('roads.bin') || !inside(city, me.at) || !inside(city, target.at))) return T.noStreets();
  if (!has('roads.bin')) { trip = null; target.fail = 'Update this map in Offline to get routes.'; return drawGuide(); }
  if (!inside(city, me.at) || !inside(city, target.at)) { trip = null; target.fail = 'Routes work only when you and the place are both on this map. Use Direct.'; return drawGuide(); }
  if (tripBusy) return; const t = target; tripBusy = true; tripT = Date.now(); target.fail = ''; drawGuide(); let r;
  try { r = await ask('route', { from: me.at, to: t.at, mode: t.by }); } catch { r = { fail: 'engine' }; }
  tripBusy = false; if (target !== t) return findTrip(true); if (t.trail && (r.fail || metres(me.at, r.coords[0]) > 80)) return T.noStreets();
  if (r.fail) { trip = null; t.fail = r.fail === 'engine' && !S.packs[city].active ? 'Routes need internet until you download this map. Use Direct.' : `No ${t.by === 'walk' ? 'walking' : 'driving'} route found on the saved map. Use Direct.`; }
  else { trip = { ...r, on: 0, step: 0 }; if (r.gap > 60) toast(`The route ends ${far(r.gap)} from the place`); }
  drawGuide(); if (fit && trip) fitTo(trip.coords); if (tab === 'steps') refresh();
}
function onTrip() {
  if (!target || target.by === 'line') return; if (!trip) { if (!tripBusy && !target.fail) findTrip(true); return; }
  let bd = Infinity, bi = 0; const k = Math.cos(rad(me.at[1]));
  for (let i = 1; i < trip.coords.length; i++) { const [x, y] = trip.coords[i - 1], dx = (trip.coords[i][0] - x) * k, dy = trip.coords[i][1] - y, px = (me.at[0] - x) * k, py = me.at[1] - y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, (px * dx + py * dy) / l)) : 0, d = Math.hypot(px - t * dx, py - t * dy) * 111320; if (d < bd) { bd = d; bi = i - 1; trip.on = trip.done[i - 1] + t * (trip.done[i] - trip.done[i - 1]); } }
  trip.step = 0; trip.steps.forEach((s, i) => { if (s.at <= bi && i < trip.steps.length - 1) trip.step = i; });
  if (bd > Math.max(target.by === 'walk' ? 50 : 90, me.acc * 1.5) && Date.now() - tripT > 12000) findTrip();
}
function fitTo(pts) { if (!map) return; const b = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => b.extend(p)); const land = innerWidth > innerHeight && innerHeight < 560; turnWith = false; map.stop(); map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); /* a sheet leaves its own padding behind */ map.fitBounds(b, { padding: land ? { top: 70, bottom: 75, left: 420, right: 80 } : { top: 345, bottom: Math.max(50, Math.min(innerHeight > 600 ? 140 : 75, map.getContainer().clientHeight - 465)), left: 45, right: 75 }, maxZoom: T.counting() ? 18.5 : 16, bearing: map.getBearing(), animate: !mine.low }); }
function guide(name, at, trail) {
  if (document.querySelector('#tbar:not([hidden])')) document.querySelector('[data-t=stopback]').click();
  const d = me ? metres(me.at, at) : 0, ready = has('roads.bin'); target = trail ? { name, at, by: 'walk', trail } : { name, at, by: ready ? mine.by || (d > 4000 ? 'drive' : 'walk') : 'line' }; trip = null; close(); if (watch === null) startGps(); drawGuide();
  if (me) { if (target.by !== 'line') findTrip(true); else fitTo([me.at, at]); } else if (map) move({ center: at, zoom: 14 });
}

/* ---------- sheets ---------- */
const alone = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches, UA = navigator.userAgent, IPAD = /iPad/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1, IOS = IPAD || /iPhone|iPod/.test(UA);
const PHONE = IPAD ? 'iPad' : 'iPhone', BROWSER = /CriOS/.test(UA) ? 'Chrome' : /FxiOS/.test(UA) ? 'Firefox' : /EdgiOS/.test(UA) ? 'Edge' : /DuckDuckGo|Ddg\//.test(UA) ? 'DuckDuckGo' : navigator.brave ? 'Brave' : /OPT\/|OPiOS/.test(UA) ? 'Opera' : 'Safari';
const ART = { share: '<svg viewBox="0 0 120 64"><rect width="120" height="64" rx="14" fill="#eaecf0"/><rect x="44" y="12" width="32" height="40" rx="9" fill="#fff"/><g fill="none" stroke="#1570ef" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M60 35V20m0 0-4.500 4.500M60 20l4.500 4.500"/><path d="M55 29h-2v13h14V29h-2"/></g></svg>', add: '<svg viewBox="0 0 120 64"><rect width="120" height="64" rx="14" fill="#eaecf0"/><rect x="8" y="19" width="104" height="26" rx="8" fill="#fff"/><text x="15" y="35.500" font-size="8" font-family="-apple-system,Helvetica,Arial" fill="#000d33">Add to Home Screen</text><g fill="none" stroke="#000d33" stroke-width="1.500" stroke-linecap="round"><rect x="98" y="27" width="10" height="10" rx="2.500"/><path d="M103 29.500v5M100.500 32h5"/></g></svg>', tap: '<svg viewBox="0 0 120 64"><rect width="120" height="64" rx="14" fill="#eaecf0"/><g fill="#d0d5dd"><rect x="14" y="19" width="26" height="26" rx="7"/><rect x="80" y="19" width="26" height="26" rx="7"/></g><image href="icons/icon-180.png" x="45" y="16" width="30" height="30"/><rect x="45" y="16" width="30" height="30" rx="7" fill="none"/></svg>' };
// Plays while the map downloads: one small phone, three steps, about ten seconds
function lesson() {
  if (mine.low || matchMedia('(prefers-reduced-motion: reduce)').matches) return '<p class="soft">Next, put it on your Home Screen:</p><ol class="home">' + [['share', 'Tap Share. On newer iPhones, tap ••• first.'], ['add', 'Tap Add to Home Screen, then Add.'], ['tap', 'Open it like an app. It works with no internet.']].map(([k, t], i) => `<li><div class="art">${ART[k]}</div><p><b>${i + 1}</b>${t}</p></li>`).join('') + '</ol>';
  const row = (y, t, c = '') => `<rect class="${c}" x="74" y="${y}" width="210" height="39" rx="12" fill="#fff"/><text x="88" y="${y + 24.5}" font-size="14" fill="${c ? '#000d33' : '#8a93a8'}" font-weight="${c ? 600 : 500}">${t}</text>`, finger = n => `<g class="fg f${n}"><circle class="tp" r="16" fill="none" stroke="#ff2f9e" stroke-width="3"/><circle r="13" fill="#fff" stroke="#000d33" stroke-width="2"/></g>`;
  const say = [['Next: tap Share', 'On newer iPhones, tap ••• first.'], ['Tap Add to Home Screen', 'You may need to scroll down.'], ['Open it like an app', 'It works with no internet.']];
  return `<div class="lesson"><svg viewBox="0 0 358 200" aria-hidden="true"><defs><clipPath id="lp"><rect x="63" y="-40" width="232" height="223" rx="25"/></clipPath><clipPath id="li"><rect x="132" y="107" width="42" height="42" rx="10"/></clipPath></defs><rect width="358" height="200" fill="#e6e9f1"/>
    <g class="sc"><rect x="61" y="-40" width="236" height="225" rx="27" fill="#fff" stroke="#0c1020" stroke-width="4"/><g fill="#dfe3ec"><rect x="79" y="15" width="165" height="9" rx="4.500"/><rect x="79" y="38" width="125" height="9" rx="4.500"/><rect x="79" y="61" width="150" height="9" rx="4.500"/></g><rect x="72" y="116" width="214" height="45" rx="22.500" fill="#f1f3f8" stroke="#cfd5e2"/><text x="88" y="143" font-size="12" fill="#667085">maps.bluejesus.design</text><g fill="none" stroke="#1570ef" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"><path d="M263 143v-15m0 0-5 5m5-5 5 5"/><path d="M258 137h-4v14h18v-14h-4"/></g>${finger(1)}</g>
    <g class="sc s2"><rect x="61" y="-40" width="236" height="225" rx="27" fill="#fff" stroke="#0c1020" stroke-width="4"/><g clip-path="url(#lp)"><g class="up"><rect x="63" y="20" width="232" height="180" rx="20" fill="#f1f3f8"/>${row(33, 'Copy')}${row(79, 'Add to Favorites')}${row(125, 'Add to Home Screen', 'hit')}<g fill="none" stroke="#000d33" stroke-width="2" stroke-linecap="round"><rect x="253" y="135.500" width="18" height="18" rx="4.500"/><path d="M262 140.500v8m-4-4h8"/></g></g></g>${finger(2)}</g>
    <g class="sc s3"><rect x="61" y="15" width="236" height="230" rx="27" fill="#23304f" stroke="#0c1020" stroke-width="4"/><g fill="#3b4a70">${[0, 1].map(r => [0, 1, 2, 3].map(c => r && c === 1 ? '' : `<rect x="${81 + c * 51}" y="${36 + r * 71}" width="42" height="42" rx="10"/>`).join('')).join('')}</g><g class="pop"><image href="icons/icon-180.png" x="132" y="107" width="42" height="42" clip-path="url(#li)"/></g><text class="nm" x="153" y="162" font-size="9.500" fill="#fff" text-anchor="middle">Offline Map</text></g></svg>
    <div class="say">${say.map(([b, p], i) => `<p class="sc s${i + 1}"><b>${b}</b>${p}</p>`).join('')}</div><div class="dots" aria-hidden="true"><i></i><i class="s2"></i><i class="s3"></i></div></div>`;
}
// Asked at most twice: once after the map is saved and used, and once more the next time the app opens
let used = 0, asked = false; const use = () => { if (Object.values(S.packs).some(p => p.state === 'ready')) used ||= Date.now(); };
setInterval(() => {
  if (!IOS || alone || asked || (mine.keep || 0) > 1) return; if (T.walking()) use();
  if (!used || Date.now() - used < 4000 || tab || target || placing || ruler || !map || T.walking() || document.hidden || document.body.classList.contains('ar') || !$('#intro').hidden || !$('#toast').hidden) return;
  asked = true; mine.keep = (mine.keep || 0) + 1; saveMine(); open('keep');
}, 1000);
const sheetHead = (t, sub) => `<header class="head"><div><h2>${esc(t)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}</div><button class="btn secondary round tap" data-do="close" aria-label="Close">${icon('x')}</button></header>`;
const row = (o) => `<button class="row tap" ${o.attr}><i style="background:${o.color}">${icon(o.icon)}</i><span><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>${o.end ? `<em>${esc(o.end)}</em>` : ''}</button>`;
const order = Object.keys(TYPE);
const placeRow = (p, act) => row({ attr: `data-do="${act}" data-id="${esc(p.id)}"`, color: TYPE[p.type].color, icon: TYPE[p.type].icon, title: p.name, sub: TYPE[p.type].label === p.name ? p.note : [p.type === 'other' && p.group ? p.group : TYPE[p.type].label, p.note].filter(Boolean).join(' · '), end: me ? far(metres(me.at, [p.lon, p.lat])) : '' });
const sorted = () => [...mine.places].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || (me ? metres(me.at, [a.lon, a.lat]) - metres(me.at, [b.lon, b.lat]) : 0));

// The last step before something is deleted for good: Keep it, or the filled red button.
const sure = o => open('sure', o);
const VIEWS = {
  cape: () => sheetHead('Revival Cape').replace('<button', `<a id="capeout" class="btn secondary round tap" href="${CAPE}" target="_blank" rel="noopener" aria-label="Open in browser" hidden>${icon('out')}</a><button`) + '<iframe id="capesite" title="Revival Cape website" allow="fullscreen"></iframe>',
  legal() { return sheetHead(LEGAL[view].name) + legalText(view); },
  sure() { const o = view; return sheetHead(o.title, o.sub) + `<div class="two"><button class="second btn secondary tap" data-do="sureno"><span class="t">${o.calm ? 'Not yet' : 'Keep it'}</span></button><button class="btn ${o.calm ? 'primary' : 'negative'} tap" data-do="sureyes"><span class="t">${esc(o.yes || 'Delete')}</span></button></div>`; },
  trail: () => T.sheet(), pins: () => T.tip(),
  go() {
    const homes = sorted().filter(p => p.type === 'home'), meet = sorted().filter(p => p.type === 'near' || p.type === 'far');
    return sheetHead('Get Home', 'Works with no internet') + (gpsError ? `<p class="note">${esc(gpsError)}</p>` : '') +
      (homes.length ? homes.map(p => placeRow(p, 'guide')).join('') : `<button class="main btn primary wide tap" data-do="add" data-type="home"><span class="t">Add your home</span></button>`) +
      (meet.length ? `<h3>Or meet your family</h3>` + meet.map(p => placeRow(p, 'guide')).join('') : '');
  },
  places() {
    const has = t => mine.places.some(p => p.type === t);
    const ask = [['home', 'Add your home'], ['near', 'Add a meeting place near home'], ['far', 'Add a meeting place outside the area']].filter(([t]) => !has(t));
    return sheetHead('My places', 'Saved only on this phone') + sorted().map(p => placeRow(p, 'place')).join('') +
      ask.map(([t, l]) => `<button class="row add tap" data-do="add" data-type="${t}"><i>${icon('cross')}</i><span><b>${l}</b></span></button>`).join('') +
      `<button class="main btn primary wide tap" data-do="add" data-type="${has('home') ? 'other' : 'home'}"><span class="t">Add a place</span></button>
      <h3>Backup</h3><p class="soft">Keep a copy of your places and contacts.</p><div class="two"><button class="second btn secondary tap" data-do="export"><span class="t">Save a copy</span></button><button class="second btn secondary tap" data-do="import"><span class="t">Load a copy</span></button></div>`;
  },
  place() { const p = view; return sheetHead(p.name, TYPE[p.type].label) + (p.note ? `<p class="body">${esc(p.note)}</p>` : '') + `<button class="main btn primary wide tap" data-do="guide" data-id="${esc(p.id)}"><span class="t">Show the way</span></button><div class="two"><button class="second btn secondary tap" data-do="edit" data-id="${esc(p.id)}"><span class="t">Edit</span></button><button class="second btn secondary tap" data-do="move" data-id="${esc(p.id)}"><span class="t">Move the pin</span></button></div><button class="text btn secondary danger wide tap" data-do="remove" data-id="${esc(p.id)}"><span class="t">Delete this place</span></button>`; },
  form() {
    const p = view; return sheetHead(p.id ? 'Edit place' : 'Save this place') + `<form data-form="place"><label class="lab">What is it?<select name="type">${order.map(t => `<option value="${t}" ${p.type === t ? 'selected' : ''}>${TYPE[t].label}</option>`).join('')}</select></label>
      <label class="lab">Name<input name="name" maxlength="60" value="${esc(p.name)}" placeholder="${esc(TYPE[p.type].label)}" autocomplete="off"></label>
      <label class="lab">Note<textarea name="note" maxlength="500" rows="2" placeholder="Buzzer code, floor, what is stored">${esc(p.note)}</textarea></label>
      <label class="lab">Group<input name="group" maxlength="30" value="${esc(p.group)}" placeholder="Optional, like School or Work" list="groups" autocomplete="off"></label><datalist id="groups">${groups().map(g => `<option value="${esc(g)}">`).join('')}</datalist><button class="main btn primary wide tap"><span class="t">Save</span></button></form>`;
  },
  help() {
    const learn = `<button class="row tap" data-do="topics"><i style="background:#000d33">${icon('book')}</i><span><b>What to do</b><small>Flood, tornado, safe water, cold, heat</small></span></button>`, black = `<button class="row tap" data-topic="0"><i>${icon('bolt')}</i><span><b>Blackout</b><small>Do this first</small></span></button>`;
    if (!S.mapOf(city)) return sheetHead('Help nearby') + black + learn + `<p class="body">Download the ${CITY[city].name} map first.</p><button class="main btn primary wide tap" data-tab="offline"><span class="t">Go to downloads</span></button>`;
    const from = me && inside(city, me.at) ? me.at : map ? map.getCenter().toArray() : CITY[city].centre;
    const list = help.map((h, i) => [h, i]).filter(([h]) => h[0] === kind).map(([h, i]) => [h, i, metres(from, [h[2], h[3]])]).sort((a, b) => a[2] - b[2]).slice(0, 25);
    const note = `<p class="note">${HELP[kind].note || `Stored on ${day(S.mapOf(city).version)}, not live. A place may be closed, and not every place is listed.`}</p>`;
    const near = view === 'near', where = from === (me && me.at) ? 'Nearest to you' : 'Nearest to the middle of the map';
    return (near ? sheetHead(HELP[kind].label, `${where}. Not live`) : sheetHead('Help nearby', where) + black + learn) +
      `<div class="chips choices${near ? ' line' : ''}">${Object.entries(HELP).map(([k, h]) => `<button class="btn secondary choice tap" data-kind="${k}" aria-pressed="${k === kind}"><span class="t">${h.label}</span></button>`).join('')}</div>
      ${near ? '' : note}` +
      list.map(([h, i, d]) => row({ attr: `data-spot="${i}"`, color: HELP[kind].color, icon: HELP[kind].icon, title: h[1] || HELP[kind].one, end: far(d) })).join('') + (near ? note + black + learn : '');
  },
  spot() { const h = view; return sheetHead(h[1] || HELP[h[0]].one, HELP[h[0]].one + (me ? ` · ${far(metres(me.at, [h[2], h[3]]))} away` : '')) + `<p class="note">${HELP[h[0]].note || `Stored on ${day(S.mapOf(city).version)}, not live. It may be closed.`}</p><button class="main btn primary wide tap" data-do="spotguide"><span class="t">Show the way</span></button><button class="second btn secondary wide tap" data-do="spotsave"><span class="t">Save to My places</span></button>`; },
  topics() { return sheetHead('What to do', 'In danger, call 911 if a phone works') + TOPICS.map((t, i) => `<button class="row tap" data-topic="${i}"><i>${icon(t.icon)}</i><span><b>${t.name}</b></span></button>`).join(''); },
  topic() { const t = view, blackout = t.name === 'Blackout'; return sheetHead(t.name) + t.parts.map(([h, l], i) => `<h3>${h}</h3><${h === 'Do this first' ? 'ol' : 'ul'} class="steps">${l.map(x => `<li>${x}</li>`).join('')}</${h === 'Do this first' ? 'ol' : 'ul'}>${blackout && !i ? '<div class="two"><button class="second btn secondary tap" data-kind="warm"><span class="t">Warm places</span></button><button class="second btn secondary tap" data-topic="3"><span class="t">Safe water</span></button></div>' : ''}`).join('') + `<p class="soft">Shortened from ${t.from}, read in December 2026. Local officials may tell you something different. Follow them.</p><button class="second btn secondary wide tap" data-do="topics"><span class="t">Back to the list</span></button>`; },
  steps() { if (!trip) return sheetHead('Steps') + '<p class="body">Finding the way…</p>'; return sheetHead(target.name, `${far(trip.dist)} · about ${mins(trip.time)} by ${target.by === 'walk' ? 'foot' : 'car'}`) + `<p class="note">Made from the saved map. It does not know closed roads, traffic or every turn ban. Follow the signs.</p><ol class="turns">${trip.steps.map((s, i) => `<li ${i === trip.step ? 'aria-current="step"' : ''}><b>${esc(s.text)}</b>${s.l ? `<small>${far(s.l)}</small>` : ''}</li>`).join('')}</ol>`; },
  search() { return sheetHead('Search', S.packs[city].active ? 'Works with no internet' : 'Download the map to search with no internet') + (has('search.json') ? `<label class="field">${icon('find')}<input id="q" type="search" placeholder="Address, street or place" value="${esc(q)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Address, street or place"></label><div id="hits">${hits()}</div>` : `<p class="body">${S.mapOf(city) ? 'Update this map to get search.' : `Download the ${CITY[city].name} map first.`}</p><button class="main btn primary wide tap" data-tab="offline"><span class="t">Go to downloads</span></button>`); },
  found() { const f = view; return sheetHead(f.name, f.sub + (me ? ` · ${far(metres(me.at, f.at))} away` : '')) + `<button class="main btn primary wide tap" data-do="foundguide"><span class="t">Show the way</span></button><button class="second btn secondary wide tap" data-do="foundsave"><span class="t">Save to My places</span></button>`; },
  layers() {
    const sw = (k, l, on, i, c) => `<label class="switch"><i style="background:${c}">${icon(i)}</i><span>${esc(l)}</span><input type="checkbox" role="switch" data-show="${esc(k)}" ${on ? 'checked' : ''}></label>`, g = groups();
    return sheetHead('Map') + `<button class="row tap" data-do="ruler"><i style="background:#c0262d">${icon('ruler')}</i><span><b>Measure distance</b></span></button><button class="row tap" data-do="fresh"><i style="background:#000d33">${icon('near')}</i><span><b>Start fresh</b><small>Clear your trail and find you again</small></span></button>` +
      `<label class="switch"><i style="background:#000d33">${icon('moon')}</i><span>Low power<small>Fewer GPS checks</small></span><input type="checkbox" role="switch" data-low ${mine.low ? 'checked' : ''}></label>` + (mine.low ? '' : `<label class="switch"><i style="background:#000d33">${icon('sun')}</i><span>Light map<small>Easier to read in bright sun</small></span><input type="checkbox" role="switch" data-light ${mine.light ? 'checked' : ''}></label>`) + `<h3>Show on the map</h3>` +
      sw('mine', 'My places', mine.show.mine, 'pin', '#000d33') + (mine.show.mine ? g.map(x => sw('g:' + x, x, !mine.off.includes(x), 'pin', '#000d33')).join('') : '') + Object.entries(HELP).map(([k, h]) => sw(k, h.label, mine.show[k], h.icon, h.color)).join('') +
      (has('flood.json') ? sw('flood', 'Flood zones', mine.show.flood, 'wave', '#0b6bcb') + (mine.show.flood ? `<p class="note">${FLOOD[city]} Saved in December 2026, not live. Water can also flood places outside the blue.</p>` : '') : '') + (g.length ? '' : '<p class="soft">Give your places a group, like School, to switch them on and off together.</p>');
  },
  contacts() {
    const c = [...mine.contacts].sort((a, b) => (b.away ? 1 : 0) - (a.away ? 1 : 0) || a.name.localeCompare(b.name));
    return sheetHead('Contacts', 'Calls and texts need a phone signal') +
      c.map(p => `<div class="panel"><div class="who"><span><b>${esc(p.name)}</b><small>${esc([p.away ? 'Out of town' : '', p.note].filter(Boolean).join(' · '))}</small><span class="num">${esc(p.phone)}</span></span><button class="btn secondary round tap" data-do="editc" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">${icon('edit')}</button></div><div class="two"><a class="second btn secondary tap" href="tel:${tel(p.phone)}"><span class="t">Call</span></a><a class="second btn secondary tap" href="sms:${tel(p.phone)}"><span class="t">Text</span></a></div></div>`).join('') +
      (c.some(p => p.away) ? '' : `<button class="row add tap" data-do="addc" data-away="1"><i>${icon('cross')}</i><span><b>Add someone out of town</b><small>One person your whole family can reach</small></span></button>`) +
      `<button class="main btn primary wide tap" data-do="addc"><span class="t">Add a contact</span></button>`;
  },
  contactForm() {
    const p = view; return sheetHead(p.id ? 'Edit contact' : 'Add a contact') + `<form data-form="contact"><label class="lab">Name<input name="name" required maxlength="60" value="${esc(p.name)}" autocomplete="off"></label><label class="lab">Phone<input name="phone" required type="tel" maxlength="30" value="${esc(p.phone)}" autocomplete="off"></label><label class="lab">Note<input name="note" maxlength="200" value="${esc(p.note)}" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="away" ${p.away ? 'checked' : ''}><span>Lives out of town</span></label><button class="main btn primary wide tap"><span class="t">Save</span></button></form>${p.id ? `<button class="text btn secondary danger wide tap" data-do="removec" data-id="${esc(p.id)}"><span class="t">Delete this contact</span></button>` : ''}`;
  },
  get() {
    const on = busyCity();
    if (on) { const [pct, text] = amount(on); return sheetHead(`Downloading ${CITY[on].name}`) + `<div id="prog" data-c="${on}" aria-live="off"><div class="bar" role="progressbar" aria-label="Download" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div style="width:${pct}%"></div></div><p><b>${pct}%</b><span>${text}</span></p></div>` + (IOS && !alone ? lesson() : '<p class="soft mid">You can close this and look around.</p>'); }
    const s = S.packs[city], bad = whyNot(s, sizeOf(city));
    return sheetHead('Download your map', 'Then it works with no internet') + (bad ? `<p class="soft bad">${bad}</p>` : '') + `<button class="btn main ring wide tap" data-do="download" data-c="${city}"><span class="t">${s.state === 'none' ? `Download ${CITY[city].name} · ${mb(sizeOf(city))}` : `Download the rest of ${CITY[city].name}`}</span></button><button class="btn second secondary wide tap" data-do="cities"><span class="t">Choose another city</span></button><p class="soft mid">Use Wi-Fi if you can.</p>`;
  },
  cities() {
    return sheetHead('Choose your city') + Object.keys(CITY).map(c => `<button class="btn row secondary wide tap" data-city="${c}"><i style="background:#000d33">${icon('pin')}</i><span><b>${CITY[c].name}</b><small>${S.packs[c].state === 'ready' ? 'Offline Ready' : mb(sizeOf(c))}</small></span></button>`).join('') + '<button class="btn second secondary wide tap" data-do="nocity"><span class="t">My city is not here</span></button>';
  },
  // Outside every map: say so, and let people ask. The city name goes to the owner's Telegram.
  nocity() {
    return sheetHead(view && view.sent ? 'Thank you' : 'Your city is not here yet', view && view.sent ? 'We add the most wanted cities first.' : 'Ask for it. We add the most wanted first.') + (view && view.sent ? `<button class="btn main primary wide tap" data-do="close"><span class="t">Back to the map</span></button>`
      : `<form data-form="city"><label class="lab">Your city<input name="city" required minlength="2" maxlength="60" autocomplete="address-level2" placeholder="Springfield, Illinois"></label><button class="main btn ring wide tap"><span class="t">Ask for my city</span></button></form><button class="btn second secondary wide tap" data-do="cities"><span class="t">See the cities we have</span></button>`);
  },
  // A thank-you tip for the free map, paid on Stripe's own page. The app never sees a card.
  support() {
    const n = gift(), list = [1, 5, 10];
    return `<header class="head keep"><div><i class="love">${icon('heart')}</i><h2>Support this map</h2><p>It is free for everyone. Every gift helps us keep it that way.</p></div><button class="btn secondary round tap" data-do="close" aria-label="Close">${icon('x')}</button></header>
      <div class="gifts" role="group" aria-label="Amount">${[...list, 0].map(v => `<button class="btn choice secondary tap" data-do="gift" data-n="${v}" aria-pressed="${giftOf === v}"><span class="t">${v ? '$' + v : 'Other'}</span></button>`).join('')}</div>
      ${giftOf ? '' : `<label class="lab">Your amount, $1 to $1,000<input id="giftn" inputmode="decimal" maxlength="7" placeholder="15" value="${esc(giftText)}" autocomplete="off"></label>`}
      <a id="give" class="btn main ring wide tap" ${n ? `href="${giveUrl(n)}"` : 'aria-disabled="true"'} ${alone ? 'target="_blank" rel="noopener"' : ''}><span class="t">${n ? 'Give ' + money(n) : 'Enter an amount'}</span></a><p class="soft mid">Canadian dollars. You pay on a secure Stripe page.</p>`;
  },
  thanks() { return `<header class="head keep"><div><i class="love on">${icon('heart')}</i><h2>Thank you</h2><p>Your gift helps keep this map free.</p></div></header><button class="btn main primary wide tap" data-do="close"><span class="t">Back to the map</span></button>`; },
  // Later, in the browser of an iPhone or iPad, when the map is saved and has been used
  keep() {
    return `<header class="head keep"><div><img src="icons/icon-180.png" alt="" width="64" height="64"><h2>Keep this map on your ${PHONE}</h2><p>${BROWSER} can delete it if you don't open it for 7 days. Your Home Screen keeps it. It downloads once more there.</p></div></header><button class="main btn primary wide tap" data-do="keephome"><span class="t">Add to Home Screen</span></button><button class="second btn secondary wide tap" data-do="close"><span class="t">Not now</span></button>`;
  },
  home() {
    const step = (n, t, art) => `<li><div class="art">${art}</div><p><b>${n}</b>${t}</p></li>`, any = mine.places.length || mine.contacts.length;
    return sheetHead('Add to Home Screen') + `<ol class="home">${step(1, 'Tap Share. On newer iPhones, tap ••• first.', ART.share)}${step(2, 'Tap Add to Home Screen, then Add.', ART.add)}${step(3, 'Open Offline Map from your Home Screen and download your cities there.', ART.tap)}</ol>${any ? `<p class="note">Your places and contacts stay in ${BROWSER}. Save a copy in My places first, then load it in the Home Screen app.</p>` : ''}`;
  },
  offline() {
    const show = Object.keys(CITY).filter(c => c === city || c === unavailableCity || S.packs[c].state !== 'none'), all = appOk.ok && show.every(c => S.packs[c].state === 'ready');
    const packs = show.map(c => {
      const s = S.packs[c], m = s.active || s.pending, total = sizeOf(c), pct = Math.min(100, Math.round(s.done / total * 100));
      const why = whyNot(s, total);
      const line = { none: `${mb(total)} to download`, paused: `Stopped at ${pct}%`, loading: `Downloading ${pct}%`, checking: 'Checking every file…', ready: `Offline Ready · ${mb(m ? m.total : 0)} · map from ${m ? day(m.version) : ''}`, broken: 'Some files are missing' }[s.state];
      const tell = { none: 'Download it once. Then it works with no internet.', paused: 'What you already have is saved.', broken: small(s) ? 'The app downloads them by itself when you have internet.' : `About ${mb(total - s.done)} is missing. Use Wi-Fi if you can.` }[s.state] || '';
      const btn = { none: `Download ${CITY[c].name}`, paused: 'Download the rest', broken: 'Download the rest', loading: '', checking: '', ready: updates[c] ? 'Update map' : '' }[s.state];
      return `<div class="panel" data-pack="${c}"><div class="who"><span><b>${CITY[c].name}${c === city ? " · Selected" : ""}</b><small class="${s.state === 'ready' ? 'ok' : ['broken', 'paused'].includes(s.state) ? 'bad' : ''}">${line}</small></span>${s.state === 'ready' ? `<i class="okay tag good">${icon('tick')}</i>` : ''}</div>${['loading', 'paused'].includes(s.state) ? `<div class="bar"><div style="width:${pct}%"></div></div>` : ''}${why ? `<p class="soft bad">${why}</p>` : tell ? `<p class="soft">${tell}</p>` : ''}${btn ? `<button class="main btn primary wide tap" data-do="download" data-c="${c}"><span class="t">${btn}</span></button>` : ''}${s.state === 'ready' ? `<button class="second btn secondary wide tap" data-do="recheck" data-c="${c}"><span class="t">Check the files again</span></button><button class="second btn secondary wide tap" data-do="file" data-c="${c}"><span class="t">${filed[c] === undefined ? 'Save this map to Files' : typeof filed[c] === 'number' ? `Preparing the file ${filed[c]}%` : 'File ready. Tap to save it'}</span></button>` : ''}</div>`;
    }).join('');
    return sheetHead(all ? 'Offline Ready' : 'Get ready for offline', all ? 'Everything is saved and checked' : 'Use Wi-Fi and keep the app open') +
      `<div class="panel"><div class="who"><span><b>The app</b><small class="${appOk.ok ? 'ok' : ''}">${appOk.ok ? 'Offline Ready' : { saving: 'Saving…', missing: 'Some files are missing. Open the app once with internet.', unsupported: 'This browser cannot save the app.' }[appOk.why]}</small></span>${appOk.ok ? `<i class="okay tag good">${icon('tick')}</i>` : ''}</div></div>` + packs + `<button class="second btn secondary wide tap" data-do="cities"><span class="t">Choose another city</span></button>` +
      `<button class="second btn secondary wide tap" data-do="import"><span class="t">Load a map or backup from Files</span></button><p class="soft" id="room"></p><p class="soft">${kept ? 'Your phone agreed to keep these files.' : 'Your phone may delete saved files if it runs very low on space.'} Open the app now and then to check it still says Offline Ready.</p>${IOS && !alone ? '<p class="soft links"><button class="link" data-do="keephome">Add to Home Screen</button></p>' : ''}<p class="soft links"><button class="link" data-legal="terms">${LEGAL.terms.name}</button><button class="link" data-legal="privacy">${LEGAL.privacy.name}</button></p>`;
  }
};
// After choosing a kind: move the map so the nearest five, and you, are in the part the sheet leaves free
function showNear() {
  const on = $('#sheet .choice[aria-pressed="true"]'); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft - 16;
  if (!map) return; const mine_ = me && !me.rough && inside(city, me.at), from = mine_ ? me.at : map.getCenter().toArray();
  const pts = help.filter(h => h[0] === kind).map(h => [h[2], h[3]]).sort((a, b) => metres(from, a) - metres(from, b)).slice(0, 5); if (!pts.length) return; if (mine_) pts.push(me.at);
  const s = $('#sheet'), land = innerWidth > innerHeight && innerHeight < 560, b = new maplibregl.LngLatBounds(pts[0], pts[0]); pts.forEach(p => b.extend(p)); follow = false; turnWith = false; map.stop(); map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
  const box = map.getContainer().getBoundingClientRect(), r = s.getBoundingClientRect(), side = land || r.width < innerWidth - 40;
  map.fitBounds(b, { padding: { top: 135, right: 50, left: side ? r.right - box.left + 30 : 45, bottom: side ? 40 : Math.max(20, box.bottom - r.top + 25) }, maxZoom: 16, bearing: map.getBearing(), animate: !mine.low });
}
/* Dragging a sheet by its top: taller, shorter, or closed. The list below it has its own swipe down (see shut). */
let onTop = () => false;
(() => {
  const s = $('#sheet'); let y0 = null, h0 = 0, h = 0, t0 = 0;
  const can = e => { if (innerWidth > innerHeight && innerHeight < 560 || s.scrollTop > 0 || e.target.closest('button,input,a,select,textarea')) return false; const head = s.querySelector('.head'); return e.touches.length === 1 && e.touches[0].clientY < (head ? head.getBoundingClientRect().bottom : s.getBoundingClientRect().top + 60); };
  onTop = can;
  s.addEventListener('touchstart', e => { if (!can(e)) return; y0 = e.touches[0].clientY; h0 = h = s.offsetHeight; t0 = Date.now(); }, { passive: true });
  s.addEventListener('touchmove', e => { if (y0 === null) return; e.preventDefault(); h = Math.max(80, h0 + y0 - e.touches[0].clientY); s.style.maxHeight = 'none'; s.style.height = `${Math.min(h, s.offsetTop + s.offsetHeight - 70)}px`; }, { passive: false });
  const end = () => {
    if (y0 === null) return; y0 = null; if (Math.abs(h - h0) < 8) { s.style.height = s.style.maxHeight = ''; return; }
    if (tab === 'cape') { s.style.height = s.style.maxHeight = ''; return h0 - h > 80 ? close() : undefined; } const room = s.offsetTop + s.offsetHeight - 70, go = h + (h - h0) / Math.max(120, Date.now() - t0) * 60; if (h0 < room * .55 && h0 - h > 80 || go < room * .24) { s.style.height = s.style.maxHeight = ''; return close(); }
    const to = [.42, .66, 1].map(k => k * room).sort((a, b) => Math.abs(a - go) - Math.abs(b - go))[0]; s.style.height = 'auto'; const full = s.scrollHeight; s.style.height = `${Math.min(to, full)}px`; if (tab === 'help' && view === 'near' && to < room * .7) showNear();
  };
  s.addEventListener('touchend', end); s.addEventListener('touchcancel', end);
})();
const hits = () => found.map((f, i) => row({ attr: `data-found="${i}"`, color: '#000d33', icon: 'pin', title: f.name, sub: f.sub, end: me ? far(metres(me.at, f.at)) : '' })).join('') || (q.trim().length > 1 ? '<p class="body">Nothing found on this map. Check the spelling, or switch city.</p>' : '<p class="soft">Try 5100 Yonge St, or a hospital name. House numbers are matched to the nearest street, so a few may be wrong.</p>');
const tel = p => encodeURIComponent(String(p).replace(/[^\d+*#,]/g, ''));
function open(name, v) {
  if (auto && name !== 'get') auto = follow = false; if (['go', 'help', 'spot', 'place', 'found', 'search'].includes(name)) use();
  if (foundPin && name !== 'found') { foundPin.remove(); foundPin = null; }
  if (ruler) { ruler = null; drawRuler(); }
  tab = name; view = v ?? null; const s = $('#sheet'); s.hidden = false; s.classList.toggle('tall', name === 'search'); s.classList.toggle('site', name === 'cape'); s.classList.toggle('low', name === 'help' && v === 'near'); s.style.height = s.style.maxHeight = ''; s.innerHTML = VIEWS[name](); s.scrollTop = 0; tabs(); drawHelp();
  document.body.classList.add('open'); if (name === 'offline') room();
  if (name === 'spot' && map) move({ center: [v[2], v[3]], zoom: Math.max(map.getZoom(), 15), padding: pad() });
  if (name === 'place' && map && inside(city, [v.lon, v.lat])) move({ center: [v.lon, v.lat], zoom: Math.max(map.getZoom(), 15), padding: pad() });
}
function close() { if (foundPin) { foundPin.remove(); foundPin = null; } if (ruler) { ruler = null; drawRuler(); } if (tab === 'cape') $('#sheet').innerHTML = ''; tab = view = null; $('#sheet').hidden = true; document.body.classList.remove('open'); tabs(); drawHelp(); }
const GIVE = 'https://buy.stripe.com/bJe14o9YU5kG0GE1dueQM01';
let giftOf = 5, giftText = '';
const gift = () => { const n = giftOf || Math.round(Number(giftText.replace(',', '.')) * 100) / 100; return n >= 1 && n <= 1000 ? n : 0; };
const giveUrl = n => `${GIVE}?prefilled_amount=${Math.round(n * 100)}`, money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
// While it downloads only the numbers change, so the lesson keeps playing
function progress() {
  const e = $('#prog'), c = busyCity(); if (tab !== 'get' || !e || c !== e.dataset.c) return false;
  const [pct, text] = amount(c); e.querySelector('.bar div').style.width = pct + '%'; e.querySelector('.bar').setAttribute('aria-valuenow', pct); e.querySelector('b').textContent = pct + '%'; e.querySelector('span').textContent = text; pill(); return true;
}
const busyCity = () => Object.keys(CITY).find(c => ['loading', 'checking'].includes(S.packs[c].state));
const sizeOf = c => { const s = S.packs[c]; return (s.pending || s.active || s.live || {}).total || CITY[c].mb * 1e6; };
const amount = c => { const s = S.packs[c], t = sizeOf(c); return [Math.min(100, Math.floor(s.done / t * 100)), s.state === 'checking' ? 'Checking every file…' : `${Math.round(s.done / 1e6)} of ${mb(t)}`]; };
const whyNot = (s, t) => ({ offline: 'You’re offline. Reconnect and try again.', server: 'The map server could not deliver a file. Try again later.', network: 'Couldn’t reach the map server. Try again.', full: `Not enough space. Free up about ${mb(Math.max(t - s.done, 0) * 1.1)} on your phone.`, damaged: 'Some files arrived damaged. Try again to replace them.', storage: 'Your phone refused to save the map. Try again.' }[s.error] || '');
// Nothing downloaded yet: this is the most important step, so the sheet opens by itself
function offer() { if (navigator.onLine && !tab && !placing && !target && !T.walking() && Object.values(S.packs).every(p => ['none', 'paused'].includes(p.state))) open('get'); }
function refresh() { if (progress() || tab === 'get' && !busyCity() && Object.values(S.packs).some(p => p.state === 'ready')) return pill(); if (tab && !['cape', 'support', 'nocity', 'form', 'contactForm', 'search', 'ruler', 'layers'].includes(tab)) { const s = $('#sheet'), y = s.scrollTop; s.innerHTML = VIEWS[tab](); s.scrollTop = y; if (tab === 'offline') room(); } if (tab === 'get') ring(); pill(); }
// What is on the phone, not how much the phone could hold. Free space is shown only when it is nearly gone.
async function room() { const r = await S.space(), e = $('#room'); if (!e) return; const on = 3.1e6 + Object.values(S.packs).reduce((n, p) => n + (p.done || 0), 0); e.textContent = `This app uses about ${mb(on)} of your phone.${r && r.free < 5e8 ? ` Only ${mb(Math.max(0, r.free))} is left for it.` : ''}`; }
function tabs() { const on = { place: 'places', form: 'places', spot: 'help', contactForm: 'contacts', topics: 'help', topic: 'help', sure: view && view.on }[tab] || tab; $('#tabs').innerHTML = `<div class="tabs">${TABS.map(([k, i, l]) => `<button data-tab="${k}" aria-pressed="${on === k}">${icon(i)}<span>${l}</span></button>`).join('')}</div>`; }
function pill() {
  const s = S.packs[city].state, e = $('#pill'), ok = s === 'ready' && appOk.ok;
  const name = CITY[city].name;
  const label = { none: 'Download', loading: 'Downloading', checking: 'Checking', paused: 'Paused', broken: 'Incomplete', ready: 'Saved' }[s];
  const detail = ok ? 'Offline Ready' : s === 'ready' ? 'Map saved. App offline availability unconfirmed' : label;
  e.className = 'gl1 tap' + (ok ? ' ok' : '');
  e.setAttribute('aria-label', `${name} · ${detail}`);
  e.innerHTML = '<span class="t">' + name + '</span>' + (ok ? icon('saved') : s === 'none' ? icon('save') : '<span>' + label + '</span>');

}

/* ---------- adding a place ---------- */
function place(p) { placing = p; close(); target = null; drawGuide(); if (!map) { placing = null; toast('Download this map first.'); return open('offline'); }
  $('#cross').hidden = false; const s = $('#sheet'); s.hidden = false; document.body.classList.add('placing');
  s.innerHTML = `<h2>${p.type === 'home' ? 'Where is your home?' : 'Where is it?'}</h2><p class="body">Move the map until the pin is on the right spot.</p><button class="main btn primary wide tap" data-do="here"><span class="t">Use this spot</span></button><div class="two"><button class="second btn secondary tap" data-do="mespot"><span class="t">Go to where I am</span></button><button class="second btn secondary tap" data-do="cancel"><span class="t">Cancel</span></button></div>`;
  if (p.lon != null) map.jumpTo({ center: [p.lon, p.lat], zoom: 16 });
}
function endPlacing() { placing = null; $('#cross').hidden = true; document.body.classList.remove('placing'); }
const groups = () => [...new Set(mine.places.map(p => p.group).filter(Boolean))].sort();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- backup ---------- */
async function exportMine() {
  const data = JSON.stringify({ app: 'offline-map', format: 1, saved: new Date().toISOString(), places: mine.places, contacts: mine.contacts }, null, 1);
  const f = new File([data], `offline-map-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function importMine(file) {
  if (await S.isMapFile(file)) {
    try { const c = await S.unpackFile(file, Object.keys(CITY), (n, p) => toast(`Loading ${CITY[n].name} ${p}%`)); await showCity(c); open('offline'); toast(`${CITY[c].name} is ready`); }
    catch (e) { toast(e.message === 'full' || e.name === 'QuotaExceededError' ? 'Not enough space on your phone.' : 'This map file is damaged. Nothing was replaced.'); } return;
  }
  try {
    const d = JSON.parse(await file.text()); if (d.app !== 'offline-map' || !Array.isArray(d.places) || !Array.isArray(d.contacts)) throw 0;
    const t = (v, n) => String(v ?? '').slice(0, n), id = v => t(v, 40) || uid();
    const places = d.places.filter(p => Number.isFinite(p.lon) && Number.isFinite(p.lat) && Math.abs(p.lon) <= 180 && Math.abs(p.lat) <= 85).map(p => ({ id: id(p.id), type: Object.hasOwn(TYPE, p.type) ? p.type : 'other', name: t(p.name, 60) || 'Place', note: t(p.note, 500), group: t(p.group, 30), lon: p.lon, lat: p.lat }));
    const contacts = d.contacts.map(c => ({ id: id(c.id), name: t(c.name, 60), phone: t(c.phone, 30), note: t(c.note, 200), away: !!c.away }));
    const merge = (a, b) => [...new Map([...a, ...b].map(x => [x.id, x])).values()];
    mine.places = merge(mine.places, places); mine.contacts = merge(mine.contacts, contacts); await saveMine(); drawPins(); refresh();
    toast(`Loaded ${places.length} places and ${contacts.length} contacts`);
  } catch { toast('This file is not a backup from this app.'); }
}

/* ---------- taps ---------- */
const byId = (l, id) => mine[l].find(x => x.id === id);
const DO = {
  // The camera arrow, from the round button on the map. No route yet: choose where to go in the camera.
  ar() { if (placing) endPlacing(); if (target) { if (target.by === 'drive') { target.by = 'walk'; trip = null; target.fail = ''; findTrip(true); drawGuide(); } return T.route(); } T.camera(); },
  fresh() { sure({ title: 'Start fresh?', sub: 'This deletes your trail, its pins and photos, and finds you again. Your places and contacts stay.', yes: 'Start fresh', back: close, async run() {
    await T.reset(); target = null; trip = null; me = null; gpsError = null; if (meDot) meDot.remove(); meDot = null; if (map && map.getSource('me')) map.getSource('me').setData(empty); turnWith = false; follow = true; close(); drawGuide(); if (map) move({ bearing: 0 }); turned(); toast('Finding where you are…'); startGps(); } }); },
  cape() { open('cape'); cape(); capeSite(); },
  close, stop() { target = null; trip = null; drawGuide(); },
  steps() { open('steps'); }, topics() { open('topics'); }, ruler() { close(); target = null; drawGuide(); ruler = []; drawRuler(); }, undo() { ruler.pop(); drawRuler(); }, clear() { ruler = []; drawRuler(); }, endruler() { close(); },
  north() { turnWith = false; move({ bearing: 0 }); turned(); },
  foundguide() { guide(view.name, view.at); }, foundsave() { open('form', { type: 'other', name: view.name, note: '', lon: view.at[0], lat: view.at[1] }); },
  async file(e) {
    const c = e.dataset.c; if (typeof filed[c] === 'number') return;
    if (filed[c]) { const f = filed[c]; try { if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 300000); } delete filed[c]; } catch (x) { if (x.name !== 'AbortError') { delete filed[c]; toast('This phone could not save the file.'); } } return refresh(); }
    filed[c] = 0; refresh(); try { filed[c] = await S.packFile(c, n => { filed[c] = n; refresh(); }); } catch { delete filed[c]; toast('The file could not be made. Check the files again.'); } refresh();
  },
  guide(e) { const p = byId('places', e.dataset.id), at = [p.lon, p.lat], c = Object.keys(CITY).find(k => inside(k, at)); (c && c !== city && (S.packs[c].active || navigator.onLine) ? showCity(c) : Promise.resolve()).then(() => guide(p.name, at)); },
  place(e) { const p = byId('places', e.dataset.id), c = Object.keys(CITY).find(k => inside(k, [p.lon, p.lat])); (c && c !== city && (S.packs[c].active || navigator.onLine) ? showCity(c) : Promise.resolve()).then(() => open('place', p)); },
  add(e) { place({ type: e.dataset.type, name: '', note: '' }); },
  move(e) { const p = byId('places', e.dataset.id); place({ ...p }); },
  edit(e) { open('form', { ...byId('places', e.dataset.id) }); },
  sureyes() { view.run(); }, sureno() { view.back(); },
  remove(e) { const p = byId('places', e.dataset.id); sure({ on: 'places', title: `Delete ${p.name}?`, sub: 'You cannot get it back.', back: () => open('place', p), run() { mine.places = mine.places.filter(x => x.id !== p.id); saveMine(); drawPins(); open('places'); toast(`${p.name} deleted`); } }); },
  here() { const r = map.getContainer().getBoundingClientRect(), tip = $('#cross').getBoundingClientRect(), c = map.unproject([tip.left + tip.width / 2 - r.left, tip.bottom - r.top]), p = { ...placing, lon: +c.lng.toFixed(6), lat: +c.lat.toFixed(6) }; endPlacing(); open('form', p); },
  mespot() { follow = true; if (me) goMe(true); else { toast('Finding where you are…'); startGps(); } },
  cancel() { endPlacing(); open('places'); },
  spotguide() { guide(view[1] || HELP[view[0]].one, [view[2], view[3]]); },
  spotsave() { open('form', { type: 'other', name: view[1] || HELP[view[0]].one, note: '', lon: view[2], lat: view[3] }); },
  addc(e) { open('contactForm', { name: '', phone: '', note: '', away: !!e.dataset.away }); },
  editc(e) { open('contactForm', { ...byId('contacts', e.dataset.id) }); },
  removec(e) { const p = byId('contacts', e.dataset.id); sure({ on: 'contacts', title: 'Delete this contact?', sub: `${p.name} will be removed from this app.`, back: () => open('contactForm', { ...p }), run() { mine.contacts = mine.contacts.filter(x => x.id !== p.id); saveMine(); open('contacts'); toast('Contact deleted'); } }); },
  export: exportMine, import() { $('#file').click(); },
  async download(e) {
    const c = e.dataset.c;
    const run = S.download(c, refresh); if (tab === 'get') open('get'); await run; kept = await S.keepStorage();
    if (S.packs[c].state === 'ready') {
      delete updates[c];
      if (c === city || c === unavailableCity || !S.mapOf(city)) { const t = tab, w = view, v = c === city && map && [map.getCenter(), map.getZoom(), map.getBearing()]; await showCity(c); if (v && map) map.jumpTo({ center: v[0], zoom: v[1], bearing: v[2] }); if (t === 'get') close(); else if (t) open(t, w); }
      if (!tab) toast(`${CITY[c].name} is saved. It now works with no internet.`);
    }
    refresh();
  },
  recheck(e) { S.recheck(e.dataset.c, refresh).then(heal); },
  start() { intro(); },
  agree() { mine.agreed = { v: V, at: new Date().toISOString() }; saveMine(); $('#intro').hidden = true; $('#intro section').innerHTML = ''; here(); offer(); countVisit(); },
  count(e) { try { if (off()) localStorage.removeItem('visit_off'); else { localStorage.setItem('visit_off', '1'); localStorage.removeItem('visit_map'); } } catch {} e.querySelector('.t').textContent = countText(); toast(off() ? 'Your visits are not counted.' : 'Your visits are counted again.'); countVisit(); },
  cities() { open('cities'); },
  nocity() { cities(false); open('nocity'); ring(); },
  support() { cities(false); open('support'); ring(); },
  gift(e) { giftOf = +e.dataset.n; open('support'); ring(); const i = $('#giftn'); if (i) i.focus(); },
  keephome() { mine.keep = 2; saveMine(); open('home'); }
};
// A saved map that lost a few files gets them back by itself. A big part, or a newer map, waits for a tap so it never uses a lot of mobile data unasked.
const small = s => !!s.active && s.active.total - s.done <= 20e6, healed = {};
async function heal() {
  if (!navigator.onLine) return;
  for (const c of Object.keys(CITY)) {
    const s = S.packs[c]; if (!s || s.state !== 'broken' || !small(s) || Date.now() - (healed[c] || 0) < 60000) continue; healed[c] = Date.now();
    const m = await S.remoteManifest(c).catch(() => null); if (!m || m.version !== s.active.version) continue;
    const v = c === city && map && [map.getCenter(), map.getZoom(), map.getBearing()]; await DO.download({ dataset: { c } }); if (v && c === city && map) map.jumpTo({ center: v[0], zoom: v[1], bearing: v[2] });
  }
}
addEventListener('online', () => setTimeout(heal, 1500));
addEventListener('online', () => { if (!map && !placing) showCity(city); }); // no map yet: show it over the internet
// The Revival Cape: saved with the app, so it is on the map online and offline. Gone on a walk or a route, and in low power.
// The Revival Cape sheet is the real website. With no internet it is the copy saved with the app.
const CAPE = 'https://bluejesus.design/?from=map';
async function capeSite() {
  const f = $('#capesite'); if (!f || f.dataset.live) return;
  const live = navigator.onLine && await fetch(CAPE, { method: 'HEAD', mode: 'no-cors', signal: AbortSignal.timeout(4000) }).then(() => true, () => false);
  if (!f.isConnected) return; $('#capeout').hidden = !live; if (!live && f.src) return; if (live) f.dataset.live = 1; let place = ''; try { if (f.src) place = f.contentWindow.location.hash; } catch { /* another site */ } f.src = live ? CAPE + place : 'cape/index.html?from=map';
}
setInterval(() => { if (tab === 'cape') capeSite(); }, 5000); // the internet can come back without the phone saying so
const calm = () => !mine.low && !target && !placing && !T.walking() && tab !== 'cape' && !!map;
const cape = () => { const e = $('#cape'), no = !calm(); if (e.hidden !== no) e.hidden = no; $('#love').hidden = no || !navigator.onLine; $('#love').classList.toggle('mini', !$('#pill').classList.contains('ok')); if (!no) ring(); };
setInterval(cape, 500);
addEventListener('online', capeSite);
const cities = on => { $('#support').hidden = !navigator.onLine; if (on) $('#toast').hidden = true; $('#cities').hidden = !on; $('#logo').setAttribute('aria-expanded', on); };
document.addEventListener('input', e => { if (e.target.id !== 'giftn') return; giftText = e.target.value; const n = gift(), g = $('#give'); if (n) { g.href = giveUrl(n); g.removeAttribute('aria-disabled'); } else { g.removeAttribute('href'); g.setAttribute('aria-disabled', 'true'); } g.textContent = ''; g.insertAdjacentHTML('beforeend', `<span class="t">${n ? 'Give ' + money(n) : 'Enter an amount'}</span>`); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#cities').hidden) { cities(false); $('#logo').focus(); } });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#brand')) cities(false); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('legal' in b.dataset) return $('#intro').hidden ? open('legal', b.dataset.legal) : intro(b.dataset.legal); if (b.id === 'logo') return cities($('#cities').hidden); if (b.dataset.city) cities(false);
  if (b.dataset.do) return DO[b.dataset.do](b);
  if (b.dataset.city) { if (placing) endPlacing(); close(); target = null; if (b.dataset.city !== city) showCity(b.dataset.city); return; }
  if (b.dataset.tab) { if (placing) endPlacing(); if (b.dataset.tab === 'go' && watch === null) startGps(); return tab === b.dataset.tab ? close() : open(b.dataset.tab); }
  if (b.dataset.topic) return open('topic', TOPICS[+b.dataset.topic]);
  if (b.dataset.found) { const f = found[+b.dataset.found]; open('found', f); if (foundPin) foundPin.remove(); foundPin = new maplibregl.Marker({ color: '#000d33' }).setLngLat(f.at).addTo(map); return move({ center: f.at, zoom: Math.max(map.getZoom(), 16), padding: pad() }); }
  if (b.dataset.by) { mine.by = b.dataset.by; saveMine(); target.by = mine.by; trip = null; target.fail = ''; drawGuide(); return mine.by === 'line' ? me && fitTo([me.at, target.at]) : findTrip(true); }
  if (b.id === 'north') return DO.north(); if (b.id === 'find') { open('search'); const i = $('#q'); return i && i.focus(); } if (b.id === 'lay') return tab === 'layers' ? close() : open('layers');
  if (b.dataset.kind) { kind = b.dataset.kind; open('help', 'near'); return showNear(); }
  if (b.dataset.spot) return open('spot', help[+b.dataset.spot]);
  if (b.id === 'locate') {
    // Keep a location request free of automatic Home Screen prompts for this session.
    asked = true;
    if (['offline', 'get', 'keep', 'nocity'].includes(tab)) close();
    auto = false; if (follow && me && !me.est && !gpsError) return followTurn(); follow = true; if (me && !me.est && watch !== null && !gpsError) goMe(true); else { T.again(); toast('Finding where you are…'); startGps(); } }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)), t = e.target.dataset.form;
  if (t === 'city') return askCity(f.city, e.target.querySelector('.main'));
  if (t === 'place') { const p = { id: view.id || uid(), type: f.type, name: f.name.trim() || TYPE[f.type].label, note: f.note.trim(), group: f.group.trim(), lon: view.lon, lat: view.lat }; mine.places = [...mine.places.filter(x => x.id !== p.id), p]; saveMine(); drawPins(); open('places'); }
  else { const c = { id: view.id || uid(), name: f.name.trim(), phone: f.phone.trim(), note: f.note.trim(), away: !!f.away }; mine.contacts = [...mine.contacts.filter(x => x.id !== c.id), c]; saveMine(); open('contacts'); }
});
let foundPin = null, qT = 0;
document.addEventListener('input', e => {
  if (e.target.id === 'q') { q = e.target.value; clearTimeout(qT); qT = setTimeout(async () => { const w = q, at = me && inside(city, me.at) ? me.at : map.getCenter().toArray(); let r = []; try { r = await ask('search', { q: w, near: at }); } catch { toast('Search could not start. Check the files in Offline.'); } if (w !== q) return; found = r; if ($('#hits')) $('#hits').innerHTML = hits(); }, 180); }
});
document.addEventListener('keydown', e => { if (e.target.id === 'q' && e.key === 'Enter') e.target.blur(); });
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.show) { if (d.show.startsWith('g:')) { const g = d.show.slice(2); mine.off = mine.off.filter(x => x !== g); if (!e.target.checked) mine.off.push(g); } else mine.show[d.show] = e.target.checked; saveMine(); drawPins(); drawHelp(); drawFlood(); if (d.show === 'mine' || d.show === 'flood') { const y = $('#sheet').scrollTop; open('layers'); $('#sheet').scrollTop = y; } }
  if ('low' in d || 'light' in d) { if ('low' in d) mine.low = e.target.checked; else mine.light = e.target.checked; saveMine(); lowPower(); open('layers'); const v = map && [map.getCenter(), map.getZoom()]; showCity(city).then(() => { if (v && map) map.jumpTo({ center: v[0], zoom: v[1] }); if (watch !== null) startGps(); }); }
});
let pull = null; const sheetEl = $('#sheet'), shut = () => document.querySelector('#sheet:not([hidden]) header [data-do]')?.click(); // swipe down or Escape closes a sheet
sheetEl.addEventListener('touchstart', e => { pull = !onTop(e) && sheetEl.scrollTop <= 0 && sheetEl.querySelector('header') && !e.target.closest('input,textarea,select') ? { y: e.touches[0].clientY, x: e.touches[0].clientX, d: 0 } : null; }, { passive: true });
sheetEl.addEventListener('touchmove', e => { if (!pull) return; const d = e.touches[0].clientY - pull.y; if (Math.abs(e.touches[0].clientX - pull.x) > Math.abs(d) || d < 0) { pull.d = 0; sheetEl.style.transform = ''; return; } pull.d = d; sheetEl.style.transform = `translateY(${d}px)`; }, { passive: true });
sheetEl.addEventListener('touchend', () => { if (!pull) return; const gone = pull.d > 90; pull = null; sheetEl.style.transform = ''; if (gone) shut(); });
sheetEl.addEventListener('touchcancel', () => { pull = null; sheetEl.style.transform = ''; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
// 'low' on the page is the dark look, 'saver' is low power: no blur and no movement
const lowPower = () => { document.body.classList.toggle('low', !plainMap()); document.body.classList.toggle('saver', !!mine.low); $('meta[name=theme-color]').content = plainMap() ? '#f2f2f7' : '#000000'; };
$('#file').onchange = e => { if (e.target.files[0]) importMine(e.target.files[0]); e.target.value = ''; };
addEventListener('online', () => Object.values(S.packs).forEach(p => { if (p.error === 'network' && ['paused', 'broken'].includes(p.state)) DO.download({ dataset: { c: p.city } }); }));

/* ---------- one count per visit, sent to the owner's Telegram by kinsppl/data. Never a place, a note or a GPS position ---------- */
const COUNT = 'https://jaywhynot-server.kinsppl.workers.dev/', COUNT_OLD = 'https://data.kinsppl.workers.dev/', seen = () => { try { return JSON.parse(localStorage.getItem('visit_map')) || {}; } catch { return {}; } };
const off = () => { try { return !!localStorage.getItem('visit_off'); } catch { return true; } };
let counting = false;
async function countVisit() {
  if (counting || !agreed() || off() || document.hidden || !navigator.onLine || navigator.webdriver) return;
  let v = seen(); const now = Date.now(); if (v.id && now - v.last < 1800000) { v.last = now; try { localStorage.setItem('visit_map', JSON.stringify(v)); } catch {} return; }
  counting = true;
  try {
    if (await (await fetch(COUNT + 'ask', { cache: 'no-store', signal: AbortSignal.timeout(8000) })).text() !== 'ok' || off()) return; // places where the law wants a yes first: nothing is saved or sent
    let from = ''; try { const u = new URL(document.referrer); from = u.origin === location.origin ? '' : u.hostname; } catch {}
    v = { id: v.id || crypto.randomUUID(), last: now }; localStorage.setItem('visit_map', JSON.stringify(v));
    await fetch(COUNT + 'hit', { method: 'POST', mode: 'no-cors', keepalive: true, body: JSON.stringify({ site: 'map', id: v.id, from: new URLSearchParams(location.search).get('utm_source') || from, page: 'map' }) });
  } catch { /* no internet, or no counter: the map works the same */ } finally { counting = false; }
}
async function askCity(name, b) {
  if (!navigator.onLine) return toast('No internet. Try again when you are online.'); b.disabled = true;
  try { const ask = u => fetch(u + 'city', { method: 'POST', body: JSON.stringify({ city: name.trim() }), signal: AbortSignal.timeout(8000) }), r = await ask(COUNT).catch(() => ask(COUNT_OLD)); if (!r.ok) throw 0; mine.asked = 1; saveMine(); open('nocity', { sent: 1 }); }
  catch { b.disabled = false; toast('Not sent. Try again in a minute.'); }
}
document.addEventListener('visibilitychange', countVisit); addEventListener('online', countVisit);
const legalText = k => read(k) + (k === 'privacy' ? `<button class="btn secondary wide tap" data-do="count"><span class="t">${countText()}</span></button>` : '');
const countText = () => off() ? 'Count my visits' : 'Stop counting my visits';

/* ---------- first visit: private, and the yes to the Terms and Privacy Policy ---------- */
// Same sheet as Kinsmusic: navy, the moving picture, one headline, the ring button, the linked line under it.
// The picture is a moving WebP, not a video: iPhones stop videos from starting by themselves in Low Power Mode.
const agreed = () => mine.agreed && mine.agreed.v === V;
function intro(page) {
  const s = $('#intro section'), link = k => `<button class="link" data-legal="${k}">${LEGAL[k].name}</button>`; $('#intro').hidden = false;
  s.innerHTML = page ? `<header class="head"><h2>${LEGAL[page].name}</h2><button class="btn secondary round tap" data-legal="" aria-label="Back"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button></header>${legalText(page)}`
    : `<div class="hi"><picture><source srcset="icons/bluejesus-mark.webp" media="(prefers-reduced-motion: reduce)"><img src="icons/bluejesus-intro.webp" alt="Bluejesus" width="198" height="165"></picture><h2>Your places stay on your phone</h2><p>Your places, contacts, photos and walks are saved only here. We only count visits.</p><button class="btn ring wide tap" data-do="agree"><span class="t">Agree and continue</span></button><small>By selecting Agree and continue, you agree to our<br>${link('terms')} and ${link('privacy')}.</small></div>`;
  s.scrollTop = 0; s.focus({ preventScroll: true }); ring();
}

/* ---------- start ---------- */
(async () => {
  $('#locate').innerHTML = icon('near'); $('#find').innerHTML = icon('find'); $('#lay').innerHTML = icon('layers'); $('#clear').innerHTML = icon('reset'); $('#north').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l4.500 9h-9z" fill="#c0262d" stroke="none"/><path d="M12 21l4.500-9h-9z" fill="#98a2b3" stroke="none"/></svg>'; tabs();
  try { mine = { ...mine, ...(await S.get('mine', 'data') || {}) }; } catch { toast('This browser blocks saved data. Turn off Private Browsing.'); }
  lowPower();
  for (const c of Object.keys(CITY)) try { await S.loadPack(c); } catch { S.packs[c] = { city: c, state: 'none', done: 0 }; }
  const thanked = new URLSearchParams(location.search).has('thanks'); if (thanked) history.replaceState(null, '', location.pathname);
  if (!agreed()) { if (thanked) $('#intro').hidden = false, $('#intro section').innerHTML = `<div class="hi"><i class="love on">${icon('heart')}</i><h2>Thank you</h2><p>Your gift helps keep this map free. You can close this page and go back to your map.</p><button class="btn primary wide tap" data-do="start"><span class="t">Open the map here</span></button></div>`; else intro(); }
  await T.init({ goal: () => target, ahead, spots, goto(s) { guide(s.name, s.at); if (target && target.by === 'drive') { target.by = 'walk'; trip = null; findTrip(true); drawGuide(); } }, search() { open('search'); const i = $('#q'); if (i) i.focus(); }, low: () => mine.low, middle: () => map ? map.getCenter().toArray() : CITY[city].centre.slice(), tilt: () => (() => { const c = me ? Object.keys(CITY).find(k => inside(k, me.at)) : city; return c ? CITY[c].lean : 0; })(), est(at, acc) { me = { at, acc, t: Date.now(), est: true }; drawMe(); if (map && !document.body.classList.contains('open') && !map.isMoving()) { const q = map.project(at), r = map.getContainer(); if (q.x < 60 || q.y < 220 || q.x > r.clientWidth - 70 || q.y > r.clientHeight - 190) move({ center: at }); if (map.getZoom() < 16.5 && T.counting()) move({ center: at, zoom: 18 }); } onTrip(); drawGuide(); T.gps(); }, sure, guide, guiding: () => !!(target && target.trail), unguide() { target = null; trip = null; drawGuide(); }, streets: at => has('roads.bin') && inside(city, at), walk: (from, to) => has('roads.bin') && inside(city, from) && inside(city, to) ? ask('route', { from, to, mode: 'walk' }) : Promise.resolve(null), map: () => map, me: () => me, metres, bearing, compass, far, esc, icon, toast, close, open, refresh, turned, startCompass, head: sheetHead, tab: () => tab, gpsError: () => gpsError, gpsOn: f => { if (f) { target = null; trip = null; drawGuide(); } if (watch === null || gpsError) startGps(); }, fit: fitTo });
  await showCity(CITY[mine.city] ? mine.city : 'toronto');
  if (agreed()) { if (thanked) open('thanks'); if (mine.gps) here(); offer(); countVisit(); }
  kept = await S.keepStorage();
  if ('serviceWorker' in navigator) { try { await navigator.serviceWorker.register('sw.js'); } catch {} }
  for (let i = 0; i < 40 && !(appOk = await S.checkApp()).ok; i++) await new Promise(r => setTimeout(r, i < 10 ? 500 : 3000));
  refresh(); heal();
  if (navigator.onLine) for (const c of Object.keys(CITY)) { const a = S.packs[c].active; if (a) S.remoteManifest(c).then(m => { if (m.version > a.version) { updates[c] = 1; refresh(); } }).catch(() => {}); }
})();
setInterval(() => { if (target) drawGuide(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden || watch === null) return; if (meDot && me && Date.now() - me.t > 10000) meDot.getElement().classList.add('old'); startGps(); });
setInterval(() => { if (meDot && me && Date.now() - me.t > 60000) meDot.getElement().classList.add('old'); }, 15000);
