// Az A26-specifikus rész (arculat) külön a közös magtól: a web.js csak innen olvassa a nevet és a logót.
window.VB_BRAND = { name: 'Auto26', logo: '../logo.png',
  // az érdeklődők állapotai (az A26 szerint módosítható; később a `settings` táblából)
  costTypes: ['Mosás, takarítás', 'Polírozás, fényezés', 'Karosszéria', 'Szerviz, alkatrész', 'Gumi', 'Diagnosztika', 'Okmány, vizsga', 'Egyéb'],
  returnReasons: ['Túl magas ár', 'Nincs érdeklődés', 'Műszaki / állapotbeli ok', 'Az eladó meggondolta magát', 'Az eladó máshol adja el', 'Egyéb'],
  leadStatuses: ['Új', 'Felvettük a kapcsolatot', 'Megtekintés', 'Ajánlat', 'Szerződés', 'Elveszett'] };
