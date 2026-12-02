// "Tipik Kullanım Kalıpları" A1–B2: veri bütünlüğü, kimlikten bağımsız (seviye + yazılış) eşleştirme, seviye ayrımı ve kapsam sözleşmeleri.
// @utils: word-patterns, static-word-ids
//
// Kapsam DIŞI: Almanca dil bilgisi/Türkçe çeviri kalitesi otomatik doğrulanmaz (yazım sırasında ayrı gözden geçirme yapıldı);
// kartın gerçek cihazdaki görünümü de bu testlerle denetlenmez (bkz. tests/b2-usage-patterns.test.js: kart/ekran kaynak sözleşmeleri).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const out = process.env.UTILS_OUT;
if (!out) throw new Error('UTILS_OUT tanımlı değil; testleri `npm test` ile çalıştırın.');
const P = require(path.join(out, 'utils', 'word-patterns.js'));
const { ALL_TOPICS } = require(path.join(out, 'constants', 'topics.js'));
const pilotPatterns = require(path.join(out, 'constants', 'b2-vertrag-patterns.js')).B2_VERTRAG_PATTERNS;
const ROOT = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

const LEVELS = ['A1', 'A2', 'B1', 'B2'];
const SPELLING_LEVELS = ['A1', 'A2', 'B1'];
const FILES = { A1: 'patterns-a1', A2: 'patterns-a2', B1: 'patterns-b1', B2: 'patterns-b2' };
const MIN_WORDS = 25;
const MIN_TOPICS = { A1: 3, A2: 3, B1: 3, B2: 8 };
const filled = (value) => typeof value === 'string' && value.trim().length > 0;
const key = (word) => P.patternSpellingKey(word.article, word.german);

// Katalog
const catalog = new Map(); // id → { word, topic }
const bySpelling = new Map(); // `${level}|${key}` → [{ word, topic }]
for (const topic of ALL_TOPICS) {
  for (const word of topic.words) {
    catalog.set(word.id, { word, topic });
    const k = `${topic.level}|${key(word)}`;
    if (!bySpelling.has(k)) bySpelling.set(k, []);
    bySpelling.get(k).push({ word, topic });
  }
}
const randomId = (n) => `x${(n * 2654435761).toString(36)}r${n}`;

/** Seviye verisini { label, patterns, words:[{word, topic}] } listesine çevirir (A1–B1: yazılış → katalog kelimeleri; B2: kimlik). */
function entriesOf(level, { pilot = false } = {}) {
  const table = level === 'B2' ? (pilot ? pilotPatterns : Object.fromEntries(Object.entries(P.PATTERNS_BY_LEVEL.B2).filter(([id]) => !(id in pilotPatterns)))) : P.PATTERNS_BY_LEVEL[level];
  return Object.entries(table).map(([label, patterns]) => {
    if (level === 'B2') return { label, patterns, words: [catalog.get(label)].filter(Boolean) };
    const { key: k, topicId } = P.parsePatternKey(label);
    const words = (bySpelling.get(`${level}|${k}`) ?? []).filter((x) => topicId === null || x.topic.id === topicId);
    return { label, patterns, words };
  });
}

// ─── Veri kapsamı ────────────────────────────────────────────────────────────────────────────────

test('her seviyede en az 25 farklı kelimeye kalıp eklenmiş; her veri girdisi katalogda en az bir kelimeye ve DOĞRU seviyeye bağlanır', () => {
  for (const level of LEVELS) {
    const entries = entriesOf(level);
    assert.ok(entries.length >= MIN_WORDS, `${level}: ${entries.length} kelime`);
    for (const entry of entries) {
      assert.ok(entry.words.length >= 1, `${level}: "${entry.label}" katalogdaki hiçbir ${level} kelimesiyle eşleşmiyor`);
      for (const { topic } of entry.words) assert.equal(topic.level, level, `${entry.label}: ${topic.level} kelimesine bağlanmış`);
    }
  }
  assert.equal(Object.keys(pilotPatterns).length, 25);
  assert.ok(Object.keys(P.PATTERNS_BY_LEVEL.B2).length >= 50);
});

