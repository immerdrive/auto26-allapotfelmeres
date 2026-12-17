// Az Auto26 gépjármű állapotfelmérő lap tartalma (a papír lap alapján).
// A felszereltségi listák duplikátumai (a papíron többször szerepeltek) egyszer szerepelnek.

// A listák és a sorrend a hasznaltauto.hu admin teljes felszereltség-listáját követik (oszlopokon lefelé olvasva),
// a feliratok egyeznek vele, a nyelvtani hibát kivéve („keveset futott” helyesen; a hasznaltauto.hu-n „futtott”: ezt a Chrome-bővítmény kezeli le a háttérben).
window.SECTIONS = {
  muszaki: {
    title: 'Műszaki felszereltség',
    groups: [
      { name: 'Klíma', radio: true, key: 'klima', items: [
        'nincs','manuális klíma','automata klíma','digitális klíma','digitális kétzónás klíma',
        'digitális többzónás klíma','hőszivattyús klíma'
      ]},
      { items: [
        '4WS (összkerékkormányzás)','állítható felfüggesztés','állítható kormány','automatikus hengerlekapcsolás','centrálzár',
        'chiptuning','EDC (elektronikus lengéscsillapítás vezérlés)',
        'elektromos ablak elöl','elektromos ablak hátul','elektromos tükör','fedélzeti komputer','fűthető tükör',
        'HUD / Head-Up Display','HUD / Head-Up Display kiterjesztett valóság funkcióval','kerámia féktárcsák','kétoldali tolóajtó',
        'kormányváltó','könnyűfém felni','króm felni','pót üzemanyagtartály','részecskeszűrő',
        'riasztó','sebességfüggő szervokormány','sperr differenciálmű','sportfutómű','sportülések',
        'start-stop/motormegállító rendszer','szervokormány','színezett üveg','tolóajtó','tolótető - elektromos',
        'tolótető (napfénytető)','vonóhorog','vonóhorog - elektromosan kihajtható','vonóhorog - levehető fejjel'
      ]}
    ]
  },
  kenyelmi: {
    title: 'Kényelmi felszereltség',
    groups: [{ items: [
      '230 V csatlakozó hátul','360 fokos kamerarendszer','ajtószervó','Alcantara kárpit','állítható combtámasz',
      'állítható hátsó ülések','álló helyzeti klíma','állófűtés','automatikusan sötétedő belső tükör',
      'automatikusan sötétedő külső tükör','bőr belső','bőr-szövet huzat','bőrkormány','deréktámasz',
      'digitális műszeregység','dönthető utasülések','elektromos csomagtérajtó-mozgatás',
      'elektromos ülésállítás utasoldal','elektromos ülésállítás vezetőoldal','elektromosan állítható fejtámlák',
      'elektromosan behajtható külső tükrök','elektronikus futómű hangolás','első-hátsó parkolóradar','faberakás',
      'full extra','fűthető ablakmosó fúvókák','fűthető első és hátsó ülések','fűthető első ülés','fűthető kormány',
      'fűtőszálas szélvédő','garázsajtó távirányító','gesztusvezérlés','hangvezérlés','hűthető kartámasz',
      'hűthető kesztyűtartó','középső kartámasz','kulcs nélküli indítás','kulcsnélküli nyitórendszer',
      'masszírozós ülés','memóriás utasülés','memóriás vezetőülés','multifunkciós kormánykerék','műbőr-kárpit',
      'plüss kárpit','távirányítással ledönthető hátsó üléstámla','távolsági fényszóró asszisztens','tolatókamera',
      'tolatóradar','üléshűtés/szellőztetés','ülésmagasság állítás','velúr kárpit'
    ]}]
  },
  biztonsagi: {
    title: 'Biztonsági felszereltség',
    groups: [{ items: [
      'ABS (blokkolásgátló)','ADS (adaptív lengéscsillapító)','ARD (automatikus távolságtartó)','ASR (kipörgésgátló)',
      'automata fényszórókapcsolás','automata távfény','automatikus segélyhívó','beépített gyerekülés',
      'bekanyarodási asszisztens','bekanyarodási segédfény','bi-xenon fényszóró','bukócső','bukólámpa','csomag rögzítő',
      'defekttűrő abroncsok','EBD/EBV (elektronikus fékerő-elosztó)','EDS (elektronikus differenciálzár)',
      'éjjellátó asszisztens','elektronikus rögzítőfék','esőszenzor','ESP (menetstabilizátor)',
      'fáradtságérzékelő','fékasszisztens','fényszóró magasságállítás','fényszórómosó','függönylégzsák','GPS nyomkövető',
      'guminyomás-ellenőrző rendszer','gyalogos légzsák','hátsó fejtámlák','hátsó keresztirányú forgalomra figyelmeztetés',
      'hátsó oldal légzsák','holttér-figyelő rendszer','indításgátló (immobiliser)','ISOFIX rendszer','kanyarkövető fényszóró',
      'kiegészítő fényszóró','kikapcsolható légzsák','koccanásgátló','ködlámpa','középső légzsák elöl','LED fényszóró',
      'LED mátrix fényszóró','lejtmenet asszisztens','menetfény','MSR (motorféknyomaték szabályzás)',
      'oldallégzsák','parkolóasszisztens','rablásgátló','radaros fékasszisztens','sávtartó rendszer','sávváltó asszisztens',
      'sebességváltó zár','tábla-felismerő funkció','távolságtartó tempomat','tempomat','térdlégzsák','utasoldali légzsák',
      'ütközés veszélyre felkészítő rendszer','vészfék asszisztens','vezetőoldali légzsák','visszagurulás-gátló','xenon fényszóró'
    ]}]
  },
  multimedia: {
    title: 'HiFi és multimédia',
    groups: [{ items: [
      '1 DIN','2 DIN','2 hangszóró','4 hangszóró','5 hangszóró','6 hangszóró','7 hangszóró','8 hangszóró','9 hangszóró',
      '10 hangszóró','11 hangszóró','12 hangszóró','analóg TV tuner','Android Auto','Apple CarPlay','autótelefon',
      'AUX csatlakozó','bluetooth-os kihangosító',
      'CD tár','CD-s autórádió','DVB tuner','DVB-T tuner','DVD','érintőkijelző','erősítő','erősítő kimenet',
      'fejtámlamonitor','FM transzmitter','GPS (navigáció)','gyári erősítő','HDMI bemenet','Hi-Fi',
      'iPhone/iPod csatlakozó','kihangosító','kormányra szerelhető távirányító','kormányról vezérelhető hifi',
      'mélynyomó','memóriakártya-olvasó','merevlemez','mikrofon bemenet','MP3 lejátszás','MP4 lejátszás',
      'multifunkcionális kijelző','rádió','rádiós magnó','távirányító','tetőmonitor','tolatókamera bemenet','TV',
      'USB csatlakozó','vezeték nélküli telefontöltés','WiFi Hotspot','WMA lejátszás'
    ]}]
  },
  kiegeszito: {
    title: 'Kiegészítő felszereltség',
    groups: [{ items: [
      'defektjavító készlet','otthoni hálózati töltő','pótkerék','tetőcsomagtartó','tetőre szerelhető kerékpártartó',
      'Type2 töltőkábel','vonóhorgos kerékpártartó'
    ]}]
  },
  egyeb: {
    title: 'Egyéb információk',
    groups: [{ items: [
      'ÁFA visszaigényelhető','amerikai modell','autóbeszámítás lehetséges','azonnal elvihető','bemutató jármű',
      'első forgalomba helyezés Magyarországon','első tulajdonostól','frissen szervizelt',
      'garanciális','garantált km futás','garázsban tartott','hölgy tulajdonostól','jobbkormányos','keveset futott',
      'második tulajdonostól','motorbeszámítás lehetséges',
      'mozgássérült','nem dohányzó','rendelhető','rendszeresen karbantartott','taxi','törzskönyv',
      'végig vezetett szervizkönyv','vezetett szervizkönyv'
    ]}]
  }
};
// az „Egyéb” lépés két rovatot mutat egy oldalon (a tárolás rovatonként külön marad)
window.PAGE_SECTIONS = { egyeb: ['kiegeszito', 'egyeb'] };
window.pageSecs = id => window.PAGE_SECTIONS[id] || (window.SECTIONS[id] ? [id] : []);
// a régi tárolás átvétele: a pilotban a kiegészítő felszereltség a „multimedia” rovatban volt; néhány felirat is változott
// (a jelölések azonosítója a felirat szövegéből készül, ezért az átnevezett elemeket át kell kötni)
// régi azonosító → új (rovat/azonosító); a migrateChecks (app.js) használja
window.CHECK_REMAP = {
  'multimedia/defektjavito_keszlet': 'kiegeszito/defektjavito_keszlet', 'multimedia/otthoni_halozati_tolto': 'kiegeszito/otthoni_halozati_tolto',
  'multimedia/potkerek': 'kiegeszito/potkerek', 'multimedia/tetocsomagtarto': 'kiegeszito/tetocsomagtarto',
  'multimedia/tetore_szerelheto_kerekpartarto': 'kiegeszito/tetore_szerelheto_kerekpartarto',
  'multimedia/type2_toltokabel': 'kiegeszito/type2_toltokabel', 'multimedia/vonohorgos_kerekpartarto': 'kiegeszito/vonohorgos_kerekpartarto',
  'multimedia/multifunkcios_kijelzo': 'multimedia/multifunkcionalis_kijelzo',
  'biztonsagi/gumiabroncsnyomas_ellenorzo_rendszer': 'biztonsagi/guminyomas_ellenorzo_rendszer'
};

