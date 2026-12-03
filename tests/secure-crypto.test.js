// PKCE için güvenli kripto: doğrulayıcı güvenli üretilir, challenge SHA-256'dır (S256) ve güvenli kripto yoksa akış DURUR.
// @utils: secure-crypto, auth-errors
//
// Gerçek Supabase'e HİÇ bağlanılmaz ve e-posta gönderilmez: gerçek supabase-js istemcisi, S256'yı kendisi doğrulayan sahte bir
// GoTrue `fetch`'iyle çalışır. Yerel kaynak (expo-crypto) Node'da taklit edilir; dönen baytlar İZLENEBİLİRDİR, böylece
// doğrulayıcının Math.random'dan değil kaynaktan geldiği kanıtlanır. Adresler `.invalid`.
// Kapsam DIŞI: gerçek cihazdaki Hermes/expo-crypto davranışı (bunun için Expo Go'da cihaz içi doğrulama: PKCE log satırı).
const test = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { createWorld } = require('./support/store-harness');

const out = process.env.UTILS_OUT;
if (!out) throw new Error('UTILS_OUT tanımlı değil; testleri `npm test` ile çalıştırın.');
const S = require(path.join(out, 'utils', 'secure-crypto.js'));
const E = require(path.join(out, 'utils', 'auth-errors.js'));
const ROOT = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(ROOT, ...parts), 'utf8');

const b64url = (buffer) => buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256b64 = (text) => b64url(nodeCrypto.createHash('sha256').update(text).digest());
const sha256bytes = (bytes) => nodeCrypto.createHash('sha256').update(bytes).digest();
const VALID_CHALLENGE = S.RFC7636_CHALLENGE; // 43 karakter

// ─── Test yardımcıları ─────────────────────────────────────────────────────────────────────────────────────

/** expo-crypto taklidi: iz bırakan (deterministik, sıfır olmayan) baytlar. Gerçek CSPRNG DEĞİLDİR; yalnızca kaynağı kanıtlar. */
function traceableSource() {
  const log = { random: [], sha: [] };
  let counter = 0;
  return {
    log,
    getRandomValues(array) {
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      for (let i = 0; i < bytes.length; i += 1) { counter = (counter * 7 + 13) % 251; bytes[i] = counter + 1; }
      log.random.push({ ctor: array.constructor.name, length: array.length, values: Array.from(array) });
      return array;
    },
    async sha256(data) {
      log.sha.push({ byteOffset: data.byteOffset, bufferLength: data.buffer.byteLength, length: data.byteLength, text: Buffer.from(data).toString('latin1') });
      return sha256bytes(data); // Buffer: havuzdan gelebilir (byteOffset ≠ 0) → kabuk bunu doğru işlemeli
    },
  };
}

const goodCrypto = () => ({
  getRandomValues: (array) => nodeCrypto.webcrypto.getRandomValues(array),
  subtle: { digest: (algorithm, data) => nodeCrypto.webcrypto.subtle.digest(algorithm, data) },
});
const goodEnv = (overrides = {}) => ({ TextEncoder: globalThis.TextEncoder, btoa: globalThis.btoa, crypto: goodCrypto(), ...overrides });

/** React Native/Hermes benzeri çalışma zamanı: global crypto yok. Çıkışta her şey geri yüklenir. */
async function withRnLikeGlobals(fn) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const warn = console.warn;
  const mathRandom = Math.random;
  const warnings = [];
  console.warn = (...args) => warnings.push(args.join(' '));
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true });
  try {
    return await fn({ warnings });
  } finally {
    console.warn = warn;
    Math.random = mathRandom;
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
    else delete globalThis.crypto;
  }
}

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const userOf = (email) => ({ id: 'user-1', aud: 'authenticated', role: 'authenticated', email, created_at: new Date().toISOString(), app_metadata: {}, user_metadata: {} });

/** Sahte GoTrue: S256'yı GERÇEKTEN doğrular (kod yalnızca challenge = base64url(SHA-256(doğrulayıcı)) ise değişir). */
function fakeGoTrue() {
  const seen = [];
  const codes = new Map();
  let last = null;
  return {
    seen,
    issueCode() {
      const code = `code-${nodeCrypto.randomUUID()}`;
      codes.set(code, last);
      return code;
    },
    async fetch(input, init = {}) {
      const url = new URL(typeof input === 'string' ? input : input.url);
      const body = init.body ? JSON.parse(init.body) : null;
      seen.push({ path: url.pathname, body });
      if (url.pathname === '/auth/v1/recover') {
        last = { challenge: body.code_challenge, method: body.code_challenge_method };
        return json(200, {});
      }
      if (url.pathname === '/auth/v1/signup') {
        last = { challenge: body.code_challenge, method: body.code_challenge_method };
        return json(200, userOf(body.email));
      }
      if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'pkce') {
        const entry = codes.get(body.auth_code);
        codes.delete(body.auth_code);
        const verified = entry && entry.method === 's256' && body.code_verifier && sha256b64(body.code_verifier) === entry.challenge;
        if (!verified) return json(400, { code: 400, error_code: 'flow_state_not_found', msg: 'invalid flow state, no valid flow state found' });
        return json(200, {
          access_token: 'at-1', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: 'rt-1', user: userOf('kullanici@ornek.invalid'),
        });
      }
      if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
        return json(200, {
          access_token: 'at-2', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: 'rt-2', user: userOf(body.email),
        });
      }
      return json(404, { msg: `beklenmeyen uç ${url.pathname}` });
    },
  };
}

function makeClient(server, { guard = true } = {}) {
  const { createClient } = require('@supabase/supabase-js');
  const store = new Map();
  const network = [];
  const base = async (input, init) => { network.push(typeof input === 'string' ? input : input.url); return server.fetch(input, init); };
  const client = createClient('https://fake-ref.supabase.co', 'sb_publishable_fake', {
    auth: {
      flowType: 'pkce', persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
      storage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); }, removeItem: async (k) => { store.delete(k); } },
    },
    global: { fetch: guard ? S.createPkceGuardFetch(base) : base },
  });
  return { client, store, network };
}

/** Depolanan PKCE doğrulayıcısı (auth-js değeri JSON olarak, "<doğrulayıcı>[/recovery]" biçiminde saklar). */
function storedVerifier(store) {
  const entry = [...store.entries()].find(([key]) => key.includes('code-verifier'));
  return entry ? String(JSON.parse(entry[1])).split('/')[0] : null;
}
const verifierFromValues = (values) => values.map((value) => ('0' + value.toString(16)).slice(-2)).join(''); // auth-js dec2hex

const EMAIL = 'kullanici@ornek.invalid';

// ─── installSecureCrypto ───────────────────────────────────────────────────────────────────────────────────

test('RN benzeri hedefte (crypto yok) kaynaktan kurulur: getRandomValues diziyi YERİNDE doldurur ve aynı diziyi döndürür', () => {
  const env = {};
  const source = traceableSource();
  assert.deepEqual(S.installSecureCrypto(env, source), { provider: 'native-source' });
  const array = new Uint32Array(56);
  assert.equal(env.crypto.getRandomValues(array), array);
  assert.ok(array.some((value) => value !== 0));
  assert.deepEqual(source.log.random.map(({ ctor, length }) => [ctor, length]), [['Uint32Array', 56]]);
  for (const ArrayType of [Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array]) {
    assert.ok(env.crypto.getRandomValues(new ArrayType(4)).length === 4, ArrayType.name);
  }
});