test('kalıplar farklı konulara dağılmış; kalıp her kelimeye zorla eklenmemiş (kalıbı olmayan kelimede kart görünmez)', () => {
  for (const level of LEVELS) {
    const topics = new Set(entriesOf(level).flatMap((entry) => entry.words.map((x) => x.topic.id)));
    assert.ok(topics.size >= MIN_TOPICS[level], `${level}: ${topics.size} konu (${[...topics].join(', ')})`);
  }
  const total = ALL_TOPICS.reduce((sum, topic) => sum + topic.words.length, 0);
  const matched = [...catalog.keys()].filter((id) => P.getWordPatterns(id).length > 0).length;
  assert.ok(matched >= 150 && matched < total / 2, `${matched} / ${total}`);
});

test('B2: pilot dışındaki kalıplar en az 8 farklı B2 konusunda (İş Sözleşmesi hariç) ve pilotla çakışmaz', () => {
  const extra = entriesOf('B2');
  const topics = new Set(extra.flatMap((entry) => entry.words.map((x) => x.topic.id)));
  assert.ok(!topics.has('b2-vertrag'), 'patterns-b2.ts pilot konuya dokunmamalı');
  assert.ok(topics.size >= 8, `${topics.size} B2 konusu`);
  for (const entry of extra) assert.ok(!(entry.label in pilotPatterns), `${entry.label} pilotla çakışıyor`);
});

test('anahtar yapısı: A1–B1 anahtarları artikel+yazılıştır, kimlik değildir; normalize edilince tekrarlanmaz; kaynak ve dışa aktarım uyuşur', () => {
  assert.deepEqual(P.getPatternKeyDuplicates(), []);
  for (const level of LEVELS) {
    const keys = [...read('constants', `${FILES[level]}.ts`).matchAll(/^  '([^']+)': /gm)].map((match) => match[1]);
    assert.equal(new Set(keys).size, keys.length, `${level}: tekrarlanan anahtar`);
    assert.deepEqual([...keys].sort(), Object.keys(level === 'B2' ? entriesOnlyB2() : P.PATTERNS_BY_LEVEL[level]).sort(), `${level}: kaynak ve dışa aktarım uyuşmuyor`);
  }
  for (const level of SPELLING_LEVELS) {
    for (const label of Object.keys(P.PATTERNS_BY_LEVEL[level])) {
      assert.ok(!catalog.has(label), `${level}: "${label}" bir kelime kimliği; yazılış anahtarı olmalı`);
      assert.equal(label, label.normalize('NFC').replace(/\s+/g, ' ').trim(), `${label}: boşluk/NFC`);
    }
  }
  const all = SPELLING_LEVELS.flatMap((level) => Object.keys(P.PATTERNS_BY_LEVEL[level]).map((label) => `${level}|${P.parsePatternKey(label).key}`));
  assert.equal(new Set(all).size, all.length);
});
function entriesOnlyB2() {
  return Object.fromEntries(Object.entries(P.PATTERNS_BY_LEVEL.B2).filter(([id]) => !(id in pilotPatterns)));
}

// ─── Kimlikten bağımsız eşleştirme ──────────────────────────────────────────────────────────────

test('değişken/rastgele kimlikli A1, A2 ve B1 kelimelerinde ilgili kalıp bulunur (seviye + yazılış)', () => {
  let checked = 0;
  for (const level of SPELLING_LEVELS) {
    for (const entry of entriesOf(level)) {
      for (const { word, topic } of entry.words) {
        const renamed = { ...word, id: randomId(checked) };
        assert.deepEqual(P.getWordPatterns(renamed), entry.patterns, `${level}: ${word.id} rastgele kimlikle bulunamadı`);
        // Kimlik hiç yoksa da: yazılış + konu yeterli.
        assert.deepEqual(P.getWordPatterns({ german: word.german, article: word.article, topicId: topic.id }), entry.patterns, `${word.id}: kimliksiz`);
        checked += 1;
      }
    }
  }
  assert.ok(checked >= 3 * MIN_WORDS);
});

