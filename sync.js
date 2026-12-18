'use strict';
/* Auto26 – Supabase szinkron (offline-first)
 *
 * A felmérések továbbra is a készüléken (IndexedDB) élnek, az app abból dolgozik.
 * Ha van bejelentkezés és net, a háttérben feltöltjük/letöltjük őket:
 *   - tábla: public.inspections (id, plate, data jsonb, updated, deleted)
 *   - fotók: Storage „photos” bucket, útvonal: <felmérés id>/<sha1>.jpg
 *     (helyben data URL marad, a felhőbe küldött JSON-ban csak az útvonal szerepel)
 * Ütközés: az nyer, akinek az `updated` (ms) értéke nagyobb.
 * Helyi jelzők a rekordon: `synced` = az utoljára feltöltött `updated` érték,
 * `up` = a már feltöltött fotók sha1-listája.
 */
const Sync = (() => {
  const cfg = window.AUTO26_CFG || {};
  const lib = window.supabase;
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseKey && lib && lib.createClient);
  const sb = enabled ? lib.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  const DEL_KEY = 'auto26-pending-deletes';
  let session = null, timer = null, running = null, rerun = false;
  let status = enabled ? 'idle' : 'off';      // off | idle | busy | ok | offline | error
  const listeners = new Set();

  const setStatus = s => { status = s; listeners.forEach(f => { try { f(s); } catch { } }); };
  const isDirty = r => r.synced !== r.updated;
  const pendingDeletes = () => { try { return JSON.parse(localStorage.getItem(DEL_KEY)) || []; } catch { return []; } };
  const savePendingDeletes = a => localStorage.setItem(DEL_KEY, JSON.stringify(a));

  async function sha1(str) {
    const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(str));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  const dataUrlToBlob = async u => (await fetch(u)).blob();
  const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

  // ---------- feltöltés ----------
  async function pushOne(rec) {
    const up = new Set(rec.up || []);
    const pins = [];
    for (const p of rec.pins || []) {
      const paths = [];
      for (const ph of p.photos || []) {
        if (!ph.startsWith('data:')) { paths.push(ph); continue; }
        const h = await sha1(ph), path = `${rec.id}/${h}.jpg`;
        if (!up.has(h)) {
          const { error } = await sb.storage.from('photos').upload(path, await dataUrlToBlob(ph), { contentType: 'image/jpeg', upsert: false });
          if (error && !/exists|duplicate/i.test(error.message || '') && error.statusCode !== '409') throw error;
          up.add(h);
        }
        paths.push(path);
      }
      pins.push({ ...p, photos: paths });
    }
    const data = { created: rec.created, f: rec.f, checks: rec.checks, pins, prior: rec.prior || '', layout: rec.layout, ai: rec.ai || null, vd: rec.vd || null };
    const { error } = await sb.from('inspections').upsert({ id: rec.id, plate: rec.f?.plate || null, data, updated: rec.updated, deleted: false });
    if (error) throw error;
    // csak akkor jelöljük szinkronizáltnak, ha közben nem módosult
    const fresh = await DB.get(rec.id);
    if (fresh && fresh.updated === rec.updated) { fresh.synced = rec.updated; fresh.up = [...up]; await DB.put(fresh); }
    else if (fresh) { fresh.up = [...up]; await DB.put(fresh); }
    if (typeof cur !== 'undefined' && cur && cur.id === rec.id && cur.updated === rec.updated) { cur.synced = rec.updated; cur.up = [...up]; }
  }

  // ---------- letöltés ----------
  async function pullOne(row) {
    const { data: full, error } = await sb.from('inspections').select('id,data,updated').eq('id', row.id).single();
    if (error) throw error;
    const d = full.data || {}, up = [];
    const pins = [];
    for (const p of d.pins || []) {
      const photos = [];
      for (const path of p.photos || []) {
        const { data: blob, error: e2 } = await sb.storage.from('photos').download(path);
        if (e2) { console.warn('Fotó letöltése sikertelen', path, e2); continue; }
        photos.push(await blobToDataUrl(blob));
        up.push(path.split('/').pop().replace(/\.jpg$/, ''));
      }
      pins.push({ ...p, photos });
    }
    await DB.put({ id: full.id, created: d.created || full.updated, updated: full.updated, synced: full.updated,
      f: d.f || {}, checks: d.checks || {}, pins, prior: d.prior || '', layout: d.layout, ai: d.ai || null, vd: d.vd || null, up });
  }

  // ---------- teljes szinkron ----------
  async function run() {
    if (!enabled || !session) return;
    if (!navigator.onLine) return setStatus('offline');
    setStatus('busy');
    let changed = false;
    // 1) függő törlések
    const dels = pendingDeletes();
    for (const id of [...dels]) {
      const { error } = await sb.from('inspections').upsert({ id, deleted: true, updated: Date.now(), data: {} });
      if (error) throw error;
      dels.splice(dels.indexOf(id), 1); savePendingDeletes(dels);
    }
    // 2) távoli lista
    const { data: rows, error } = await sb.from('inspections').select('id,updated,deleted');
    if (error) throw error;
    const local = new Map((await DB.all()).map(r => [r.id, r]));
    const openId = typeof cur !== 'undefined' && cur ? cur.id : null;
    for (const row of rows) {
      const l = local.get(row.id);
      if (row.deleted) {
        if (l && row.id !== openId) { await DB.del(row.id); changed = true; }
        local.delete(row.id);
        continue;
      }
      // a felhőben újabb (vagy itt nincs meg): letöltjük – a nyitott felmérést nem írjuk felül
      if ((!l || row.updated > l.updated) && row.id !== openId) { await pullOne(row); changed = true; }
    }
    // 3) helyi módosítások feltöltése
    for (const r of await DB.all()) {
      const row = rows.find(x => x.id === r.id);
      if (row && row.deleted) continue;
      if (isDirty(r) && (!row || r.updated >= row.updated)) await pushOne(r);
    }
    setStatus('ok');
    return changed;
  }

  async function sync() {
    if (running) { rerun = true; return running; }
    running = (async () => {
      let changed = false;
      try { do { rerun = false; changed = (await run()) || changed; } while (rerun); }
      catch (e) { console.error('Szinkron hiba', e); setStatus(navigator.onLine ? 'error' : 'offline'); }
      finally { running = null; }
      return changed;
    })();
    return running;
  }

  return {
    enabled,
    get status() { return status; },
    get user() { return session?.user || null; },
    onStatus(f) { listeners.add(f); return () => listeners.delete(f); },
    async init() {
      if (!enabled) return null;
      const { data } = await sb.auth.getSession();
      session = data.session;
      sb.auth.onAuthStateChange((_e, s) => { session = s; });
      window.addEventListener('online', () => sync());
      window.addEventListener('offline', () => setStatus('offline'));
      return session;
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      session = data.session;
      return session;
    },
    // Edge Function hívása a felhasználó tokenjével; hiba esetén a függvény magyar hibaüzenetét dobja
    async invoke(name, body, ms = 150000) {
      if (!enabled || !session) throw new Error('Ehhez be kell jelentkezni.');
      if (!navigator.onLine) throw new Error('Nincs internetkapcsolat.');
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
      try {
        const { data, error } = await sb.functions.invoke(name, { body, signal: ctl.signal });
        if (!error) return data;
        let msg = error.message;
        try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch {}
        throw new Error(msg);
      } catch (e) {
        throw ctl.signal.aborted ? new Error('Túl sokáig tartott, próbáld újra.') : e;
      } finally { clearTimeout(t); }
    },
    // egy `settings` kulcs értéke (olvasás: bejelentkezett felhasználó); offline / hiba esetén az utolsó ismert érték, különben null
    async setting(key) {
      const ck = 'vb-set-' + key;
      try {
        if (!enabled || !session || !navigator.onLine) throw new Error('offline');
        const { data, error } = await sb.from('settings').select('value').eq('key', key).maybeSingle();
        if (error) throw error;
        if (data && data.value != null) { localStorage.setItem(ck, JSON.stringify(data.value)); return data.value; }
        localStorage.removeItem(ck); return null;
      } catch { try { return JSON.parse(localStorage.getItem(ck)); } catch { return null; } }
    },
    async signOut() { await sb.auth.signOut(); session = null; setStatus('idle'); },
    // a felhasználó saját neve (a felmérésekre ez kerül felmérőként); a fiók adataiban tároljuk
    async setName(name) {
      const { data, error } = await sb.auth.updateUser({ data: { name } });
      if (error) throw error;
      if (session) session = { ...session, user: data.user };
      return data.user;
    },
    // módosítás után: kis késleltetéssel feltöltjük
    queue() { if (!enabled || !session) return; if (status !== 'busy') setStatus(navigator.onLine ? 'pending' : 'offline'); clearTimeout(timer); timer = setTimeout(sync, 2500); },
    sync,
    async remove(id) {
      if (!enabled) return;
      const dels = pendingDeletes(); if (!dels.includes(id)) dels.push(id); savePendingDeletes(dels);
      sync();
    },
    async unsyncedCount() { return (await DB.all()).filter(isDirty).length; },
    isDirty
  };
})();
