// B2 · İş Sözleşmesi & Koşullar: "Tipik Kullanım Kalıpları" ilk pilotu (veri bütünlüğü, kart ve ekran davranışı sözleşmeleri).
// Diğer seviyeler ve konular için bkz. tests/usage-patterns.test.js.
// @utils: word-patterns
//
// Kapsam DIŞI: gerçek cihazda/Expo Go'da görsel doğrulama (bu testler React bileşenini çizmez; kaynak ve veri sözleşmelerini denetler).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const out = process.env.UTILS_OUT;
if (!out) throw new Error('UTILS_OUT tanımlı değil; testleri `npm test` ile çalıştırın.');
const P = require(path.join(out, 'utils', 'word-patterns.js'));
const { B2_VERTRAG_PATTERNS } = require(path.join(out, 'constants', 'b2-vertrag-patterns.js'));
const { B2_TOPICS } = require(path.join(out, 'constants', 'b2-business.js'));
const ROOT = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

const pilot = B2_TOPICS.find((topic) => topic.id === 'b2-vertrag');
const pilotIds = new Set(pilot.words.map((word) => word.id));
const entries = Object.entries(B2_VERTRAG_PATTERNS);
const filled = (value) => typeof value === 'string' && value.trim().length > 0;

test('pilot konu: gerçek kimlik b2-vertrag ve 50 kelimesi var; B2 toplamı değişmedi (16 konu × 50)', () => {
  assert.equal(P.PATTERN_PILOT_TOPIC_ID, 'b2-vertrag');
  assert.equal(pilot.words.length, 50);
  assert.equal(B2_TOPICS.length, 16);
  assert.ok(B2_TOPICS.every((topic) => topic.words.length === 50));
  assert.deepEqual(P.getPilotWordIds().sort(), [...pilotIds].sort());
});

test('her kalıp mevcut bir pilot kelime kimliğine bağlı; kimlikler tekrarlanmaz', () => {
  const ids = entries.map(([id]) => id);
  assert.equal(new Set(ids).size, ids.length, 'tekrarlanan kimlik');
  for (const id of ids) assert.ok(pilotIds.has(id), `${id} pilot konunun kelimesi değil`);
  // Kaynak metinde de aynı anahtar iki kez geçmemeli (nesne sabitinde ikinci anahtar ilkini sessizce ezerdi).
  const keys = [...read('constants', 'b2-vertrag-patterns.ts').matchAll(/^  '([^']+)': \[/gm)].map((match) => match[1]);
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(keys.sort(), [...ids].sort());
});

test('yaklaşık 15–25 kelimede kalıp var (her kelimeye zorla eklenmemiş) ve kelime başına 1–3 kalıp', () => {
  assert.ok(entries.length >= 15 && entries.length <= 25, `${entries.length} kelime`);
  assert.ok(entries.length < pilot.words.length, 'kalıbı olmayan kelimeler de olmalı');
  for (const [id, patterns] of entries) assert.ok(patterns.length >= 1 && patterns.length <= 3, id);
});

test('zorunlu Almanca ve Türkçe alanlar dolu; not varsa boş değil; örnekler tümce biçiminde', () => {
  for (const [id, patterns] of entries) {
    for (const pattern of patterns) {
      for (const key of ['de', 'tr', 'example', 'exampleTr']) assert.ok(filled(pattern[key]), `${id}.${key} boş`);
      if (pattern.note !== undefined) assert.ok(filled(pattern.note), `${id}.note boş`);
      assert.deepEqual(Object.keys(pattern).filter((key) => !['de', 'tr', 'note', 'example', 'exampleTr'].includes(key)), [], `${id}: bilinmeyen alan`);
      assert.match(pattern.example, /[.!?]$/, `${id}: Almanca örnek noktalama`);
      assert.match(pattern.exampleTr, /[.!?]$/, `${id}: Türkçe örnek noktalama`);
      assert.ok(pattern.de.length <= 80 && pattern.tr.length <= 90 && pattern.example.length <= 140 && pattern.exampleTr.length <= 140, `${id}: aşırı uzun metin`);
      assert.equal(pattern.de, pattern.de.trim());
    }
  }
});