test('sabit kimlikli (Goethe ve konu) kelimelerde mevcut kalıplar kimlik dizesiyle de, kelime nesnesiyle de çalışır', () => {
  for (const level of SPELLING_LEVELS) {
    for (const entry of entriesOf(level)) {
      for (const { word } of entry.words) {
        assert.deepEqual(P.getWordPatterns(word.id), entry.patterns, `${word.id} (kimlik)`);
        assert.deepEqual(P.getWordPatterns(word), entry.patterns, `${word.id} (nesne)`);
      }
    }
  }
  // Örnekler: Goethe listesi ve küçük konu listesi
  assert.ok(P.getWordPatterns('goethe-a1-hunger').length > 0);
  assert.ok(P.getWordPatterns('a1-yiyecekler-der-kaffee').length > 0);
  assert.ok(P.getWordPatterns('goethe-b1-stolz').length > 0);
});

test('büyük/küçük harf, baştaki-sondaki ve art arda boşluklar eşleşmeyi bozmaz', () => {
  const entry = entriesOf('A1').find((x) => x.words.some((w) => w.word.article === 'der'));
  const { word, topic } = entry.words.find((w) => w.word.article === 'der');
  const variants = [
    { german: word.german.toUpperCase(), article: word.article },
    { german: word.german.toLowerCase(), article: word.article.toUpperCase() },
    { german: `  ${word.german}  `, article: ` ${word.article}  ` },
    { german: word.german.replace(/ /g, '   '), article: word.article },
    { german: ` ${word.german}\t`, article: word.article },
  ];
  for (const variant of variants) {
    assert.deepEqual(P.getWordPatterns({ ...variant, topicId: topic.id }), entry.patterns, JSON.stringify(variant));
  }
  // Birden çok sözcüklü yazılış ("sich entschuldigen", "freuen (sich)")
  const multi = entriesOf('A2').find((x) => /\s/.test(x.label));
  assert.ok(multi, 'çok sözcüklü anahtar bekleniyordu');
  const m = multi.words[0];
  assert.deepEqual(P.getWordPatterns({ german: `  ${m.word.german.toUpperCase().replace(/ /g, '    ')} `, article: m.word.article, topicId: m.topic.id }), multi.patterns);
  // Unicode: ayrışık (NFD) ä/ö/ü yazımı NFC ile aynı kelimedir
  const umlaut = SPELLING_LEVELS.flatMap((level) => entriesOf(level)).find((x) => /[äöüß]/i.test(x.label));
  if (umlaut) {
    const w = umlaut.words[0];
    assert.deepEqual(P.getWordPatterns({ german: w.word.german.normalize('NFD'), article: w.word.article, topicId: w.topic.id }), umlaut.patterns);
  }
});

test('umlaut ve ß farkı yanlış eşleşme oluşturmaz (farklı Almanca kelimeler karışmaz)', () => {
  const pattern = [{ de: 'x', tr: 'x', example: 'X.', exampleTr: 'X.' }];
  const resolver = P.createPatternResolver({
    spelling: { A1: { schön: pattern, 'die Straße': pattern, drücken: pattern, 'das Äpfel': pattern } },
    byId: {},
    topicLevels: new Map([['t1', 'A1']]),
  });
  const at = (german, article = '') => resolver.get({ german, article, topicId: 't1' }).length;
  assert.equal(at('schön'), 1);
  assert.equal(at('SCHÖN'), 1);
  assert.equal(at('schon'), 0, 'schon ≠ schön');
  assert.equal(at('schoen'), 0);
  assert.equal(at('Straße', 'die'), 1);
  assert.equal(at('Strasse', 'die'), 0, 'ß ≠ ss');
  assert.equal(at('STRASSE', 'die'), 0);
  assert.equal(at('drücken'), 1);
  assert.equal(at('drucken'), 0, 'drücken ≠ drucken');
  assert.equal(at('Apfel', 'das'), 0);
  assert.equal(at('Äpfel', 'das'), 1);
  assert.equal(at('äpfel', 'DAS'), 1);
  assert.equal(at('Apfel', 'das'), 0, 'ä ≠ a');
  assert.equal(at('Aepfel', 'das'), 0, 'ä ≠ ae');
  assert.equal(at('A\u0308pfel', 'das'), 1, 'ayrışık (NFD) Ä, NFC ile aynı kelimedir');
  // Normalizasyon sabit beklentileri (modülün kendi yardımcılarına dayanmaz)
  assert.equal(P.normalizePatternSpelling('  SchÖn  '), 'schön');
  assert.notEqual(P.normalizePatternSpelling('Schön'), P.normalizePatternSpelling('Schon'));
  assert.equal(P.normalizePatternSpelling('Straße'), 'straße');
  assert.notEqual(P.patternSpellingKey('die', 'Straße'), P.patternSpellingKey('die', 'Strasse'));
  assert.equal(P.patternSpellingKey('Der', '  Kaffee '), 'der kaffee');
  assert.equal(P.patternSpellingKey('', 'sich   entschuldigen'), 'sich entschuldigen');
  assert.equal(P.patternSpellingKey(null, undefined), '');
  // Gerçek katalogda umlaut/ß ile yalnızca ayrışan kelime çiftleri bulunur; birine ait kalıp diğerine gitmemeli.
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
  const real = new Map();
  for (const level of SPELLING_LEVELS) for (const entry of entriesOf(level)) for (const { word } of entry.words) real.set(`${level}|${fold(key(word))}`, key(word));
  for (const { word, topic } of catalog.values()) {
    if (!SPELLING_LEVELS.includes(topic.level)) continue;
    const owner = real.get(`${topic.level}|${fold(key(word))}`);
    if (owner !== undefined && owner !== key(word)) {
      assert.deepEqual(P.getWordPatterns(word), [], `${word.id}: "${word.german}" yanlışlıkla "${owner}" kalıbını aldı`);
    }
  }
});

