// ─── B2 · TİPİK KULLANIM KALIPLARI ───────────────────────────────────────────────────────────────
// 'b2-vertrag' konusu constants/b2-vertrag-patterns.ts içinde ayrıca tanımlıdır; burada diğer B2
// konularından seçilmiş kelimeler yer alır. Kalıplar özgün yazılmıştır; hazır kelime listelerinden veya
// başka bir kaynaktan alınmamıştır. Her kelimeye kalıp eklenmez: kalıbı olmayan kelimenin kimliği yoktur.

import type { WordPattern } from './b2-vertrag-patterns';

export const B2_PATTERNS: Record<string, WordPattern[]> = {
  // ── Çalışma koşulları ──────────────────────────────────────────────────────
  'b2-arbeitsbedingungen-rucksicht-nehmen-auf': [{
    de: 'auf jemanden/etwas Rücksicht nehmen',
    tr: 'birini/bir şeyi gözetmek, dikkate almak',
    note: 'Rücksicht nehmen auf + Akk.',
    example: 'Bei der Urlaubsplanung nehmen wir Rücksicht auf Kollegen mit schulpflichtigen Kindern.',
    exampleTr: 'İzin planlamasında okul çağındaki çocukları olan çalışma arkadaşlarımızı gözetiyoruz.',
  }],
  'b2-arbeitsbedingungen-zustehen': [{
    de: 'jemandem steht etwas zu',
    tr: 'birinin bir şeye hakkı var',
    note: 'zustehen + Dat. (ayrılabilir: steht ... zu)',
    example: 'Er verlangt den Bonus, der ihm laut Arbeitsvertrag zusteht.',
    exampleTr: 'İş sözleşmesine göre hakkı olan primi talep ediyor.',
  }],

  // ── Şirket yapısı ──────────────────────────────────────────────────────────
  'b2-organisation-sich-spezialisieren-auf-akk': [{
    de: 'sich auf etwas spezialisieren',
    tr: 'bir alanda uzmanlaşmak',
    note: 'sich spezialisieren auf + Akk.',
    example: 'Unsere Firma hat sich auf die Entwicklung von Logistiksoftware spezialisiert.',
    exampleTr: 'Şirketimiz lojistik yazılımı geliştirme alanında uzmanlaşmıştır.',
  }],
  'b2-organisation-in-die-zustandigkeit-fallen': [{
    de: 'in die Zuständigkeit von jemandem fallen',
    tr: 'birinin yetki alanına girmek',
    note: 'Perfekt mit sein: ist ... gefallen',
    example: 'Die Genehmigung von Dienstreisen fällt in die Zuständigkeit der Abteilungsleiterin.',
    exampleTr: 'İş seyahatlerinin onaylanması bölüm müdürünün yetki alanına girer.',
  }],
  'b2-organisation-federfuhrend-sein-bei-dat': [{
    de: 'bei etwas federführend sein',
    tr: 'bir konuda süreci yürütmek, sorumlu birim olmak',
    note: 'federführend sein bei + Dat.',
    example: 'Bei der Zertifizierung ist die Qualitätssicherung federführend, die Fachabteilungen arbeiten ihr zu.',
    exampleTr: 'Sertifikalandırma sürecini kalite güvence birimi yürütüyor, diğer bölümler ona katkı sağlıyor.',
  }],

  // ── Toplantı ───────────────────────────────────────────────────────────────
  'b2-besprechung-bedenken-aussern': [{
    de: 'Bedenken gegen etwas äußern',
    tr: 'bir şeye karşı çekincelerini dile getirmek',
    note: 'Bedenken gegen + Akk.',
    example: 'Die Rechtsabteilung äußerte erhebliche Bedenken gegen die geplante Vertragsklausel.',
    exampleTr: 'Hukuk departmanı planlanan sözleşme maddesine karşı ciddi çekincelerini dile getirdi.',
  }],
  'b2-besprechung-beipflichten-dat': [{
    de: 'jemandem in einem Punkt beipflichten',
    tr: 'birine bir noktada hak vermek, görüşüne katılmak',
    note: 'beipflichten + Dat. (ayrılabilir: pflichtet ... bei)',
    example: 'Die Geschäftsleitung pflichtete dem Vorschlag der Einkaufsleiterin bei.',
    exampleTr: 'Yönetim, satın alma müdürünün önerisine katıldı.',
  }],
  'b2-besprechung-die-stellungnahme': [{
    de: 'eine Stellungnahme zu etwas abgeben',
    tr: 'bir konuda görüş bildirmek',
    note: 'Stellungnahme zu + Dat.',
    example: 'Die Datenschutzbeauftragte hat zum neuen Konzept bereits eine kritische Stellungnahme abgegeben.',
    exampleTr: 'Veri koruma görevlisi yeni konsept hakkında şimdiden eleştirel bir görüş bildirdi.',
  }],

  // ── Pazarlık ───────────────────────────────────────────────────────────────
  'b2-verhandlung-beharren-auf-dat': [{
    de: 'auf etwas beharren',
    tr: 'bir şeyde ısrar etmek',
    note: 'beharren auf + Dat. (standart; Akk. nadiren)',
    example: 'Der Lieferant beharrt auf der vereinbarten Zahlungsfrist von vierzehn Tagen.',
    exampleTr: 'Tedarikçi, kararlaştırılan on dört günlük ödeme süresinde ısrar ediyor.',
  }],
  'b2-verhandlung-sich-einigen-auf-akk': [{
    de: 'sich auf etwas einigen',
    tr: 'bir şey üzerinde anlaşmaya varmak',
    note: 'sich einigen auf + Akk.; mit jemandem',
    example: 'Wir haben uns mit dem Kunden auf einen Liefertermin Ende März geeinigt.',
    exampleTr: 'Müşteriyle mart sonu teslim tarihi konusunda anlaştık.',
  }],
  'b2-verhandlung-einraumen-dat-akk': [{
    de: 'jemandem etwas einräumen',
    tr: 'birine bir hak veya süre tanımak',
    note: 'einräumen + Dat. + Akk. (ayrılabilir: räumt ... ein)',
    example: 'Die Geschäftsleitung räumte den Beschäftigten ein Mitspracherecht bei der Gestaltung der Arbeitszeiten ein.',
    exampleTr: 'Yönetim, çalışanlara çalışma saatlerinin düzenlenmesinde söz hakkı tanıdı.',
  }],

  // ── Müşteri ilişkileri ─────────────────────────────────────────────────────
  'b2-kunden-zusichern': [{
    de: 'jemandem etwas zusichern',
    tr: 'birine bir şey için güvence vermek',
    note: 'zusichern + Dat. + Akk. (ayrılabilir: sichert ... zu)',
    example: 'Wir sichern Ihnen eine Lieferung innerhalb von drei Werktagen zu.',
    exampleTr: 'Size üç iş günü içinde teslimat güvencesi veriyoruz.',
  }],
  'b2-kunden-rucksprache-halten': [{
    de: 'mit jemandem Rücksprache halten',
    tr: 'biriyle görüşüp danışmak',
    note: 'Rücksprache halten mit + Dat.',
    example: 'Bevor wir den Preis anpassen, halten wir mit der Rechtsabteilung Rücksprache.',
    exampleTr: 'Fiyatı güncellemeden önce hukuk departmanıyla görüşüp danışıyoruz.',
  }],
  'b2-kunden-abhelfen': [{
    de: 'einem Mangel abhelfen',
    tr: 'bir kusuru veya sorunu gidermek',
    note: 'abhelfen + Dat. (ayrılabilir: hilft ... ab); Passiv: Dem Mangel wird abgeholfen',
    example: 'Dem Mangel kann nur durch den Austausch des Bauteils abgeholfen werden.',
    exampleTr: 'Kusur ancak parçanın değiştirilmesiyle giderilebilir.',
  }],

  // ── Sorunlar ve çatışmalar ─────────────────────────────────────────────────
  'b2-probleme-einspruch-erheben-gegen-akk': [{
    de: 'gegen etwas Einspruch erheben',
    tr: 'bir şeye itiraz etmek',
    note: 'Einspruch erheben gegen + Akk.',
    example: 'Wir haben gegen den Steuerbescheid fristgerecht Einspruch erhoben.',
    exampleTr: 'Vergi ihbarnamesine süresi içinde itiraz ettik.',
  }],
  'b2-probleme-abmahnen-jdn': [{
    de: 'jemanden wegen etwas abmahnen',
    tr: 'birine bir nedenle yazılı ihtar vermek',
    note: 'abmahnen + Akk. (ayrılabilir: mahnt ... ab)',
    example: 'Der Arbeitgeber hat die Kollegin wegen unerlaubter Privatnutzung des Dienstwagens abgemahnt.',
    exampleTr: 'İşveren, çalışma arkadaşına hizmet aracını izinsiz özel amaçla kullandığı için yazılı ihtar verdi.',
  }],
  'b2-probleme-vermitteln-zwischen-dat': [{
    de: 'zwischen zwei Parteien vermitteln',
    tr: 'iki taraf arasında arabuluculuk yapmak',
    note: 'vermitteln zwischen + Dat.',
    example: 'Bei Lohnstreitigkeiten vermittelt der Betriebsrat zwischen der Geschäftsleitung und den Beschäftigten.',
    exampleTr: 'Maaş uyuşmazlıklarında işyeri konseyi, yönetim ile çalışanlar arasında arabuluculuk yapar.',
  }],

  // ── Proje yönetimi ─────────────────────────────────────────────────────────
  'b2-projekt-delegieren-an-akk': [{
    de: 'etwas an jemanden delegieren',
    tr: 'bir görevi birine devretmek',
    note: 'delegieren an + Akk.',
    example: 'Sie delegiert die Auswertung der Umfrage an einen erfahrenen Kollegen, bleibt aber verantwortlich.',
    exampleTr: 'Anketin değerlendirilmesini deneyimli bir çalışma arkadaşına devrediyor, ancak sorumluluk kendisinde kalıyor.',
  }],
  'b2-projekt-beauftragen-mit-dat': [{
    de: 'jemanden mit etwas beauftragen',
    tr: 'birini bir işle görevlendirmek',
    note: 'beauftragen mit + Dat.',
    example: 'Der Projektleiter beauftragte sie mit der Erstellung des Risikoberichts.',
    exampleTr: 'Proje yöneticisi onu risk raporunun hazırlanmasıyla görevlendirdi.',
  }],
  'b2-projekt-uberschreiten-akk': [{
    de: 'das Budget überschreiten',
    tr: 'bütçeyi veya bir sınırı aşmak',
    note: 'überschreiten + Akk. (ayrılmaz: überschreitet); aşım miktarı um + Akk. ile verilir',
    example: 'Das Projekt hat das Budget um fast zehn Prozent überschritten.',
    exampleTr: 'Proje bütçeyi neredeyse yüzde on oranında aştı.',
  }],

  // ── Eğitim ve kariyer ──────────────────────────────────────────────────────
  'b2-weiterbildung-absolvieren': [{
    de: 'ein Studium oder eine Ausbildung absolvieren',
    tr: 'bir öğrenimi veya eğitimi tamamlamak',
    note: 'absolvieren + Akk. (Perfekt: hat absolviert)',
    example: 'Er hat berufsbegleitend ein Fernstudium in Betriebswirtschaft absolviert.',
    exampleTr: 'İşinin yanında işletme alanında uzaktan öğrenim programını tamamladı.',
  }],
  'b2-weiterbildung-sich-aneignen': [{
    de: 'sich (Dat.) Fachwissen aneignen',
    tr: 'uzmanlık bilgisi edinmek',
    note: 'sich + Dat. ... aneignen (ayrılabilir: eignet sich ... an)',
    example: 'Im Rahmen der Fortbildung eignete sie sich das nötige Fachwissen für ihre neue Aufgabe an.',
    exampleTr: 'Eğitim kapsamında yeni görevi için gereken uzmanlık bilgisini edindi.',
  }],
  'b2-weiterbildung-den-anschluss-nicht-verlieren': [{
    de: 'den Anschluss an etwas nicht verlieren',
    tr: 'gelişmelere ayak uydurmak, gerisinde kalmamak',
    note: 'Anschluss an + Akk.',
    example: 'Mit regelmäßigen Schulungen wollen wir den Anschluss an die technische Entwicklung nicht verlieren.',
    exampleTr: 'Düzenli eğitimlerle teknik gelişmelerin gerisinde kalmak istemiyoruz.',
  }],

  // ── Liderlik ve ekip ───────────────────────────────────────────────────────
  'b2-fuehrung-einspringen-fur-akk': [{
    de: 'für jemanden einspringen',
    tr: 'birinin yerine geçmek, acil görev almak',
    note: 'Perfekt mit sein: ist ... eingesprungen',
    example: 'Wenn die Schichtleiterin ausfällt, springt kurzfristig ein Teammitglied für sie ein.',
    exampleTr: 'Vardiya sorumlusu işe gelemezse, ekipten biri son anda onun yerine geçer.',
  }],
  'b2-fuehrung-anvertrauen-jdm-etw': [{
    de: 'jemandem etwas anvertrauen',
    tr: 'birine bir şeyi emanet etmek, güvenip teslim etmek',
    note: 'anvertrauen + Dat. + Akk. (ayrılabilir: vertraut ... an; Partizip: anvertraut)',
    example: 'Ihr wurde die Verantwortung für die Personalplanung der gesamten Abteilung anvertraut.',
    exampleTr: 'Tüm bölümün personel planlamasının sorumluluğu ona emanet edildi.',
  }],
  'b2-fuehrung-ein-offenes-ohr-haben-fur-akk': [{
    de: 'für jemanden ein offenes Ohr haben',
    tr: 'birini dinlemeye açık olmak',
    note: 'ein offenes Ohr haben für + Akk.',
    example: 'Auch in stressigen Zeiten hat die Geschäftsführung ein offenes Ohr für die Anliegen des Betriebsrats.',
    exampleTr: 'Stresli dönemlerde bile yönetim, işyeri konseyinin taleplerini dinlemeye açıktır.',
  }],

  // ── İş yazışması ───────────────────────────────────────────────────────────
  'b2-schriftverkehr-sich-beziehen-auf-akk': [{
    de: 'sich auf etwas beziehen',
    tr: 'bir şeye atıfta bulunmak',
    note: 'sich beziehen auf + Akk.',
    example: 'Ich beziehe mich auf unser Telefonat von heute Vormittag und bestätige den Termin schriftlich.',
    exampleTr: 'Bu sabahki telefon görüşmemize atıfta bulunarak randevuyu yazılı olarak teyit ediyorum.',
  }],
  'b2-schriftverkehr-beifugen-dat': [{
    de: 'einem Schreiben etwas beifügen',
    tr: 'bir yazıya bir şey eklemek',
    note: 'beifügen + Dat. + Akk. (ayrılabilir: fügt ... bei)',
    example: 'Wir fügen dem Brief eine Kopie des Protokolls bei.',
    exampleTr: 'Mektuba toplantı tutanağının bir kopyasını ekliyoruz.',
  }],
  'b2-schriftverkehr-zur-kenntnis-nehmen': [{
    de: 'etwas zur Kenntnis nehmen',
    tr: 'bir şeyi not etmek, kayda almak',
    note: 'zur Kenntnis nehmen + Akk.',
    example: 'Ihre Beschwerde nehmen wir zur Kenntnis und prüfen sie umgehend.',
    exampleTr: 'Şikâyetinizi not alıyor ve derhal inceliyoruz.',
  }],

  // ── Finans ve muhasebe ─────────────────────────────────────────────────────
  'b2-finanzen-in-rechnung-stellen-dat-akk': [{
    de: 'jemandem etwas in Rechnung stellen',
    tr: 'birine bir şeyi fatura etmek',
    note: 'in Rechnung stellen + Dat. + Akk.',
    example: 'Die Agentur stellt uns die Reisekosten gesondert in Rechnung.',
    exampleTr: 'Ajans seyahat masraflarını bize ayrıca faturalandırıyor.',
  }],
  'b2-finanzen-abgleichen-mit-dat': [{
    de: 'etwas mit etwas abgleichen',
    tr: 'bir şeyi bir diğeriyle karşılaştırıp uyumunu kontrol etmek',
    note: 'abgleichen mit + Dat. (ayrılabilir: gleicht ... ab)',
    example: 'Vor der Abrechnung gleicht sie die Lieferscheine mit der Bestellung ab.',
    exampleTr: 'Hesaplamadan önce irsaliyeleri siparişle karşılaştırıp uyumunu kontrol ediyor.',
  }],
  'b2-finanzen-stunden': [{
    de: 'jemandem eine Zahlung stunden',
    tr: 'birine ödemede vade tanımak, ödemeyi ertelemek',
    note: 'stunden + Dat. + Akk.',
    example: 'Die Bank stundet dem Unternehmen die Rate für drei Monate.',
    exampleTr: 'Banka, şirketin taksitini üç ay süreyle erteliyor.',
  }],

  // ── Satın alma ve lojistik ─────────────────────────────────────────────────
  'b2-einkauf-logistik-in-verzug-geraten': [{
    de: 'mit etwas in Verzug geraten',
    tr: 'bir konuda gecikmeye veya temerrüde düşmek',
    note: 'Perfekt mit sein: ist ... geraten; mit + Dat.',
    example: 'Gerät der Schuldner mit einer Zahlung in Verzug, darf der Gläubiger Verzugszinsen verlangen.',
    exampleTr: 'Borçlu bir ödemede temerrüde düşerse, alacaklı gecikme faizi talep edebilir.',
  }],
  'b2-einkauf-logistik-aufstocken': [{
    de: 'den Bestand um etwas aufstocken',
    tr: 'stoku bir miktar artırmak',
    note: 'aufstocken um + Akk. (ayrılabilir: stockt ... auf)',
    example: 'Wir stocken den Mindestbestand um zwanzig Prozent auf.',
    exampleTr: 'Asgari stoku yüzde yirmi artırıyoruz.',
  }],

  // ── Hukuk ve iş güvenliği ──────────────────────────────────────────────────
  'b2-recht-sicherheit-haften-fur-akk': [{
    de: 'für etwas haften',
    tr: 'bir şeyden hukuken sorumlu olmak',
    note: 'haften für + Akk.',
    example: 'Der Betreiber haftet für Schäden, die durch fehlerhafte Wartung entstehen.',
    exampleTr: 'İşletmeci, hatalı bakımdan doğan zararlardan sorumludur.',
  }],
  'b2-recht-sicherheit-in-kraft-treten': [{
    de: 'in Kraft treten',
    tr: 'yürürlüğe girmek',
    note: 'Perfekt mit sein: ist in Kraft getreten',
    example: 'Die Betriebsvereinbarung tritt erst in Kraft, wenn beide Seiten unterschrieben haben.',
    exampleTr: 'İşyeri anlaşması ancak her iki taraf da imzaladığında yürürlüğe girer.',
  }],
  'b2-recht-sicherheit-unterweisen-in-akk': [{
    de: 'jemanden in etwas unterweisen',
    tr: 'birine bir konuda eğitim veya talimat vermek',
    note: 'unterweisen + Akk. + in + Akk. (Passiv: wird unterwiesen)',
    example: 'Der Sicherheitsbeauftragte unterweist die Praktikanten jedes Jahr in den Umgang mit Gefahrstoffen.',
    exampleTr: 'Güvenlik görevlisi stajyerlere her yıl tehlikeli maddelerle çalışma konusunda talimat verir.',
  }],
  'b2-recht-sicherheit-der-verstoss': [{
    de: 'ein Verstoß gegen etwas',
    tr: 'bir şeye aykırılık, ihlal',
    note: 'der Verstoß gegen + Akk.',
    example: 'Jeder Verstoß gegen die Vorgaben der Aufsichtsbehörde wird mit einem Bußgeld geahndet.',
    exampleTr: 'Denetim makamının getirdiği kurallara her aykırılık idari para cezasıyla cezalandırılır.',
  }],

  // ── Dijital çalışma ────────────────────────────────────────────────────────
  'b2-digital-migrieren-auf-akk': [{
    de: 'etwas auf ein neues System migrieren',
    tr: 'bir şeyi yeni bir sisteme taşımak',
    note: 'migrieren auf + Akk.',
    example: 'Wir migrieren die Kundendaten bis Juni auf die neue Cloud-Plattform.',
    exampleTr: 'Müşteri verilerini haziran ayına kadar yeni bulut platformuna taşıyoruz.',
  }],
  'b2-digital-der-zugriff': [{
    de: 'Zugriff auf etwas haben',
    tr: 'bir şeye erişimi olmak',
    note: 'der Zugriff auf + Akk.',
    example: 'Nur autorisierte Mitarbeiter haben Zugriff auf die Personaldaten.',
    exampleTr: 'Yalnızca yetkili çalışanların personel verilerine erişimi vardır.',
  }],
  'b2-digital-ausser-betrieb-sein': [{
    de: 'außer Betrieb sein / etwas außer Betrieb setzen',
    tr: 'devre dışı olmak / bir şeyi devre dışı bırakmak',
    note: 'außer Betrieb sein = devre dışı olmak; Passiv: wird außer Betrieb gesetzt',
    example: 'Die IT-Abteilung setzt den alten Server nach der Migration außer Betrieb.',
    exampleTr: 'BT birimi eski sunucuyu geçişten sonra devre dışı bırakıyor.',
  }],
};