const YN = (a, b) => [a, b];
// lenyíló listák értékkészlete (a beírt egyedi érték is megengedett)
// FIGYELEM: a kivitel és az üzemanyag lista nem a hasznaltauto hivatalos listájából van, egyeztetni kell
const BODY_TYPES = ['Cabrio', 'Coupe', 'Egyterű', 'Ferdehátú', 'Kisbusz', 'Kombi', 'Lépcsőshátú', 'Pickup', 'Sedan', 'Sport', 'Terepjáró', 'Városi terepjáró (crossover)', 'Egyéb'];
const FUELS = ['Benzin', 'Dízel', 'Benzin/Gáz', 'Hibrid (benzin)', 'Hibrid (dízel)', 'Plug-in hibrid', 'Elektromos', 'LPG', 'CNG', 'Hidrogén', 'Egyéb'];
const COLORS = ['Fehér', 'Fekete', 'Szürke', 'Ezüst', 'Kék', 'Piros', 'Bordó', 'Zöld', 'Barna', 'Bézs', 'Sárga', 'Narancs', 'Lila', 'Arany', 'Egyéb'];
// kötelező alapadatok: az összegzés jelzi, ha hiányoznak
window.REQUIRED = ['plate', 'vin', 'make', 'model', 'year', 'fuel', 'km', 'gearbox', 'mot_valid'];

