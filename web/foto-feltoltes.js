/* VehicleBuddy – fotófeltöltés előkészítése (f-szerk / f-auto, R2-höz). A kliens oldala: képből bélyegkép + 1600 px-es kép készül,
   és egy tartós (IndexedDB) feltöltési sorba kerül. A TÁROLÁS (R2, Worker, `project_photos`) még nincs: a sor egy cserélhető
   `transport`-on át tölt, amíg nincs, a feladatok biztonságosan várakoznak a készüléken.
   Adatvédelem: csak a képből ÚJRAKÓDOLT képek mennek ki; az eredeti fájl és az EXIF (GPS, készülék) nem, mert a vászon-újrakódolás eldobja.
   Tiszta részek (méretterv, kulcs, sor, újrapróbálás) node-ban tesztelhetők; a vászon és az IndexedDB csak böngészőben fut.

   Transport-szerződés:  transport.upload({ key, blob, contentType, meta }) -> Promise  (hiba esetén dobjon; a kulcs idempotens: ugyanarra a kulcsra
   újrafeltöltés felülír). `transport.ready()` (opcionális) hamis, ha nincs beállítva/belépve: ilyenkor a sor nem próbálkozik, a feladat „vár”. */
(function (root) {
  'use strict';
  const KINDS = { thumb: { side: 360, q: 0.8 }, work: { side: 1600, q: 0.86 } };
  const MAX_TRIES = 6;

  // ---------- tiszta részek ----------
  function planSize(w, h, max) { const s = Math.min(1, max / Math.max(w, h)); return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) }; }
  const safe = v => String(v).replace(/[^A-Za-z0-9_-]/g, '');
  // <projekt>/<fotó>/<fajta>.jpg – csak betű/szám/_/-: nincs útvonal-bejárás, és a fájlnév (személyes adat lehet) nem kerül a kulcsba
  function makeKey(projectId, photoId, kind) {
    if (!KINDS[kind]) throw new Error('Ismeretlen fajta: ' + kind);
    const p = safe(projectId), f = safe(photoId); if (!p || !f) throw new Error('Hiányzó azonosító.');
    return `${p}/${f}/${kind}.jpg`;
  }
  const backoffMs = tries => Math.min(60000, 1000 * Math.pow(2, Math.max(0, tries - 1)));
  async function sha1Hex(buf) { const d = await root.crypto.subtle.digest('SHA-1', buf); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); }

  // ---------- tárolók: memória (teszt) és IndexedDB (böngésző) ----------
  function memoryStore() { const m = new Map(); return { async all() { return [...m.values()]; }, async get(id) { return m.get(id) || null; }, async put(j) { m.set(j.id, { ...j }); }, async del(id) { m.delete(id); } }; }
  function idbStore(name) {
    const dbp = new Promise((res, rej) => { const r = root.indexedDB.open(name || 'vb-foto-queue', 1); r.onupgradeneeded = () => r.result.createObjectStore('jobs', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const tx = async (mode, fn) => { const db = await dbp; return new Promise((res, rej) => { const t = db.transaction('jobs', mode), q = fn(t.objectStore('jobs')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
    return { all: () => tx('readonly', s => s.getAll()), get: id => tx('readonly', s => s.get(id)), put: j => tx('readwrite', s => s.put(j)), del: id => tx('readwrite', s => s.delete(id)) };
  }

  // ---------- a feltöltési sor ----------
  // job: { id, projectId, photoId, kind, key, blob, contentType, meta, status: 'waiting'|'failed'|'done', tries, nextAt, error }
  function createQueue(store, opts) {
    const o = Object.assign({ now: () => Date.now(), sleep: ms => new Promise(r => setTimeout(r, ms)), onChange: () => {} }, opts || {});
    let running = null;
    const emit = async () => o.onChange(await summary());
    async function summary() { const a = await store.all(); const c = s => a.filter(j => j.status === s).length; return { waiting: c('waiting'), failed: c('failed'), done: c('done'), total: a.length }; }
    async function enqueue(j) {
      const key = makeKey(j.projectId, j.photoId, j.kind), id = key, ex = await store.get(id);
      // ugyanaz a kulcs: nincs dupla sor (idempotens); kész feladatot csak változott tartalom (más sha1) állít újra sorba
      if (ex && ex.status !== 'failed' && !(ex.status === 'done' && j.meta && ex.meta && j.meta.sha1 !== ex.meta.sha1)) return ex;
      const job = { id, key, projectId: safe(j.projectId), photoId: safe(j.photoId), kind: j.kind, blob: j.blob, contentType: j.contentType || 'image/jpeg', meta: j.meta || {}, status: 'waiting', tries: 0, nextAt: 0, error: '' };
      await store.put(job); await emit(); return job;
    }
    // egy menet: a esedékes feladatok sorban; hálózati/átviteli hiba esetén exponenciális várakozás, MAX_TRIES után „failed”
    async function drain(transport) {
      if (running) return running;
      running = (async () => {
        try {
          if (transport.ready && !(await transport.ready())) return await summary();
          const jobs = (await store.all()).filter(j => j.status === 'waiting' && j.nextAt <= o.now()).sort((a, b) => a.kind === b.kind ? 0 : a.kind === 'thumb' ? -1 : 1);
          for (const j of jobs) {
            try { await transport.upload({ key: j.key, blob: j.blob, contentType: j.contentType, meta: j.meta }); await store.put({ ...j, status: 'done', blob: null, error: '' }); }
            catch (e) { const tries = j.tries + 1; await store.put({ ...j, tries, status: tries >= MAX_TRIES ? 'failed' : 'waiting', nextAt: o.now() + backoffMs(tries), error: String((e && e.message) || e).slice(0, 200) }); }
            await emit();
          }
          return await summary();
        } finally { running = null; }
      })();
      return running;
    }
    const retryFailed = async () => { for (const j of await store.all()) if (j.status === 'failed') await store.put({ ...j, status: 'waiting', tries: 0, nextAt: 0 }); await emit(); };
    const clearDone = async () => { for (const j of await store.all()) if (j.status === 'done') await store.del(j.id); await emit(); };
    return { enqueue, drain, retryFailed, clearDone, summary, store };
  }

  // ---------- böngészőben: kép → bélyegkép + munkakép ----------
  async function toBlob(canvas, q) { return new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('A kép nem kódolható.')), 'image/jpeg', q)); }
  // file → { w, h, thumb:Blob, work:Blob, sha1 } ; a kimenet újrakódolt JPEG (EXIF nélkül, a forgatás beleégetve)
  async function prepare(file, sizes) {
    const bmp = await root.createImageBitmap(file, { imageOrientation: 'from-image' }), out = { w: bmp.width, h: bmp.height };
    try {
      for (const kind of ['work', 'thumb']) {
        const k = Object.assign({}, KINDS[kind], sizes && sizes[kind]), d = planSize(bmp.width, bmp.height, k.side), c = root.document.createElement('canvas');
        c.width = d.w; c.height = d.h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, d.w, d.h);
        out[kind] = await toBlob(c, k.q); out[kind + 'W'] = d.w; out[kind + 'H'] = d.h;
      }
    } finally { bmp.close && bmp.close(); }
    out.sha1 = await sha1Hex(await out.work.arrayBuffer());
    return out;
  }
  // egy fotó sorba állítása: a bélyegkép előbb megy, hogy a lista gyorsan megjelenjen
  async function enqueuePhoto(queue, projectId, photoId, prepared, meta) {
    const m = Object.assign({ w: prepared.w, h: prepared.h, sha1: prepared.sha1 }, meta || {});
    await queue.enqueue({ projectId, photoId, kind: 'thumb', blob: prepared.thumb, meta: m });
    return queue.enqueue({ projectId, photoId, kind: 'work', blob: prepared.work, meta: m });
  }

  const api = { KINDS, MAX_TRIES, planSize, makeKey, backoffMs, sha1Hex, memoryStore, idbStore, createQueue, prepare, enqueuePhoto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FotoFeltoltes = api;
})(typeof window !== 'undefined' ? window : globalThis);
