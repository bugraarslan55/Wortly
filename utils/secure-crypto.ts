// PKCE için güvenli kripto (saf; RN/Expo içe aktarmaz — kaynaklar enjekte edilir, testlidir).
//
// Sorun: supabase-js, doğrulayıcı için `crypto.getRandomValues`, SHA-256 için `crypto.subtle.digest` kullanır. Hermes/React Native'de
// ikisi de yoktur; kütüphane SESSİZCE (1) code_challenge_method=plain gönderir (challenge = doğrulayıcının kendisi) ve global
// `crypto` hiç yoksa (2) doğrulayıcıyı Math.random'dan üretir. Burada üç katman bunu kapatır:
//   1. installSecureCrypto: yerel CSPRNG ve SHA-256 (expo-crypto) ile `crypto.getRandomValues` + `crypto.subtle.digest` sağlar.
//   2. createSecureCryptoCheck: kurulumu cihazda doğrular (RFC 7636 test vektörü kesin kanıttır; rastgelelik yalnızca bir SAĞLIK
//      denetimidir, kaynağın CSPRNG olduğunu kanıtlamaz); başarısızsa akış başlamaz.
//   3. createPkceGuardFetch: S256 olmayan (plain / yanlış biçimli challenge) hiçbir PKCE isteği ağa GİTMEZ. Kütüphane içinde
//      başka bir sessiz düşüş olsa bile son kapıdır.
// Güvenli kripto yoksa yedek yok: `Math.random` ya da `plain` ASLA kullanılmaz; akış güvenli biçimde durur.

export type IntegerTypedArray =
  | Int8Array | Uint8Array | Uint8ClampedArray | Int16Array | Uint16Array | Int32Array | Uint32Array;