// Űrlap mezők oldalanként. type: text | number | date | seg | area
window.FORMS = {
  azonosito: [
    { k: 'plate', label: 'Rendszám', type: 'plate', ph: 'ABC-123 vagy AA BC-123' },
    { k: 'vin', label: 'Alvázszám (VIN)', type: 'vin', ph: '17 karakter' },
    { k: 'make', label: 'Gyártmány', type: 'combo', strict: true, opts: () => MAKES.map(m => m[0]), ph: 'Kezdd el gépelni, pl. Skoda' },
    { k: 'model', label: 'Modell', type: 'combo', strict: true, opts: f => (MAKES.find(m => m[0] === f.make) || [0, 0, []])[2], ph: 'Válassz vagy gépelj' },
    { k: 'trim', label: 'Felszereltségi szint', type: 'text', ph: 'pl. Style, Titanium, M Sport', note: f => typeof trimNote === 'function' ? trimNote(f) : '' },
    { k: 'year', label: 'Évjárat', type: 'yearmonth' },
    { k: 'body', label: 'Kivitel', type: 'combo', strict: true, opts: BODY_TYPES, ph: 'Válassz vagy gépelj' },
    { k: 'fuel', label: 'Üzemanyag', type: 'combo', strict: true, opts: FUELS, ph: 'Válassz vagy gépelj' },
    { k: 'kw', label: 'Teljesítmény', type: 'number', unit: 'kW', max: 1500, note: f => f.kw ? `≈ ${Math.round(f.kw * 1.35962)} LE` : '' },
    { k: 'ccm', label: 'Hengerűrtartalom', type: 'number', unit: 'cm³', max: 9999 },
    { k: 'color', label: 'Szín', type: 'combo', strict: true, opts: COLORS, ph: 'Válassz vagy gépelj' },
    { k: 'km', label: 'Km számláló állása', type: 'number', unit: 'km', max: 2000000, group: true },
    { k: 'gearbox', label: 'Váltó típusa', type: 'seg', opts: ['Mechanikus', 'Automata'] },
    { k: 'owners', label: 'Tulajdonosok száma', type: 'pick', opts: Array.from({ length: 20 }, (_, i) => String(i + 1)) },
    { k: 'insurance', label: 'Biztosítás', type: 'seg', opts: YN('van', 'nincs') },
    { k: 'hu', label: 'Magyarországi', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'vignette', label: 'Van autópálya-matrica?', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'inspector', label: 'Felmérő', type: 'text', ph: 'A felmérő neve' }
  ],
  dokumentumok: [
    { k: 'doc_reg', label: 'Forgalmi engedély', type: 'seg', opts: YN('van', 'nincs') },
    { k: 'doc_reg_valid', label: 'Érvényesség dátuma', type: 'date' },
    { k: 'mot_valid', label: 'Műszaki vizsga érvényes', type: 'date', note: f => f.mot_valid ? '' : '⚠ Nincs kitöltve – írd be a forgalmiból (kézzel írt dátum, a forgalmi-olvasó nem olvassa ki)' },
    { k: 'doc_title', label: 'Törzskönyv', type: 'seg', opts: YN('van', 'nincs') },
    { k: 'doc_title_why', label: 'Ha nincs, miért nincs', type: 'text', showIf: f => f.doc_title === 'nincs' },
    { k: 'doc_service', label: 'Szervizkönyv', type: 'seg', opts: YN('van', 'nincs') },
    { k: 'doc_service_until', label: 'Meddig van vezetve', type: 'date', showIf: f => f.doc_service === 'van' },
    { k: 'serviced', label: 'Rendszeresen szervizelt', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'last_service_km', label: 'Utolsó szervíz', type: 'number', unit: 'km', max: 2000000, group: true }
  ],
  tisztasag: [
    { k: 'cl_exterior', label: 'Külseje', type: 'seg', opts: ['tiszta', 'enyhén szennyezett', 'erősen szennyezett'] },
    { k: 'cl_cabin', label: 'Utastér', type: 'seg', opts: ['megfelelő', 'enyhén szennyezett', 'erősen szennyezett'] },
    { k: 'cl_seats', label: 'Ülés / kárpitozás', type: 'seg', opts: ['megfelelő', 'enyhén szennyezett', 'erősen szennyezett', 'sérült'] },
    { k: 'cl_trunk', label: 'Csomagtér', type: 'seg', opts: ['megfelelő', 'enyhén szennyezett', 'erősen szennyezett', 'nem ellenőrizhető'] },
    { k: 'cl_engine', label: 'Motortér', type: 'seg', opts: ['megfelelő', 'szennyezett'] },
    { k: 'cl_other', label: 'Egyéb (tisztaság)', type: 'area' }
  ],
  muszakiallapot: [
    { k: 'tc_lights', label: 'Világítóberendezések külső-belső', type: 'seg', opts: ['megfelelő', 'hibás'] },
    { k: 'tc_lights_note', label: 'Egyéb', type: 'text', showIf: f => f.tc_lights === 'hibás' },
    { k: 'tc_hvac', label: 'Hűtés/fűtés szemrevételezése', type: 'seg', opts: ['megfelelő', 'hibás'] },
    { k: 'tc_hvac_note', label: 'Egyéb', type: 'text', showIf: f => f.tc_hvac === 'hibás' },
    { k: 'tc_dash', label: 'Műszerfal hibaüzenet', type: 'seg', opts: ['van', 'nincs'] },
    { k: 'tc_dash_note', label: 'Ha igen, micsoda', type: 'text', showIf: f => f.tc_dash === 'van' },
    { k: 'tc_brakes', label: 'Fékbetétek, féktárcsák', type: 'seg', opts: ['megfelelő', 'cserére szorul'] },
    { k: 'tc_chassis', label: 'Futómű állapota', type: 'seg', opts: ['megfelelő', 'hibás'] },
    { k: 'tc_chassis_note', label: 'Hiba leírása', type: 'text', showIf: f => f.tc_chassis === 'hibás' },
    { k: 'tc_shocks', label: 'Lengéscsillapító állapota', type: 'seg', opts: ['megfelelő', 'hibás'] },
    { k: 'tc_shocks_note', label: 'Hiba leírása', type: 'text', showIf: f => f.tc_shocks === 'hibás' },
    { k: 'tc_other', label: 'Egyéb (műszaki állapot)', type: 'area' }
  ],
  szerviz: [
    { k: 'service_history', label: 'Szervíztörténet', type: 'area', rows: 5 }
  ],
  gumi: [
    { k: 'tire_type', label: 'Autón lévő abroncsok', type: 'seg', opts: ['nyári', 'téli', '4 évszakos'] },
    { k: 'tire_brand', label: 'Gyártmány', type: 'text' },
    { k: 'tire_size', label: 'Méret', type: 'tire', ph: '205/55 R16' },
    { k: 'spare', label: 'Pótkerék', type: 'seg', opts: YN('van', 'nincs') },
    { k: 'spare_match', label: 'Többi abronccsal megegyező', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'rim', label: 'Keréktárcsa', type: 'seg', opts: ['lemez', 'könnyűfém'] },
    { k: 'set2', label: 'Második garnitúra van', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'set2_rim', label: 'Második garnitúra felnin van', type: 'seg', opts: YN('igen', 'nem'), showIf: f => f.set2 === 'igen' },
    { k: 'tread', label: 'Gumiabroncs profilmélység megfelelő', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'tire_bad', label: 'Gumiabroncs hibás', type: 'seg', opts: YN('igen', 'nem') },
    { k: 'tire_other', label: 'Egyéb (gumiabroncsok, felnik)', type: 'area' }
  ]
};