test('artikel ayrımı: fiil/sıfat ile aynı yazılımlı isim karışmaz (stolz ≠ der Stolz)', () => {
  const stolzAdj = catalog.get('goethe-b1-stolz');
  const stolzNoun = catalog.get('b1-duygular-der-stolz');
  assert.ok(stolzAdj && stolzNoun);
  assert.ok(P.getWordPatterns(stolzAdj.word).length > 0, 'sıfat stolz kalıbı bulunmalı');
  assert.deepEqual(P.getWordPatterns(stolzNoun.word), [], 'isim der Stolz sıfat kalıbını almamalı');
  // Sentetik: fiil "essen" ile isim "das Essen"
  const pattern = [{ de: 'x', tr: 'x', example: 'X.', exampleTr: 'X.' }];
  const resolver = P.createPatternResolver({ spelling: { A1: { essen: pattern } }, byId: {}, topicLevels: new Map([['t', 'A1']]) });
  assert.equal(resolver.get({ german: 'essen', article: '', topicId: 't' }).length, 1);
  assert.equal(resolver.get({ german: 'Essen', article: 'das', topicId: 't' }).length, 0);
});

test('seviye ayrımı: eşleşme seviye + yazılışla yapılır; katalogsuz çözümleyicide devralma yoktur; bilinmeyen konu ve özel (kullanıcı) kelimeler kalıp almaz (devralma: usage-patterns-inheritance.test.js)', () => {
  const pattern = [{ de: 'x', tr: 'x', example: 'X.', exampleTr: 'X.' }];
  const resolver = P.createPatternResolver({
    spelling: { A1: { helfen: pattern } }, byId: {},
    topicLevels: new Map([['a1-t', 'A1'], ['a2-t', 'A2'], ['b2-t', 'B2']]),
  });
  assert.equal(resolver.get({ german: 'helfen', topicId: 'a1-t' }).length, 1);
  assert.equal(resolver.get({ german: 'helfen', topicId: 'a2-t' }).length, 0, 'katalog yoksa anlam doğrulanamaz: üst seviye devralmaz');
  assert.equal(resolver.get({ german: 'helfen', topicId: 'b2-t' }).length, 0);
  assert.equal(resolver.get({ german: 'helfen', topicId: 'bilinmeyen-konu' }).length, 0);
  assert.equal(resolver.get({ german: 'helfen' }).length, 0, 'konu/seviye yoksa eşleşmez');
  assert.equal(resolver.get({ german: 'helfen', topicId: 'a1-t', isCustom: true }).length, 0, 'kullanıcı kelimesi');
  // Gerçek veri: kullanıcı eklediği kelime aynı yazılışta olsa da kalıp almaz
  const { word } = catalog.get('a1-yiyecekler-der-kaffee');
  assert.equal(P.getWordPatterns({ ...word, isCustom: true }).length, 0);
  assert.equal(P.getWordPatterns({ ...word, isCustom: false }).length > 0, true);
});

