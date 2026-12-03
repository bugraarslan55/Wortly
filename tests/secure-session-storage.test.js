// @utils: session-storage
// Oturum depolama adaptörü (SecureStore parçalama, tek seferlik AsyncStorage geçişi, yeniden kurulum temizliği, çıkış)
// ve gerçek supabase-js istemcisiyle giriş/yeniden açılış/çıkış akışı. Gerçek ağ yok: sahte fetch ve sahte depolamalar.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const out = process.env.UTILS_OUT;
if (!out) throw new Error('Bu testleri npm test ile çalıştırın.');
const S = require(path.join(out, 'utils', 'session-storage.js'));

const KEY = 'sb-testproj-auth-token';
const VERIFIER = `${KEY}-code-verifier`;
const SESSION = 'a'.repeat(300) + 'ğüşıöç🙂' + 'b'.repeat(2600); // birkaç parçaya bölünür, Türkçe ve emoji içerir

function fakeSecure({ failSetAt = -1, failDelete = false } = {}) {
  const map = new Map();
  let sets = 0;
  return {
    map,
    async getItemAsync(key) { return map.has(key) ? map.get(key) : null; },
    async setItemAsync(key, value) {
      const index = sets;
      sets += 1;
      if (index === failSetAt) throw new Error('keychain write failed');
      map.set(key, value);
    },
    async deleteItemAsync(key) {
      if (failDelete) throw new Error('keychain delete failed');
      map.delete(key);
    },
  };
}

function fakePlain(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    async getItem(key) { return map.has(key) ? map.get(key) : null; },
    async setItem(key, value) { map.set(key, value); },
    async removeItem(key) { map.delete(key); },
  };
}

const make = (secure, plain, extra = {}) => S.createSessionStorage({
  secure, plain, knownKeys: [KEY, VERIFIER], newId: extra.newId ?? (() => `g${Math.random().toString(36).slice(2, 10)}`), ...extra,
});

// ─── Parçalama ──────────────────────────────────────────────────────────────────────────────────────────────

test('parçalama: değer parçalara bölünür, birleşince birebir aynı kalır; her parça SecureStore sınırının altında', () => {
  const value = SESSION + '🙂🙂🙂'.repeat(200);
  const parts = S.splitChunks(value, 512);
  assert.ok(parts.length > 1);
  assert.equal(parts.join(''), value);
  for (const part of parts) assert.ok(Buffer.byteLength(part, 'utf8') <= 2048, 'parça 2048 bayttan büyük');
});

test('parçalama: yüksek vekil çifti (emoji) iki parçaya bölünmez; boş değer tek boş parça olur', () => {
  const value = 'x'.repeat(511) + '🙂' + 'y'.repeat(10);
  const parts = S.splitChunks(value, 512);
  for (const part of parts) assert.doesNotMatch(part, /[\uD800-\uDBFF]$/, 'parça yalnız yüksek vekille bitmemeli');
  assert.equal(parts.join(''), value);
  assert.deepEqual(S.splitChunks(''), ['']);
});

// ─── Native güvenli depolama ────────────────────────────────────────────────────────────────────────────────

test('native: oturum SecureStore\'a yazılır, yeniden açılışta aynen okunur ve AsyncStorage\'a düz metin yazılmaz', async () => {
  const secure = fakeSecure();
  const plain = fakePlain();
  const storage = make(secure, plain);
  await storage.setItem(KEY, SESSION);
  assert.equal(await storage.getItem(KEY), SESSION);
  assert.equal(plain.map.has(KEY), false, 'oturum AsyncStorage\'da düz metin kalmamalı');
  for (const value of plain.map.values()) assert.ok(!value.includes('aaaa'), 'AsyncStorage\'da oturum içeriği olmamalı');
  for (const value of secure.map.values()) assert.ok(Buffer.byteLength(value, 'utf8') <= 2048);
  // Uygulama yeniden açılır: aynı depolamalarla yeni adaptör aynı oturumu okur.
  assert.equal(await make(secure, plain).getItem(KEY), SESSION);
});

test('native: removeItem, o anahtarın tüm güvenli parçalarını ve meta kaydını siler; diğer anahtarlara dokunmaz', async () => {
  const secure = fakeSecure();
  const plain = fakePlain();
  const storage = make(secure, plain);
  await storage.setItem(KEY, SESSION);
  await storage.setItem(VERIFIER, 'verifier-value');
  await storage.removeItem(KEY);
  assert.equal(await storage.getItem(KEY), null);
  assert.equal(await storage.getItem(VERIFIER), 'verifier-value', 'başka anahtar silinmemeli');
  assert.equal([...secure.map.keys()].some(k => k.startsWith(`${KEY}.`)), false, 'oturumun hiçbir parçası kalmamalı');
});

