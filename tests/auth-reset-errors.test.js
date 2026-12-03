// Şifre sıfırlama / kayıt isteklerinde Supabase hata yanıtlarının mesajı, Expo Go yönlendirme uyarısı ve PKCE/WebCrypto sınırı.
// @utils: auth-errors
//
// Gerçek Supabase'e HİÇ bağlanılmaz ve e-posta gönderilmez: hata yanıtları sahte istemci/fetch ile taklit edilir. Adresler `.invalid`.
// Arka plan: varsayılan SMTP yalnızca ekip üyesi adreslerine gönderir, saatte 2 e-posta ile sınırlıdır ve aynı kullanıcıya 60 sn
// bekleme uygular. "For security purposes, you can only request this after N seconds" ve "Email address not authorized"
// metinleri "rate limit" içermediğinden eski eşleme bunları genel "bir hata oluştu" mesajına düşürüyordu.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');
const { createWorld } = require('./support/store-harness');

const out = process.env.UTILS_OUT;
if (!out) throw new Error('UTILS_OUT tanımlı değil; testleri `npm test` ile çalıştırın.');
const E = require(path.join(out, 'utils', 'auth-errors.js'));
const ROOT = path.resolve(__dirname, '..');

const realCrypto = globalThis.crypto; // PKCE testleri global crypto'yu geçici olarak değiştirir; gerçeği burada tutulur.
const apiError = (message, status, code) => ({ name: 'AuthApiError', message, status, code });
const M = E.AUTH_ERROR_MESSAGES;

// ─── Saf sınıflandırma ─────────────────────────────────────────────────────────────────────────────────────

const CASES = [
  ['saatlik e-posta kotası (kodlu)', apiError('email rate limit exceeded', 429, 'over_email_send_rate_limit'), 'email-rate-limited'],
  ['kullanıcı başına 60 sn kuralı (kodlu)', apiError('For security purposes, you can only request this after 56 seconds.', 429, 'over_email_send_rate_limit'), 'email-rate-limited'],
  ['kullanıcı başına 60 sn kuralı (kodsuz, eski sunucu)', apiError('For security purposes, you can only request this after 56 seconds.', 429, undefined), 'email-rate-limited'],
  ['IP istek sınırı', apiError('Request rate limit reached', 429, 'over_request_rate_limit'), 'rate-limited'],
  ['429, bilinmeyen gövde', apiError('Too many requests', 429, undefined), 'rate-limited'],
  ['yalnızca "rate limit" metni', { message: 'Rate limit exceeded' }, 'rate-limited'],
  ['ekip dışı adres (kodlu)', apiError('Email address not authorized', 400, 'email_address_not_authorized'), 'email-not-allowed'],
  ['ekip dışı adres (kodsuz, adres içeren yeni metin)', apiError('Email address "ekip-disi@ornek.invalid" cannot be used as it is not authorized', 400, undefined), 'email-not-allowed'],
  ['geçersiz adres (kodlu)', apiError('Email address "x@example.com" is invalid', 400, 'email_address_invalid'), 'email-invalid'],
  ['geçersiz adres (biçim)', apiError('Unable to validate email address: invalid format', 400, 'validation_failed'), 'email-invalid'],
  ['ağ hatası', { name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 }, 'network'],
  ['sunucu 503', { name: 'AuthRetryableFetchError', message: 'Service Unavailable', status: 503 }, 'network'],
  ['düz Error: Network request failed', new Error('Network request failed'), 'network'],
  // Önceden var olan eşlemeler değişmemeli.
  ['hatalı giriş', apiError('Invalid login credentials', 400, 'invalid_credentials'), 'invalid-credentials'],
  ['kayıtlı e-posta', apiError('User already registered', 422, 'user_already_exists'), 'already-registered'],
  ['kısa şifre', apiError('Password should be at least 6 characters.', 422, 'weak_password'), 'weak-password'],
  ['doğrulanmamış e-posta', apiError('Email not confirmed', 400, 'email_not_confirmed'), 'email-not-confirmed'],
  ['PKCE güvenli kripto yok (istek ağa gönderilmeden durduruldu)', apiError('PKCE code_challenge SHA-256 (S256) değil; istek ağa gönderilmedi.', 400, 'wortly_pkce_s256_required'), 'secure-crypto-unavailable'],
  ['bilinmeyen', apiError('boom', 500, 'unexpected_failure'), 'unknown'],
  ['null', null, 'unknown'],
  ['metin', 'hata', 'unknown'],
  ['boş nesne', {}, 'unknown'],
];

