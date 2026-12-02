// "Tipik Kullanım Kalıpları": aynı Almanca kelime üst seviyelerde tekrar ettiğinde kalıbın devralınması (katı, anlam doğrulamalı).
// @utils: word-patterns, static-word-ids
//
// Kural: kendi seviyesinde kalıp varsa o; yoksa aynı artikel + aynı yazılışlı, daha düşük seviyedeki TEK kelimenin kalıbı —
// yalnızca hedefin Türkçe anlamları kaynağın tüm anlamlarını kapsıyorsa ve hedef seviyede yazılış tekilse. Aksi halde kart gizli kalır.
// Kapsam DIŞI: Almanca/Türkçe içerik kalitesi ve gerçek cihaz görünümü.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const out = process.env.UTILS_OUT;
if (!out) throw new Error('UTILS_OUT tanımlı değil; testleri `npm test` ile çalıştırın.');
const P = require(path.join(out, 'utils', 'word-patterns.js'));
const { ALL_TOPICS } = require(path.join(out, 'constants', 'topics.js'));
const pilot = require(path.join(out, 'constants', 'b2-vertrag-patterns.js')).B2_VERTRAG_PATTERNS;

const catalog = new Map();
for (const topic of ALL_TOPICS) for (const word of topic.words) catalog.set(word.id, { word, topic });

const pat = (name) => [{ de: name, tr: name, example: `${name}.`, exampleTr: `${name}.` }];
const topicLevels = new Map([['a1-t', 'A1'], ['a2-t', 'A2'], ['b1-t', 'B1'], ['b2-t', 'B2']]);
/** Sentetik katalog + veri ile çözümleyici. */
function resolver(spelling, words, extra = {}) {
  return P.createPatternResolver({
    spelling, byId: {}, topicLevels,
    catalog: () => words,
    ...extra,
  });
}
const w = (level, article, german, turkish, topicId = `${level.toLowerCase()}-t`) => ({ level, article, german, turkish, topicId });
const ref = (level, article, german, turkish) => ({ article, german, turkish, topicId: `${level.toLowerCase()}-t` });

// ─── Gerçek veri: A1'de kalıbı olan ve üst seviyede tekrar eden kelimeler ────────────────────────

test('A1 "der Kaffee": A1 (Yiyecekler), Goethe A2 ve Goethe B1 kayıtlarında aynı kalıp gösterilir', () => {
  const own = P.getWordPatterns('a1-yiyecekler-der-kaffee');
  assert.ok(own.length > 0);
  for (const id of ['goethe-a2-der-kaffee', 'goethe-b1-der-kaffee']) {
    assert.ok(catalog.has(id), `${id} katalogda yok`);
    assert.deepEqual(P.getWordPatterns(id), own, `${id} (kimlik)`);
    assert.deepEqual(P.getWordPatterns(catalog.get(id).word), own, `${id} (nesne)`);
  }
  assert.equal(P.inspectWordPatterns('goethe-a2-der-kaffee').source, 'inherited');
  assert.equal(P.inspectWordPatterns('goethe-a2-der-kaffee').fromLevel, 'A1');
  assert.equal(P.inspectWordPatterns('a1-yiyecekler-der-kaffee').source, 'own');
});

test('A1 "helfen": Goethe A2 kaydı kalıbı devralır; A2 "umsteigen": Goethe B1 kaydı kalıbı devralır', () => {
  const helfen = P.getWordPatterns('goethe-a1-helfen');
  assert.ok(helfen.length > 0);
  assert.deepEqual(P.getWordPatterns('goethe-a2-helfen'), helfen);
  const umsteigen = P.getWordPatterns('goethe-a2-umsteigen');
  assert.ok(umsteigen.length > 0);
  assert.equal(P.inspectWordPatterns('goethe-a2-umsteigen').source, 'own');
  assert.deepEqual(P.getWordPatterns('goethe-b1-umsteigen'), umsteigen);
  assert.equal(P.inspectWordPatterns('goethe-b1-umsteigen').fromLevel, 'A2');
});

