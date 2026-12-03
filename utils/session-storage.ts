// Supabase oturum depolaması (auth.storage). Native'de oturum değerleri cihaz anahtarlığında (SecureStore) PARÇALI tutulur;
// web'de (SecureStore yok) veya güvenli depolama verilmediğinde mevcut AsyncStorage davranışı aynen kalır.
// Saf modül: depolamalar enjekte edilir, testlidir.
//
// Güvenlik kuralları:
//  - Hiçbir değer, anahtar veya belirteç loglanmaz; hata mesajlarına yazılmaz.
//  - Yazma atomiktir: yeni parçalar tamamlanmadan eski oturum bozulmaz (meta, en son ve yeni kimlikle güncellenir).
//  - Geçiş tek seferliktir ve doğrulanmadan eski kopya silinmez: yazılamazsa oturum AsyncStorage'da kalır, kullanıcı çıkmaz.
//  - Yeniden kurulumda iOS anahtarlığındaki eski oturum, işaret (AsyncStorage) yoksa silinir.

export interface SecureItemStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export interface PlainItemStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface SupabaseStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface SessionStorageOptions {
  /** Güvenli depolama (native). null/undefined ise (web) yalnızca `plain` kullanılır. */
  secure?: SecureItemStore | null;
  /** Düz depolama (AsyncStorage). Native'de yalnızca eski oturumu geçirmek ve yeniden kurulum işareti için kullanılır. */
  plain: PlainItemStore;
  /** Supabase'in bu uygulama için kullandığı tüm anahtarlar (oturum + PKCE doğrulayıcısı). Yeniden kurulum temizliği için. */
  knownKeys: readonly string[];
  /** Parça boyutu (karakter). Varsayılan 512: UTF-8'de en fazla 1536 bayt; SecureStore'un ~2048 bayt sınırının altında. */
  chunkSize?: number;
  /** Test için; üretimde rastgele kimlik üretilir. */
  newId?: () => string;
}

/** Güvenli yazma/silme hatalarının kullanıcıya/çağırana giden metni. Değer veya anahtar İÇERMEZ. */
export const SESSION_WRITE_ERROR = 'Oturum güvenli depolamaya yazılamadı.';
export const SESSION_DELETE_ERROR = 'Oturum güvenli depolamadan silinemedi.';

/** Yeniden kurulum işareti: AsyncStorage'da yoksa uygulama yeniden kurulmuş (ya da ilk kez çalışıyor) demektir. */
export const SESSION_MARKER_KEY = '@wortly:secure-session-v1';

const DEFAULT_CHUNK = 512;
const SAFE_KEY_CHARS = /[^A-Za-z0-9._-]/g;
const ID_PATTERN = /^[a-z0-9]{6,40}$/;
const MAX_PARTS = 10000;

interface Meta {
  n: number;
  id: string;
}

