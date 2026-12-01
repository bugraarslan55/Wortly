// ─── A1 · TİPİK KULLANIM KALIPLARI ────────────────────────────────────────────────
// Anahtar: "artikel + Almanca yazılış" (artikelsiz kelimede yalnızca yazılış), örn. 'der Kaffee', 'helfen'. Eşleşme kelime kimliğinden
// bağımsızdır: seviye + normalize edilmiş yazılışla yapılır (bkz. utils/word-patterns.ts). Kalıplar özgündür; hiçbir kelime
// listesinden veya ders kitabından alınmamıştır. Her kelimeye kalıp eklenmez: kalıbı olmayan kelimenin anahtarı burada bulunmaz.

import type { WordPattern } from './b2-vertrag-patterns';

export const A1_PATTERNS: Record<string, WordPattern[]> = {
  // ── Yiyecek & içecek ──────────────────────────────────────────────────────
  'der Kaffee': [{
    de: 'eine Tasse Kaffee trinken',
    tr: 'bir fincan kahve içmek',
    note: 'eine Tasse + Kaffee (artikelsiz ölçü)',
    example: 'Nach dem Frühstück trinke ich eine Tasse Kaffee.',
    exampleTr: 'Kahvaltıdan sonra bir fincan kahve içerim.',
  }],
  'das Wasser': [{
    de: 'um ein Glas Wasser bitten',
    tr: 'bir bardak su istemek',
    note: 'bitten um + Akk.',
    example: 'Ich bitte die Kellnerin um ein Glas Wasser.',
    exampleTr: 'Garsondan bir bardak su rica ediyorum.',
  }],
  'der Hunger': [{
    de: 'Hunger haben',
    tr: 'acıkmak, karnı aç olmak',
    note: 'haben + Hunger (Türkçedeki "aç olmak" gibi: ich bin hungrig de olur)',
    example: 'Nach dem Sport habe ich großen Hunger.',
    exampleTr: 'Sporttan sonra çok acıkıyorum.',
  }],
  'der Appetit': [{
    de: 'jemandem guten Appetit wünschen',
    tr: 'birine afiyet olsun demek',
    note: 'wünschen + Dat. + Akk.',
    example: 'Ich wünsche dir guten Appetit!',
    exampleTr: 'Sana afiyet olsun diyorum!',
  }],
  'schmecken': [{
    de: 'jemandem (gut) schmecken',
    tr: 'birinin damak zevkine uymak, birine lezzetli gelmek',
    note: 'schmecken + Dat.',
    example: 'Schmeckt dir der Kuchen?',
    exampleTr: 'Pastayı beğendin mi?',
  }],
  'möchten': [{
    de: 'Ich möchte + Akk., bitte.',
    tr: '... istiyorum, lütfen. (nazik rica)',
    note: 'möchte + Akk.; sipariş ve alışverişte nazik kalıp',
    example: 'Ich möchte einen Kaffee mit Milch, bitte.',
    exampleTr: 'Sütlü bir kahve istiyorum, lütfen.',
  }],

  // ── Aile & sosyal ilişkiler ──────────────────────────────────────────────────
  'der Bruder': [{
    de: 'einen Bruder haben',
    tr: 'bir erkek kardeşi olmak',
    note: 'haben + Akk. (der Bruder → einen Bruder)',
    example: 'Ich habe einen Bruder und eine Schwester.',
    exampleTr: 'Bir erkek kardeşim ve bir kız kardeşim var.',
  }],
  'die Großmutter': [{
    de: 'die Großmutter besuchen',
    tr: 'büyükanneyi ziyaret etmek',
    note: 'besuchen + Akk.',
    example: 'Am Sonntag besuchen wir meine Großmutter.',
    exampleTr: 'Pazar günü büyükannemi ziyaret ediyoruz.',
  }],
  'einladen': [{
    de: 'jemanden zu etwas einladen',
    tr: 'birini bir şeye davet etmek',
    note: 'ayrılabilir: lade ... ein; einladen zu + Dat.',
    example: 'Ich lade dich zu meiner Party ein.',
    exampleTr: 'Seni partime davet ediyorum.',
  }],
  'der Geburtstag': [{
    de: 'Geburtstag haben',
    tr: 'doğum günü olmak',
    note: 'haben + Geburtstag (artikelsiz)',
    example: 'Mein Bruder hat im Mai Geburtstag.',
    exampleTr: 'Erkek kardeşimin doğum günü mayısta.',
  }],
  'gratulieren': [{
    de: 'jemandem zum Geburtstag gratulieren',
    tr: 'birinin doğum gününü kutlamak',
    note: 'gratulieren + Dat.; zu + Dat.',
    example: 'Ich gratuliere meinem Freund zum Geburtstag.',
    exampleTr: 'Arkadaşımın doğum gününü kutluyorum.',
  }],
  '(sich) freuen': [{
    de: 'sich auf etwas freuen',
    tr: 'bir şeyi sabırsızlıkla beklemek, sevinçle beklemek',
    note: 'sich freuen auf + Akk. (gelecekteki olay)',
    example: 'Ich freue mich auf das Wochenende.',
    exampleTr: 'Hafta sonunu sabırsızlıkla bekliyorum.',
  }],
  'danken': [{
    de: 'jemandem für etwas danken',
    tr: 'birine bir şey için teşekkür etmek',
    note: 'danken + Dat.; für + Akk.',
    example: 'Ich danke Ihnen für Ihre Hilfe.',
    exampleTr: 'Yardımınız için size teşekkür ederim.',
  }],
  'helfen': [{
    de: 'jemandem bei etwas helfen',
    tr: 'birine bir işte yardım etmek',
    note: 'helfen + Dat.; bei + Dat.',
    example: 'Kannst du mir bitte beim Kochen helfen?',
    exampleTr: 'Lütfen yemek yaparken bana yardım eder misin?',
  }],
  'die Hilfe': [{
    de: 'Hilfe brauchen',
    tr: 'yardıma ihtiyaç duymak',
    note: 'brauchen + Akk.',
    example: 'Brauchen Sie Hilfe mit dem Koffer?',
    exampleTr: 'Valiz konusunda yardıma ihtiyacınız var mı?',
  }],
  'gefallen': [{
    de: 'jemandem gefallen',
    tr: 'birinin hoşuna gitmek',
    note: 'gefallen + Dat.',
    example: 'Die Jacke gefällt mir sehr.',
    exampleTr: 'Ceket çok hoşuma gidiyor.',
  }],
  'gehören': [{
    de: 'jemandem gehören',
    tr: 'birine ait olmak',
    note: 'gehören + Dat.',
    example: 'Die Tasche gehört meiner Schwester.',
    exampleTr: 'Çanta kız kardeşime ait.',
  }],
  'Bitte': [{
    de: 'Wie bitte?',
    tr: 'Efendim? (anlamadığında tekrar istemek için)',
    note: 'nazik şekilde tekrar rica etme kalıbı',
    example: 'Wie bitte? Können Sie das wiederholen?',
    exampleTr: 'Efendim? Bunu tekrar edebilir misiniz?',
  }],
  'Guten Morgen': [{
    de: 'jemandem Guten Morgen sagen',
    tr: 'birine günaydın demek',
    note: 'sagen + Dat. (selamlama kalıbı olduğu gibi söylenir)',
    example: 'Ich sage meinem Lehrer immer Guten Morgen.',
    exampleTr: 'Öğretmenime her zaman günaydın derim.',
  }],
  'sprechen': [{
    de: 'mit jemandem über etwas sprechen',
    tr: 'biriyle bir konu hakkında konuşmak',
    note: 'sprechen mit + Dat., über + Akk.',
    example: 'Ich möchte mit dem Lehrer über die Prüfung sprechen.',
    exampleTr: 'Öğretmenle sınav hakkında konuşmak istiyorum.',
  }],

  // ── Günlük rutin & serbest zaman ───────────────────────────────────────────────
  'aufstehen': [{
    de: 'um sechs Uhr aufstehen',
    tr: 'saat altıda kalkmak',
    note: 'ayrılabilir: stehe ... auf; um + saat',
    example: 'Ich stehe jeden Tag um sechs Uhr auf.',
    exampleTr: 'Her gün saat altıda kalkarım.',
  }],
  'schlafen': [{
    de: 'lange schlafen',
    tr: 'geç saate kadar uyumak',
    note: 'du schläfst, er schläft (a → ä)',
    example: 'Am Sonntag schlafen wir lange.',
    exampleTr: 'Pazar günleri geç saate kadar uyuruz.',
  }],
  'fernsehen': [{
    de: 'abends fernsehen',
    tr: 'akşamları televizyon izlemek',
    note: 'ayrılabilir: sehe ... fern',
    example: 'Abends sehen wir oft zusammen fern.',
    exampleTr: 'Akşamları sık sık birlikte televizyon izleriz.',
  }],
  'gern(e)': [{
    de: 'Verb + gern',
    tr: 'bir şeyi yapmayı sevmek',
    note: 'gern, çekimli fiilin ardından gelir: Ich lese gern.',
    example: 'Ich lese abends gern ein Buch.',
    exampleTr: 'Akşamları kitap okumayı severim.',
  }],
  'spielen': [{
    de: 'Fußball spielen',
    tr: 'futbol oynamak',
    note: 'spielen + spor/oyun adı (artikelsiz)',
    example: 'Am Sonntag spielen wir im Park Fußball.',
    exampleTr: 'Pazar günü parkta futbol oynuyoruz.',
  }],
  'das Wochenende': [{
    de: 'jemandem ein schönes Wochenende wünschen',
    tr: 'birine güzel bir hafta sonu dilemek',
    note: 'wünschen + Dat. + Akk.',
    example: 'Ich wünsche Ihnen ein schönes Wochenende!',
    exampleTr: 'Size güzel bir hafta sonu dilerim!',
  }],
  'der Urlaub': [{
    de: 'Urlaub machen',
    tr: 'tatil yapmak',
    note: 'machen + Urlaub (artikelsiz)',
    example: 'Im Sommer machen wir Urlaub am Meer.',
    exampleTr: 'Yazın deniz kenarında tatil yapıyoruz.',
  }],
  'das Wetter': [{
    de: 'Wie ist das Wetter?',
    tr: 'Hava nasıl?',
    note: 'hava durumunu sormak için kalıp',
    example: 'Wie ist das Wetter heute in Berlin?',
    exampleTr: 'Bugün Berlin\'de hava nasıl?',
  }],

  // ── Alışveriş & yemek siparişi ─────────────────────────────────────────────────
  'wie viel': [{
    de: 'Wie viel kostet ...?',
    tr: '... ne kadar? / ... kaç para?',
    note: 'tekil: kostet; çoğul: kosten',
    example: 'Wie viel kostet ein Kilo Tomaten?',
    exampleTr: 'Bir kilo domates kaç para?',
  }],
  'kosten': [{
    de: 'etwas kostet ... Euro',
    tr: 'bir şeyin fiyatı ... avro olmak',
    note: 'tekil özne: kostet, çoğul özne: kosten (Das Brot kostet, die Äpfel kosten)',
    example: 'Das Brot kostet nur zwei Euro.',
    exampleTr: 'Ekmek sadece iki avro.',
  }],
  'einkaufen': [{
    de: 'einkaufen gehen',
    tr: 'alışverişe gitmek',
    note: 'gehen + Infinitiv (cümle sonunda)',
    example: 'Wir gehen am Samstag zusammen einkaufen.',
    exampleTr: 'Cumartesi günü birlikte alışverişe gidiyoruz.',
  }],
  'bezahlen': [{
    de: 'mit Karte bezahlen',
    tr: 'kartla ödemek',
    note: 'mit + Dat.; nakit: bar bezahlen',
    example: 'Kann ich hier mit Karte bezahlen?',
    exampleTr: 'Burada kartla ödeyebilir miyim?',
  }],
  'die Rechnung': [{
    de: 'Die Rechnung, bitte!',
    tr: 'Hesap, lütfen!',
    note: 'restoranda hesap isterken',
    example: 'Entschuldigung, die Rechnung, bitte!',
    exampleTr: 'Affedersiniz, hesap lütfen!',
  }],
  'verdienen': [{
    de: 'Geld verdienen',
    tr: 'para kazanmak',
    note: 'verdienen + Akk.',
    example: 'Mein Vater verdient in der Firma gutes Geld.',
    exampleTr: 'Babam şirkette iyi para kazanıyor.',
  }],

  // ── Ulaşım & yol tarifi ──────────────────────────────────────────────────
  'fahren': [{
    de: 'mit dem Bus fahren',
    tr: 'otobüsle gitmek',
    note: 'mit + Dat. (araç)',
    example: 'Wir fahren mit dem Bus in die Stadt.',
    exampleTr: 'Otobüsle şehre gidiyoruz.',
  }],
  'der Bahnhof': [{
    de: 'Wie komme ich zum Bahnhof?',
    tr: 'İstasyona nasıl gidebilirim?',
    note: 'zum = zu dem; zu + Dat.',
    example: 'Entschuldigung, wie komme ich zum Bahnhof?',
    exampleTr: 'Affedersiniz, istasyona nasıl gidebilirim?',
  }],
  'die Fahrkarte': [{
    de: 'Eine Fahrkarte nach ..., bitte.',
    tr: '... şehrine bir bilet, lütfen.',
    note: 'nach + şehir adı (artikelsiz)',
    example: 'Eine Fahrkarte nach Hamburg, bitte.',
    exampleTr: 'Hamburg\'a bir bilet, lütfen.',
  }],
  'die Haltestelle': [{
    de: 'an der Haltestelle aussteigen',
    tr: 'durakta inmek',
    note: 'an + Dat.; ayrılabilir: steige ... aus',
    example: 'An welcher Haltestelle muss ich aussteigen?',
    exampleTr: 'Hangi durakta inmem gerekiyor?',
  }],
  'gehen': [
    {
      de: 'Wie geht es dir?',
      tr: 'Nasılsın?',
      note: 'geht es + Dat. (dir, Ihnen, euch)',
      example: 'Wie geht es deiner Familie?',
      exampleTr: 'Ailen nasıl?',
    },
    {
      de: 'zu Fuß gehen',
      tr: 'yürüyerek gitmek',
      note: 'zu Fuß: artikelsiz sabit kalıp',
      example: 'Ich gehe jeden Morgen zu Fuß zur Arbeit.',
      exampleTr: 'Her sabah işe yürüyerek giderim.',
    },
  ],

  // ── Ev & yaşam yeri ───────────────────────────────────────────────────────
  'wohnen': [{
    de: 'in einer Stadt wohnen',
    tr: 'bir şehirde oturmak',
    note: 'wohnen in + Dat. (wo?)',
    example: 'Meine Eltern wohnen in einem Dorf.',
    exampleTr: 'Annemle babam bir köyde oturuyor.',
  }],
  'mieten': [{
    de: 'eine Wohnung mieten',
    tr: 'bir daire kiralamak',
    note: 'mieten + Akk. (kiracı olarak kiralamak)',
    example: 'Wir mieten eine Wohnung in der Stadt.',
    exampleTr: 'Şehirde bir daire kiralıyoruz.',
  }],
  'umziehen': [{
    de: 'in eine neue Wohnung umziehen',
    tr: 'yeni bir eve taşınmak',
    note: 'ayrılabilir: ziehe ... um; in + Akk. (wohin?)',
    example: 'Wir ziehen nächsten Monat in eine neue Wohnung um.',
    exampleTr: 'Gelecek ay yeni bir eve taşınıyoruz.',
  }],

  // ── Sağlık & randevu ───────────────────────────────────────────────────────
  'weh tun': [{
    de: 'jemandem tut etwas weh',
    tr: 'birinin bir yeri ağrımak (ör. başı ağrımak)',
    note: 'weh tun + Dat.; ayrılır: tut ... weh',
    example: 'Mir tut der Kopf weh.',
    exampleTr: 'Başım ağrıyor.',
  }],
  'der Termin': [{
    de: 'einen Termin beim Arzt haben',
    tr: 'doktora randevusu olmak',
    note: 'bei + Dat. (kişi/kurum)',
    example: 'Ich habe morgen einen Termin beim Arzt.',
    exampleTr: 'Yarın doktora randevum var.',
  }],
  'die Zeit': [{
    de: 'Zeit für etwas haben',
    tr: 'bir şey için vakti olmak',
    note: 'für + Akk.',
    example: 'Hast du morgen Zeit für einen Kaffee?',
    exampleTr: 'Yarın bir kahve için vaktin var mı?',
  }],

  // ── Okul, öğrenme & iş/form ──────────────────────────────────────────────
  'lernen': [{
    de: 'Deutsch lernen',
    tr: 'Almanca öğrenmek',
    note: 'lernen + dil adı (artikelsiz)',
    example: 'Ich lerne seit drei Monaten Deutsch.',
    exampleTr: 'Üç aydır Almanca öğreniyorum.',
  }],
  'die Schule': [{
    de: 'zur Schule gehen',
    tr: 'okula gitmek',
    note: 'zur = zu der; zu + Dat.',
    example: 'Mein Sohn geht noch nicht zur Schule.',
    exampleTr: 'Oğlum henüz okula gitmiyor.',
  }],
  'ausfüllen': [{
    de: 'ein Formular ausfüllen',
    tr: 'bir formu doldurmak',
    note: 'ayrılabilir: fülle ... aus; ausfüllen + Akk.',
    example: 'Bitte füllen Sie das Formular aus.',
    exampleTr: 'Lütfen formu doldurun.',
  }],
  'warten': [{
    de: 'auf jemanden/etwas warten',
    tr: 'birini/bir şeyi beklemek',
    note: 'warten auf + Akk.',
    example: 'Wir warten auf den Bus.',
    exampleTr: 'Otobüsü bekliyoruz.',
  }],

  // ── Renkler: trafik ışığı ────────────────────────────────────────────────
  'rot': [{
    de: 'bei Rot stehen bleiben',
    tr: 'kırmızı ışıkta durmak',
    note: 'bei + Dat.; Rot (isim) büyük yazılır',
    example: 'Bei Rot bleiben alle Autos stehen.',
    exampleTr: 'Kırmızı ışıkta bütün arabalar durur.',
  }],
};