test('tekrarlar: aynı kalıp, aynı örnek cümle ve kelimenin kendi örneğiyle birebir aynı cümle yok', () => {
  const de = entries.flatMap(([, patterns]) => patterns.map((pattern) => pattern.de.toLowerCase()));
  const examples = entries.flatMap(([, patterns]) => patterns.map((pattern) => pattern.example.toLowerCase()));
  assert.equal(new Set(de).size, de.length, 'tekrarlanan kalıp');
  assert.equal(new Set(examples).size, examples.length, 'tekrarlanan örnek');
  const own = new Set(pilot.words.map((word) => (word.example ?? '').toLowerCase()));
  for (const example of examples) assert.ok(!own.has(example), 'kalıp örneği kelimenin mevcut örneğini kopyalıyor');
});

test('kalıp–not–örnek uyumu: gramer notundaki edat/hâl, kalıpta ya da örnekte gerçekten geçer', () => {
  for (const [id, patterns] of entries) {
    for (const pattern of patterns) {
      const prep = /\b(auf|gegen|zu|von|aus|mit|innerhalb|befristet auf)\b\s*\+/i.exec(pattern.note ?? '');
      if (prep) {
        const word = prep[1].split(' ').pop().toLowerCase();
        const haystack = `${pattern.de} ${pattern.example}`.toLowerCase();
        // "zu" + Dat. kaynaşık biçimde (zur/zum) görünebilir; "von" + Dat. "vom".
        const forms = { zu: ['zu', 'zur', 'zum'], von: ['von', 'vom'], auf: ['auf'], gegen: ['gegen'], aus: ['aus'], mit: ['mit'], innerhalb: ['innerhalb'] }[word] ?? [word];
        assert.ok(forms.some((form) => new RegExp(`(^|\\s)${form}(\\s|$)`).test(haystack)), `${id}: not "${pattern.note}" ile uyumsuz`);
      }
    }
  }
});

test('pilot konu: kalıbı olan kelimeler dolu, kalıbı olmayanlar boş döner (kart görünmez); bilinmeyen/özel kimlikler boş', () => {
  for (const id of ['custom-123', '', undefined, null, '__proto__', 'constructor', 'toString']) {
    assert.deepEqual(P.getWordPatterns(id), [], String(id));
  }
  // Kalıbı OLMAYAN pilot kelimeleri boş döner (kart görünmeyecek); olanlar dolu.
  const without = pilot.words.filter((word) => P.getWordPatterns(word.id).length === 0);
  assert.equal(without.length, pilot.words.length - entries.length);
  assert.ok(without.length > 0);
  for (const [id, patterns] of entries) assert.deepEqual(P.getWordPatterns(id), patterns);
});

test('mevcut B2 pilot kalıpları KORUNDU: veri içeriği değişmedi (25 kelime)', () => {
  const crypto = require('node:crypto');
  const digest = crypto.createHash('sha256').update(JSON.stringify(B2_VERTRAG_PATTERNS)).digest('hex');
  assert.equal(digest, 'be6705a8a655161c7d480d196fc3dd671ea407bff47fa26179ca4af4b37d9a55');
  assert.equal(entries.length, 25);
});

test('kelime kayıtlarına DOKUNULMADI: kalıplar kelime nesnesine eklenmedi; örnek ve anlam alanları yerinde', () => {
  for (const word of pilot.words) {
    assert.deepEqual(Object.keys(word).filter((key) => /pattern/i.test(key)), []);
    assert.ok(filled(word.example) && filled(word.exampleTurkish) && filled(word.turkish));
  }
  assert.ok(!/pattern/i.test(read('types', 'index.ts')), 'Word tipi değişmemeli');
  assert.ok(!/pattern/i.test(read('constants', 'b2-business.ts')), 'kelime verisi dosyası değişmemeli');
});

// ─── Kart ve ekran sözleşmeleri ─────────────────────────────────────────────────────────────────────────────

const card = read('components', 'usage-patterns-card.tsx');
const screen = read('app', 'kelime', '[id].tsx');