window.DAMAGE_SUBS = ['Karc', 'Horpadás', 'Festékhiba', 'Rozsda', 'Repedés / törés', 'Egyéb'];
// belső tér (kopás, szakadás…): a telepi felmérés „Belső” nézetén
window.DAMAGE_SUBS_INT = ['Szakadt', 'Kopott', 'Folt', 'Karc', 'Törött', 'Hiányzik', 'Égésnyom', 'Egyéb'];
// a sérülés mérete (nem cm-pontos; q19)
window.DAMAGE_SIZES = ['Kicsi', 'Közepes', 'Nagy'];
// a pilot régi típusnevei → az új lista (q20); a „Hiányzik” az Egyéb lesz, a megjegyzésben megmarad
window.DAMAGE_SUB_MAP = { 'Lepattogzás': 'Festékhiba', 'Törés / repedés': 'Repedés / törés' };

window.PAGES = [
  { id: 'alap', title: 'Alapadatok', short: 'Alap' },
  { id: 'telepi', title: 'Telepi felmérés', short: 'Telepi' },
  { id: 'muszaki', title: 'Műszaki felszereltség', short: 'Műszaki' },
  { id: 'kenyelmi', title: 'Kényelmi felszereltség', short: 'Kényelmi' },
  { id: 'biztonsagi', title: 'Biztonsági felszereltség', short: 'Biztonsági' },
  { id: 'multimedia', title: 'HiFi és multimédia', short: 'HiFi' },
  { id: 'egyeb', title: 'Kiegészítő felszereltség és egyéb információk', short: 'Egyéb' },
  { id: 'osszegzes', title: 'Összegzés', short: 'Összegzés' }
];
// a telepi felmérés lapfülei: jelölések (rétegvastagság / sérülés, külső / belső), gumik, állapot, szerviz
window.TELEPI_TABS = [['jelol', 'Jelölések'], ['gumi', 'Gumik'], ['allapot', 'Állapot'], ['szerviz', 'Szerviz']];