/** Yerel (native) kripto kaynağı. `getRandomValues` yerel CSPRNG olmalıdır; Math.random tabanlı bir yedek KABUL EDİLMEZ. */
export interface CryptoSource {
  getRandomValues<T extends IntegerTypedArray>(array: T): T;
  /** SHA-256 özeti (algoritma sabittir). `data`, ofset içermeyen kendi ArrayBuffer'ına sahip taze bir kopyadır. */
  sha256(data: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer | ArrayBufferView>;
}

export type CryptoProvider = 'platform' | 'native-source' | 'none';
export interface InstallResult { provider: CryptoProvider }

/** WebCrypto belirtimi: tek çağrıda en fazla 65536 bayt. */
const MAX_RANDOM_BYTES = 65536;
const SHA256_BYTES = 32;

const read = (target: object, key: string): unknown => Reflect.get(target, key);
const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;

function namedError(name: string, message: string): Error {
  const error = new Error(message);
  error.name = name;
  return error;
}

function isIntegerTypedArray(value: unknown): value is IntegerTypedArray {
  return value instanceof Int8Array || value instanceof Uint8Array || value instanceof Uint8ClampedArray
    || value instanceof Int16Array || value instanceof Uint16Array
    || value instanceof Int32Array || value instanceof Uint32Array;
}

function toBytes(data: unknown): Uint8Array {
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  throw new TypeError('crypto.subtle.digest: veri bir ArrayBuffer ya da typed array olmalı');
}

function algorithmName(algorithm: unknown): string | null {
  if (typeof algorithm === 'string') return algorithm.toUpperCase();
  if (isObject(algorithm)) {
    const name = read(algorithm, 'name');
    return typeof name === 'string' ? name.toUpperCase() : null;
  }
  return null;
}

/** Kaynağın çıktısını doğrular ve taze bir ArrayBuffer olarak döndürür (32 bayt değilse reddeder). */
function toSha256Buffer(output: ArrayBuffer | ArrayBufferView): ArrayBuffer {
  const bytes = ArrayBuffer.isView(output) ? new Uint8Array(output.buffer, output.byteOffset, output.byteLength) : new Uint8Array(output);
  if (bytes.length !== SHA256_BYTES) throw new Error('SHA-256 sonucu 32 bayt değil');
  const copy = new ArrayBuffer(SHA256_BYTES);
  new Uint8Array(copy).set(bytes);
  return copy;
}

/**
 * Yalnızca eksik olan parçaları tamamlar: platform tam bir WebCrypto (getRandomValues + subtle.digest) sunuyorsa (Node, web)
 * hiçbir şeye dokunulmaz. Kaynak yoksa ve platform eksikse HİÇBİR ŞEY kurulmaz (yarım/güvensiz crypto bırakılmaz); bu durumda
 * `createPkceGuardFetch` PKCE isteklerini durdurur.
 */
export function installSecureCrypto(target: object, source: CryptoSource | null): InstallResult {
  const existing = read(target, 'crypto');
  const platformRandom = isObject(existing) ? read(existing, 'getRandomValues') : undefined;
  const platformSubtle = isObject(existing) ? read(existing, 'subtle') : undefined;
  const platformDigest = isObject(platformSubtle) ? read(platformSubtle, 'digest') : undefined;
  const randomFn = typeof platformRandom === 'function' ? platformRandom : null;
  const digestFn = typeof platformDigest === 'function' ? platformDigest : null;

  if (randomFn && digestFn) return { provider: 'platform' };
  if (!source) return { provider: 'none' };

  const getRandomValues = (array: unknown): unknown => {
    if (!isIntegerTypedArray(array)) throw new TypeError('crypto.getRandomValues: tamsayı tipli bir typed array gerekli');
    if (array.byteLength > MAX_RANDOM_BYTES) throw namedError('QuotaExceededError', 'crypto.getRandomValues: en fazla 65536 bayt');
    if (array.byteLength === 0) return array;
    if (randomFn) Reflect.apply(randomFn, existing, [array]);
    else source.getRandomValues(array);
    return array;
  };

  // `async`: eşzamanlı fırlatmalar ve doğrulama hataları söz reddine dönüşür (aksi halde söz sonsuza dek açık kalırdı).
  const digest = async (algorithm: unknown, data: unknown): Promise<ArrayBuffer> => {
    // Platform yalnızca getRandomValues eksikse buraya düşer; var olan digest olduğu gibi korunur (başka algoritmalar dahil).
    if (digestFn) return await Reflect.apply(digestFn, platformSubtle, [algorithm, data]);
    if (algorithmName(algorithm) !== 'SHA-256') throw namedError('NotSupportedError', 'crypto.subtle.digest: yalnızca SHA-256 desteklenir');
    // Yerel katmana ofsetsiz, yalnızca bu veriye ait taze bir kopya verilir (görünüm/byteOffset belirsizliği olmaz).
    return toSha256Buffer(await source.sha256(new Uint8Array(toBytes(data))));
  };

  // `subtle` YALNIZCA digest sunar. auth-js getClaims() `'subtle' in crypto` ile WebCrypto'yu algılar ve asimetrik JWT'lerde
  // importKey/verify bekler; bu kabukta yoktur. Uygulama getClaims KULLANMAZ (tests/secure-crypto.test.js bunu denetler); kullanılırsa
  // önce importKey/verify eklenmeli.
  const shim = Object.freeze({ getRandomValues, subtle: Object.freeze({ digest }) });
  Object.defineProperty(target, 'crypto', { value: shim, configurable: true, writable: true, enumerable: false });
  return { provider: 'native-source' };
}

// ─── Cihazda doğrulama ─────────────────────────────────────────────────────────────────────────────────────

export type SecureCryptoFailure =
  | 'text-encoder-missing' | 'btoa-missing' | 'webcrypto-missing' | 'random-failed' | 'sha256-failed';
export type SecureCryptoStatus = { ok: true } | { ok: false; reason: SecureCryptoFailure };

/** RFC 7636 Ek B: bilinen doğrulayıcı ve ona karşılık gelen S256 challenge. */
export const RFC7636_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
export const RFC7636_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

interface EncoderLike { encode(input: string): Uint8Array }

/** auth-js doğrulayıcıyı Uint32Array(56) ile ister; denetim de aynı boyutta yapılır. */
const VERIFIER_ELEMENTS = 56;
const zeroCount = (values: ArrayLike<number>): number => Array.from(values).filter((value) => value === 0).length;
const sameValues = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => a.length === b.length && Array.from(a).every((value, index) => value === b[index]);

async function runCheck(env: object): Promise<SecureCryptoStatus> {
  const textEncoder = read(env, 'TextEncoder');
  if (typeof textEncoder !== 'function') return { ok: false, reason: 'text-encoder-missing' };
  const btoa = read(env, 'btoa');
  if (typeof btoa !== 'function') return { ok: false, reason: 'btoa-missing' };
  const webCrypto = read(env, 'crypto');
  const getRandomValues = isObject(webCrypto) ? read(webCrypto, 'getRandomValues') : undefined;
  const subtle = isObject(webCrypto) ? read(webCrypto, 'subtle') : undefined;
  const digest = isObject(subtle) ? read(subtle, 'digest') : undefined;
  if (!isObject(webCrypto) || typeof getRandomValues !== 'function' || !isObject(subtle) || typeof digest !== 'function') {
    return { ok: false, reason: 'webcrypto-missing' };
  }

  // Rastgelelik SAĞLIK denetimi (kanıt değil): auth-js'in kullandığı boyutta (Uint32Array(56)) iki çekim yapılır. Çekimler
  // birbirinden farklı olmalı ve en fazla 1 öğe sıfır olabilir. Hiçbir şey yazmayan, sabit değer yazan ya da dizinin yalnızca bir
  // kısmını dolduran (ör. `length` bayt yerine `byteLength` bayt yazmayan) bir kaynak yakalanır. Meşru yanlış alarm olasılığı
  // (2+ öğenin sıfır gelmesi) yaklaşık 1e-16'dır. Güven, yerel CSPRNG'ye (expo-crypto) ve kaynak kodlarında Math.random'ın
  // bulunmamasına dayanır; bunlar sözleşme testleriyle korunur.
  try {
    const first = new Uint32Array(VERIFIER_ELEMENTS);
    const second = new Uint32Array(VERIFIER_ELEMENTS);
    Reflect.apply(getRandomValues, webCrypto, [first]);
    Reflect.apply(getRandomValues, webCrypto, [second]);
    if (zeroCount(first) > 1 || zeroCount(second) > 1 || sameValues(first, second)) return { ok: false, reason: 'random-failed' };
  } catch {
    return { ok: false, reason: 'random-failed' };
  }

  // SHA-256: auth-js'in generatePKCEChallenge adımlarının aynısı (TextEncoder → digest → String.fromCharCode → btoa → base64url).
  try {
    const encoder: EncoderLike = Reflect.construct(textEncoder, []);
    const hashed: unknown = await Reflect.apply(digest, subtle, ['SHA-256', encoder.encode(RFC7636_VERIFIER)]);
    if (!(hashed instanceof ArrayBuffer) && !ArrayBuffer.isView(hashed)) return { ok: false, reason: 'sha256-failed' };
    const bytes = ArrayBuffer.isView(hashed) ? new Uint8Array(hashed.buffer, hashed.byteOffset, hashed.byteLength) : new Uint8Array(hashed);
    const base64: unknown = Reflect.apply(btoa, undefined, [Array.from(bytes).map((byte) => String.fromCharCode(byte)).join('')]);
    if (typeof base64 !== 'string') return { ok: false, reason: 'sha256-failed' };
    const challenge = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return challenge === RFC7636_CHALLENGE ? { ok: true } : { ok: false, reason: 'sha256-failed' };
  } catch {
    return { ok: false, reason: 'sha256-failed' };
  }
}

/**
 * Cihazda doğrulama yapar. Yalnızca BAŞARI saklanır: geçici tek seferlik bir yerel hata, uygulama yeniden başlatılana dek kayıt ve
 * şifre sıfırlamayı kilitlemesin (başarısız sonuç her çağrıda yeniden denenir; denetim ucuzdur). Küreseller çağrı anında okunur.
 */
export function createSecureCryptoCheck(env: object): () => Promise<SecureCryptoStatus> {
  let success: Promise<SecureCryptoStatus> | null = null;
  return () => {
    if (success) return success;
    // runCheck beklenmedik şekilde fırlatırsa (ör. küresel bir getter) akış yine güvenli biçimde durur.
    const attempt = runCheck(env).catch((): SecureCryptoStatus => ({ ok: false, reason: 'webcrypto-missing' }));
    void attempt.then((status) => { if (status.ok) success = attempt; });
    return attempt;
  };
}

// ─── Son kapı: S256 olmayan PKCE isteği ağa gitmez ─────────────────────────────────────────────────────────

export const PKCE_BLOCKED_CODE = 'wortly_pkce_s256_required';
export const PKCE_BLOCKED_MESSAGE = 'PKCE code_challenge SHA-256 (S256) değil; istek ağa gönderilmedi.';

/** SHA-256 çıktısının (32 bayt) base64url'ü, dolgusuz: 43 karakter. */
const S256_CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

/** Bir kaynaktaki (gövde ya da sorgu) tüm `code_challenge_method` ve `code_challenge` değerleri; anahtarlar büyük/küçük harf duyarsızdır. */
interface ChallengeFields { methods: unknown[]; challenges: unknown[] }

const emptyFields = (): ChallengeFields => ({ methods: [], challenges: [] });
const unreadableFields = (): ChallengeFields => ({ methods: ['unreadable'], challenges: ['unreadable'] });

/** Anahtar adı bir challenge alanıysa değeri uygun listeye ekler. `null` (implicit akışın boş alanı) yok sayılır. */
function collect(fields: ChallengeFields, key: string, value: unknown): void {
  if (value === null) return;
  const lower = key.toLowerCase();
  if (lower === 'code_challenge_method') fields.methods.push(value);
  else if (lower === 'code_challenge') fields.challenges.push(value);
}

/** Çözülemeyen (bozuk yüzde-kodlu) bir anahtarın challenge alanı gibi görünüp görünmediği. */
function looksLikeChallengeKey(rawKey: string): boolean {
  return [rawKey, rawKey.replace(/%/g, ''), rawKey.replace(/%.{0,2}/g, '')].some((variant) => /code_challenge/i.test(variant));
}

function fromPairs(text: string): ChallengeFields {
  const fields = emptyFields();
  for (const pair of text.split('&')) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    const rawKey = pair.slice(0, eq).replace(/\+/g, ' ');
    let key: string;
    try {
      key = decodeURIComponent(rawKey);
    } catch {
      // Anahtar çözülemiyor: challenge alanına benziyorsa güvenli sayılmaz; ilgisiz bozuk çiftler (ör. serbest metin) yok sayılır.
      // "Benzer": ham metin, `%` işaretleri atılmış hali ya da `%` + sonraki ≤2 karakter atılmış hali code_challenge içerir
      // (ör. `code_challenge%zz`, `code%zz_challenge`, `code%_challenge`). Bu bozuk biçimleri ayrıştırıcılar farklı yorumlayabilir.
      if (looksLikeChallengeKey(rawKey)) return unreadableFields();
      continue;
    }
    const lower = key.toLowerCase();
    if (lower !== 'code_challenge_method' && lower !== 'code_challenge') continue;
    try {
      collect(fields, key, decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, ' ')));
    } catch {
      return unreadableFields();
    }
  }
  return fields;
}