test('aynı seviyede aynı yazılış birden çok konuda geçiyorsa yalnızca anahtardaki " @konu" konusuna bağlanır; konusuz anahtar hepsine', () => {
  const a = [{ de: 'a', tr: 'a', example: 'A.', exampleTr: 'A.' }];
  const b = [{ de: 'b', tr: 'b', example: 'B.', exampleTr: 'B.' }];
  const topicLevels = new Map([['konu-1', 'B1'], ['konu-2', 'B1'], ['konu-3', 'B1']]);
  const scoped = P.createPatternResolver({ spelling: { B1: { 'die Bank @konu-1': a, 'die Bank @konu-2': b } }, byId: {}, topicLevels });
  assert.deepEqual(scoped.get({ german: 'Bank', article: 'die', topicId: 'konu-1' }), a);
  assert.deepEqual(scoped.get({ german: 'Bank', article: 'die', topicId: 'konu-2' }), b);
  assert.deepEqual(scoped.get({ german: 'Bank', article: 'die', topicId: 'konu-3' }), [], 'tanımsız konu: kalıp yok');
  assert.deepEqual(scoped.duplicates, []);
  const generic = P.createPatternResolver({ spelling: { B1: { 'die Bank': a } }, byId: {}, topicLevels });
  for (const topicId of ['konu-1', 'konu-2', 'konu-3']) assert.deepEqual(generic.get({ german: 'Bank', article: 'die', topicId }), a);
  // Hem konusuz hem konulu: konulu olan kendi konusunda öncelikli
  const mixed = P.createPatternResolver({ spelling: { B1: { 'die Bank': a, 'die Bank @konu-2': b } }, byId: {}, topicLevels });
  assert.deepEqual(mixed.get({ german: 'Bank', article: 'die', topicId: 'konu-2' }), b);
  assert.deepEqual(mixed.get({ german: 'Bank', article: 'die', topicId: 'konu-1' }), a);
  // Açık topicId, katalogdaki kimliğin konusundan önceliklidir (kimlik + çelişen topicId)
  const withCatalog = P.createPatternResolver({
    spelling: { B1: { 'die Bank @konu-1': a, 'die Bank @konu-2': b } }, byId: {}, topicLevels,
    wordInfo: (id) => (id === 'bir-kimlik' ? { german: 'Bank', article: 'die', topicId: 'konu-1' } : undefined),
  });
  assert.deepEqual(withCatalog.get('bir-kimlik'), a, 'salt kimlik: katalog konusu');
  assert.deepEqual(withCatalog.get({ id: 'bir-kimlik', german: 'Bank', article: 'die', topicId: 'konu-2' }), b, 'açık topicId kazanır');
  assert.deepEqual(withCatalog.get({ id: 'bir-kimlik', isCustom: true }), [], 'kullanıcı kelimesi katalogdan kalıp almaz');
  // Normalize edilince çakışan iki anahtar bildirilir
  const dup = P.createPatternResolver({ spelling: { B1: { 'die Bank': a, ' DIE   bank ': b } }, byId: {}, topicLevels });
  assert.equal(dup.duplicates.length, 1);
});

test('gerçek katalogda aynı seviyedeki yinelenen kelimeler doğru konuya bağlanır; kalıpsız kelimede kart görünmez', () => {
  // Aynı seviye + yazılış + artikel çakışması yalnızca aynı konuda (ör. "sie" iki anlam) ve kalıpsız.
  for (const [k, list] of bySpelling) {
    if (list.length < 2) continue;
    const level = k.split('|')[0];
    if (!SPELLING_LEVELS.includes(level)) continue;
    const bound = list.filter((x) => P.getWordPatterns(x.word).length > 0);
    assert.ok(bound.length === 0 || bound.length === list.length, `${k}: yinelenen kelimelerden yalnızca bazısı kalıp alıyor`);
  }
  const without = [...catalog.values()].filter(({ word }) => P.getWordPatterns(word).length === 0);
  assert.ok(without.length > catalog.size / 2, 'kalıbı olmayan kelimeler çoğunlukta olmalı (kart görünmez)');
  for (const id of ['custom-123', 'abc', '', undefined, null, '__proto__', 'constructor', 'toString', 'hasOwnProperty']) assert.deepEqual(P.getWordPatterns(id), [], String(id));
  assert.deepEqual(P.getWordPatterns({}), []);
  assert.deepEqual(P.getWordPatterns({ german: '', topicId: 'a1-sayilar' }), []);
  assert.deepEqual(P.getWordPatterns({ german: '__proto__', article: '', topicId: 'goethe-a1' }), []);
});