for (const [label, error, kind] of CASES) {
  test(`sınıflandırma: ${label} → ${kind}`, () => {
    assert.equal(E.classifyAuthError(error), kind);
    assert.equal(E.authErrorMessage(error), M[kind]);
  });
}

test('önceden var olan mesaj metinleri BİREBİR korunur', () => {
  assert.equal(M['invalid-credentials'], 'E-posta veya şifre hatalı.');
  assert.equal(M['already-registered'], 'Bu e-posta zaten kayıtlı.');
  assert.equal(M['weak-password'], 'Şifre en az 6 karakter olmalı.');
  assert.equal(M['email-not-confirmed'], 'Önce e-posta adresini doğrulamalısın.');
  assert.equal(M['rate-limited'], 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.');
  assert.equal(M.unknown, 'İşlem sırasında bir hata oluştu. Lütfen tekrar dene.');
  assert.equal(E.RESET_SENT_MESSAGE, 'Şifre sıfırlama bağlantısı e-posta adresine gönderildi.');
});

test('yeni durumların mesajı genel "bir hata oluştu" metninden FARKLIDIR ve birbirinden ayırt edilir', () => {
  const kinds = ['rate-limited', 'email-rate-limited', 'email-not-allowed', 'email-invalid', 'network', 'secure-crypto-unavailable'];
  const texts = kinds.map(kind => M[kind]);
  assert.equal(new Set(texts).size, texts.length, 'her durumun kendi metni olmalı');
  for (const textValue of texts) assert.notEqual(textValue, M.unknown);
});

test('e-posta kotası mesajı bekleme süresini söyler (yinelenen denemeler kotayı tüketmesin)', () => {
  assert.match(M['email-rate-limited'], /1 dakika/);
  assert.match(M['email-rate-limited'], /bir saat/);
});

test('sunucu mesajı (e-posta adresi içerebilir) kullanıcıya ASLA taşınmaz', () => {
  const leaky = apiError('Email address "ekip-disi@ornek.invalid" cannot be used as it is not authorized', 400, undefined);
  const shown = E.authErrorMessage(leaky);
  assert.ok(!shown.includes('ornek.invalid') && !shown.includes('@'));
  for (const [, error] of CASES) {
    const message = typeof error?.message === 'string' ? error.message : null;
    if (message && message.length > 10) assert.ok(!E.authErrorMessage(error).includes(message), `${message}`);
  }
});

// ─── Expo Go yönlendirme uyarısı (yalnızca geliştirme) ────────────────────────────────────────────────────────

test('devRedirectNote: yalnızca geliştirmede ve yalnızca exp/exps adreslerinde not döner', () => {
  const exp = 'exp://192.168.1.20:8081/--/auth/reset';
  assert.equal(E.devRedirectNote(exp, true), E.DEV_EXPO_GO_REDIRECT_NOTE);
  assert.equal(E.devRedirectNote('exps://dev.example.invalid/--/auth/reset', true), E.DEV_EXPO_GO_REDIRECT_NOTE);
  assert.equal(E.devRedirectNote(exp, false), null, 'yayın derlemesinde not YOK');
  assert.equal(E.devRedirectNote('wortly://auth/reset', true), null, 'uygulamanın kendi şeması izinli listede');
  assert.equal(E.devRedirectNote('https://app.example.invalid/auth/reset', true), null, 'web kökeni');
  assert.equal(E.devRedirectNote('', true), null);
  assert.match(E.DEV_EXPO_GO_REDIRECT_NOTE, /Staging/);
  assert.match(E.DEV_EXPO_GO_REDIRECT_NOTE, /izinli/);
});

// ─── GERÇEK auth mağazası ──────────────────────────────────────────────────────────────────────────────────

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
};
const loadBeforeStubs = Module._load;
Module._load = function stubbedLoad(request, parent, isMain) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return loadBeforeStubs.call(this, request, parent, isMain);
};

function bootAuth(auth = {}) {
  platform.OS = 'ios';
  linking.createURL = (p) => `wortly://${p}`;
  globalThis.__DEV__ = false;
  const world = createWorld();
  world.boot();
  Object.assign(world.supabase.auth, auth);
  const { useAuthStore } = require(path.join(ROOT, 'store', 'auth.ts'));
  useAuthStore.setState({ isBusy: false });
  return useAuthStore;
}

const EMAIL = 'kullanici@ornek.invalid';
const resetWith = (result) => async (email, options) => {
  resetWith.last = { email, options };
  if (result instanceof Error) throw result;
  return result;
};