function fromBody(body: unknown): ChallengeFields {
  if (typeof body !== 'string' || body === '') return emptyFields();
  const text = body.trim();
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(text);
      const fields = emptyFields();
      // Yalnızca üst düzey nesne anahtarları challenge sayılır (auth-js düz bir JSON nesnesi gönderir); diziler challenge taşımaz.
      if (isObject(parsed) && !Array.isArray(parsed)) for (const key of Object.keys(parsed)) collect(fields, key, read(parsed, key));
      return fields;
    } catch {
      // Okunamayan gövde "code_challenge" içeriyorsa güvenli sayılmaz (büyük/küçük harf fark etmez).
      return /code_challenge/i.test(body) ? unreadableFields() : emptyFields();
    }
  }
  return fromPairs(text);
}

const isValidMethod = (value: unknown): boolean => typeof value === 'string' && value.toLowerCase() === 's256';
const isValidChallenge = (value: unknown): boolean => typeof value === 'string' && S256_CHALLENGE.test(value);

/** Supabase Auth uçları (`/auth/v1/...`). Gövde yalnızca bunlarda incelenir; diğer trafik (rest, functions, storage) gövdesine dokunulmaz. */
const isAuthEndpoint = (url: string): boolean => /\/auth\/v1\//i.test(url.split(/[?#]/, 1)[0] ?? '');