test('getRandomValues yalnızca tamsayı typed array kabul eder; sınır 65536 bayt; boş dizi kaynağa gitmez', () => {
  const env = {};
  const source = traceableSource();
  S.installSecureCrypto(env, source);
  for (const bad of [new Float32Array(4), new Float64Array(4), new DataView(new ArrayBuffer(8)), [1, 2, 3], null, undefined, 'abc', {}]) {
    assert.throws(() => env.crypto.getRandomValues(bad), TypeError);
  }
  assert.throws(() => env.crypto.getRandomValues(new Uint8Array(65537)), (error) => error.name === 'QuotaExceededError');
  assert.doesNotThrow(() => env.crypto.getRandomValues(new Uint8Array(65536)));
  const before = source.log.random.length;
  env.crypto.getRandomValues(new Uint8Array(0));
  assert.equal(source.log.random.length, before, 'sıfır uzunluklu dizi için kaynak çağrılmaz');
});

test('subtle.digest SHA-256: Node ile aynı özet (ArrayBuffer, DataView, ofsetli alt dizi, {name}); kaynağa ofsetsiz taze kopya gider', async () => {
  const env = {};
  const source = traceableSource();
  S.installSecureCrypto(env, source);
  const bytes = Uint8Array.from([1, 2, 3, 4, 5]);
  const expected = sha256bytes(bytes);
  const asHex = (buffer) => Buffer.from(buffer).toString('hex');
  assert.ok((await env.crypto.subtle.digest('SHA-256', bytes)) instanceof ArrayBuffer);
  assert.equal(asHex(await env.crypto.subtle.digest('SHA-256', bytes)), expected.toString('hex'));
  assert.equal(asHex(await env.crypto.subtle.digest('SHA-256', bytes.buffer)), expected.toString('hex'));
  assert.equal(asHex(await env.crypto.subtle.digest('sha-256', new DataView(bytes.buffer))), expected.toString('hex'));
  assert.equal(asHex(await env.crypto.subtle.digest({ name: 'SHA-256' }, bytes)), expected.toString('hex'));
  const padded = Uint8Array.from([9, 9, 1, 2, 3, 4, 5, 9]);
  assert.equal(asHex(await env.crypto.subtle.digest('SHA-256', padded.subarray(2, 7))), expected.toString('hex'), 'ofsetli görünüm yalnızca kendi baytlarını özetler');
  for (const call of source.log.sha) {
    assert.equal(call.byteOffset, 0);
    assert.equal(call.bufferLength, call.length, 'kaynak, yalnızca bu veriye ait taze bir ArrayBuffer alır');
  }
});

test('subtle.digest: SHA-256 dışı algoritma reddedilir; geçersiz veri TypeError; kaynak hatası yayılır; 32 bayt olmayan sonuç reddedilir', async () => {
  const env = {};
  S.installSecureCrypto(env, traceableSource());
  for (const algorithm of ['SHA-1', 'MD5', 'SHA-512', { name: 'SHA-1' }, {}, null, undefined, 256]) {
    await assert.rejects(env.crypto.subtle.digest(algorithm, new Uint8Array(1)), (error) => error.name === 'NotSupportedError');
  }
  for (const data of ['abc', null, 5, [1, 2], {}]) {
    await assert.rejects(env.crypto.subtle.digest('SHA-256', data), TypeError);
  }
  const failing = {};
  S.installSecureCrypto(failing, { getRandomValues: (a) => a, sha256: async () => { throw new Error('yerel hata'); } });
  await assert.rejects(failing.crypto.subtle.digest('SHA-256', new Uint8Array(1)), /yerel hata/);
  for (const bad of [new ArrayBuffer(31), new Uint8Array(33), new ArrayBuffer(0)]) {
    const short = {};
    S.installSecureCrypto(short, { getRandomValues: (a) => a, sha256: async () => bad });
    await assert.rejects(short.crypto.subtle.digest('SHA-256', new Uint8Array(1)), /32 bayt/);
  }
});

test('platform TAM WebCrypto sunuyorsa (Node, web) HİÇBİR ŞEYE dokunulmaz', () => {
  const platform = nodeCrypto.webcrypto;
  const env = { crypto: platform };
  const source = traceableSource();
  assert.deepEqual(S.installSecureCrypto(env, source), { provider: 'platform' });
  assert.equal(env.crypto, platform);
  assert.deepEqual(source.log, { random: [], sha: [] });
});

test('platform yalnızca getRandomValues sunuyorsa (ör. gelecekteki Hermes) onun CSPRNG\'si korunur ve doğru `this` ile çağrılır; digest kaynaktan tamamlanır', async () => {
  const platformCalls = [];
  const platform = { getRandomValues(array) { platformCalls.push(this); array.fill(7); return array; } };
  const env = { crypto: platform };
  const source = traceableSource();
  S.installSecureCrypto(env, source);
  const array = new Uint8Array(4);
  env.crypto.getRandomValues(array);
  assert.deepEqual(Array.from(array), [7, 7, 7, 7]);
  assert.deepEqual(platformCalls, [platform], 'platform işlevi kendi nesnesiyle çağrılmalı');
  assert.equal(source.log.random.length, 0, 'platformun CSPRNG\'si varken kaynağın rastgelesi kullanılmaz');
  assert.equal(Buffer.from(await env.crypto.subtle.digest('SHA-256', Uint8Array.of(1))).toString('hex'), sha256bytes(Uint8Array.of(1)).toString('hex'));
});

test('platform yalnızca subtle.digest sunuyorsa: digest olduğu gibi (SHA-512 dahil) iletilir, rastgelelik kaynaktan gelir', async () => {
  const digestCalls = [];
  const platform = { subtle: { async digest(algorithm, data) { digestCalls.push(algorithm); return nodeCrypto.webcrypto.subtle.digest(algorithm, data); } } };
  const env = { crypto: platform };
  const source = traceableSource();
  assert.deepEqual(S.installSecureCrypto(env, source), { provider: 'native-source' });
  const sha512 = await env.crypto.subtle.digest('SHA-512', Uint8Array.of(1));
  assert.equal(sha512.byteLength, 64, '32 bayt kısıtı yalnızca kendi SHA-256 kaynağımıza uygulanır');
  assert.deepEqual(digestCalls, ['SHA-512']);
  env.crypto.getRandomValues(new Uint8Array(4));
  assert.equal(source.log.random.length, 1);
});

test('subtle.digest sonuç doğrulaması söz reddine döner (söz asılı kalmaz)', async () => {
  const env = {};
  S.installSecureCrypto(env, { getRandomValues: (a) => a, sha256: async () => new ArrayBuffer(8) });
  const settled = await Promise.race([
    env.crypto.subtle.digest('SHA-256', Uint8Array.of(1)).then(() => 'resolved', () => 'rejected'),
    new Promise((resolve) => setTimeout(() => resolve('hung'), 500)),
  ]);
  assert.equal(settled, 'rejected');
});

test('kaynak yoksa ve platform eksikse HİÇBİR ŞEY kurulmaz (yarım/güvensiz crypto bırakılmaz)', () => {
  const empty = {};
  assert.deepEqual(S.installSecureCrypto(empty, null), { provider: 'none' });
  assert.equal(empty.crypto, undefined);
  const partial = { crypto: { getRandomValues: (a) => a } };
  const original = partial.crypto;
  assert.deepEqual(S.installSecureCrypto(partial, null), { provider: 'none' });
  assert.equal(partial.crypto, original);
  assert.equal(partial.crypto.subtle, undefined);
});