test('rastgele kimlikli kopya da devralır (kimlikten bağımsız); salt kimlik verilince katalogdan tamamlanır', () => {
  const { word } = catalog.get('goethe-a2-der-kaffee');
  const own = P.getWordPatterns('a1-yiyecekler-der-kaffee');
  assert.deepEqual(P.getWordPatterns({ ...word, id: 'x9y8z7' }), own);
  assert.deepEqual(P.getWordPatterns({ german: word.german, article: word.article, topicId: word.topicId, turkish: word.turkish }), own);
  // Anlam bilinmiyorsa (kimlik de yoksa) doğrulanamaz → gizli
  const unknownMeaning = P.inspectWordPatterns({ german: word.german, article: word.article, topicId: word.topicId });
  assert.deepEqual([unknownMeaning.source, unknownMeaning.reason], ['ambiguous', 'no-meaning']);
  assert.deepEqual(P.getWordPatterns({ german: word.german, article: word.article, topicId: word.topicId }), []);
});

test('gerçek veri anlık görüntüsü: devralınan sayılar seviye çiftine göre sabit; belirsiz bulunan beş kelime gizli kalır (gerekçesiyle)', () => {
  const inherited = {}; const hidden = [];
  for (const { word, topic } of catalog.values()) {
    const result = P.inspectWordPatterns(word);
    if (result.source === 'inherited') { const k = `${topic.level}<-${result.fromLevel}`; inherited[k] = (inherited[k] ?? 0) + 1; assert.ok(result.patterns.length > 0); }
    if (result.source === 'ambiguous') { hidden.push(`${word.id}:${result.reason}`); assert.deepEqual(result.patterns, []); assert.deepEqual(P.getWordPatterns(word), []); }
  }
  assert.deepEqual(inherited, { 'A2<-A1': 41, 'B1<-A1': 29, 'B1<-A2': 17 });
  assert.deepEqual(hidden.sort(), [
    'goethe-a2-bitte:meaning-differs',
    'goethe-a2-schmecken:meaning-differs',
    'goethe-b1-bestehen:meaning-differs',
    'goethe-b1-kundigen:meaning-differs',
    'goethe-b1-sauer:meaning-differs',
  ]);
});

test('belirsiz örnekler gerçekten gizli: sauer (ekşi ≠ kızgın), bestehen, kündigen, bitte, schmecken', () => {
  for (const id of ['goethe-b1-sauer', 'goethe-b1-bestehen', 'goethe-b1-kundigen', 'goethe-a2-bitte', 'goethe-a2-schmecken']) {
    assert.ok(catalog.has(id), id);
    assert.deepEqual(P.getWordPatterns(id), [], id);
    assert.equal(P.inspectWordPatterns(id).source, 'ambiguous', id);
  }
});

test('devralınan kalıp kaynağın kendisidir: içerik aynı, kaynak veri değişmez', () => {
  const before = JSON.stringify(P.PATTERNS_BY_LEVEL);
  for (const { word } of catalog.values()) P.getWordPatterns(word);
  assert.equal(JSON.stringify(P.PATTERNS_BY_LEVEL), before);
});

// ─── Öncelik ve yön ────────────────────────────────────────────────────────────────────────────

test('öncelik: kendi seviyesindeki kalıp varsa o; yoksa en yakın alt seviye; yukarı doğru asla devralınmaz', () => {
  const words = [w('A1', '', 'helfen', 'yardım etmek'), w('A2', '', 'helfen', 'yardım etmek'), w('B1', '', 'helfen', 'yardım etmek')];
  const r = resolver({ A1: { helfen: pat('a1') }, A2: { helfen: pat('a2') } }, words);
  assert.deepEqual(r.get(ref('A1', '', 'helfen', 'yardım etmek')), pat('a1'));
  assert.deepEqual(r.get(ref('A2', '', 'helfen', 'yardım etmek')), pat('a2'), 'kendi seviyesi öncelikli');
  assert.deepEqual(r.get(ref('B1', '', 'helfen', 'yardım etmek')), pat('a2'), 'en yakın alt seviye (A2) A1’den önce');
  assert.equal(r.inspect(ref('B1', '', 'helfen', 'yardım etmek')).fromLevel, 'A2');
  // Yalnızca A2'de kalıp var: A1 kelimesi (alt seviye) kalıp almaz
  const up = resolver({ A2: { helfen: pat('a2') } }, words);
  assert.deepEqual(up.get(ref('A1', '', 'helfen', 'yardım etmek')), []);
  assert.deepEqual(up.get(ref('B1', '', 'helfen', 'yardım etmek')), pat('a2'));
});