/**
 * İstek PKCE challenge taşımıyorsa ya da S256 ve biçimi geçerliyse true. Challenge taşıyan HER kaynak (gövde, sorgu) hem yöntemi hem
 * challenge'ı içermeli ve hepsi geçerli olmalıdır; birini gizleyerek, bölerek ya da anahtar harflerini değiştirerek geçiş yapılamaz.
 * Sorgu dizisi her adreste denetlenir; GÖVDE yalnızca `/auth/v1/` uçlarında okunur ve yalnızca dize olarak (auth-js yalnızca JSON
 * dizesi gönderir). Auth dışı gövdeler (ör. PostgREST toplu kaydı) asla ayrıştırılmaz: serbest metin yanlış engellemeye yol açmasın.
 */
export function isSafePkceRequest(url: string, body: unknown): boolean {
  const queryAt = url.indexOf('?');
  const hashAt = url.indexOf('#');
  const query = queryAt === -1 ? '' : url.slice(queryAt + 1, hashAt > queryAt ? hashAt : undefined);
  const sources = [fromPairs(query), isAuthEndpoint(url) ? fromBody(body) : emptyFields()];
  return sources.every(({ methods, challenges }) => (
    (methods.length === 0 && challenges.length === 0)
    || (methods.length > 0 && challenges.length > 0 && methods.every(isValidMethod) && challenges.every(isValidChallenge))
  ));
}