test('kurulum ve kullanım Math.random KULLANMAZ; kurulan nesne donmuştur', async () => {
  const mathRandom = Math.random;
  Math.random = () => { throw new Error('Math.random çağrıldı'); };
  try {
    const env = {};
    S.installSecureCrypto(env, traceableSource());
    env.crypto.getRandomValues(new Uint32Array(56));
    await env.crypto.subtle.digest('SHA-256', Uint8Array.of(1, 2, 3));
    assert.ok(Object.isFrozen(env.crypto) && Object.isFrozen(env.crypto.subtle));
  } finally {
    Math.random = mathRandom;
  }
});

// ─── expo-crypto uyarlayıcısı (secure-crypto-source.native.ts) ────────────────────────────────────────────────

const expoCrypto = { module: null, error: null };
const runtime = { status: { ok: true }, calls: 0 };
const platform = { OS: 'ios' };
const linking = { createURL: (p) => `wortly://${p}` };
const stubs = {
  'react-native': { Platform: platform },
  'expo-linking': { get createURL() { return linking.createURL; }, parse: () => ({}) },
  'expo-router': { router: { replace: () => undefined } },
  'expo-audio': { createAudioPlayer: () => ({}) },
  'expo-file-system': { File: class {}, Directory: class {}, Paths: { document: '' } },
  'expo-constants': { __esModule: true, default: { executionEnvironment: 'bare' }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
  'expo-notifications': { setNotificationHandler: () => undefined },
  // Mağaza testleri için: gerçek çalışma zamanı modülü yerine kontrol edilebilir ön kontrol.
  '../utils/secure-crypto-runtime': { get ensureSecureCrypto() { return async () => { runtime.calls += 1; return runtime.status; }; } },
};
const loadBeforeStubs = Module._load;
Module._load = function stubbedLoad(request, parent, isMain) {
  if (request === 'expo-crypto') {
    if (expoCrypto.error) throw expoCrypto.error;
    return expoCrypto.module;
  }
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return loadBeforeStubs.call(this, request, parent, isMain);
};

function loadNativeSource({ module = null, error = null }) {
  createWorld().boot(); // .ts yükleyicisini kurar
  expoCrypto.module = module;
  expoCrypto.error = error;
  const file = path.join(ROOT, 'utils', 'secure-crypto-source.native.ts');
  delete require.cache[file];
  return require(file).secureCryptoSource;
}

test('expo-crypto uyarlayıcısı: getRandomValues ve digest(SHA-256) kullanılır; getRandomBytes / digestStringAsync ASLA çağrılmaz', async () => {
  const calls = [];
  const source = loadNativeSource({
    module: {
      CryptoDigestAlgorithm: { SHA256: 'SHA-256', SHA1: 'SHA-1' },
      getRandomValues: (array) => { calls.push(['getRandomValues', array.constructor.name]); array.fill(3); return array; },
      digest: async (algorithm, data) => { calls.push(['digest', algorithm]); return sha256bytes(data).buffer.slice(0, 32); },
      getRandomBytes: () => { throw new Error('getRandomBytes çağrılmamalı (geliştirmede Math.random\'a düşer)'); },
      getRandomBytesAsync: () => { throw new Error('çağrılmamalı'); },
      digestStringAsync: () => { throw new Error('çağrılmamalı'); },
    },
  });
  assert.ok(source);
  const array = new Uint32Array(2);
  assert.equal(source.getRandomValues(array), array);
  await source.sha256(Uint8Array.of(1, 2, 3));
  assert.deepEqual(calls, [['getRandomValues', 'Uint32Array'], ['digest', 'SHA-256']]);
});

test('expo-crypto uyarlayıcısı: yükleme hatası YALNIZCA geliştirmede dışa aktarılır (eksik yerel modülün adı dev günlüğünde görünür)', () => {
  const failure = new Error("Cannot find native module 'ExpoCrypto'");
  const file = path.join(ROOT, 'utils', 'secure-crypto-source.native.ts');
  const load = (dev) => {
    loadNativeSource({ error: failure });
    delete require.cache[file];
    globalThis.__DEV__ = dev;
    try { return require(file); } finally { globalThis.__DEV__ = false; }
  };
  const development = load(true);
  assert.equal(development.secureCryptoSource, null);
  assert.equal(development.secureCryptoLoadError, "Cannot find native module 'ExpoCrypto'");
  assert.equal(load(false).secureCryptoLoadError, null, 'yayında hata metni saklanmaz');
});

test('expo-crypto uyarlayıcısı: yerel modül yoksa (içe aktarma fırlatır) uygulama ÇÖKMEZ; kaynak null → akışlar güvenli biçimde durur', () => {
  assert.equal(loadNativeSource({ error: new Error('Cannot find native module \'ExpoCrypto\'') }), null);
  assert.equal(loadNativeSource({ module: {} }), null);
  assert.equal(loadNativeSource({ module: { getRandomValues: () => undefined, CryptoDigestAlgorithm: { SHA256: 'SHA-256' } } }), null, 'digest eksik');
  assert.equal(loadNativeSource({ module: { digest: async () => new ArrayBuffer(32), CryptoDigestAlgorithm: { SHA256: 'SHA-256' } } }), null, 'getRandomValues eksik');
});

// ─── Cihazda doğrulama ─────────────────────────────────────────────────────────────────────────────────────

test('RFC 7636 Ek B vektörü kendi kendine tutarlıdır (test verisi doğru)', () => {
  assert.equal(sha256b64(S.RFC7636_VERIFIER), S.RFC7636_CHALLENGE);
  assert.equal(S.RFC7636_CHALLENGE.length, 43);
});

test('cihazda doğrulama: tam platform ve kabuk kurulu ortam BAŞARILI', async () => {
  assert.deepEqual(await S.createSecureCryptoCheck(goodEnv())(), { ok: true });
  const env = { TextEncoder: globalThis.TextEncoder, btoa: globalThis.btoa };
  S.installSecureCrypto(env, traceableSource());
  assert.deepEqual(await S.createSecureCryptoCheck(env)(), { ok: true });
});

const FAILURES = [
  ['TextEncoder yok', { TextEncoder: undefined }, 'text-encoder-missing'],
  ['btoa yok', { btoa: undefined }, 'btoa-missing'],
  ['crypto yok', { crypto: undefined }, 'webcrypto-missing'],
  ['subtle yok', { crypto: { getRandomValues: goodCrypto().getRandomValues } }, 'webcrypto-missing'],
  ['subtle.digest yok', { crypto: { getRandomValues: goodCrypto().getRandomValues, subtle: {} } }, 'webcrypto-missing'],
  ['getRandomValues yok', { crypto: { subtle: goodCrypto().subtle } }, 'webcrypto-missing'],
  ['getRandomValues fırlatır', { crypto: { ...goodCrypto(), getRandomValues: () => { throw new Error('yerel hata'); } } }, 'random-failed'],
  ['getRandomValues hiçbir şey yazmaz (sıfırlar kalır)', { crypto: { ...goodCrypto(), getRandomValues: (array) => array } }, 'random-failed'],
  ['getRandomValues her seferinde AYNI değeri yazar', { crypto: { ...goodCrypto(), getRandomValues: (array) => { array.fill(1); return array; } } }, 'random-failed'],
  ['getRandomValues dizinin yalnızca bir kısmını doldurur (length bayt, byteLength değil)', { crypto: { ...goodCrypto(), getRandomValues: (array) => { nodeCrypto.webcrypto.getRandomValues(new Uint8Array(array.buffer, array.byteOffset, array.length)); return array; } } }, 'random-failed'],
  ['digest sıfır döner', { crypto: { ...goodCrypto(), subtle: { digest: async () => new ArrayBuffer(32) } } }, 'sha256-failed'],
  ['digest fırlatır', { crypto: { ...goodCrypto(), subtle: { digest: async () => { throw new Error('yerel hata'); } } } }, 'sha256-failed'],
  ['digest tampon olmayan değer döner', { crypto: { ...goodCrypto(), subtle: { digest: async () => 'abc' } } }, 'sha256-failed'],
  ['digest SHA-1 uzunluğunda (yanlış algoritma) döner', { crypto: { ...goodCrypto(), subtle: { digest: async (_a, data) => nodeCrypto.createHash('sha1').update(data).digest().buffer.slice(0, 20) } } }, 'sha256-failed'],
  ['btoa bozuk', { btoa: () => 'x' }, 'sha256-failed'],
];
for (const [label, overrides, reason] of FAILURES) {
  test(`cihazda doğrulama BAŞARISIZ: ${label} → ${reason}`, async () => {
    assert.deepEqual(await S.createSecureCryptoCheck(goodEnv(overrides))(), { ok: false, reason });
  });
}

test('cihazda doğrulama: rastgelelik auth-js\'in boyutunda (Uint32Array(56)) iki çekimle denetlenir', async () => {
  const shapes = [];
  const spying = { ...goodCrypto(), getRandomValues: (array) => { shapes.push([array.constructor.name, array.length]); return nodeCrypto.webcrypto.getRandomValues(array); } };
  assert.deepEqual(await S.createSecureCryptoCheck(goodEnv({ crypto: spying }))(), { ok: true });
  assert.deepEqual(shapes, [['Uint32Array', 56], ['Uint32Array', 56]]);
});

test('cihazda doğrulama: tek bir sıfır öğe meşrudur (yanlış alarm yok); iki ve fazlası kusurlu kaynaktır', async () => {
  const withZeros = (zeros) => ({
    ...goodCrypto(),
    getRandomValues: (array) => { nodeCrypto.webcrypto.getRandomValues(array); for (let i = 0; i < zeros; i += 1) array[i] = 0; return array; },
  });
  assert.deepEqual(await S.createSecureCryptoCheck(goodEnv({ crypto: withZeros(1) }))(), { ok: true });
  assert.deepEqual(await S.createSecureCryptoCheck(goodEnv({ crypto: withZeros(2) }))(), { ok: false, reason: 'random-failed' });
});

test('cihazda doğrulama: BAŞARI saklanır (tek kez çalışır); küreseller ÇAĞRI ANINDA okunur (kurulumdan sonra eklenen crypto görülür)', async () => {
  let draws = 0;
  const counting = { ...goodCrypto(), getRandomValues: (array) => { draws += 1; return nodeCrypto.webcrypto.getRandomValues(array); } };
  const check = S.createSecureCryptoCheck(goodEnv({ crypto: counting }));
  const first = check();
  await first;
  assert.equal(check(), first, 'başarı sonrası aynı söz');
  await check();
  assert.equal(draws, 2, 'rastgelelik denetimi yalnızca bir kez (2 çekim) yapılır');

  const late = { TextEncoder: globalThis.TextEncoder, btoa: globalThis.btoa };
  const lateCheck = S.createSecureCryptoCheck(late);
  S.installSecureCrypto(late, traceableSource()); // kontrol OLUŞTURULDUKTAN sonra kurulum
  assert.deepEqual(await lateCheck(), { ok: true });
});

test('cihazda doğrulama: BAŞARISIZLIK saklanmaz; geçici bir yerel hata sonraki denemede düzelirse akış kilitli kalmaz', async () => {
  let failing = true;
  const flaky = { ...goodCrypto(), getRandomValues: (array) => { if (failing) throw new Error('geçici yerel hata'); return nodeCrypto.webcrypto.getRandomValues(array); } };
  const check = S.createSecureCryptoCheck(goodEnv({ crypto: flaky }));
  assert.deepEqual(await check(), { ok: false, reason: 'random-failed' });
  assert.deepEqual(await check(), { ok: false, reason: 'random-failed' }, 'hâlâ başarısız: yeniden denendi');
  failing = false;
  assert.deepEqual(await check(), { ok: true }, 'düzelince kayıt/sıfırlama kilidi açılır');
});

test('cihazda doğrulama: beklenmedik bir fırlatma (ör. küresel getter) söz reddine DEĞİL, güvenli başarısızlığa döner', async () => {
  const env = goodEnv();
  Object.defineProperty(env, 'crypto', { get() { throw new Error('getter hatası'); } });
  const status = await S.createSecureCryptoCheck(env)();
  assert.equal(status.ok, false);
});

// ─── Son kapı: S256 olmayan PKCE isteği ağa gitmez ─────────────────────────────────────────────────────────

function spyFetch() {
  const calls = [];
  const fn = async (input, init) => { calls.push({ input, init }); return new Response('{}', { status: 200 }); };
  fn.calls = calls;
  return fn;
}
const post = (body, url = 'https://fake-ref.supabase.co/auth/v1/recover') => [url, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }];