// ---- diktált szám: „százöt” → 105 (a hangfelismerés számjegyet vagy szót ad) ----
window.huNumber = text => {
  const t = String(text || '').toLowerCase();
  const ds = t.match(/\d+/g); if (ds) return +ds.join('');
  const s = t.replace(/[^a-záéíóöőúüű]/g, '');
  const U = { egy: 1, egyet: 1, kettő: 2, két: 2, három: 3, négy: 4, öt: 5, hat: 6, hét: 7, nyolc: 8, kilenc: 9 };
  const T = { tizen: 10, tíz: 10, huszon: 20, húsz: 20, harminc: 30, negyven: 40, ötven: 50, hatvan: 60, hetven: 70, nyolcvan: 80, kilencven: 90 };
  const Tk = Object.keys(T).sort((a, b) => b.length - a.length);
  const below = x => {                     // 0–999 szóból; null, ha nem értjük
    let n = 0; const m = x.match(/^(egy|két|kettő|három|négy|öt|hat|hét|nyolc|kilenc)?száz/);
    if (m) { n = (m[1] ? U[m[1]] : 1) * 100; x = x.slice(m[0].length); }
    const k = Tk.find(k => x.startsWith(k)); if (k) { n += T[k]; x = x.slice(k.length); }
    if (!x) return n;
    return x in U ? n + U[x] : null;
  };
  if (!s) return null;
  const i = s.indexOf('ezer');
  if (i < 0) { const n = below(s); return n || null; }
  const head = s.slice(0, i), rest = s.slice(i + 4);
  const a = head ? below(head) : 1, b = rest ? below(rest) : 0;
  return a == null || b == null ? null : a * 1000 + b;
};

