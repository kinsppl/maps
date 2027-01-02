// Everything the app keeps lives here, in the phone's own storage.
// The test copy lives in /test/ and shares the city maps of the real app.
const TEST = location.pathname.includes('/test/'), MAPS = TEST ? '../maps/' : 'maps/', SHELL = TEST ? 'trailtest-' : 'app-';
let dbp;
const open = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('offline-map', 1);
  r.onupgradeneeded = () => ['pieces', 'packs', 'mine'].forEach(s => r.result.createObjectStore(s));
  r.onsuccess = () => { r.result.onclose = () => { dbp = null; }; ok(r.result); };
  r.onerror = () => { dbp = null; no(r.error); };
});
const run = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => ok(q && q.result);
    t.onerror = t.onabort = () => no(t.error || q.error);
  });
};
export const get = (s, k) => run(s, 'readonly', o => o.get(k));
export const put = (s, k, v) => run(s, 'readwrite', o => o.put(v, k));
export const del = (s, k) => run(s, 'readwrite', o => o.delete(k));
const keysOf = prefix => run('pieces', 'readonly', o => o.getAllKeys(IDBKeyRange.bound(prefix, prefix + '\uffff')));

const hex = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
const base = m => `${m.city}/${m.version}/`;

/* ---------- the app's own files ---------- */
export async function checkApp() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return { ok: false, why: 'unsupported' };
  try {
    const name = (await caches.keys()).filter(k => k.startsWith(SHELL)).pop();
    if (!name) return { ok: false, why: 'saving' };
    const c = await caches.open(name), list = await c.match('shell.json');
    if (!list) return { ok: false, why: 'saving' };
    for (const f of (await list.json()).files) {
      const r = await c.match(f.path);
      if (!r || await hex(await r.arrayBuffer()) !== f.sha256) return { ok: false, why: 'missing' };
    }
    return { ok: true };
  } catch { return { ok: false, why: 'saving' }; }
}

/* ---------- city maps ---------- */
export const packs = {};
export async function loadPack(city) {
  const p = await get('packs', city) || {};
  const s = { city, live: packs[city] && packs[city].live, active: p.active, pending: p.pending, verifiedAt: p.verifiedAt, state: 'none', done: 0 };
  const m = p.active || p.pending;
  if (m) {
    const have = new Set(await keysOf(base(m)));
    const got = m.files.filter(f => have.has(base(m) + f.name));
    s.done = got.reduce((a, f) => a + f.size, 0);
    s.state = p.active ? (got.length === m.files.length && p.verifiedAt ? 'ready' : 'broken') : 'paused';
  }
  return packs[city] = s;
}
// Until a city is downloaded, its map is read over the internet, piece by piece. A downloaded map never uses this.
export const mapOf = c => packs[c].active || packs[c].live || null;
export async function goLive(c) {
  if (mapOf(c) || !navigator.onLine) return; const m = await remoteManifest(c).catch(() => null);
  if (m) packs[c].live = { ...m, live: true };
}
// Lists, routes and flood zones are stored compressed. Older downloads were not, so look at the first two bytes.
const plain = async b => { const u = new Uint8Array(b, 0, 2); return u[0] === 31 && u[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; };
export async function file(m, n) {
  const b = await get('pieces', base(m) + n); if (b) return plain(b); if (!m.live) throw new Error('missing');
  const r = await fetch(`${MAPS}${m.city}/${n}?v=${m.version}`); if (!r.ok) throw new Error('network'); return plain(await r.arrayBuffer());
}
async function part(m, i, from, n) { // some bytes of one piece
  const r = await fetch(`${MAPS}${m.city}/${String(i).padStart(3, '0')}.bin?v=${m.version}`, { headers: { Range: `bytes=${from}-${from + n - 1}` } });
  if (!r.ok) throw new Error('network'); const b = new Uint8Array(await r.arrayBuffer()), u = r.status === 206 ? b : b.subarray(from, from + n);
  if (u.length !== n) throw new Error('network'); return u;
}
const save = s => put('packs', s.city, { active: s.active, pending: s.pending, verifiedAt: s.verifiedAt });

export async function space() {
  try { const e = await navigator.storage.estimate(); return { free: e.quota - e.usage, used: e.usage }; } catch { return null; }
}
export async function keepStorage(ask) {
  try { return await navigator.storage.persisted() || (ask && await navigator.storage.persist()); } catch { return false; }
}
async function mapRequest(path, read, reload = false) {
  for (let i = 0; i < 3; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const r = await fetch(path, { cache: reload ? 'no-store' : i ? 'reload' : 'default', signal: controller.signal });
      if (!r.ok) throw new Error('server');
      return await read(r);
    } catch (e) {
      if (i === 2 || navigator.onLine === false) {
        if (e.message === 'server' || e.message === 'damaged') throw e;
        throw new Error(navigator.onLine === false ? 'offline' : 'network');
      }
    } finally { clearTimeout(timer); }
    await new Promise(resolve => setTimeout(resolve, 600 * (i + 1)));
  }
}