const defaultId = () => `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

/**
 * Değeri en fazla `size` karakterlik parçalara böler. Yüksek vekil çifti (surrogate pair) iki parçaya bölünmez; böylece
 * parçalar birleştirildiğinde değer bayt bayt aynı kalır (emoji ve bazı Türkçe dışı karakterler dahil).
 */
export function splitChunks(value: string, size: number = DEFAULT_CHUNK): string[] {
  const parts: string[] = [];
  let start = 0;
  while (start < value.length) {
    let end = Math.min(start + size, value.length);
    const last = value.charCodeAt(end - 1);
    if (end < value.length && end - 1 > start && last >= 0xd800 && last <= 0xdbff) end -= 1;
    parts.push(value.slice(start, end));
    start = end;
  }
  return parts.length > 0 ? parts : [''];
}

export function createSessionStorage(options: SessionStorageOptions): SupabaseStorageLike {
  const secure = options.secure ?? null;
  const plain = options.plain;
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK;
  const newId = options.newId ?? defaultId;
  let ready: Promise<void> | null = null;

  const safe = (key: string) => key.replace(SAFE_KEY_CHARS, '_');
  const metaKey = (key: string) => `${safe(key)}.meta`;
  const partKey = (key: string, id: string, index: number) => `${safe(key)}.${id}.${index}`;

  // Bozuk ya da okunamayan meta, yokmuş gibi davranılır (belirteç uydurulmaz).
  async function readMeta(key: string): Promise<Meta | null> {
    if (!secure) return null;
    const raw = await secure.getItemAsync(metaKey(key));
    if (raw === null) return null;
    try {
      const parsed = JSON.parse(raw) as { n?: unknown; id?: unknown };
      if (
        typeof parsed.id === 'string' && ID_PATTERN.test(parsed.id)
        && typeof parsed.n === 'number' && Number.isInteger(parsed.n) && parsed.n >= 1 && parsed.n <= MAX_PARTS
      ) {
        return { n: parsed.n, id: parsed.id };
      }
    } catch {
      // Ayrıştırılamayan meta yok sayılır; ham içerik hiçbir yerde loglanmaz.
    }
    return null;
  }

  async function readSecure(key: string): Promise<string | null> {
    const meta = await readMeta(key);
    if (!meta || !secure) return null;
    const parts: string[] = [];
    for (let index = 0; index < meta.n; index += 1) {
      const part = await secure.getItemAsync(partKey(key, meta.id, index));
      if (part === null) return null; // Eksik parça: oturum yok sayılır.
      parts.push(part);
    }
    return parts.join('');
  }

  // Eski kimliğe ait parçaları siler; hataları yutar (yeni meta zaten geçerli).
  async function deleteGeneration(key: string, meta: Meta): Promise<void> {
    if (!secure) return;
    for (let index = 0; index < meta.n; index += 1) {
      await secure.deleteItemAsync(partKey(key, meta.id, index)).catch(() => undefined);
    }
  }

  async function writeSecure(key: string, value: string): Promise<void> {
    if (!secure) throw new Error(SESSION_WRITE_ERROR);
    const previous = await readMeta(key);
    const id = newId();
    const parts = splitChunks(value, chunkSize);
    try {
      for (let index = 0; index < parts.length; index += 1) {
        await secure.setItemAsync(partKey(key, id, index), parts[index]);
      }
      // Meta en son yazılır: yarım kalan yazımda eski oturum hâlâ geçerli kalır.
      await secure.setItemAsync(metaKey(key), JSON.stringify({ n: parts.length, id }));
    } catch {
      await deleteGeneration(key, { n: parts.length, id });
      throw new Error(SESSION_WRITE_ERROR);
    }
    if (previous && previous.id !== id) await deleteGeneration(key, previous);
  }

  // Bu anahtarın tüm güvenli kayıtlarını siler. Bir şey silinemezse hata fırlatır (oturum kapanmış sayılmaz).
  async function deleteSecure(key: string): Promise<void> {
    if (!secure) return;
    let failed = false;
    let meta: Meta | null = null;
    try {
      meta = await readMeta(key);
    } catch {
      failed = true;
    }
    if (meta) {
      for (let index = 0; index < meta.n; index += 1) {
        try {
          await secure.deleteItemAsync(partKey(key, meta.id, index));
        } catch {
          failed = true;
        }
      }
    }
    try {
      await secure.deleteItemAsync(metaKey(key));
    } catch {
      failed = true;
    }
    if (failed) throw new Error(SESSION_DELETE_ERROR);
  }

  // Yeniden kurulum/ilk çalıştırma: işaret yoksa, işaret yazıldıktan SONRA eski güvenli kayıtlar silinir.
  // İşaret yazılamazsa hiçbir şey silinmez (oturumu boş yere kapatmamak için).
  function initialize(): Promise<void> {
    if (!ready) {
      ready = (async () => {
        if (!secure) return;
        let marked: boolean;
        try {
          marked = (await plain.getItem(SESSION_MARKER_KEY)) !== null;
        } catch {
          return;
        }
        if (marked) return;
        try {
          await plain.setItem(SESSION_MARKER_KEY, '1');
        } catch {
          return;
        }
        for (const key of options.knownKeys) {
          await deleteSecure(key).catch(() => undefined);
        }
      })();
    }
    return ready;
  }

  return {
    async getItem(key) {
      if (!secure) return plain.getItem(key);
      await initialize();
      const stored = await readSecure(key);
      if (stored !== null) {
        await plain.removeItem(key).catch(() => undefined);
        return stored;
      }
      // Tek seferlik geçiş: eski AsyncStorage kopyası, güvenli kopya doğrulanmadan silinmez.
      const legacy = await plain.getItem(key);
      if (legacy === null) return null;
      try {
        await writeSecure(key, legacy);
        if ((await readSecure(key)) !== legacy) return legacy;
      } catch {
        return legacy; // Geçiş başarısız: oturum korunur, bir sonraki açılışta yeniden denenir.
      }
      await plain.removeItem(key).catch(() => undefined);
      return legacy;
    },

    async setItem(key, value) {
      if (!secure) return plain.setItem(key, value);
      await initialize();
      await writeSecure(key, value);
      await plain.removeItem(key).catch(() => undefined);
    },

    async removeItem(key) {
      if (!secure) return plain.removeItem(key);
      await initialize();
      await plain.removeItem(key).catch(() => undefined);
      await deleteSecure(key);
    },
  };
}
