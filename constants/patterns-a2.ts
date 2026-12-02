// ─── A2 · TİPİK KULLANIM KALIPLARI ──────────────────────────────────────────────────────────────
// Anahtar: "artikel + Almanca yazılış" (artikelsiz kelimede yalnızca yazılış), örn. 'umsteigen', 'sich entschuldigen'. Eşleşme kelime kimliğinden
// bağımsızdır: seviye + normalize edilmiş yazılışla yapılır (bkz. utils/word-patterns.ts). Kalıplar özgündür; hiçbir kelime
// listesinden veya ders kitabından alınmamıştır. Her kelimeye kalıp eklenmez: kalıbı olmayan kelimenin anahtarı burada bulunmaz.

import type { WordPattern } from './b2-vertrag-patterns';

export const A2_PATTERNS: Record<string, WordPattern[]> = {
  // ── Duygular ve ilişkiler: dönüşlü fiiller + edat ───────────────────────────
  'freuen (sich)': [{
    de: 'sich über ein Geschenk freuen',
    tr: 'bir hediyeye sevinmek',
    note: 'sich freuen über + Akk. (olmuş/mevcut şey); auf + Akk. (gelecek)',
    example: 'Meine Mutter hat sich sehr über die Blumen gefreut.',
    exampleTr: 'Annem çiçeklere çok sevindi.',
  }],
  'interessieren (sich)': [{
    de: 'sich für Technik interessieren',
    tr: 'teknolojiye ilgi duymak, bir konuyla ilgilenmek',
    note: 'sich interessieren für + Akk.',
    example: 'Mein Bruder interessiert sich sehr für alte Autos.',
    exampleTr: 'Erkek kardeşim eski arabalarla çok ilgileniyor.',
  }],
  'kümmern (sich)': [{
    de: 'sich um jemanden/etwas kümmern',
    tr: 'biriyle/bir şeyle ilgilenmek, bir işi üstlenmek',
    note: 'sich kümmern um + Akk.',
    example: 'Am Wochenende kümmere ich mich um meine kranke Oma.',
    exampleTr: 'Hafta sonu hasta büyükanneme bakıyorum.',
  }],
  'sich entschuldigen': [{
    de: 'sich bei jemandem für etwas entschuldigen',
    tr: 'birinden bir şey için özür dilemek',
    note: 'bei + Dat., für + Akk.',
    example: 'Ich möchte mich bei dir für meine schlechte Laune entschuldigen.',
    exampleTr: 'Huysuzluğum için senden özür dilemek istiyorum.',
  }],
  'verlieben (sich)': [{
    de: 'sich in jemanden verlieben',
    tr: 'birine âşık olmak',
    note: 'sich verlieben in + Akk.; Perfekt: hat sich verliebt',
    example: 'Er hat sich im Urlaub in eine Italienerin verliebt.',
    exampleTr: 'Tatilde bir İtalyan kadına âşık oldu.',
  }],
  'unterhalten (sich)': [{
    de: 'sich mit jemandem über etwas unterhalten',
    tr: 'biriyle bir konu hakkında sohbet etmek',
    note: 'mit + Dat., über + Akk.',
    example: 'Wir haben uns lange über unsere Reisepläne unterhalten.',
    exampleTr: 'Seyahat planlarımız hakkında uzun uzun sohbet ettik.',
  }],
  'sauer': [{
    de: 'sauer auf jemanden sein',
    tr: 'birine kızgın olmak, birine bozulmak',
    note: 'sauer sein auf + Akk.',
    example: 'Sie ist sauer auf ihren Bruder, weil er nie aufräumt.',
    exampleTr: 'Erkek kardeşine kızgın, çünkü o hiç ortalığı toplamıyor.',
  }],
  'froh': [{
    de: 'froh über etwas sein',
    tr: 'bir şeye sevinmek, bir şeyden memnun olmak',
    note: 'froh sein über + Akk.',
    example: 'Wir sind sehr froh über das schöne Wetter am Wochenende.',
    exampleTr: 'Hafta sonundaki güzel havaya çok seviniyoruz.',
  }],
  'die Angst': [{
    de: 'Angst vor etwas haben',
    tr: 'bir şeyden korkmak',
    note: 'Angst haben vor + Dat.',
    example: 'Meine Tochter hat Angst vor dem Zahnarzt.',
    exampleTr: 'Kızım diş hekiminden korkuyor.',
  }],
  'schade': [{
    de: 'Es ist schade, dass ...',
    tr: '... olması yazık, ... olması üzücü',
    note: 'dass-Satz: Verb am Ende',
    example: 'Es ist schade, dass du heute nicht mitkommen kannst.',
    exampleTr: 'Bugün bizimle gelememen çok yazık.',
  }],
  'die Lust': [{
    de: 'Lust auf etwas haben',
    tr: 'bir şeye canı çekmek, bir şeyi yapmak istemek',
    note: 'Lust haben auf + Akk.',
    example: 'Hast du Lust auf einen Spaziergang im Park?',
    exampleTr: 'Parkta yürüyüşe çıkmak ister misin?',
  }],

  // ── Randevu, telefon ve iletişim ───────────────────────────────────────────
  'vereinbaren': [{
    de: 'einen Termin vereinbaren',
    tr: 'randevu ayarlamak, randevulaşmak',
    note: 'vereinbaren + Akk.',
    example: 'Können wir einen Termin für nächste Woche vereinbaren?',
    exampleTr: 'Gelecek hafta için bir randevu ayarlayabilir miyiz?',
  }],
  'anrufen': [{
    de: 'jemanden anrufen',
    tr: 'birini telefonla aramak',
    note: 'ayrılabilir: ruft ... an; + Akk. (Dat. değil: ich rufe dich an)',
    example: 'Ruf mich bitte an, wenn du am Bahnhof bist.',
    exampleTr: 'İstasyonda olduğunda lütfen beni ara.',
  }],
  'verabredet sein': [{
    de: 'mit jemandem verabredet sein',
    tr: 'biriyle sözleşmiş olmak, buluşmak üzere anlaşmış olmak',
    note: 'verabredet sein mit + Dat.',
    example: 'Heute Abend bin ich mit meiner Kollegin im Kino verabredet.',
    exampleTr: 'Bu akşam iş arkadaşımla sinemada buluşmak üzere sözleştik.',
  }],
  'die Meinung': [{
    de: 'meiner Meinung nach',
    tr: 'bence, bana göre, bana kalırsa',
    note: 'nach + Dat., kalıpta isimden sonra gelir',
    example: 'Meiner Meinung nach ist das Restaurant zu teuer.',
    exampleTr: 'Bence bu restoran fazla pahalı.',
  }],

  // ── Seyahat ve ulaşım ──────────────────────────────────────────────────────
  'umsteigen': [{
    de: 'in einen anderen Zug umsteigen',
    tr: 'başka bir trene aktarma yapmak',
    note: 'umsteigen in + Akk.; Perfekt mit sein',
    example: 'In Mannheim müssen wir in die Regionalbahn umsteigen.',
    exampleTr: 'Mannheim’da bölgesel trene aktarma yapmamız gerekiyor.',
  }],
  'verpassen': [{
    de: 'den Bus / den Zug verpassen',
    tr: 'otobüsü / treni kaçırmak',
    note: 'verpassen + Akk.; Perfekt: hat verpasst',
    example: 'Ich habe heute früh leider den Bus verpasst.',
    exampleTr: 'Bu sabah maalesef otobüsü kaçırdım.',
  }],
  'die Verspätung': [{
    de: 'Verspätung haben',
    tr: 'gecikmeli olmak, rötar yapmak',
    note: 'Zug/Bus/Flug hat ... Minuten Verspätung',
    example: 'Der Zug aus Hamburg hat zehn Minuten Verspätung.',
    exampleTr: 'Hamburg’dan gelen tren on dakika rötarlı.',
  }],
  'reservieren': [{
    de: 'einen Tisch reservieren',
    tr: 'masa ayırtmak',
    note: 'reservieren + Akk.; für + Akk. (zaman, kişi)',
    example: 'Wir möchten für Samstagabend einen Tisch für vier Personen reservieren.',
    exampleTr: 'Cumartesi akşamı için dört kişilik bir masa ayırtmak istiyoruz.',
  }],

  // ── Sağlık ─────────────────────────────────────────────────────────────────
  'das Medikament': [{
    de: 'ein Medikament einnehmen',
    tr: 'ilaç almak, ilaç içmek',
    note: 'ayrılabilir: nimmt ... ein',
    example: 'Nehmen Sie das Medikament dreimal am Tag ein.',
    exampleTr: 'İlacı günde üç kez alın.',
  }],
  'der Unfall': [{
    de: 'einen Unfall haben',
    tr: 'kaza geçirmek, kaza yapmak',
    note: 'haben + Akk.',
    example: 'Mein Onkel hatte gestern auf der Autobahn einen Unfall.',
    exampleTr: 'Amcam dün otoyolda kaza geçirdi.',
  }],

  // ── İş, okul ve hizmetler ──────────────────────────────────────────────────
  'sich bewerben': [{
    de: 'sich um eine Stelle bewerben',
    tr: 'bir iş için başvurmak',
    note: 'sich bewerben um + Akk.; Perfekt: hat sich beworben',
    example: 'Ich habe mich gestern um eine Stelle als Verkäuferin beworben.',
    exampleTr: 'Dün tezgâhtar olarak çalışmak üzere bir işe başvurdum.',
  }],
  'sich beschweren': [{
    de: 'sich bei jemandem über etwas beschweren',
    tr: 'birine bir şeyden şikâyet etmek',
    note: 'bei + Dat., über + Akk.',
    example: 'Der Gast beschwert sich beim Chef über das kalte Essen.',
    exampleTr: 'Müşteri, soğuk yemekten dolayı patrona şikâyet ediyor.',
  }],
  'sich anmelden': [{
    de: 'sich für einen Kurs anmelden',
    tr: 'bir kursa kaydolmak',
    note: 'sich anmelden für + Akk.; ayrılabilir: meldet ... an',
    example: 'Ich habe mich für einen Deutschkurs am Abend angemeldet.',
    exampleTr: 'Akşam saatlerinde yapılan bir Almanca kursuna kaydoldum.',
  }],
  'teilnehmen': [{
    de: 'an einem Kurs teilnehmen',
    tr: 'bir kursa/etkinliğe katılmak',
    note: 'teilnehmen an + Dat. (ayrılabilir: nimmt ... teil)',
    example: 'Fast alle Schüler nehmen am Sportfest teil.',
    exampleTr: 'Neredeyse tüm öğrenciler spor şenliğine katılıyor.',
  }],
  'bestehen': [{
    de: 'eine Prüfung bestehen',
    tr: 'bir sınavı geçmek',
    note: 'bestehen + Akk.; Perfekt: hat bestanden',
    example: 'Wenn ich fleißig lerne, bestehe ich die Prüfung bestimmt.',
    exampleTr: 'Çok çalışırsam sınavı mutlaka geçerim.',
  }],
  'kündigen': [{
    de: 'einen Vertrag kündigen',
    tr: 'bir sözleşmeyi feshetmek, aboneliği iptal etmek',
    note: 'kündigen + Akk.; Perfekt: hat gekündigt',
    example: 'Sie hat ihren Handyvertrag zum Jahresende gekündigt.',
    exampleTr: 'Cep telefonu sözleşmesini yıl sonu itibarıyla feshetti.',
  }],
  'der Führerschein': [{
    de: 'den Führerschein machen',
    tr: 'ehliyet almak',
    note: 'machen + Akk.; Perfekt: hat gemacht',
    example: 'Ich möchte im Sommer meinen Führerschein machen.',
    exampleTr: 'Yazın ehliyetimi almak istiyorum.',
  }],
  'ausgeben': [{
    de: 'Geld für etwas ausgeben',
    tr: 'bir şey için para harcamak',
    note: 'ayrılabilir: gibt ... aus; für + Akk.',
    example: 'Im Urlaub gebe ich viel Geld fürs Essen aus.',
    exampleTr: 'Tatilde yemeğe çok para harcıyorum.',
  }],

  // ── Ev, şehir ve meslekler (küçük konular) ─────────────────────────────────
  'das Fenster': [{
    de: 'aus dem Fenster schauen',
    tr: 'pencereden dışarı bakmak',
    note: 'aus + Dat.',
    example: 'Ich schaue gern aus dem Fenster, wenn es regnet.',
    exampleTr: 'Yağmur yağarken pencereden dışarı bakmayı severim.',
  }],
  'die Tür': [{
    de: 'die Tür zumachen',
    tr: 'kapıyı kapatmak',
    note: 'ayrılabilir: macht ... zu; Gegenteil: aufmachen',
    example: 'Machst du bitte die Tür zu? Es zieht.',
    exampleTr: 'Kapıyı kapatır mısın lütfen? Cereyan yapıyor.',
  }],
  'die Apotheke': [{
    de: 'in die Apotheke gehen',
    tr: 'eczaneye gitmek',
    note: 'Wohin? in + Akk.; Wo? in der Apotheke (Dat.)',
    example: 'Nach dem Arzt gehe ich noch kurz in die Apotheke.',
    exampleTr: 'Doktordan sonra bir de eczaneye hızlıca uğrayacağım.',
  }],
  'das Krankenhaus': [{
    de: 'ins Krankenhaus kommen',
    tr: 'hastaneye kaldırılmak',
    note: 'Wohin? ins (in + Akk.); Wo? im Krankenhaus (Dat.)',
    example: 'Nach dem Sturz ist sie sofort ins Krankenhaus gekommen.',
    exampleTr: 'Düştükten sonra hemen hastaneye kaldırıldı.',
  }],
  'die Ärztin': [{
    de: 'einen Termin bei der Ärztin haben',
    tr: 'doktorda randevusu olmak',
    note: 'Termin bei + Dat. (kişi); Uhrzeit: um ... Uhr',
    example: 'Ich habe morgen um neun Uhr einen Termin bei der Ärztin.',
    exampleTr: 'Yarın saat dokuzda doktorda randevum var.',
  }],
  'der Polizist': [{
    de: 'einen Polizisten nach dem Weg fragen',
    tr: 'bir polise yolu sormak',
    note: 'n-Deklination: der Polizist -> den/einen Polizisten (Akk.); fragen + Akk. + nach + Dat.',
    example: 'Wir haben einen Polizisten nach dem Weg zum Bahnhof gefragt.',
    exampleTr: 'Bir polise istasyonun yolunu sorduk.',
  }],
  'der Kellner': [{
    de: 'den Kellner um die Rechnung bitten',
    tr: 'garsondan hesabı istemek',
    note: 'bitten + Akk. + um + Akk.',
    example: 'Nach dem Essen bitten wir den Kellner um die Rechnung.',
    exampleTr: 'Yemekten sonra garsondan hesabı istiyoruz.',
  }],
  'der Ingenieur': [{
    de: 'als Ingenieur arbeiten',
    tr: 'mühendis olarak çalışmak',
    note: 'als + meslek, artikelsiz',
    example: 'Mein Vater arbeitet als Ingenieur bei einem Autohersteller.',
    exampleTr: 'Babam bir otomobil üreticisinde mühendis olarak çalışıyor.',
  }],
};