export const remoteManifest = city => mapRequest(`${MAPS}${city}/manifest.json`, async r => {
  const m = await r.json().catch(() => null);
  if (!m || m.city !== city || !m.version || !Array.isArray(m.files) || !m.files.length ||
      m.files.some(f => !f || !f.name || !Number.isSafeInteger(f.size) || f.size <= 0 || !/^[a-f0-9]{64}$/.test(f.sha256)) ||
      m.files.reduce((sum, f) => sum + f.size, 0) !== m.total) throw new Error('damaged');
  return m;
}, true);

async function piece(m, f) {
  const buf = await mapRequest(`${MAPS}${m.city}/${f.name}?v=${m.version}`, async r => {
    const data = await r.arrayBuffer();
    if (data.byteLength !== f.size || await hex(data) !== f.sha256) throw new Error('damaged');
    return data;
  });
  try { await put('pieces', base(m) + f.name, buf); }
  catch (e) { throw new Error(e && e.name === 'QuotaExceededError' ? 'full' : 'storage'); }
}

// Downloads only what is missing, so it carries on where it stopped.
export async function download(city, tick) {
  const s = packs[city];
  if (s.state === 'loading' || s.state === 'checking') return;
  const before = s.state;
  Object.assign(s, { state: 'loading', error: null }); tick();
  let lock;
  try {
    const m = await remoteManifest(city);
    let have = new Set(await keysOf(base(m)));
    if (s.active && s.active.version !== m.version) {
      const old = new Map(s.active.files.map(f => [f.sha256, f.name]));
      for (const f of m.files) if (!have.has(base(m) + f.name) && old.has(f.sha256)) { const b = await get('pieces', base(s.active) + old.get(f.sha256)); if (b) await put('pieces', base(m) + f.name, b); }
      have = new Set(await keysOf(base(m)));
    }
    const todo = m.files.filter(f => !have.has(base(m) + f.name));
    const need = todo.reduce((a, f) => a + f.size, 0), room = await space();
    if (room && room.free < need * 1.1) throw new Error('full');
    await keepStorage(true);
    try { lock = await navigator.wakeLock.request('screen'); } catch {}
    // an unfinished older version is no longer useful
    if (s.pending && s.pending.version !== m.version) await dropVersion(s.pending);
    s.pending = m; s.done = m.total - need; await save(s); tick();
    let stop;
    await Promise.all([0, 1, 2].map(async () => {
      while (todo.length && !stop) {
        const f = todo.shift();
        try { await piece(m, f); s.done += f.size; tick(); } catch (e) { stop ||= e; }
      }
    }));
    if (stop) throw stop;
    s.state = 'checking'; tick();
    if ((await badPieces(m)).length) throw new Error('damaged');
    const old = s.active;
    Object.assign(s, { active: m, pending: null, verifiedAt: Date.now(), state: 'ready' });
    await save(s);
    if (old && old.version !== m.version) await dropVersion(old);
  } catch (e) {
    s.error = e.message;
    s.state = before === 'ready' ? 'ready' : s.active ? 'broken' : s.pending ? 'paused' : 'none';
  } finally { try { lock && lock.release(); } catch {} tick(); }
}
async function dropVersion(m) { for (const k of await keysOf(base(m))) await del('pieces', k); }