// ─── Artikel, umlaut ve normalizasyon ───────────────────────────────────────────────────────────

test('artikel farkı: farklı artikelli aynı yazılış kalıp devralmaz; artikelsiz fiil/sıfat ile isim karışmaz', () => {
  const words = [w('A1', 'der', 'See', 'göl'), w('A2', 'die', 'See', 'deniz'), w('A2', 'der', 'See', 'göl'), w('A1', '', 'essen', 'yemek yemek'), w('A2', 'das', 'Essen', 'yemek')];
  const r = resolver({ A1: { 'der See': pat('see'), essen: pat('essen') } }, words);
  assert.deepEqual(r.get(ref('A2', 'der', 'See', 'göl')), pat('see'));
  assert.deepEqual(r.get(ref('A2', 'die', 'See', 'deniz')), [], 'die See ≠ der See');
  assert.deepEqual(r.get(ref('A2', 'das', 'Essen', 'yemek')), [], 'das Essen ≠ essen');
  assert.deepEqual(r.get(ref('A2', '', 'essen', 'yemek yemek')), pat('essen'));
  // Gerçek veri: isim "der Stolz" sıfat "stolz" kalıbını almaz
  assert.deepEqual(P.getWordPatterns('b1-duygular-der-stolz'), []);
});

test('umlaut/ß farkı yanlış devralma üretmez; büyük/küçük harf ve gereksiz boşluk devralmayı bozmaz', () => {
  const words = [w('A1', '', 'schön', 'güzel'), w('A2', '', 'schön', 'güzel'), w('A2', '', 'schon', 'zaten'), w('A1', 'die', 'Straße', 'cadde'), w('A2', 'die', 'Strasse', 'cadde'), w('A2', 'die', 'Straße', 'cadde')];
  const r = resolver({ A1: { schön: pat('schön'), 'die Straße': pat('straße') } }, words);
  assert.deepEqual(r.get(ref('A2', '', 'schön', 'güzel')), pat('schön'));
  assert.deepEqual(r.get(ref('A2', '', 'schon', 'zaten')), [], 'schon ≠ schön');
  assert.deepEqual(r.get(ref('A2', '', 'schoen', 'güzel')), []);
  assert.deepEqual(r.get(ref('A2', 'die', 'Straße', 'cadde')), pat('straße'));
  assert.deepEqual(r.get(ref('A2', 'die', 'Strasse', 'cadde')), [], 'ß ≠ ss');
  // normalizasyon: harf boyu, boşluk, NFD
  assert.deepEqual(r.get({ german: '  SCHÖN ', article: '', turkish: 'güzel', topicId: 'a2-t' }), pat('schön'));
  assert.deepEqual(r.get({ german: 'SCHÖN', article: '', turkish: 'güzel', topicId: 'a2-t' }), pat('schön'), 'NFD → NFC');
  assert.deepEqual(r.get({ german: 'STRAßE', article: ' DIE ', turkish: 'cadde', topicId: 'a2-t' }), pat('straße'));
  // Gerçek veri: büyük/küçük harf ve boşlukla bozulmuş yazım yine devralır
  const { word } = catalog.get('goethe-a2-der-kaffee');
  assert.deepEqual(P.getWordPatterns({ ...word, german: `  ${word.german.toUpperCase()}   `, article: ' DER ' }), P.getWordPatterns('a1-yiyecekler-der-kaffee'));
});