// ---- alvázszám (VIN) ellenőrzése: ISO 3779 ----
// 17 karakter: nagybetű és szám, de I, O, Q nem lehet. 1–3: gyártó (WMI), 4–9: jármű jellemzői (a 9. az
// ellenőrzőszám), 10: modellév, 11: gyár, 12–17: sorszám (ISO szerint a 14–17. szám). Az ellenőrzőszám
// (9. karakter) csak Észak-Amerikában (1–5-tel kezdődő VIN) kötelező; Európában nem, ott csak megerősítés.
window.vinCheck = v => {
  v = String(v || '');
  const r = { len: v.length === 17, chars: /^[A-HJ-NPR-Z0-9]*$/.test(v) };
  r.valid = r.len && r.chars;
  if (!r.valid) return r;
  const T = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
  const W = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = [...v].reduce((s, c, i) => s + (/\d/.test(c) ? +c : T[c]) * W[i], 0) % 11;
  r.expected = sum === 10 ? 'X' : String(sum);
  r.checkOk = v[8] === r.expected;
  r.checkRequired = /^[1-5]/.test(v);          // Észak-Amerika
  r.last4Num = /^\d{4}$/.test(v.slice(13));    // ISO 3779: a sorszám utolsó 4 karaktere szám
  return r;
};