// Reads every saved piece back and compares its fingerprint. Damaged ones are removed.
async function badPieces(m) {
  const bad = [];
  for (const f of m.files) {
    const buf = await get('pieces', base(m) + f.name);
    if (!buf || buf.byteLength !== f.size || await hex(buf) !== f.sha256) { bad.push(f.name); if (buf) await del('pieces', base(m) + f.name); }
  }
  return bad;
}
export async function recheck(city, tick) {
  const s = packs[city];
  if (s.state !== 'ready') return;
  s.state = 'checking'; tick();
  const bad = await badPieces(s.active);
  s.verifiedAt = bad.length ? null : Date.now();
  await save(s); await loadPack(city); tick();
}

/* ---------- reading the saved map ---------- */
const recent = new Map();
async function chunk(m, i) {
  const k = base(m) + String(i).padStart(3, '0') + '.bin';
  if (!recent.has(k)) {
    const p = get('pieces', k).then(b => { if (!b) throw new Error('missing map piece'); return b; });
    p.catch(() => recent.delete(k));
    recent.set(k, p);
    if (recent.size > 10) recent.delete(recent.keys().next().value);
  } else { const v = recent.get(k); recent.delete(k); recent.set(k, v); }
  return recent.get(k);
}
export class SavedMap {
  constructor(m) { this.m = m; }
  getKey() { return `${this.m.city}-${this.m.version}`; }
  async getBytes(offset, length) {
    const end = Math.min(offset + length, this.m.mapSize), out = new Uint8Array(end - offset), P = this.m.piece;
    for (let at = offset; at < end;) {
      const i = Math.floor(at / P), from = at - i * P;
      if (this.m.live) { const n = Math.min(P - from, end - at); out.set(await part(this.m, i, from, n), at - offset); at += n; continue; }
      const b = await chunk(this.m, i), n = Math.min(b.byteLength - from, end - at);
      out.set(new Uint8Array(b, from, n), at - offset); at += n;
    }
    return { data: out.buffer };
  }
}
export const helpPlaces = async m => JSON.parse(new TextDecoder().decode(await file(m, 'help.json')));

/* ---------- one file per city, for the Files app ---------- */
const MARK = 'OFFLINE-MAP-1\n';
export async function packFile(city, tick) {
  const m = S_active(city), head = new TextEncoder().encode(MARK + JSON.stringify(m) + '\n'), parts = [head];
  for (let i = 0; i < m.files.length; i++) { const b = await get('pieces', base(m) + m.files[i].name); if (!b) throw new Error('missing'); parts.push(new Blob([b])); tick(Math.round((i + 1) / m.files.length * 100)); }
  return new File(parts, `offline-map-${city}-${m.version}.bin`, { type: 'application/octet-stream' });
}
const S_active = city => packs[city].active;
export const isMapFile = async f => (await f.slice(0, MARK.length).text()) === MARK;
export async function unpackFile(file, allowed, tick) {
  const text = await file.slice(MARK.length, 400000).text(), cut = text.indexOf('\n'), m = JSON.parse(text.slice(0, cut));
  if (!allowed.includes(m.city) || !/^[\w.]+$/.test(m.version) || !Array.isArray(m.files)) throw new Error('damaged');
  let at = MARK.length + new TextEncoder().encode(text.slice(0, cut + 1)).length, n = 0;
  const room = await space(); if (room && room.free < m.total * 1.1) throw new Error('full');
  const s = packs[m.city];
  for (const f of m.files) {
    const b = await file.slice(at, at + f.size).arrayBuffer(); at += f.size;
    if (b.byteLength !== f.size || await hex(b) !== f.sha256) throw new Error('damaged');
    await put('pieces', base(m) + f.name, b); tick(m.city, Math.round(++n / m.files.length * 100));
  }
  const old = s.active; Object.assign(s, { active: m, pending: null, verifiedAt: Date.now() }); await save(s);
  if (old && old.version !== m.version) await dropVersion(old);
  await loadPack(m.city); return m.city;
}
export const floodZones = async m => JSON.parse(new TextDecoder().decode(await file(m, 'flood.json')));
