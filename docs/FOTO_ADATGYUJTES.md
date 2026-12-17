# Fotók gyűjtése az automatikus fotójavításhoz

*Kinek szól: az Auto26 kollégáinak, akik a hirdetési fotókat szerkesztik. Nem kell hozzá informatikai tudás.*

## Mire kell?
Szeretnénk egy kis programot, amely **magától úgy javítja ki a fotókat, ahogy ti kézzel szoktátok** (fény, kontraszt, szín, fehéregyensúly). Ezt példákból tanulja meg: minden példa egy **eredeti** és egy **általatok szerkesztett** kép ugyanarról a felvételről. Minél több és változatosabb pár van, annál jobban fog hasonlítani a ti munkátokra.

A program a **saját gépeteken, a böngészőben** fog futni, a képek nem mennek ki sehova. A példákat csak egyszer, a betanításhoz kérjük el tőletek.

## 1. Mennyi és milyen kép kell?
- **Első körben 200–300 pár** (egy pár = eredeti + szerkesztett). Ha több van, jó; 100 alatt még nem érdemes elkezdeni.
- **Változatos legyen**, ne a legszebbeket válogassátok ki, hanem azt, ami a napi munka:
  - külső, belső és részletfotó is (kb. 50 / 30 / 20 %),
  - napos, felhős és beltéri (csarnok, árnyék) fény,
  - világos, sötét és színes autók (fehér, fekete, ezüst, piros, kék…),
  - különböző telefonok / gépek, ha többel dolgoztok.
- Legalább **20–30 különböző autó** legyen, ne egy autóról sok kép.

## 2. Az eredeti képek
- A **telefonról vagy gépről átmásolt, eredeti fájl** kell (JPG vagy HEIC), **nem** a Messengeren, WhatsAppon vagy e-mailben küldött változat: azok tömörítettek, és elvész belőlük az információ.
- iPhone-ról: AirDrop vagy USB (Fotók → Importálás), ne „Közös album" kicsinyítve.
- **Ne legyen rajtuk semmilyen szűrő vagy javítás**, a telefon automatikus javítása (HDR, „Auto") még rendben van, csak a ti szerkesztésetek ne.

## 3. A szerkesztett képek
- Ugyanaz a felvétel, **csak szín- és fényjavítással** (expozíció, kontraszt, árnyékok/fények, fehéregyensúly, telítettség, élesség).
- **Vágás, kiegyenesítés, háttércsere, retusálás (karc, rendszám eltüntetése)** nélkül, vagy ha ez nélkül nem megy, külön jelezzétek (lásd a 6. pontot). A program a színt és a fényt tanulja, a vágás összezavarná.
- **Végleges, elfogadott** javítás legyen, olyan, amit hirdetésre feltennétek. A „félkész" próbálkozás ne kerüljön bele.
- Maximális minőségben exportáljátok (JPG, 90 % fölött), a méretet **ne csökkentsétek**.
- Ha **többen szerkesztetek eltérő stílusban**, az nem baj, de jelezzétek, ki melyik képet csinálta (lásd 4. pont). Ha egységes az Auto26 stílusa, azt szeretnénk megtanulni.

## 4. Mappák és fájlnevek
Minden autó egy mappa. A mappa neve **egy sorszám, ne a rendszám**: `A001`, `A002`, … (a rendszám személyes adatnak számíthat, ne szerepeljen névben).

```
A001/
  kulso_01_eredeti.jpg
  kulso_01_szerkesztett.jpg
  kulso_02_eredeti.jpg
  kulso_02_szerkesztett.jpg
  belso_01_eredeti.jpg
  belso_01_szerkesztett.jpg
  reszlet_01_eredeti.jpg
  reszlet_01_szerkesztett.jpg
```

Szabályok:
- A két fájl neve **pontosan egyezzen**, csak a végén különbözzön: `_eredeti` / `_szerkesztett`.
- A típus: `kulso`, `belso` vagy `reszlet` (pl. műszerfal, kerék, kopott váltó).
- A szerkesztő neve a mappa végén: `A001_Anna`. Ha nem akarjátok, elég az `A001`.

## 5. Ha van szerkesztési fájl vagy beállítás, az még jobb
A program ebből tanul a legpontosabban, mert nem a képek különbségéből kell kitalálnia, mit csináltatok.
- **Lightroom (vagy Camera Raw):** a kép mellé mentett `.xmp` fájlt (vagy Fotó → Beállítások exportálása) tegyétek a kép mellé ugyanazzal a névvel.
- **Capture One, Photoshop, Snapseed, Fotók (iPhone/Mac), Canva…:** itt nincs ilyen fájl, nem baj, a két kép elég. Írjátok meg, melyiket használjátok.

## 6. Ha vágtatok, kiegyenesítettetek vagy egyebet csináltatok
Tegyétek a képeket **külön mappába**: `A001/extra/` – és tegyetek mellé egy rövid `megjegyzes.txt`-t, hogy mi történt (pl. „vágva 4:3-ra, kiegyenesítve"). Ezeket nem használjuk a színtanuláshoz, de megnézzük, érdemes-e erre is megoldást adni.

## 7. Adatvédelem
- Csak **Auto26 saját, eladásra szánt autóinak** a fotói. Magánszemély arca, kézzel írt papír, forgalmi, okmány **ne** legyen a képeken (ha mégis, azt a képet hagyjátok ki).
- A rendszám a képen maradhat (a hirdetésen is látszik, a program nem olvassa ki), de **fájlnévben és mappanévben nem**.
- A mappát **csak privát módon** adjátok át (megosztott felhő-mappa a fejlesztőnek, vagy egy tömörített fájl). **Nem kerül GitHubra, nem megy nyilvános szolgáltatásnak, és a tanítás után törlődik** (a program csak a megtanult beállításokat tartja meg, a képeket nem).
- Előtte az **Auto26 vezetőjének jóvá kell hagynia**, hogy a saját fotóik felhasználhatók erre.

## 8. Ellenőrzőlista beküldés előtt
- [ ] Legalább 200 pár, legalább 20 autó, külső + belső + részlet is.
- [ ] Az eredeti fájl **közvetlenül a telefonról/gépről** jött, nem csevegőből.
- [ ] A szerkesztett fájl csak szín/fény javítás, vágás nélkül, nagy felbontásban.
- [ ] A két fájl neve egyezik, a végén `_eredeti` / `_szerkesztett`.
- [ ] A mappanevekben nincs rendszám.
- [ ] Nincs rajtuk személy, okmány.
- [ ] Ha van XMP vagy más beállításfájl, a kép mellett van.

## 9. Négy kérdés, kérjük, válaszoljatok
1. Milyen programmal szerkesztetek (Lightroom, Snapseed, Fotók, más)?
2. Hányan szerkesztetek, és egységes-e a stílus?
3. Szoktatok **vágni, kiegyenesíteni, hátteret cserélni**? Ha igen, mennyire gyakran?
4. Mi az, ami **a leggyakrabban kell javítani** (sötét belső, kék árnyalat, túl világos ég, matt színek…)?

## Mi lesz ezután?
A példákból betanítunk egy kicsi modellt. Először **ti is kipróbáljátok** a saját új fotóitokon, és megmutatjuk az előtte/utána nézetet. Csak akkor kerül be a fotószerkesztőbe, ha a végeredményt jónak találjátok. A kézi finomhangolás (csúszkák) természetesen megmarad.

Kérdés esetén Botit keressétek.