test('koruma: PKCE içermeyen istekler olduğu gibi geçer (giriş, kod değişimi, GET)', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  await guarded(...post({ email: EMAIL, password: 'x' }, 'https://fake-ref.supabase.co/auth/v1/token?grant_type=password'));
  await guarded(...post({ auth_code: 'abc', code_verifier: 'd'.repeat(112) }, 'https://fake-ref.supabase.co/auth/v1/token?grant_type=pkce'));
  await guarded('https://fake-ref.supabase.co/auth/v1/user');
  await guarded(...post('not json at all'));
  assert.equal(base.calls.length, 4);
  assert.equal(base.calls[0].init.body, JSON.stringify({ email: EMAIL, password: 'x' }), 'istek değiştirilmeden iletilir');
});

test('koruma: S256 ve geçerli (43 karakterli base64url) challenge geçer; implicit akışın null alanları geçer', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  await guarded(...post({ email: EMAIL, code_challenge: VALID_CHALLENGE, code_challenge_method: 's256' }));
  await guarded(...post({ email: EMAIL, code_challenge: VALID_CHALLENGE, code_challenge_method: 'S256' }));
  await guarded(...post({ email: EMAIL, code_challenge: null, code_challenge_method: null }));
  await guarded(`https://fake-ref.supabase.co/auth/v1/authorize?code_challenge=${VALID_CHALLENGE}&code_challenge_method=s256`);
  assert.equal(base.calls.length, 4);
});