test('B2 davranışı değişmedi: kimlik tabanlı eşleşme (pilot + diğer konular), kimlik dizesi ve kelime nesnesiyle aynı sonuç', () => {
  const b2 = P.PATTERNS_BY_LEVEL.B2;
  for (const [id, patterns] of Object.entries(b2)) {
    assert.ok(catalog.has(id), `${id} katalogda yok`);
    assert.deepEqual(P.getWordPatterns(id), patterns, id);
    assert.deepEqual(P.getWordPatterns(catalog.get(id).word), patterns, id);
  }
  for (const id of Object.keys(pilotPatterns)) assert.deepEqual(P.getWordPatterns(id), pilotPatterns[id]);
  // B2 kimlikle bağlıdır: yazılışla eşleşme B2'de yoktur
  const [id] = Object.keys(b2);
  const { word } = catalog.get(id);
  assert.deepEqual(P.getWordPatterns({ german: word.german, article: word.article, topicId: word.topicId }), []);
  assert.deepEqual(P.getWordPatterns({ ...word, id: 'degisen-kimlik' }), []);
  const extraId = Object.keys(b2).find((id) => !(id in pilotPatterns));
  const extra = catalog.get(extraId).word;
  assert.deepEqual(P.getWordPatterns({ ...extra, id: 'degisen-kimlik' }), [], 'pilot dışı B2 kelimesi de kimlikle bağlıdır');
  assert.deepEqual(P.getWordPatterns({ german: extra.german, article: extra.article, topicId: extra.topicId }), []);
  assert.deepEqual(P.getWordPatterns({ ...extra, isCustom: true }), [], 'kullanıcı kelimesi B2 kimliği taşısa da kalıp almaz');
  // Her B2 kimliği B2 konusuna aittir
  for (const id of Object.keys(b2)) assert.equal(catalog.get(id).topic.level, 'B2');
});

test('yerleşik katalog kimlikleri sabittir (rastgele makeId kimliği kalmaz): konu kimliğiyle başlar, tekildir, 8 karakterlik rastgele dizi değildir', () => {
  const ids = new Set();
  for (const topic of ALL_TOPICS) {
    for (const word of topic.words) {
      assert.ok(word.id.startsWith(`${topic.id}-`), `${word.id}: ${topic.id} önekiyle başlamıyor`);
      assert.ok(!/^[a-z0-9]{8}$/.test(word.id), `${word.id}: rastgele görünüyor`);
      assert.ok(!ids.has(word.id), `${word.id} tekrarlanıyor`);
      ids.add(word.id);
    }
  }
});

// ─── Alan, özgünlük ve kapsam sözleşmeleri ──────────────────────────────────────────────────────

test('zorunlu alanlar dolu; not varsa boş değil; örnekler tümce biçiminde; uzunluk sınırları; bilinmeyen alan yok; kelime başına 1–3 kalıp', () => {
  for (const level of LEVELS) {
    for (const { label, patterns } of entriesOf(level)) {
      assert.ok(Array.isArray(patterns) && patterns.length >= 1 && patterns.length <= 3, `${label}: kalıp sayısı`);
      for (const pattern of patterns) {
        for (const k of ['de', 'tr', 'example', 'exampleTr']) assert.ok(filled(pattern[k]), `${label}.${k} boş`);
        if (pattern.note !== undefined) assert.ok(filled(pattern.note), `${label}.note boş`);
        assert.deepEqual(Object.keys(pattern).filter((k) => !['de', 'tr', 'note', 'example', 'exampleTr'].includes(k)), [], `${label}: bilinmeyen alan`);
        assert.match(pattern.example, /[.!?]$/, `${label}: Almanca örnek noktalama`);
        assert.match(pattern.exampleTr, /[.!?]$/, `${label}: Türkçe örnek noktalama`);
        assert.ok(pattern.de.length <= 80 && pattern.tr.length <= 90 && pattern.example.length <= 140 && pattern.exampleTr.length <= 140 && (pattern.note ?? '').length <= 90, `${label}: aşırı uzun metin`);
        assert.equal(pattern.de, pattern.de.trim());
        assert.ok(!/telc|goethe|einfach besser|lorem|todo|xxx/i.test(`${pattern.de} ${pattern.tr} ${pattern.note ?? ''} ${pattern.example} ${pattern.exampleTr}`));
      }
    }
  }
});

