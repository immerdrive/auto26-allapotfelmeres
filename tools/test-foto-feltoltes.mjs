// node tools/test-foto-feltoltes.mjs – a fotófeltöltés sorának tiszta részei (nincs hálózat, nincs böngésző)
import { createRequire } from 'node:module';
const FF = createRequire(import.meta.url)('../web/foto-feltoltes.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('HIBA:', m); } };

// méretterv
ok(JSON.stringify(FF.planSize(4000, 3000, 1600)) === '{"w":1600,"h":1200}', 'fekvő 4:3');
ok(JSON.stringify(FF.planSize(3000, 4000, 1600)) === '{"w":1200,"h":1600}', 'álló');
ok(JSON.stringify(FF.planSize(800, 600, 1600)) === '{"w":800,"h":600}', 'kicsit nem nagyít');
ok(FF.planSize(10000, 1, 360).h === 1, 'legalább 1 px');

// kulcs
ok(FF.makeKey('proj-1', 'ph_9', 'thumb') === 'proj-1/ph_9/thumb.jpg', 'kulcs');
ok(FF.makeKey('../x/y', 'a b', 'work') === 'xy/ab/work.jpg', 'útvonal-bejárás és szóköz kiszűrve: ' + FF.makeKey('../x/y', 'a b', 'work'));
let threw = 0; for (const f of [() => FF.makeKey('', 'a', 'work'), () => FF.makeKey('a', '///', 'work'), () => FF.makeKey('a', 'b', 'orig')]) { try { f(); } catch (e) { threw++; } }
ok(threw === 3, 'hibás kulcsbemenet dob: ' + threw);
ok(FF.backoffMs(1) === 1000 && FF.backoffMs(3) === 4000 && FF.backoffMs(20) === 60000, 'várakozás növekszik, 60 s-nél megáll');

// sor
let t = 1000; const clock = { now: () => t };
const blob = new Uint8Array([1, 2, 3]);
const mk = (kind, id = 'p1', ph = 'f1', meta) => ({ projectId: id, photoId: ph, kind, blob, meta });
const sent = []; const good = { upload: async j => { sent.push(j.key); } };
let q = FF.createQueue(FF.memoryStore(), clock);

await q.enqueue(mk('work')); await q.enqueue(mk('thumb')); await q.enqueue(mk('thumb'));
ok((await q.summary()).total === 2, 'ismételt sorba állítás nem duplikál');
let r = await q.drain(good);
ok(sent[0].endsWith('/thumb.jpg') && sent[1].endsWith('/work.jpg'), 'a bélyegkép előbb megy: ' + sent);
ok(r.done === 2 && r.waiting === 0, 'minden kész: ' + JSON.stringify(r));
ok((await q.store.all()).every(j => j.blob === null), 'a kész feladat nem tartja a képet');
sent.length = 0; await q.drain(good); ok(sent.length === 0, 'kész feladatot nem tölt újra');

// változott tartalom (más sha1) újra sorba áll, ugyanaz nem
q = FF.createQueue(FF.memoryStore(), clock);
await q.enqueue(mk('work', 'p', 'f', { sha1: 'aa' })); await q.drain(good);
await q.enqueue(mk('work', 'p', 'f', { sha1: 'aa' })); ok((await q.summary()).waiting === 0, 'azonos tartalom: nem tölt újra');
await q.enqueue(mk('work', 'p', 'f', { sha1: 'bb' })); ok((await q.summary()).waiting === 1, 'változott tartalom: újra sorba áll');

// hiba, újrapróbálás várakozással
q = FF.createQueue(FF.memoryStore(), clock); let fails = 2, calls = 0;
const flaky = { upload: async () => { calls++; if (fails-- > 0) throw new Error('hálózat'); } };
await q.enqueue(mk('work', 'p', 'g'));
r = await q.drain(flaky); ok(r.waiting === 1 && calls === 1, '1. hiba: vár');
r = await q.drain(flaky); ok(calls === 1, 'a várakozási idő előtt nem próbál újra');
t += 1100; r = await q.drain(flaky); ok(calls === 2 && r.waiting === 1, '2. hiba: tovább vár');
t += 2100; r = await q.drain(flaky); ok(calls === 3 && r.done === 1, '3. próbára sikerül: ' + JSON.stringify(r));

// végleges hiba, kézi újrapróba
q = FF.createQueue(FF.memoryStore(), clock); const dead = { upload: async () => { throw new Error('403'); } };
await q.enqueue(mk('work', 'p', 'h'));
for (let i = 0; i < FF.MAX_TRIES + 2; i++) { t += 70000; await q.drain(dead); }
r = await q.summary(); ok(r.failed === 1 && r.waiting === 0, 'MAX_TRIES után failed: ' + JSON.stringify(r));
ok((await q.store.all())[0].error === '403', 'hibaüzenet megmarad');
await q.retryFailed(); r = await q.summary(); ok(r.waiting === 1 && r.failed === 0, 'kézi újrapróba visszaállítja');
await q.drain(good); ok((await q.summary()).done === 1, 'újrapróba után feltöltődik');
await q.clearDone(); ok((await q.summary()).total === 0, 'clearDone');

// transport nincs kész: a feladat várakozik, nem fogy el a próbálkozás
q = FF.createQueue(FF.memoryStore(), clock); let ready = false, up = 0;
const gated = { ready: async () => ready, upload: async () => { up++; } };
await q.enqueue(mk('work', 'p', 'i'));
for (let i = 0; i < 10; i++) await q.drain(gated);
r = await q.summary(); ok(up === 0 && r.waiting === 1 && (await q.store.all())[0].tries === 0, 'nincs kész transport: vár, próbaszám nem nő');
ready = true; await q.drain(gated); ok(up === 1, 'ha kész, feltölt');

// párhuzamos drain nem tölt kétszer
q = FF.createQueue(FF.memoryStore(), clock); let n = 0; const slow = { upload: async () => { n++; await new Promise(r => setTimeout(r, 20)); } };
await q.enqueue(mk('work', 'p', 'j')); await Promise.all([q.drain(slow), q.drain(slow), q.drain(slow)]); ok(n === 1, 'egyszerre egy drain fut: ' + n);

// sha1 ismert értékkel
ok(await FF.sha1Hex(new TextEncoder().encode('abc')) === 'a9993e364706816aba3e25717850c26c9cd0d89d', 'sha1("abc")');
console.log(bad ? bad + ' hiba' : 'minden teszt rendben'); process.exit(bad ? 1 : 0);