test('mağaza/şifre sıfırlama: sunucu hataları ayırt edilir ve isBusy her durumda kapanır', async () => {
  for (const [label, error, kind] of CASES.filter(([, , k]) => ['email-rate-limited', 'rate-limited', 'email-not-allowed', 'email-invalid', 'network'].includes(k))) {
    const auth = bootAuth({ resetPasswordForEmail: resetWith({ data: null, error }) });
    const result = await auth.getState().resetPasswordForEmail(EMAIL);
    assert.deepEqual(result, { ok: false, message: M[kind] }, label);
    assert.equal(auth.getState().isBusy, false, `${label}: isBusy kapanmalı`);
  }
});

test('mağazanın kök nedeni: 60 sn kuralı ve ekip dışı adres artık genel hata mesajına DÜŞMEZ', async () => {
  for (const error of [
    apiError('For security purposes, you can only request this after 56 seconds.', 429, 'over_email_send_rate_limit'),
    apiError('Email address not authorized', 400, 'email_address_not_authorized'),
  ]) {
    const auth = bootAuth({ resetPasswordForEmail: resetWith({ data: null, error }) });
    const result = await auth.getState().resetPasswordForEmail(EMAIL);
    assert.equal(result.ok, false);
    assert.notEqual(result.message, M.unknown);
  }
});

test('mağaza/şifre sıfırlama: istisna (ör. güvenli depolama yazılamadı) yutulur: genel mesaj döner ve isBusy TAKILI KALMAZ', async () => {
  // auth-js, PKCE doğrulayıcısını kendi try bloğunun DIŞINDA yazar; depolama hatası isteği reddeder.
  const auth = bootAuth({ resetPasswordForEmail: resetWith(new Error('Oturum güvenli depolamaya yazılamadı.')) });
  const result = await auth.getState().resetPasswordForEmail(EMAIL);
  assert.deepEqual(result, { ok: false, message: M.unknown });
  assert.equal(auth.getState().isBusy, false, 'isBusy takılı kalırsa düğme sonsuza dek "Bekleyin…" olur');
});

test('mağaza/şifre sıfırlama: başarı mesajı yayında değişmez; redirectTo createURL çıktısıdır ve e-posta aynen iletilir', async () => {
  const auth = bootAuth({ resetPasswordForEmail: resetWith({ data: {}, error: null }) });
  const result = await auth.getState().resetPasswordForEmail(EMAIL);
  assert.deepEqual(result, { ok: true, message: E.RESET_SENT_MESSAGE });
  assert.deepEqual(resetWith.last, { email: EMAIL, options: { redirectTo: 'wortly://auth/reset' } });
  assert.equal(auth.getState().isBusy, false);
});

test('mağaza/şifre sıfırlama: Expo Go (exp://) adresi yalnızca geliştirmede, başarı mesajına uyarı ekler', async () => {
  const expoGo = 'exp://192.168.1.20:8081/--/auth/reset';
  const auth = bootAuth({ resetPasswordForEmail: resetWith({ data: {}, error: null }) });
  linking.createURL = () => expoGo;

  globalThis.__DEV__ = true;
  try {
    const dev = await auth.getState().resetPasswordForEmail(EMAIL);
    assert.deepEqual(dev, { ok: true, message: `${E.RESET_SENT_MESSAGE} ${E.DEV_EXPO_GO_REDIRECT_NOTE}` });
    assert.equal(resetWith.last.options.redirectTo, expoGo, 'adres değiştirilmez; yalnızca uyarılır');
  } finally {
    globalThis.__DEV__ = false;
  }
  const release = await auth.getState().resetPasswordForEmail(EMAIL);
  assert.deepEqual(release, { ok: true, message: E.RESET_SENT_MESSAGE }, 'yayında uyarı yok');

  globalThis.__DEV__ = true;
  try {
    linking.createURL = (p) => `wortly://${p}`;
    const devBuild = await auth.getState().resetPasswordForEmail(EMAIL);
    assert.deepEqual(devBuild, { ok: true, message: E.RESET_SENT_MESSAGE }, 'wortly:// (geliştirme derlemesi) izinli listede: uyarı yok');
  } finally {
    globalThis.__DEV__ = false;
  }
});