// ─── Özel kullanıcı kelimeleri ──────────────────────────────────────────────────────────────────

test('özel kullanıcı kelimesi (isCustom) hiçbir seviyede kalıp devralmaz', () => {
  const words = [w('A1', 'der', 'Kaffee', 'kahve'), w('A2', 'der', 'Kaffee', 'kahve')];
  const r = resolver({ A1: { 'der Kaffee': pat('k') } }, words);
  assert.deepEqual(r.get({ ...ref('A2', 'der', 'Kaffee', 'kahve'), isCustom: true }), []);
  assert.deepEqual(r.get({ ...ref('A1', 'der', 'Kaffee', 'kahve'), isCustom: true }), []);
  assert.equal(r.inspect({ ...ref('A2', 'der', 'Kaffee', 'kahve'), isCustom: true }).source, 'none');
  // Gerçek veri
  const { word } = catalog.get('goethe-b1-der-kaffee');
  assert.ok(P.getWordPatterns({ ...word, isCustom: false }).length > 0);
  assert.deepEqual(P.getWordPatterns({ ...word, isCustom: true }), []);
  assert.deepEqual(P.getWordPatterns({ ...word, id: 'rastgele123', isCustom: true }), []);
});

// ─── Belirsizlik kuralları ──────────────────────────────────────────────────────────────────────

test('belirsiz kaynak: kaynak seviyede aynı yazılışta birden fazla kelime varsa (ör. sie) devralınmaz', () => {
  const words = [w('A1', '', 'sie', 'o (kadın)'), w('A1', '', 'sie', 'siz (resmi hitap)'), w('A2', '', 'sie', 'o (kadın)')];
  const r = resolver({ A1: { sie: pat('sie') } }, words);
  const result = r.inspect(ref('A2', '', 'sie', 'o (kadın)'));
  assert.deepEqual([result.source, result.reason, result.patterns], ['ambiguous', 'ambiguous-source', []]);
});

test('belirsiz hedef: hedef seviyede aynı artikel+yazılışta birden fazla kelime varsa devralınmaz', () => {
  const words = [w('A1', '', 'leben', 'yaşamak'), w('A2', '', 'leben', 'yaşamak'), w('A2', '', 'leben', 'hayat sürmek')];
  const r = resolver({ A1: { leben: pat('leben') } }, words);
  const result = r.inspect(ref('A2', '', 'leben', 'yaşamak'));
  assert.deepEqual([result.source, result.reason], ['ambiguous', 'ambiguous-target']);
  assert.deepEqual(r.get(ref('A2', '', 'leben', 'yaşamak')), []);
});

test('anlam kuralı: hedef, kaynağın TÜM anlamlarını kapsamalıdır; tek ortak anlam yetmez; parantez içi açıklama anlam sayılmaz', () => {
  const words = [
    w('A1', 'die', 'Bank', 'sıra'), w('A2', 'die', 'Bank', 'banka'),
    w('A1', '', 'sauer', 'ekşi; kızgın'), w('A2', '', 'sauer', 'ekşi'),
    w('A1', 'der', 'Urlaub', 'tatil (izin)'), w('A2', 'der', 'Urlaub', 'tatil; izin'),
    w('A1', '', 'wetter', 'hava durumu'), w('A2', '', 'wetter', 'hava (hava durumu)'),
    w('A1', '', 'kosten', 'mal olmak'), w('A2', '', 'kosten', 'mal olmak, fiyatı olmak'),
  ];
  const r = resolver({ A1: { 'die Bank': pat('bank'), sauer: pat('sauer'), 'der Urlaub': pat('urlaub'), wetter: pat('wetter'), kosten: pat('kosten') } }, words);
  const reason = (german, article, turkish) => r.inspect(ref('A2', article, german, turkish)).reason;
  assert.equal(reason('Bank', 'die', 'banka'), 'meaning-differs', 'sıra (bank) ≠ banka');
  assert.equal(reason('sauer', '', 'ekşi'), 'meaning-differs', 'kızgın anlamı hedefte yok');
  assert.deepEqual(r.get(ref('A2', 'der', 'Urlaub', 'tatil; izin')), pat('urlaub'));
  assert.deepEqual(r.get(ref('A2', '', 'wetter', 'hava (hava durumu)')), pat('wetter'), 'parantez içi hedefte ek aday');
  assert.deepEqual(r.get(ref('A2', '', 'kosten', 'mal olmak, fiyatı olmak')), pat('kosten'), 'hedef fazladan anlam taşıyabilir');
  // Anlam bilgisi yok → doğrulanamaz → gizli
  assert.equal(r.inspect({ article: 'der', german: 'Urlaub', topicId: 'a2-t' }).reason, 'no-meaning');
  assert.equal(r.inspect(ref('A2', 'der', 'Urlaub', '   ')).reason, 'no-meaning');
  const noSourceMeaning = resolver({ A1: { 'der Urlaub': pat('u') } }, [w('A1', 'der', 'Urlaub', undefined), w('A2', 'der', 'Urlaub', 'tatil')]);
  assert.equal(noSourceMeaning.inspect(ref('A2', 'der', 'Urlaub', 'tatil')).reason, 'no-meaning');
});