test('native: yeni yazım eski kimliğin parçalarını temizler (eski oturum kalıntısı kalmaz)', async () => {
  const secure = fakeSecure();
  const storage = make(secure, fakePlain());
  await storage.setItem(KEY, SESSION);
  const before = secure.map.size;
  await storage.setItem(KEY, 'kısa');
  assert.equal(await storage.getItem(KEY), 'kısa');
  assert.ok(secure.map.size < before, 'eski parçalar silinmeli');
});

// ─── Atomik yazım ve hata davranışı ─────────────────────────────────────────────────────────────────────────

test('hata: yazım ortasında başarısız olursa eski oturum BOZULMAZ ve hata token içermeyen genel bir mesajdır', async () => {
  const secure = fakeSecure();
  const plain = fakePlain();
  const storage = make(secure, plain);
  await storage.setItem(KEY, 'eski-oturum');
  // Sonraki yazımda 2. parçada hata: yeni meta yazılmadığı için eski oturum okunmaya devam eder.
  let calls = 0;
  const broken = { ...secure, setItemAsync: async (key, value) => { calls += 1; if (calls === 2) throw new Error('boom'); return secure.setItemAsync(key, value); } };
  const storage2 = make(broken, plain); // aynı depolama: yeniden kurulum temizliği tetiklenmesin
  await assert.rejects(storage2.setItem(KEY, SESSION), err => {
    assert.equal(err.message, S.SESSION_WRITE_ERROR);
    assert.ok(!err.message.includes('aaaa') && !err.message.includes('boom'), 'hata mesajı değer veya ham hata içermemeli');
    return true;
  });
  assert.equal(await storage.getItem(KEY), 'eski-oturum', 'yarım yazımda eski oturum korunmalı');
});

test('hata: silme başarısızsa removeItem hata fırlatır (oturum kapanmış sayılmaz) ve mesaj değer içermez', async () => {
  const secure = fakeSecure();
  const storage = make(secure, fakePlain());
  await storage.setItem(KEY, SESSION);
  const failing = make({ ...secure, deleteItemAsync: async () => { throw new Error(SESSION.slice(0, 20)); } }, fakePlain());
  await assert.rejects(failing.removeItem(KEY), err => {
    assert.equal(err.message, S.SESSION_DELETE_ERROR);
    assert.ok(!err.message.includes(SESSION.slice(0, 20)));
    return true;
  });
});

test('hata: bozuk meta yokmuş gibi davranılır; istisna fırlatmaz ve sahte belirteç üretmez', async () => {
  const secure = fakeSecure();
  secure.map.set(`${KEY.replace(/[^A-Za-z0-9._-]/g, '_')}.meta`, '{"n":2,"id":"../../x"}');
  assert.equal(await make(secure, fakePlain({ '@wortly:secure-session-v1': '1' })).getItem(KEY), null);
});

// ─── Tek seferlik AsyncStorage → SecureStore geçişi ──────────────────────────────────────────────────────────

test('geçiş: mevcut AsyncStorage oturumu güvenli depoya taşınır, doğrulanır ve eski kopya silinir', async () => {
  const secure = fakeSecure();
  const plain = fakePlain({ [KEY]: SESSION, '@wortly:secure-session-v1': '1' });
  const storage = make(secure, plain);
  assert.equal(await storage.getItem(KEY), SESSION);
  assert.equal(plain.map.has(KEY), false, 'doğrulanmış geçişten sonra AsyncStorage kopyası silinmeli');
  assert.equal(await make(secure, plain).getItem(KEY), SESSION);
});

test('geçiş: güvenli yazım başarısızsa oturum AsyncStorage\'da KALIR ve kullanıcı çıkış yapmaz', async () => {
  const secure = fakeSecure({ failSetAt: 0 });
  const plain = fakePlain({ [KEY]: SESSION, '@wortly:secure-session-v1': '1' });
  const storage = make(secure, plain);
  assert.equal(await storage.getItem(KEY), SESSION, 'oturum döndürülmeli');
  assert.equal(plain.map.get(KEY), SESSION, 'doğrulanmamış geçişte eski kopya silinmemeli');
});

test('geçiş: güvenli depoda zaten oturum varsa AsyncStorage kalıntısı temizlenir ve güvenli kopya kullanılır', async () => {
  const secure = fakeSecure();
  const plain = fakePlain({ '@wortly:secure-session-v1': '1' });
  await make(secure, plain).setItem(KEY, SESSION);
  plain.map.set(KEY, 'eski-kalinti');
  assert.equal(await make(secure, plain).getItem(KEY), SESSION);
  assert.equal(plain.map.has(KEY), false);
});

// ─── Yeniden kurulum: iOS anahtarlığı uygulama silinince kalabilir ──────────────────────────────────────────