function urlOf(input: string | URL | Request): string {
  if (typeof input === 'string') return input;
  if ('url' in input) return input.url;
  return String(input);
}

/** Auth uçlarına yalnızca dize (ya da boş) gövdeli, dize URL'li istek gider: auth-js başka biçim kullanmaz, okunamayan gövde güvenli sayılmaz. */
function isReadableAuthRequest(input: string | URL | Request, body: unknown): boolean {
  if (typeof input !== 'string' && 'url' in input) return false;
  return body === undefined || body === null || typeof body === 'string';
}

function blockedResponse(): Response {
  return new Response(JSON.stringify({ error_code: PKCE_BLOCKED_CODE, msg: PKCE_BLOCKED_MESSAGE }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Supabase istemcisinin `global.fetch`'i. PKCE isteği S256 değilse AĞA GİTMEZ: auth-js, hata kodu `PKCE_BLOCKED_CODE` olan
 * normal bir API hatası görür (bekleyen doğrulayıcıyı kendi temizler); kullanıcı güvenli bir hata mesajı alır.
 * Kapsam: `/auth/v1/` uçlarında (a) challenge alanları (anahtar harfi fark etmez) ve (b) okunamayan gövde türleri / Request girdisi.
 * Auth dışındaki trafik (rest, functions, storage) yalnızca URL sorgusundaki challenge için denetlenir.
 * Kapsam DIŞI: URL üreten ama fetch çağırmayan yollar (signInWithOAuth, linkIdentity); uygulama bunları kullanmaz.
 */
export function createPkceGuardFetch(base: typeof fetch): typeof fetch {
  return async (input, init) => {
    const url = urlOf(input);
    const body = init?.body;
    if (isAuthEndpoint(url) && !isReadableAuthRequest(input, body)) return blockedResponse();
    if (!isSafePkceRequest(url, body)) return blockedResponse();
    return base(input, init);
  };
}