const BLOCKED = [
  ['plain', { code_challenge: 'x'.repeat(56), code_challenge_method: 'plain' }],
  ['plain (SHA-256 gibi görünen uzun challenge)', { code_challenge: 'a'.repeat(43), code_challenge_method: 'plain' }],
  ['yöntem yok, challenge var (varsayılan plain)', { code_challenge: VALID_CHALLENGE }],
  ['yöntem var, challenge yok', { code_challenge_method: 's256' }],
  ['s256 etiketli ama doğrulayıcı uzunluğunda (özetlenmemiş) challenge', { code_challenge: 'f'.repeat(112), code_challenge_method: 's256' }],
  ['s256 etiketli ama kısa challenge', { code_challenge: 'abc', code_challenge_method: 's256' }],
  ['s256 etiketli ama geçersiz karakterli challenge', { code_challenge: `${VALID_CHALLENGE.slice(0, 42)}=`, code_challenge_method: 's256' }],
  ['boş challenge', { code_challenge: '', code_challenge_method: 's256' }],
  ['sayı challenge', { code_challenge: 123, code_challenge_method: 's256' }],
  ['bilinmeyen yöntem', { code_challenge: VALID_CHALLENGE, code_challenge_method: 'sha1' }],
  ['yöntem null, challenge dolu', { code_challenge: VALID_CHALLENGE, code_challenge_method: null }],
];
for (const [label, body] of BLOCKED) {
  test(`koruma ENGELLER: ${label}`, async () => {
    const base = spyFetch();
    const response = await S.createPkceGuardFetch(base)(...post({ email: EMAIL, ...body }));
    assert.equal(base.calls.length, 0, 'istek ağa GİTMEMELİ');
    assert.equal(response.status, 400);
    const payload = await response.json();
    assert.equal(payload.error_code, S.PKCE_BLOCKED_CODE);
    assert.equal(payload.msg, S.PKCE_BLOCKED_MESSAGE);
    assert.ok(!JSON.stringify(payload).includes(EMAIL), 'yanıt e-posta adresi içermez');
  });
}

test('koruma: sorgu dizisi, form gövdesi, okunamayan gövde, URL/Request girdileri', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  const blocked = [
    () => guarded('https://x.invalid/authorize?code_challenge=abc&code_challenge_method=plain'),
    () => guarded(`https://x.invalid/authorize?code_challenge=${VALID_CHALLENGE}`),
    () => guarded(...post('code_challenge=abc&code_challenge_method=plain')),
    () => guarded(...post('code_challenge=%E0%A4%A&code_challenge_method=s256')),
    () => guarded(...post('{"code_challenge": "abc", broken')),
    () => guarded(new URL('https://x.invalid/authorize?code_challenge_method=plain&code_challenge=abc')),
    () => guarded({ url: 'https://x.invalid/authorize?code_challenge_method=plain&code_challenge=abc' }),
    // gövde geçerli ama sorguda plain: birini gizleyerek geçiş yapılamaz
    () => guarded(...post({ code_challenge: VALID_CHALLENGE, code_challenge_method: 's256' }, 'https://x.invalid/recover?code_challenge_method=plain&code_challenge=abc')),
  ];
  for (const attempt of blocked) assert.equal((await attempt()).status, 400);
  assert.equal(base.calls.length, 0);
  // challenge içermeyen bozuk gövde ya da yalnızca meşru S256 sorgusu geçer
  await guarded(...post('{"email": broken'));
  await guarded(`https://x.invalid/authorize?code_challenge=${VALID_CHALLENGE}&code_challenge_method=S256`);
  assert.equal(base.calls.length, 2);
});

test('isSafePkceRequest: saf karar tablosu (gövde yalnızca /auth/v1/ uçlarında okunur; sorgu her yerde)', () => {
  const auth = 'https://fake-ref.supabase.co/auth/v1/recover';
  const rest = 'https://fake-ref.supabase.co/rest/v1/words';
  const s256 = JSON.stringify({ code_challenge: VALID_CHALLENGE, code_challenge_method: 's256' });
  const plain = JSON.stringify({ code_challenge: VALID_CHALLENGE, code_challenge_method: 'plain' });
  assert.equal(S.isSafePkceRequest(auth, undefined), true);
  assert.equal(S.isSafePkceRequest(auth, s256), true);
  assert.equal(S.isSafePkceRequest(auth, plain), false);
  assert.equal(S.isSafePkceRequest(auth, new URLSearchParams()), true, 'okunamayan gövde türü isSafe için challenge taşımıyor sayılır (guard auth uçlarında ayrıca engeller)');
  assert.equal(S.isSafePkceRequest(rest, plain), true, 'auth DIŞI gövde asla ayrıştırılmaz');
  assert.equal(S.isSafePkceRequest(`${rest}?code_challenge_method=plain&code_challenge=abc`, undefined), false, 'sorgu her adreste denetlenir');
});

test('REGRESYON: bozuk yüzde-kodlu challenge ANAHTARLARI (code%zz_challenge, code_challenge%zz, code%_challenge) ENGELLENİR; geçerli yüzde-kodlu anahtar da çözülüp denetlenir', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  const authUrl = 'https://fake-ref.supabase.co/auth/v1/user';
  for (const body of [
    'code%zz_challenge=abc',
    'code_challenge%zz=abc',
    'code%_challenge=abc',
    'email=a%40b.c&code%zz_challenge=abc&x=1',
    'CODE%ZZ_CHALLENGE=abc',
  ]) {
    assert.equal((await guarded(authUrl, { method: 'PUT', body })).status, 400, body);
  }
  // Sorgu dizisinde de aynı kural
  assert.equal((await guarded('https://x.invalid/authorize?code%zz_challenge=abc')).status, 400);
  assert.equal((await guarded('https://x.invalid/authorize?code_challenge%zz=abc')).status, 400);
  assert.equal(base.calls.length, 0, 'hiçbiri ağa gitmedi');
  // Geçerli yüzde-kodlu anahtar normal çözülür: plain engellenir, geçerli S256 geçer
  assert.equal((await guarded(authUrl, { method: 'PUT', body: 'code%5Fchallenge=abc&code%5Fchallenge%5Fmethod=plain' })).status, 400);
  await guarded(authUrl, { method: 'PUT', body: `code%5Fchallenge=${VALID_CHALLENGE}&code%5Fchallenge%5Fmethod=s256` });
  assert.equal(base.calls.length, 1);
  // Challenge ile ilgisi olmayan bozuk anahtarlar yok sayılır
  await guarded(authUrl, { method: 'PUT', body: 'cod%zz=abc&chal%zz=1&email=a%zz' });
  assert.equal(base.calls.length, 2);
});

test('REGRESYON: PostgREST toplu kaydı (JSON dizisi) ve serbest metin ("50% = die Hälfte & x=%") ENGELLENMEZ; normal Auth çağrıları etkilenmez', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  const origin = 'https://fake-ref.supabase.co';
  const words = [{ id: 'w1', example: '50% = die Hälfte', note: 'a&b=%zz&c=100%' }, { id: 'w2', example: 'x=%&y=%', hint: 'code%zz_challenge=abc' }];
  await guarded(`${origin}/rest/v1/words?on_conflict=id`, { method: 'POST', body: JSON.stringify(words) });
  await guarded(`${origin}/rest/v1/words`, { method: 'POST', body: JSON.stringify(words[0]) });
  await guarded(`${origin}/rest/v1/words`, { method: 'POST', body: 'serbest=%metin&x=%&code%zz_challenge=abc' });
  await guarded(`${origin}/functions/v1/delete-account`, { method: 'POST', body: JSON.stringify({ confirm: 'a=%&b=%' }) });
  assert.equal(base.calls.length, 4, 'REST/functions: serbest metin yanlışlıkla PKCE hatasıyla engellenmedi');
  // Normal Auth çağrıları (auth-js'in gerçek biçimleri) olduğu gibi geçer
  const authUrl = `${origin}/auth/v1`;
  await guarded(`${authUrl}/token?grant_type=password`, { method: 'POST', body: JSON.stringify({ email: EMAIL, password: 'a=%&b=%' }) });
  await guarded(`${authUrl}/token?grant_type=pkce`, { method: 'POST', body: JSON.stringify({ auth_code: 'abc', code_verifier: 'f'.repeat(112) }) });
  await guarded(`${authUrl}/user`, { method: 'PUT', body: JSON.stringify({ password: 'yeni=%şifre&' }) });
  await guarded(`${authUrl}/user`, { method: 'GET' });
  await guarded(`${authUrl}/logout?scope=local`, { method: 'POST', body: '{}' });
  await guarded(`${authUrl}/user`, { method: 'PUT', body: 'email=a%zz&x=1' });
  await guarded(`${authUrl}/user`, { method: 'PUT', body: JSON.stringify(words) });
  assert.equal(base.calls.length, 11, 'normal Auth çağrılarının hiçbiri engellenmedi');
  assert.equal(base.calls.at(-1).init.body, JSON.stringify(words), 'istek değiştirilmeden iletilir');
});

