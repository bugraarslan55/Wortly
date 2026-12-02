// ─── B2 · İŞ SÖZLEŞMESİ & KOŞULLAR: TİPİK KULLANIM KALIPLARI (PİLOT) ──────────────────────────────
// Yalnızca 'b2-vertrag' konusunun kelimelerine bağlıdır; kelime kayıtlarından (constants/b2-business.ts)
// ayrıdır ve mevcut, sabit kelime kimlikleriyle eşleşir. Kalıplar özgün yazılmıştır; telc veya başka bir
// kaynaktan alınmamıştır. Her kelimeye kalıp eklenmez: kalıbı olmayan kelimenin kimliği burada bulunmaz.

export interface WordPattern {
  /** Almanca tipik kullanım kalıbı / kelime birlikteliği. */
  de: string;
  /** Kalıbın Türkçe anlamı. */
  tr: string;
  /** İsteğe bağlı kısa gramer notu (edat ve istediği hâl, ayrılabilir fiil, sıfat eki vb.). */
  note?: string;
  /** Özgün kısa Almanca örnek cümle. */
  example: string;
  /** Örnek cümlenin doğal Türkçe çevirisi. */
  exampleTr: string;
}

export const B2_VERTRAG_PATTERNS: Record<string, WordPattern[]> = {
  // ── İsimler: doğal eşdizimler ──────────────────────────────────────────────
  'b2-vertrag-die-kundigungsfrist': [{
    de: 'die Kündigungsfrist einhalten',
    tr: 'fesih ihbar süresine uymak',
    note: 'einhalten + Akk. (ayrılabilir: hält … ein)',
    example: 'Beide Seiten müssen die Kündigungsfrist von drei Monaten einhalten.',
    exampleTr: 'Her iki taraf da üç aylık fesih ihbar süresine uymak zorundadır.',
  }],
  'b2-vertrag-die-probezeit': [{
    de: 'die Probezeit bestehen',
    tr: 'deneme süresini başarıyla geçmek',
    note: 'bestehen + Akk.',
    example: 'Sie hat die Probezeit erfolgreich bestanden.',
    exampleTr: 'Deneme süresini başarıyla geçti.',
  }],
  'b2-vertrag-das-wettbewerbsverbot': [{
    de: 'einem Wettbewerbsverbot unterliegen',
    tr: 'rekabet yasağına tabi olmak',
    note: 'unterliegen + Dat.',
    example: 'Leitende Angestellte unterliegen oft einem Wettbewerbsverbot.',
    exampleTr: 'Üst düzey çalışanlar çoğu zaman rekabet yasağına tabidir.',
  }],
  'b2-vertrag-der-aufhebungsvertrag': [{
    de: 'einen Aufhebungsvertrag schließen',
    tr: 'fesih (ikale) sözleşmesi yapmak',
    note: 'schließen + Akk.',
    example: 'Wir haben einen Aufhebungsvertrag zum 31. März geschlossen.',
    exampleTr: '31 Mart’ta sona erecek şekilde bir ikale sözleşmesi yaptık.',
  }],
  'b2-vertrag-die-vertragsanderung': [{
    de: 'einer Vertragsänderung zustimmen',
    tr: 'sözleşme değişikliğine onay vermek',
    note: 'zustimmen + Dat. (ayrılabilir: stimmt … zu)',
    example: 'Der Arbeitnehmer muss der Vertragsänderung schriftlich zustimmen.',
    exampleTr: 'Çalışan, sözleşme değişikliğine yazılı olarak onay vermelidir.',
  }],
  'b2-vertrag-die-abfindung': [{
    de: 'eine Abfindung zahlen',
    tr: 'tazminat ödemek',
    note: 'zahlen + Akk.',
    example: 'Das Unternehmen zahlt ihm eine Abfindung von sechs Monatsgehältern.',
    exampleTr: 'Şirket ona altı aylık maaş tutarında tazminat ödüyor.',
  }],
  'b2-vertrag-der-kundigungsschutz': [{
    de: 'Kündigungsschutz genießen',
    tr: 'iş güvencesinden yararlanmak',
    note: 'genießen + Akk.',
    example: 'In größeren Betrieben genießen die meisten Arbeitnehmer Kündigungsschutz.',
    exampleTr: 'Büyük işletmelerde çalışanların çoğu iş güvencesinden yararlanır.',
  }],
  'b2-vertrag-die-verschwiegenheitspflicht': [{
    de: 'zur Verschwiegenheit verpflichtet sein',
    tr: 'gizliliğe uymakla yükümlü olmak',
    note: 'verpflichtet sein zu + Dat.',
    example: 'Alle Mitarbeitenden sind zur Verschwiegenheit verpflichtet.',
    exampleTr: 'Tüm çalışanlar gizliliğe uymakla yükümlüdür.',
  }],
  'b2-vertrag-der-urlaubsanspruch': [{
    de: 'Anspruch auf Urlaub haben',
    tr: 'izin hakkına sahip olmak',
    note: 'Anspruch auf + Akk.',
    example: 'Nach der Probezeit hat sie Anspruch auf 30 Urlaubstage im Jahr.',
    exampleTr: 'Deneme süresinden sonra yılda 30 gün izin hakkı var.',
  }],
  'b2-vertrag-die-lohnfortzahlung': [{
    de: 'Anspruch auf Lohnfortzahlung im Krankheitsfall haben',
    tr: 'hastalık halinde ücretin sürmesi hakkına sahip olmak',
    note: 'Anspruch auf + Akk.',
    example: 'Im Krankheitsfall hat man bis zu sechs Wochen lang Anspruch auf Lohnfortzahlung.',
    exampleTr: 'Hastalık halinde altı haftaya kadar ücretin ödenmeye devam edilmesi hakkı vardır.',
  }],
  'b2-vertrag-die-abmahnung': [{
    de: 'eine Abmahnung erhalten',
    tr: 'yazılı uyarı almak',
    note: 'erhalten + Akk.',
    example: 'Wegen wiederholter Verspätung erhielt er eine Abmahnung.',
    exampleTr: 'Tekrarlanan gecikmeler nedeniyle yazılı uyarı aldı.',
  }],
  'b2-vertrag-die-vertragslaufzeit': [{
    de: 'die Vertragslaufzeit verlängern',
    tr: 'sözleşme süresini uzatmak',
    note: 'verlängern + Akk.',
    example: 'Beide Parteien können die Vertragslaufzeit um ein Jahr verlängern.',
    exampleTr: 'Taraflar sözleşme süresini bir yıl uzatabilir.',
  }],
  'b2-vertrag-die-ausschlussfrist': [{
    de: 'Ansprüche innerhalb der Ausschlussfrist geltend machen',
    tr: 'hakları hak düşürücü süre içinde ileri sürmek',
    note: 'innerhalb + Gen.; geltend machen + Akk.',
    example: 'Ansprüche müssen innerhalb der Ausschlussfrist schriftlich geltend gemacht werden.',
    exampleTr: 'Talepler, hak düşürücü süre içinde yazılı olarak ileri sürülmelidir.',
  }],
  'b2-vertrag-das-direktionsrecht': [{
    de: 'vom Direktionsrecht Gebrauch machen',
    tr: 'yönetim hakkını kullanmak',
    note: 'Gebrauch machen von + Dat.',
    example: 'Der Arbeitgeber macht vom Direktionsrecht Gebrauch und versetzt ihn in die Logistik.',
    exampleTr: 'İşveren yönetim hakkını kullanarak onu lojistik bölümüne kaydırıyor.',
  }],

  // ── Fiiller: edat ve hâl yönetimi ──────────────────────────────────────────
  'b2-vertrag-aushandeln': [{
    de: 'etwas mit jemandem aushandeln',
    tr: 'bir şeyi biriyle pazarlıkla belirlemek',
    note: 'aushandeln + Akk. (mit + Dat.)',
    example: 'Wir haben die Arbeitszeiten mit dem Betriebsrat ausgehandelt.',
    exampleTr: 'Çalışma saatlerini işyeri temsilciliğiyle pazarlıkla belirledik.',
  }],
  'b2-vertrag-verstossen': [{
    de: 'gegen etwas verstoßen',
    tr: 'bir şeye aykırı davranmak',
    note: 'verstoßen gegen + Akk.',
    example: 'Er hat gegen die Datenschutzrichtlinien verstoßen.',
    exampleTr: 'Veri koruma yönergelerine aykırı davrandı.',
  }],
  'b2-vertrag-sich-verpflichten': [{
    de: 'sich zu etwas verpflichten',
    tr: 'bir şeyi yapmayı taahhüt etmek',
    note: 'sich verpflichten zu + Dat.',
    example: 'Der Mitarbeiter verpflichtet sich zur Einhaltung der Arbeitszeiten.',
    exampleTr: 'Çalışan, çalışma saatlerine uymayı taahhüt eder.',
  }],
  'b2-vertrag-einhalten': [{
    de: 'Fristen einhalten',
    tr: 'sürelere uymak',
    note: 'einhalten + Akk. (ayrılabilir: hält … ein)',
    example: 'Bitte halten Sie die vereinbarten Fristen ein.',
    exampleTr: 'Lütfen kararlaştırılan sürelere uyun.',
  }],
  'b2-vertrag-ausscheiden': [{
    de: 'aus dem Unternehmen ausscheiden',
    tr: 'şirketten ayrılmak',
    note: 'ausscheiden aus + Dat. (ayrılabilir: scheidet … aus)',
    example: 'Er scheidet zum Monatsende aus dem Unternehmen aus.',
    exampleTr: 'Ay sonunda şirketten ayrılıyor.',
  }],
  'b2-vertrag-anfechten': [{
    de: 'einen Vertrag anfechten',
    tr: 'sözleşmenin iptalini talep etmek',
    note: 'anfechten + Akk.',
    example: 'Der Arbeitnehmer kann den Vertrag wegen arglistiger Täuschung anfechten.',
    exampleTr: 'Çalışan, hile nedeniyle sözleşmenin iptalini talep edebilir.',
  }],
  'b2-vertrag-unterzeichnen': [{
    de: 'einen Vertrag unterzeichnen',
    tr: 'sözleşme imzalamak',
    note: 'unterzeichnen + Akk.',
    example: 'Bitte unterzeichnen Sie den Vertrag bis Freitag.',
    exampleTr: 'Lütfen sözleşmeyi cumaya kadar imzalayın.',
  }],
  'b2-vertrag-freistellen': [{
    de: 'jemanden von der Arbeit freistellen',
    tr: 'birini işten muaf tutmak',
    note: 'freistellen + Akk. (von + Dat.)',
    example: 'Der Chef hat ihn bis zum Vertragsende von der Arbeit freigestellt.',
    exampleTr: 'Müdür, sözleşme sonuna kadar onu işten muaf tuttu.',
  }],

  // ── Sıfatlar: yaygın tamamlayıcılar ────────────────────────────────────────
  'b2-vertrag-befristet': [{
    de: 'auf zwei Jahre befristet sein',
    tr: 'iki yıl süreyle sınırlı olmak',
    note: 'befristet auf + Akk.',
    example: 'Der Vertrag ist auf zwei Jahre befristet.',
    exampleTr: 'Sözleşme iki yıl süreyle belirli süreli.',
  }],
  'b2-vertrag-unbefristet': [{
    de: 'ein unbefristeter Arbeitsvertrag',
    tr: 'belirsiz süreli iş sözleşmesi',
    note: 'sıfat eki: einen unbefristeten Vertrag (Akk., m.)',
    example: 'Nach der Probezeit erhält sie einen unbefristeten Arbeitsvertrag.',
    exampleTr: 'Deneme süresinden sonra belirsiz süreli bir iş sözleşmesi alıyor.',
  }],
  'b2-vertrag-fristlos': [{
    de: 'jemandem fristlos kündigen',
    tr: 'birinin iş akdini ihbarsız feshetmek',
    note: 'kündigen + Dat. (kişi)',
    example: 'Der Arbeitgeber hat ihm wegen Diebstahls fristlos gekündigt.',
    exampleTr: 'İşveren, hırsızlık nedeniyle iş akdini ihbarsız feshetti.',
  }],
};