test('katalog verilmezse devralma kapalıdır (anlam doğrulanamaz): kalıp gösterilmez, kendi seviye eşleşmesi yine çalışır', () => {
  const r = P.createPatternResolver({ spelling: { A1: { helfen: pat('h') } }, byId: {}, topicLevels });
  assert.deepEqual(r.get(ref('A1', '', 'helfen', 'yardım etmek')), pat('h'));
  assert.deepEqual(r.get(ref('A2', '', 'helfen', 'yardım etmek')), []);
  assert.equal(r.inspect(ref('A2', '', 'helfen', 'yardım etmek')).source, 'none');
});

test('kendi seviyesinde yalnızca başka bir konuya bağlı kalıp varsa alt seviyeden DEVRALINMAZ (belirsiz → gizli)', () => {
  const words = [w('A1', '', 'helfen', 'yardım etmek'), w('A2', '', 'helfen', 'yardım etmek', 'a2-t')];
  const levels = new Map([['a1-t', 'A1'], ['a2-t', 'A2'], ['a2-diger', 'A2']]);
  const r = P.createPatternResolver({ spelling: { A1: { helfen: pat('a1') }, A2: { 'helfen @a2-diger': pat('a2d') } }, byId: {}, topicLevels: levels, catalog: () => words });
  assert.deepEqual(r.get({ german: 'helfen', article: '', turkish: 'yardım etmek', topicId: 'a2-diger' }), pat('a2d'));
  assert.deepEqual(r.get({ german: 'helfen', article: '', turkish: 'yardım etmek', topicId: 'a2-t' }), []);
  const hiddenResult = r.inspect({ german: 'helfen', article: '', turkish: 'yardım etmek', topicId: 'a2-t' });
  assert.deepEqual([hiddenResult.source, hiddenResult.reason], ['ambiguous', 'ambiguous-target']);
});

test('açık ref.turkish, katalogdaki (kimlikten gelen) anlamdan önceliklidir; bozuk (dize olmayan) anlam çökertmez, kartı gizler', () => {
  const words = [w('A1', '', 'helfen', 'yardım etmek'), w('A2', '', 'helfen', 'başka')];
  const r = resolver({ A1: { helfen: pat('h') } }, words, { wordInfo: (id) => (id === 'x' ? { german: 'helfen', article: '', topicId: 'a2-t', turkish: 'başka' } : undefined) });
  assert.deepEqual(r.get({ id: 'x', turkish: 'yardım etmek' }), pat('h'), 'açık turkish kazanır');
  assert.deepEqual(r.get('x'), [], 'yalnızca kimlik: katalogdaki anlam (başka) farklı');
  assert.doesNotThrow(() => r.inspect({ german: 'helfen', article: '', topicId: 'a2-t', turkish: 123 }));
  assert.deepEqual(r.get({ german: 'helfen', article: '', topicId: 'a2-t', turkish: 123 }), []);
});