test('koruma: challenge anahtarları büyük/küçük harf duyarsız denetlenir (GoTrue/Go JSON çözücüsü büyük-küçük harfi eşler)', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  const blocked = [
    () => guarded(...post('{"CODE_CHALLENGE_METHOD":"plain","CODE_CHALLENGE":"abc"}')),
    () => guarded(...post({ Code_Challenge: VALID_CHALLENGE })),
    () => guarded(...post({ code_challenge: VALID_CHALLENGE, Code_Challenge_Method: 'plain' })),
    () => guarded(...post({ code_challenge: VALID_CHALLENGE, code_challenge_method: 's256', CODE_CHALLENGE_METHOD: 'plain' })),
    () => guarded(...post('CODE_CHALLENGE=abc&Code_Challenge_Method=plain')),
    () => guarded('https://x.invalid/authorize?CODE_CHALLENGE_METHOD=plain&code_challenge=abc'),
    () => guarded(...post('{"CODE_CHALLENGE": broken')),
  ];
  for (const attempt of blocked) assert.equal((await attempt()).status, 400);
  assert.equal(base.calls.length, 0);
  // Geçerli S256, anahtar harfleri farklı olsa da geçer
  await guarded(...post({ Code_Challenge: VALID_CHALLENGE, CODE_CHALLENGE_METHOD: 'S256' }));
  assert.equal(base.calls.length, 1);
});

test('koruma: /auth/v1/ uçlarında okunamayan gövde türleri ve Request girdisi ENGELLENİR (auth-js yalnızca JSON dizesi gönderir)', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  const authUrl = 'https://fake-ref.supabase.co/auth/v1/recover';
  const bodies = [
    new TextEncoder().encode('{"code_challenge":"abc","code_challenge_method":"plain"}'),
    new Blob(['x']),
    new URLSearchParams({ code_challenge: 'abc', code_challenge_method: 'plain' }),
    new FormData(),
    new ArrayBuffer(4),
    12,
  ];
  for (const body of bodies) assert.equal((await guarded(authUrl, { method: 'POST', body })).status, 400, Object.prototype.toString.call(body));
  assert.equal((await guarded(new Request(authUrl, { method: 'POST', body: '{"code_challenge":"abc","code_challenge_method":"plain"}' }))).status, 400, 'Request girdisi');
  assert.equal((await guarded(`${authUrl.toUpperCase().replace('HTTPS', 'https')}`, { method: 'POST', body: new Blob(['x']) })).status, 400, 'yol harfi farkı');
  assert.equal(base.calls.length, 0);
  // Dize, boş ve null gövdeler (auth-js'in gerçek biçimleri) geçer
  await guarded(authUrl, { method: 'POST', body: JSON.stringify({ email: EMAIL }) });
  await guarded(authUrl, { method: 'GET' });
  await guarded(authUrl, { method: 'POST', body: null });
  assert.equal(base.calls.length, 3);
});

test('koruma: auth DIŞI trafik (functions, rest, storage) gövde türünden etkilenmez', async () => {
  const base = spyFetch();
  const guarded = S.createPkceGuardFetch(base);
  const origin = 'https://fake-ref.supabase.co';
  await guarded(`${origin}/functions/v1/delete-account`, { method: 'POST', body: JSON.stringify({ confirm: 'x' }) });
  await guarded(`${origin}/rest/v1/words`, { method: 'POST', body: new Blob(['x']) });
  await guarded(`${origin}/storage/v1/object/b/f`, { method: 'POST', body: new FormData() });
  await guarded(new Request(`${origin}/rest/v1/words`, { method: 'POST', body: 'x' }));
  assert.equal(base.calls.length, 4, 'hiçbiri engellenmez');
});

// ─── GERÇEK supabase-js: S256 + güvenli doğrulayıcı ───────────────────────────────────────────────────────

test('ENTEGRASYON (gerçek supabase-js): kurulumdan sonra şifre sıfırlama S256 gönderir; challenge = SHA-256(doğrulayıcı); doğrulayıcı kaynaktaki CSPRNG baytlarından gelir; uyarı yok; sunucu kodu S256 ile doğrular', async () => {
  await withRnLikeGlobals(async ({ warnings }) => {
    const source = traceableSource();
    assert.deepEqual(S.installSecureCrypto(globalThis, source), { provider: 'native-source' });
    Math.random = () => 0; // doğrulayıcı Math.random'dan türeseydi 'A' × 56 olurdu
    const server = fakeGoTrue();
    const { client, store, network } = makeClient(server);

    const result = await client.auth.resetPasswordForEmail(EMAIL, { redirectTo: 'wortly://auth/reset' });
    assert.equal(result.error, null);

    const request = server.seen.find((entry) => entry.path === '/auth/v1/recover');
    const verifier = storedVerifier(store);
    assert.equal(request.body.code_challenge_method, 's256');
    assert.equal(request.body.code_challenge, sha256b64(verifier), 'challenge = base64url(SHA-256(doğrulayıcı))');
    assert.notEqual(request.body.code_challenge, verifier, 'plain DEĞİL');
    assert.match(request.body.code_challenge, /^[A-Za-z0-9_-]{43}$/);

    // Doğrulayıcı: 56 × Uint32 → 112 onaltılık karakter, kaynağın verdiği baytlardan türemiş (Math.random'dan değil).
    const draw = source.log.random.find((entry) => entry.length === 56 && entry.ctor === 'Uint32Array');
    assert.ok(draw, 'kaynağın getRandomValues\'ı Uint32Array(56) için çağrıldı');
    assert.equal(verifier, verifierFromValues(draw.values));
    assert.match(verifier, /^[0-9a-f]{112}$/);
    assert.notEqual(verifier, 'A'.repeat(56));
    // SHA-256 kaynağa tam olarak doğrulayıcının baytlarıyla gitti
    assert.deepEqual(source.log.sha.map((call) => call.text), [verifier]);

    assert.deepEqual(warnings.filter((line) => line.includes('WebCrypto')), [], 'Metro uyarısı artık çıkmamalı');
    assert.equal(network.length, 1);

    // Uçtan uca: e-postadaki kod, yalnızca challenge = SHA-256(doğrulayıcı) ise değişir (sunucu bunu doğrular).
    const exchanged = await client.auth.exchangeCodeForSession(server.issueCode());
    assert.equal(exchanged.error, null);
    assert.equal(exchanged.data.redirectType, 'recovery');
    assert.ok(exchanged.data.session);
  });
});

