// Az A26-specifikus szerződéssablonok (adat, nem kód). FIGYELEM: ezek MINTA szövegek, nem jogi szövegek, csak az elrendezés és a mezők
// kipróbálására valók (`sample: true` → a lapon „MINTA SZÖVEG” vízjel). Az Auto26 jóváhagyott szövegével kell őket cserélni (q17);
// a szöveget nem mi írjuk. A jelölők: {{kulcs}} (lásd `szerzodes.js` LABELS), a személyes mezők (lakcím, okmányszám…) pontozott vonalat kapnak.
window.VB_CONTRACTS = { templates: [
  { id: 'consignment-minta', kind: 'consignment', title: 'Bizományi szerződés', sample: true, blocks: [
    { h: '1. A szerződő felek' },
    { p: 'Bizományba adó (Tulajdonos): {{seller.name}}, lakcím: {{seller.address}}, személyi igazolvány száma: {{seller.id_number}}, telefon: {{seller.phone}}, e-mail: {{seller.email}}.' },
    { p: 'Bizományos: {{company.name}}, székhely: {{company.address}}, adószám: {{company.tax_no}}.' },
    { h: '2. A bizományba adott gépjármű' },
    { p: '{{car.make}} {{car.model}}, rendszám: {{car.plate}}, alvázszám: {{car.vin}}, évjárat: {{car.year}}, futásteljesítmény: {{car.km}}.' },
    { h: '3. Az értékesítés feltételei' },
    { li: 'Minta szöveg: a bizományos a gépjárművet a Tulajdonos nevében és javára, legalább {{deal.price}} ({{deal.price_words}}) áron értékesíti.' },
    { li: 'Minta szöveg: a bizomány időtartama {{consignment.start}} és {{consignment.until}} között áll fenn.' },
    { li: 'Minta szöveg: a bizományi díj (jutalék): {{consignment.commission}}.' },
    { li: 'Minta szöveg: megjegyzés: {{deal.note}}.' },
    { h: '4. Záró rendelkezések' },
    { p: 'Minta szöveg. Ide kerül az Auto26 jóváhagyott záró szövege. Kelt: {{deal.place}}, {{deal.date}}' },
    { sig: ['Bizományba adó', 'Bizományos'] }] },
  { id: 'sale-minta', kind: 'sale', title: 'Adásvételi szerződés', sample: true, blocks: [
    { h: '1. A szerződő felek' },
    { p: 'Eladó: {{seller.name}}, lakcím: {{seller.address}}, személyi igazolvány száma: {{seller.id_number}}.' },
    { p: 'Vevő: {{buyer.name}}, lakcím: {{buyer.address}}, személyi igazolvány száma: {{buyer.id_number}}, telefon: {{buyer.phone}}, e-mail: {{buyer.email}}.' },
    { p: 'Közreműködő bizományos: {{company.name}}, székhely: {{company.address}}, adószám: {{company.tax_no}}.' },
    { h: '2. Az adásvétel tárgya' },
    { p: '{{car.make}} {{car.model}}, rendszám: {{car.plate}}, alvázszám: {{car.vin}}, évjárat: {{car.year}}, futásteljesítmény: {{car.km}}.' },
    { h: '3. Vételár és fizetés' },
    { li: 'Minta szöveg: a vételár {{deal.price}} ({{deal.price_words}}).' },
    { li: 'Minta szöveg: foglaló: {{deal.deposit}}. Fizetési mód: {{deal.payment}}.' },
    { li: 'Minta szöveg: megjegyzés: {{deal.note}}.' },
    { h: '4. Záró rendelkezések' },
    { p: 'Minta szöveg. Ide kerül az Auto26 jóváhagyott záró szövege. Kelt: {{deal.place}}, {{deal.date}}' },
    { sig: ['Eladó', 'Vevő'] }] },
  { id: 'settlement-minta', kind: 'settlement', title: 'Elszámolás a tulajdonossal', sample: true, blocks: [
    { h: '1. Az elszámolás tárgya' },
    { p: 'Tulajdonos: {{seller.name}}, lakcím: {{seller.address}}, bankszámlaszám: {{seller.bank}}.' },
    { p: 'Gépjármű: {{car.make}} {{car.model}}, rendszám: {{car.plate}}, alvázszám: {{car.vin}}.' },
    { h: '2. Az összegek' },
    { li: 'Minta szöveg: eladási ár: {{settlement.price}}.' },
    { li: 'Minta szöveg: bizományi díj (jutalék): {{settlement.commission}}.' },
    { li: 'Minta szöveg: a tulajdonosra terhelt költségek: {{settlement.costs}}.' },
    { li: 'Minta szöveg: a tulajdonosnak kifizetendő összeg: {{settlement.payout}}.' },
    { h: '3. Záró rendelkezések' },
    { p: 'Minta szöveg. Ide kerül az Auto26 jóváhagyott szövege. Kelt: {{deal.place}}, {{deal.date}} Kiállító: {{company.name}}.' },
    { sig: ['Tulajdonos', 'Bizományos'] }] }
] };