test('kart: kalıp yoksa null döner (kart hiç görünmez); başlık "Tipik Kullanım Kalıpları"', () => {
  assert.match(card, /if \(patterns\.length === 0\) return null;/);
  assert.match(card, /USAGE_PATTERNS_TITLE = 'Tipik Kullanım Kalıpları'/);
  // Boş kontrol, herhangi bir çizimden ÖNCE yapılır.
  assert.ok(card.indexOf('patterns.length === 0') < card.indexOf('<View style={styles.card}>'));
});

test('ekran: kart, mevcut Örnek Cümle kartının ALTINDA ve ses kaydı bileşeninin üstünde; düzenleme modunda görünmez', () => {
  const exampleAt = screen.indexOf('Örnek Cümle</Text>');
  const cardAt = screen.indexOf('<UsagePatternsCard');
  const recorderAt = screen.indexOf('<PronunciationRecorder');
  assert.ok(exampleAt !== -1 && cardAt > exampleAt && cardAt < recorderAt);
  assert.match(screen, /\{!isEditing && <UsagePatternsCard patterns=\{getWordPatterns\(word\)\} \/>\}/);
  assert.match(screen, /from '\.\.\/\.\.\/utils\/word-patterns'/);
});

test('ekran: mevcut akışlar korunur (örnek cümle, ses, çalışma düğmesi, silme)', () => {
  for (const marker of ['{word.example}', 'handleSpeak', 'Bu Kelimeyle Çalış', 'Kelimeyi Sil', '<PronunciationRecorder', 'updateWord', 'deleteWord']) {
    assert.ok(screen.includes(marker), marker);
  }
});

test('düzen: uzun metinler sarılır (satır sınırı/sabit yükseklik yok), renkler temadan gelir; iki temada da tanımlı', () => {
  assert.doesNotMatch(card, /numberOfLines|ellipsizeMode/);
  assert.doesNotMatch(card, /\bheight:/);
  assert.doesNotMatch(card, /#[0-9a-fA-F]{3,8}\b/, 'sabit renk yok');
  assert.match(card, /makeStyles\(Colors =>/);
  assert.match(card, /useColors\(\)/);
  // Metin stilleri esner (taşmaz)
  for (const style of ['title', 'pattern', 'meaning', 'note', 'example', 'exampleTr']) {
    assert.match(card, new RegExp(`${style}: \\{ flexShrink: 1`), style);
  }
  // Kullanılan her renk anahtarı hem açık hem koyu palette bulunur
  const theme = read('constants', 'theme.ts');
  const used = [...new Set([...card.matchAll(/Colors\.(\w+)/g)].map((match) => match[1]).concat(['secondary']))];
  for (const key of used) {
    const count = (theme.match(new RegExp(`^\\s*${key}:`, 'gm')) ?? []).length;
    assert.ok(count >= 2, `${key}: açık ve koyu temada tanımlı olmalı (${count})`);
  }
});

test('erişilebilirlik: başlık "header" rolüyle işaretli; kalıp ve örnek metinleri seçilebilir', () => {
  assert.match(card, /accessibilityRole="header"/);
  assert.match(card, /<Text style=\{styles\.pattern\} selectable>/);
});

test('kapsam: yalnızca kalıp özelliğinin dosyaları ona başvurur (alıştırma, quiz, arama, senkron akışları etkilenmez)', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const files = ['app', 'components', 'hooks', 'store', 'utils', 'constants'].flatMap((d) => walk(path.join(ROOT, d))).filter((f) => /\.(ts|tsx)$/.test(f));
  const users = files.filter((f) => /word-patterns|b2-vertrag-patterns|usage-patterns-card/.test(read(path.relative(ROOT, f)))).map((f) => path.relative(ROOT, f).replace(/\\/g, '/')).sort();
  assert.deepEqual(users, [
    'app/kelime/[id].tsx',
    'components/usage-patterns-card.tsx',
    'constants/patterns-a1.ts',
    'constants/patterns-a2.ts',
    'constants/patterns-b1.ts',
    'constants/patterns-b2.ts',
    'utils/word-patterns.ts',
  ]);
});