test('turkishMeaningCovers: büyük/küçük harf (İ/I), ayırıcılar (, ; /), parantez, boş değerler', () => {
  const c = P.turkishMeaningCovers;
  assert.equal(c('kahve', 'kahve'), true);
  assert.equal(c('KAHVE', 'kahve'), true);
  assert.equal(c('IŞIK', 'ışık'), true, 'I → ı');
  assert.equal(c('İSTEMEK', 'istemek'), true, 'İ → i');
  assert.equal(c('ne kadar; kaç', 'ne kadar'), true);
  assert.equal(c('korku / kaygı', 'korku'), true);
  assert.equal(c('ekşi', 'ekşi; kızgın'), false);
  assert.equal(c('kahve', 'çay'), false);
  assert.equal(c('tatil', 'tatil (izin)'), true);
  assert.equal(c('hava (hava durumu)', 'hava durumu'), true);
  assert.equal(c('çalışmak'.normalize('NFD'), 'çalışmak'.normalize('NFC')), true, 'NFD hedef, NFC kaynak');
  assert.equal(c('çalışmak'.normalize('NFC'), 'çalışmak'.normalize('NFD')), true, 'NFC hedef, NFD kaynak');
  assert.equal(c('kırmızı', ''), false);
  assert.equal(c('', 'kırmızı'), false);
  assert.equal(c('(sınav) geçmek', 'geçmek'), true, 'yalnızca parantezli/başı parantezli anlamlar');
});

// ─── B2 regresyonu ──────────────────────────────────────────────────────────────────────────────

test('B2 davranışı değişmedi: kimlik tabanlı eşleşme aynı; hiçbir B2 kelimesi alt seviyeden kalıp devralmaz; pilot kalıpları aynı', () => {
  const b2 = P.PATTERNS_BY_LEVEL.B2;
  for (const { word, topic } of catalog.values()) {
    if (topic.level !== 'B2') continue;
    const result = P.inspectWordPatterns(word);
    if (word.id in b2) { assert.deepEqual(result.patterns, b2[word.id], word.id); assert.equal(result.source, 'own'); }
    else { assert.deepEqual(result.patterns, [], word.id); assert.equal(result.source, 'none', `${word.id}: B2 kelimesi kalıp devralıyor`); }
  }
  for (const id of Object.keys(pilot)) assert.deepEqual(P.getWordPatterns(id), pilot[id]);
  // B2 hâlâ kimlikle bağlı: kimlik değişirse eşleşmez; özel kelime B2 kimliği taşısa da kalıp almaz
  const id = Object.keys(b2)[0];
  const { word } = catalog.get(id);
  assert.deepEqual(P.getWordPatterns({ ...word, id: 'degisen' }), []);
  assert.deepEqual(P.getWordPatterns({ ...word, isCustom: true }), []);
  // Sentetik: B2 kelimesi A1 kalıbıyla aynı yazılışta olsa bile devralma kuralı yalnızca anlam uyuşunca çalışır
  const r = resolver({ A1: { helfen: pat('h') } }, [w('A1', '', 'helfen', 'yardım etmek'), w('B2', '', 'helfen', 'yardım etmek')]);
  assert.deepEqual(r.get(ref('B2', '', 'helfen', 'yardım etmek')), pat('h'));
  assert.deepEqual(r.get(ref('B2', '', 'helfen', 'başka anlam')), []);
});

test('kapsam: kelime kataloğu ve kalıp metinleri bu özellik için değişmedi (kalıp verisi dosyalarında kimlik/yazılış anahtarları aynı)', () => {
  for (const level of ['A1', 'A2', 'B1']) {
    for (const label of Object.keys(P.PATTERNS_BY_LEVEL[level])) assert.ok(!catalog.has(label), label);
  }
  assert.equal(Object.keys(pilot).length, 25);
});