test('mağaza/giriş ve kayıt: önceki mesajlar korunur, ek olarak sınırlar ve ağ hatası ayırt edilir', async () => {
  const signInWith = (error) => async () => ({ data: { session: null }, error });
  const cases = [
    [apiError('Invalid login credentials', 400, 'invalid_credentials'), 'E-posta veya şifre hatalı.'],
    [apiError('Email not confirmed', 400, 'email_not_confirmed'), 'Önce e-posta adresini doğrulamalısın.'],
    [apiError('Request rate limit reached', 429, 'over_request_rate_limit'), 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.'],
    [{ name: 'AuthRetryableFetchError', message: 'Network request failed', status: 0 }, M.network],
  ];
  for (const [error, message] of cases) {
    const auth = bootAuth({ signInWithPassword: signInWith(error), signUp: signInWith(error) });
    assert.deepEqual(await auth.getState().signIn(EMAIL, 'sifre-1234'), { ok: false, message });
    assert.deepEqual(await auth.getState().signUp(EMAIL, 'sifre-1234'), { ok: false, message });
    assert.equal(auth.getState().isBusy, false);
  }
  const auth = bootAuth({ signUp: signInWith(apiError('email rate limit exceeded', 429, 'over_email_send_rate_limit')) });
  assert.deepEqual(await auth.getState().signUp(EMAIL, 'sifre-1234'), { ok: false, message: M['email-rate-limited'] });
});

// ─── Kütüphanenin KORUMASIZ davranışı (neden utils/secure-crypto.ts gerekli) ──────────────────────────────────
// Bu bölüm yalnızca supabase-js'in tek başına ne yaptığını sabitler. Uygulama artık güvenli kriptoyu kurar ve S256 olmayan
// istekleri ağa göndermez; kanıtlar tests/secure-crypto.test.js içindedir.

/** Gerçek supabase-js ile resetPasswordForEmail; sahte fetch istek gövdesini yakalar. Ağ YOK. */
async function startRecovery(cryptoValue) {
  const { createClient } = require('@supabase/supabase-js');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const warn = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args.join(' '));
  Object.defineProperty(globalThis, 'crypto', { value: cryptoValue, configurable: true, writable: true });
  try {
    const store = new Map();
    let body = null;
    const client = createClient('https://fake-ref.supabase.co', 'sb_publishable_fake', {
      auth: {
        flowType: 'pkce', persistSession: true, autoRefreshToken: false, detectSessionInUrl: false,
        storage: { getItem: async (k) => store.get(k) ?? null, setItem: async (k, v) => { store.set(k, v); }, removeItem: async (k) => { store.delete(k); } },
      },
      global: { fetch: async (_url, init) => { body = JSON.parse(init.body); return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }); } },
    });
    await client.auth.resetPasswordForEmail(EMAIL, { redirectTo: 'wortly://auth/reset' });
    const entry = [...store.entries()].find(([key]) => key.includes('code-verifier'));
    const verifier = entry ? String(JSON.parse(entry[1])).split('/')[0] : null;
    return { body, verifier, warnings };
  } finally {
    console.warn = warn;
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
  }
}

test('PKCE kontrol: WebCrypto VARKEN (Node) code_challenge SHA-256 (s256) olur ve doğrulayıcıdan farklıdır', async () => {
  const { body, verifier, warnings } = await startRecovery(realCrypto);
  assert.equal(body.code_challenge_method, 's256');
  assert.notEqual(body.code_challenge, verifier);
  assert.deepEqual(warnings, []);
});

test('KÜTÜPHANE DAVRANIŞI (korumasız): WebCrypto YOKKEN supabase-js tek başına "plain" gönderir ve doğrulayıcıyı Math.random\'dan üretebilir', async () => {
  // Metro'daki "WebCrypto API is not supported. Code challenge method will default to use plain instead of sha256." uyarısının nedeni.
  // Uygulamadaki çözüm: utils/secure-crypto.ts (expo-crypto ile kurulum + S256 olmayan isteği ağa göndermeyen koruma).
  const withoutSubtle = await startRecovery({ getRandomValues: (array) => realCrypto.getRandomValues(array) });
  assert.equal(withoutSubtle.body.code_challenge_method, 'plain');
  assert.equal(withoutSubtle.body.code_challenge, withoutSubtle.verifier, 'plain: challenge = doğrulayıcının kendisi');
  assert.match(withoutSubtle.warnings.join('\n'), /WebCrypto API is not supported/);

  // Global crypto hiç yoksa doğrulayıcı Math.random'dan türetilir (CSPRNG değil): kütüphane bu durumda sessiz davranır.
  const mathRandom = Math.random;
  Math.random = () => 0;
  try {
    const noCrypto = await startRecovery(undefined);
    assert.equal(noCrypto.body.code_challenge_method, 'plain');
    assert.equal(noCrypto.verifier, 'A'.repeat(56), 'doğrulayıcı Math.random çıktısından türemiş');
  } finally {
    Math.random = mathRandom;
  }
});