test('ENTEGRASYON (gerçek supabase-js): kayıt (signUp) da S256 gönderir ve kod değişir', async () => {
  await withRnLikeGlobals(async () => {
    const source = traceableSource();
    S.installSecureCrypto(globalThis, source);
    const server = fakeGoTrue();
    const { client, store } = makeClient(server);
    const result = await client.auth.signUp({ email: EMAIL, password: 'sifre-1234', options: { emailRedirectTo: 'wortly://auth/callback' } });
    assert.equal(result.error, null);
    const body = server.seen.find((entry) => entry.path === '/auth/v1/signup').body;
    assert.equal(body.code_challenge_method, 's256');
    assert.equal(body.code_challenge, sha256b64(storedVerifier(store)));
    const exchanged = await client.auth.exchangeCodeForSession(server.issueCode());
    assert.equal(exchanged.error, null);
    assert.equal(exchanged.data.redirectType, null, 'kayıt akışı recovery değildir');
  });
});

test('FAIL-CLOSED (gerçek supabase-js): kaynak yok → şifre sıfırlama ve kayıt HATA döner, ağa HİÇ gidilmez, doğrulayıcı saklanmaz, mesaj güvenlidir', async () => {
  await withRnLikeGlobals(async () => {
    assert.deepEqual(S.installSecureCrypto(globalThis, null), { provider: 'none' });
    assert.equal(globalThis.crypto, undefined);
    const server = fakeGoTrue();
    const { client, store, network } = makeClient(server);

    const reset = await client.auth.resetPasswordForEmail(EMAIL, { redirectTo: 'wortly://auth/reset' });
    const signUp = await client.auth.signUp({ email: EMAIL, password: 'sifre-1234' });
    for (const result of [reset, signUp]) {
      assert.ok(result.error, 'hata dönmeli');
      assert.equal(result.error.code, S.PKCE_BLOCKED_CODE);
      assert.equal(E.classifyAuthError(result.error), 'secure-crypto-unavailable');
      assert.equal(E.authErrorMessage(result.error), E.AUTH_ERROR_MESSAGES['secure-crypto-unavailable']);
    }
    assert.deepEqual(network, [], 'plain istek ağa GİTMEDİ');
    assert.deepEqual(server.seen, []);
    assert.deepEqual([...store.keys()].filter((key) => key.includes('code-verifier')), [], 'bekleyen doğrulayıcı temizlendi');
  });
});

test('FAIL-CLOSED: yarım platform (getRandomValues var, subtle yok) ve kaynak yok → korumasız istemci plain gönderirdi, korumalı istemci DURDURUR', async () => {
  await withRnLikeGlobals(async () => {
    Object.defineProperty(globalThis, 'crypto', { value: { getRandomValues: (a) => nodeCrypto.webcrypto.getRandomValues(a) }, configurable: true, writable: true });
    S.installSecureCrypto(globalThis, null);

    const unguarded = makeClient(fakeGoTrue(), { guard: false });
    await unguarded.client.auth.resetPasswordForEmail(EMAIL);
    assert.equal(unguarded.network.length, 1, 'koruma yokken plain istek AĞA GİDER (sorun budur)');

    const guarded = makeClient(fakeGoTrue());
    const result = await guarded.client.auth.resetPasswordForEmail(EMAIL);
    assert.equal(result.error.code, S.PKCE_BLOCKED_CODE);
    assert.equal(guarded.network.length, 0);
  });
});

test('korumalı istemcide PKCE olmayan istekler (parola ile giriş) etkilenmez', async () => {
  await withRnLikeGlobals(async () => {
    S.installSecureCrypto(globalThis, null); // güvenli kripto yok; yine de parola girişi çalışmalı
    const { client, network } = makeClient(fakeGoTrue());
    const result = await client.auth.signInWithPassword({ email: EMAIL, password: 'sifre-1234' });
    assert.equal(result.error, null);
    assert.equal(network.length, 1);
  });
});

// ─── GERÇEK auth mağazası: ön kontrol ──────────────────────────────────────────────────────────────────────

function bootStore(auth = {}, status = { ok: true }) {
  platform.OS = 'ios';
  linking.createURL = (p) => `wortly://${p}`;
  runtime.status = status;
  runtime.calls = 0;
  const world = createWorld();
  world.boot();
  const calls = { signUp: 0, reset: 0, signIn: 0 };
  Object.assign(world.supabase.auth, {
    signUp: async () => { calls.signUp += 1; return { data: { session: null }, error: null }; },
    resetPasswordForEmail: async () => { calls.reset += 1; return { data: {}, error: null }; },
    signInWithPassword: async () => { calls.signIn += 1; return { data: { session: null }, error: { message: 'Invalid login credentials' } }; },
    ...auth,
  });
  const { useAuthStore } = require(path.join(ROOT, 'store', 'auth.ts'));
  useAuthStore.setState({ isBusy: false });
  return { auth: useAuthStore, calls };
}

test('mağaza ön kontrolü: güvenli kripto YOKSA kayıt ve şifre sıfırlama istek ATMADAN güvenli mesajla durur; parola girişi etkilenmez', async () => {
  const { auth, calls } = bootStore({}, { ok: false, reason: 'webcrypto-missing' });
  const blocked = { ok: false, message: E.AUTH_ERROR_MESSAGES['secure-crypto-unavailable'] };
  assert.deepEqual(await auth.getState().resetPasswordForEmail(EMAIL), blocked);
  assert.deepEqual(await auth.getState().signUp(EMAIL, 'sifre-1234'), blocked);
  assert.deepEqual(calls, { signUp: 0, reset: 0, signIn: 0 }, 'Supabase\'e HİÇ istek atılmadı');
  assert.equal(auth.getState().isBusy, false);
  assert.deepEqual(await auth.getState().signIn(EMAIL, 'sifre-1234'), { ok: false, message: E.AUTH_ERROR_MESSAGES['invalid-credentials'] });
  assert.equal(calls.signIn, 1, 'parola girişi PKCE kullanmaz; ön kontrolden etkilenmez');
});

test('mağaza ön kontrolü: güvenli kripto VARSA istek gönderilir (ön kontrol normal akışı bozmaz)', async () => {
  const { auth, calls } = bootStore();
  assert.deepEqual(await auth.getState().resetPasswordForEmail(EMAIL), { ok: true, message: E.RESET_SENT_MESSAGE });
  assert.deepEqual(await auth.getState().signUp(EMAIL, 'sifre-1234'), { ok: true, session: null });
  assert.deepEqual(calls, { signUp: 1, reset: 1, signIn: 0 });
});

test('mağaza: sunucu tarafı engel yanıtı (S256 değil) güvenli mesaja eşlenir ve isBusy kapanır', async () => {
  const error = { name: 'AuthApiError', status: 400, code: S.PKCE_BLOCKED_CODE, message: S.PKCE_BLOCKED_MESSAGE };
  const { auth } = bootStore({ resetPasswordForEmail: async () => ({ data: null, error }), signUp: async () => ({ data: { session: null }, error }) });
  const blocked = { ok: false, message: E.AUTH_ERROR_MESSAGES['secure-crypto-unavailable'] };
  assert.deepEqual(await auth.getState().resetPasswordForEmail(EMAIL), blocked);
  assert.deepEqual(await auth.getState().signUp(EMAIL, 'sifre-1234'), blocked);
  assert.equal(auth.getState().isBusy, false);
});

test('mağaza: kayıtta (signUp) istisna yutulur: genel mesaj döner ve isBusy TAKILI KALMAZ; session değişmez', async () => {
  const { auth } = bootStore({ signUp: async () => { throw new Error('yerel RNG hatası'); } });
  assert.deepEqual(await auth.getState().signUp(EMAIL, 'sifre-1234'), { ok: false, message: E.AUTH_ERROR_MESSAGES.unknown });
  assert.equal(auth.getState().isBusy, false);
  assert.equal(auth.getState().session, null);
});