test('tekrar yok: aynı kalıp ve aynı örnek cümle yalnızca aynı veri girdisinde geçer (tüm seviyeler + pilot)', () => {
  const owners = new Map();
  for (const level of LEVELS) {
    for (const [label, patterns] of Object.entries(P.PATTERNS_BY_LEVEL[level])) {
      for (const pattern of patterns) {
        for (const text of [`de:${pattern.de.toLowerCase()}`, `ex:${pattern.example.toLowerCase()}`]) {
          if (owners.has(text)) assert.equal(owners.get(text), `${level}|${label}`, `"${text}" birden çok girdide`);
          else owners.set(text, `${level}|${label}`);
        }
      }
    }
  }
});

test('özgünlük: örnek cümle, katalogdaki hiçbir mevcut örnek cümleyle birebir aynı değil', () => {
  const existing = new Set();
  for (const { word } of catalog.values()) if (word.example) existing.add(word.example.toLowerCase().trim());
  for (const level of LEVELS) {
    for (const { label, patterns } of entriesOf(level)) {
      for (const pattern of patterns) assert.ok(!existing.has(pattern.example.toLowerCase().trim()), `${label}: örnek katalogdan kopya`);
    }
  }
});

test('kalıp–not uyumu: gramer notundaki edat, kalıpta ya da örnekte gerçekten geçer', () => {
  const forms = { zu: ['zu', 'zur', 'zum'], von: ['von', 'vom'], in: ['in', 'im', 'ins'], an: ['an', 'am', 'ans'], auf: ['auf', 'aufs'], bei: ['bei', 'beim'], für: ['für', 'fürs'], über: ['über', 'übers'], um: ['um', 'ums'], nach: ['nach'], mit: ['mit'], aus: ['aus'], gegen: ['gegen'], vor: ['vor', 'vorm'], unter: ['unter'], zwischen: ['zwischen'], durch: ['durch', 'durchs'], ohne: ['ohne'], seit: ['seit'], innerhalb: ['innerhalb'] };
  for (const level of LEVELS) {
    for (const { label, patterns } of entriesOf(level)) {
      for (const pattern of patterns) {
        const match = new RegExp(`(?:^|[\\s;,(])(${Object.keys(forms).join('|')})\\s*\\+\\s*(?:Akk|Dat|Gen)`, 'i').exec(pattern.note ?? '');
        if (!match) continue;
        const word = match[1].toLowerCase();
        const haystack = `${pattern.de} ${pattern.example}`.toLowerCase();
        assert.ok(forms[word].some((form) => new RegExp(`(^|[^a-zäöüß])${form}($|[^a-zäöüß])`).test(haystack)), `${label}: not "${pattern.note}" ile uyumsuz`);
      }
    }
  }
});

test('kelime kayıtlarına DOKUNULMADI: kalıplar kelime nesnesine eklenmedi; Word tipi, katalog dosyaları ve B2 kelime kataloğu değişmedi', () => {
  for (const { word } of catalog.values()) assert.deepEqual(Object.keys(word).filter((k) => /pattern/i.test(k)), []);
  assert.ok(!/pattern/i.test(read('types', 'index.ts')), 'Word tipi değişmemeli');
  assert.ok(!/pattern/i.test(read('constants', 'b2-business.ts')), 'B2 kelime verisi dosyası değişmemeli');
  for (const file of ['goethe-a1', 'goethe-a2', 'goethe-b1', 'topics']) assert.ok(!/pattern/i.test(read('constants', `${file}.ts`)), `${file}.ts değişmemeli`);
  const b2Topics = ALL_TOPICS.filter((topic) => topic.level === 'B2');
  assert.equal(b2Topics.length, 16);
  assert.ok(b2Topics.every((topic) => topic.words.length === 50));
});