test('yeniden kurulum: işaret (AsyncStorage) yoksa anahtarlıkta kalan eski oturum silinir ve kullanıcı giriş ekranına düşer', async () => {
  const secure = fakeSecure();
  await make(secure, fakePlain({ '@wortly:secure-session-v1': '1' })).setItem(KEY, SESSION); // önceki kurulumdan kalıntı
  const freshPlain = fakePlain(); // uygulama silinip yeniden kuruldu: AsyncStorage boş
  const storage = make(secure, freshPlain);
  assert.equal(await storage.getItem(KEY), null, 'kalıntı oturum kullanılmamalı');
  assert.equal(freshPlain.map.get('@wortly:secure-session-v1'), '1', 'işaret yazılmalı');
});

test('yeniden kurulum: işaret yazılamazsa HİÇBİR güvenli kayıt silinmez (oturum boş yere kapanmaz)', async () => {
  const secure = fakeSecure();
  await make(secure, fakePlain({ '@wortly:secure-session-v1': '1' })).setItem(KEY, SESSION);
  const plain = fakePlain();
  plain.setItem = async () => { throw new Error('disk full'); };
  // İşaret yazılamadığında silme yapılmaz; oturum korunur (boş yere çıkış yaptırmamak için).
  assert.equal(await make(secure, plain).getItem(KEY), SESSION, 'güvenli kayıtlar silinmemeli');
  assert.ok(secure.map.size > 0);
});

// ─── Web / güvenli depolama yoksa ───────────────────────────────────────────────────────────────────────────

test('web: güvenli depolama yoksa mevcut AsyncStorage davranışı aynen kalır', async () => {
  const plain = fakePlain();
  const storage = S.createSessionStorage({ secure: null, plain, knownKeys: [KEY] });
  await storage.setItem(KEY, SESSION);
  assert.equal(plain.map.get(KEY), SESSION);
  assert.equal(await storage.getItem(KEY), SESSION);
  await storage.removeItem(KEY);
  assert.equal(plain.map.has(KEY), false);
});

// ─── Loglama yasağı ─────────────────────────────────────────────────────────────────────────────────────────

test('güvenlik: adaptör kaynağında loglama yok; hata mesajları değer/anahtar taşımaz', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'utils', 'session-storage.ts'), 'utf8');
  assert.doesNotMatch(source, /console\./, 'oturum adaptörü loglamamalı');
  for (const message of [S.SESSION_WRITE_ERROR, S.SESSION_DELETE_ERROR]) {
    assert.doesNotMatch(message, /@|eyJ|sb-|token/i);
  }
});

// ─── Gerçek supabase-js istemcisi: giriş → yeniden açılış → çıkış ──────────────────────────────────────────

test('auth akışı: giriş oturumu SecureStore\'a yazar, uygulama yeniden açılınca oturum döner, yerel çıkış her şeyi siler', async () => {
  const { createClient } = require('@supabase/supabase-js');
  const URL_ = 'https://testproj.supabase.co';
  const user = { id: '11111111-2222-4333-8444-555555555555', email: 'a@x.dev', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const fakeFetch = async (input) => {
    const href = String(input);
    if (href.includes('grant_type=password')) {
      const now = Math.floor(Date.now() / 1000);
      return new Response(JSON.stringify({ access_token: 'eyJhbGciOi.fake.token', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'rt_fake_value', user }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const secure = fakeSecure();
  const plain = fakePlain({ '@wortly:secure-session-v1': '1' });
  const build = () => createClient(URL_, 'publishable-test', {
    global: { fetch: fakeFetch },
    auth: { storage: make(secure, plain), storageKey: KEY, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'pkce' },
  });

  const client = build();
  const signed = await client.auth.signInWithPassword({ email: 'a@x.dev', password: 'test-only-password' });
  assert.equal(signed.error, null);
  assert.equal(plain.map.has(KEY), false, 'oturum AsyncStorage\'a düz metin yazılmamalı');
  assert.ok([...secure.map.keys()].some(k => k.startsWith(`${KEY}.`)), 'oturum güvenli depoda olmalı');

  // Uygulama yeniden açılır: yeni istemci aynı depolamadan oturumu okur.
  const reopened = build();
  const restored = await reopened.auth.getSession();
  assert.equal(restored.data.session?.user.id, user.id);

  // Yerel çıkış: ağ çağrısı yok, güvenli depodaki oturumun tüm parçaları silinir.
  const { error } = await reopened.auth.signOut({ scope: 'local' });
  assert.equal(error, null);
  assert.equal([...secure.map.keys()].filter(k => k.startsWith(`${KEY}.`)).length, 0, 'çıkıştan sonra güvenli kayıt kalmamalı');
  const afterSignOut = await build().auth.getSession();
  assert.equal(afterSignOut.data.session, null);
});