// ─── Geliştirme günlüğü (Expo Go'da e-postasız doğrulama) ───────────────────────────────────────────────────

/** secure-crypto-runtime.ts'i taze yükler (global crypto olmayan, Hermes benzeri ortamda) ve geliştirme günlüklerini toplar. */
async function runtimeLogs({ dev = true } = {}) {
  createWorld().boot(); // .ts yükleyicisini kurar
  for (const key of Object.keys(require.cache)) if (/utils[\\/]secure-crypto/.test(key)) delete require.cache[key];
  const logs = { log: [], warn: [] };
  const original = { log: console.log, warn: console.warn };
  console.log = (...args) => logs.log.push(args.join(' '));
  console.warn = (...args) => logs.warn.push(args.join(' '));
  globalThis.__DEV__ = dev;
  try {
    const runtimeModule = require(path.join(ROOT, 'utils', 'secure-crypto-runtime.ts'));
    await runtimeModule.ensureSecureCrypto();
    await new Promise((resolve) => setImmediate(resolve));
    return { logs, runtimeModule };
  } finally {
    console.log = original.log;
    console.warn = original.warn;
    globalThis.__DEV__ = false;
  }
}

test('geliştirme günlüğü: güvenli kripto hazırsa kaynak adıyla "hazır" yazar (Node: platform)', async () => {
  const { logs, runtimeModule } = await runtimeLogs();
  assert.equal(runtimeModule.secureCryptoInstall.provider, 'platform');
  assert.equal(logs.log.length, 1);
  assert.match(logs.log[0], /\[Wortly\] PKCE güvenli kripto hazır: SHA-256 \(S256\), kaynak: platform\./);
  assert.deepEqual(logs.warn, []);
});

test('geliştirme günlüğü: kaynak yoksa (ExpoCrypto olmayan native derleme) neden kodunu, kaynağı ve yeniden derleme ipucunu yazar', async () => {
  await withRnLikeGlobals(async () => {
    const { logs, runtimeModule } = await runtimeLogs();
    assert.equal(runtimeModule.secureCryptoInstall.provider, 'none');
    assert.equal(logs.warn.length, 1);
    assert.match(logs.warn[0], /KULLANILAMIYOR \(webcrypto-missing, kaynak: none\)/);
    assert.match(logs.warn[0], /ExpoCrypto olmayabilir/);
    assert.match(logs.warn[0], /ağa gönderilmez/);
    assert.deepEqual(logs.log, []);
  });
});

test('geliştirme günlüğü: yayın derlemesinde (__DEV__ kapalı) hiçbir şey yazılmaz', async () => {
  const { logs } = await runtimeLogs({ dev: false });
  assert.deepEqual(logs, { log: [], warn: [] });
});

// ─── Kaynak sözleşmeleri ───────────────────────────────────────────────────────────────────────────────────

test('sözleşme: uygulama getClaims KULLANMAZ (kabuk yalnızca digest sağlar; asimetrik JWT için importKey/verify yok)', () => {
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const files = ['app', 'components', 'hooks', 'store', 'utils', 'constants'].flatMap((d) => walk(path.join(ROOT, d))).filter((f) => /\.(ts|tsx)$/.test(f));
  const using = files.filter((f) => /\.getClaims\(/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(using, []);
});

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
const CRYPTO_FILES = ['secure-crypto.ts', 'secure-crypto-source.ts', 'secure-crypto-source.native.ts', 'secure-crypto-runtime.ts'];

test('sözleşme: güvenli kripto dosyaları Math.random, getRandomBytes, digestStringAsync ya da "plain" yöntemi İÇERMEZ', () => {
  for (const file of CRYPTO_FILES) {
    const code = stripComments(read('utils', file));
    assert.doesNotMatch(code, /Math\.random/, `${file}: Math.random`);
    assert.doesNotMatch(code, /getRandomBytes/, `${file}: getRandomBytes (geliştirmede Math.random'a düşer)`);
    assert.doesNotMatch(code, /digestStringAsync/, `${file}: digestStringAsync`);
    assert.doesNotMatch(code, /['"]plain['"]/, `${file}: plain yöntemi`);
  }
});

test('sözleşme: utils/supabase.ts güvenli kriptoyu istemciden ÖNCE yükler ve koruma fetch\'ini istemciye verir', () => {
  const source = read('utils', 'supabase.ts');
  const importAt = source.indexOf("from './secure-crypto-runtime'");
  const clientAt = source.indexOf('createClient(supabaseUrl as string');
  assert.ok(importAt !== -1, 'secure-crypto-runtime içe aktarılmalı');
  assert.ok(importAt < clientAt, 'içe aktarma (kurulum) istemci oluşturulmadan önce yapılır');
  assert.match(source, /global:\s*\{\s*fetch:\s*pkceGuardFetch\s*\}/);
  assert.match(source, /flowType:\s*'pkce'/);
});

test('sözleşme: store/auth.ts, PKCE başlatan çağrılardan ÖNCE güvenli kriptoyu kanıtlar', () => {
  const source = read('store', 'auth.ts');
  const body = (from, to) => source.slice(source.indexOf(from), source.indexOf(to));
  const signUp = body('signUp: async', 'resetPasswordForEmail: async');
  const reset = body('resetPasswordForEmail: async', 'handleAuthUrl: async');
  assert.ok(signUp.indexOf('ensureSecureCrypto()') !== -1 && signUp.indexOf('ensureSecureCrypto()') < signUp.indexOf('supabase.auth.signUp('));
  assert.ok(reset.indexOf('ensureSecureCrypto()') !== -1 && reset.indexOf('ensureSecureCrypto()') < reset.indexOf('supabase.auth.resetPasswordForEmail('));
});

test('sözleşme: expo-crypto SDK 58 sürümüne sabitli ve kurulu', () => {
  const pkg = JSON.parse(read('package.json'));
  const expoMajor = String(pkg.dependencies.expo).replace(/^[~^]/, '').split('.')[0];
  assert.match(pkg.dependencies['expo-crypto'], new RegExp(`^~${expoMajor}\\.`), 'expo-crypto, expo ile aynı SDK sürümünde olmalı');
  const installed = JSON.parse(read('node_modules', 'expo-crypto', 'package.json'));
  assert.equal(installed.version.split('.')[0], expoMajor);
});

test('sözleşme (kurulu paket): expo-crypto getRandomValues yerel modüle gider, Math.random yedeği YOK; yerel kaynaklar CSPRNG kullanır', () => {
  const dir = path.join(ROOT, 'node_modules', 'expo-crypto');
  const js = fs.readFileSync(path.join(dir, 'build', 'Crypto.js'), 'utf8');
  const start = js.indexOf('export function getRandomValues');
  assert.ok(start !== -1);
  const next = js.indexOf('export function', start + 10);
  const getRandomValuesBody = js.slice(start, next === -1 ? undefined : next);
  assert.match(getRandomValuesBody, /ExpoCrypto\.getRandomValues\(/);
  assert.doesNotMatch(getRandomValuesBody, /Math\.random/);
  const ios = fs.readFileSync(path.join(dir, 'ios', 'CryptoModule.swift'), 'utf8');
  assert.match(ios, /SecRandomCopyBytes\(\s*kSecRandomDefault/);
  const android = fs.readFileSync(path.join(dir, 'android', 'src', 'main', 'java', 'expo', 'modules', 'crypto', 'CryptoModule.kt'), 'utf8');
  assert.match(android, /SecureRandom/);
});
