// "Tipik Kullanım Kalıpları" (A1–B2). Saf arama mantığı; ağ/depolama yok.
//
// Eşleştirme:
//   • A1/A2/B1 → KİMLİKTEN BAĞIMSIZ: "seviye + normalize edilmiş artikel/Almanca yazılış" (constants/patterns-a1|a2|b1.ts;
//     anahtar örn. 'der Kaffee', 'helfen'). Kelimenin seviyesi `topicId` ile bulunan konusunun seviyesidir.
//   • Üst seviyede tekrar eden kelime: kendi seviyesinde kalıbı yoksa, AYNI artikel + AYNI yazılışa sahip daha düşük seviyedeki
//     kelimenin kalıbı devralınır (en yakın alt seviye önce). Anlam belirsizse kart GİZLİ kalır; ayrıntı: aşağıdaki "Devralma kuralı".
//   • B2 → mevcut sabit kelime kimliği (constants/b2-vertrag-patterns.ts pilot + constants/patterns-b2.ts); davranış değişmedi.
//
// Normalizasyon: Unicode NFC, baş/son boşluk temizliği, art arda boşluklar tek boşluk, büyük/küçük harf yok sayılır.
// ä/ö/ü/ß başka harflere DÖNÜŞTÜRÜLMEZ ("schon" ≠ "schön", "Straße" ≠ "Strasse"). Artikel anahtarın parçasıdır: "essen"
// (fiil) ile "das Essen" (isim) ya da "stolz" (sıfat) ile "der Stolz" (isim) karışmaz.
// Aynı seviyede aynı yazılış birden fazla konuda geçiyorsa, anahtar sonuna " @konu-kimliği" eklenerek yalnızca o konuya bağlanabilir.
//
// Devralma kuralı (aynı yazılış farklı anlamlara gelebileceği için KATI): kalıp yalnızca şu koşulların HEPSİ sağlanırsa devralınır —
//   1. kaynak seviyede (kalıbın yazıldığı seviye) bu yazılışta tam bir katalog kelimesi vardır (değilse "ambiguous-source"),
//   2. hedef seviyede bu yazılışta birden fazla kelime yoktur (değilse "ambiguous-target"),
//   3. hedef kelimenin Türkçe anlamları, kaynak kelimenin TÜM Türkçe anlamlarını kapsar (değilse "meaning-differs";
//      hedefin anlamı bilinmiyorsa "no-meaning"). Parantez içi açıklamalar anlam sayılmaz; hedefte ek olarak ayrı anlam adayıdır.
// Kullanıcının eklediği kelimeler hiçbir kalıp almaz.
import { B2_VERTRAG_PATTERNS, type WordPattern } from '../constants/b2-vertrag-patterns';
import { A1_PATTERNS } from '../constants/patterns-a1';
import { A2_PATTERNS } from '../constants/patterns-a2';
import { B1_PATTERNS } from '../constants/patterns-b1';
import { B2_PATTERNS } from '../constants/patterns-b2';
import { ALL_TOPICS } from '../constants/topics';

/** İlk pilot konu (B2 · İş Sözleşmesi & Koşullar); veri dosyası değişmeden korunur. */
export const PATTERN_PILOT_TOPIC_ID = 'b2-vertrag';

export type PatternLevel = 'A1' | 'A2' | 'B1' | 'B2';
export type SpellingPatternLevel = 'A1' | 'A2' | 'B1';

type PatternTable = Readonly<Record<string, readonly WordPattern[]>>;

/** Kalıp aramasında kullanılan kelime bilgisi (hepsi isteğe bağlı; eksikler kimlikten katalogdan tamamlanır). */
export interface PatternWordRef {
  id?: string | null;
  german?: string | null;
  article?: string | null;
  topicId?: string | null;
  /** Türkçe anlam (devralma kuralında kaynak anlamlarla karşılaştırılır; eksikse kimlikten katalogdan tamamlanır). */
  turkish?: string | null;
  /** Kullanıcının kendi eklediği kelime: yerleşik katalog kalıpları gösterilmez. */
  isCustom?: boolean | null;
}

const NONE: readonly WordPattern[] = [];
const hasOwn = (object: object, key: string): boolean => Object.prototype.hasOwnProperty.call(object, key);

/** NFC + baş/son boşluk temizliği + boşlukları teke indirme + büyük/küçük harf yok sayma. Harf dönüşümü (ä→a, ß→ss) YAPMAZ. */
export function normalizePatternSpelling(value: string | null | undefined): string {
  return (value ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Anahtar: "artikel + Almanca yazılış" (artikelsiz kelimede yalnızca yazılış), normalize edilmiş. */
export function patternSpellingKey(article: string | null | undefined, german: string | null | undefined): string {
  return normalizePatternSpelling(`${article ?? ''} ${german ?? ''}`);
}

/** Veri anahtarını ("der Kaffee" ya da "der Kaffee @a1-yiyecekler") normalize anahtar ve isteğe bağlı konu kimliğine ayırır. */
export function parsePatternKey(raw: string): { key: string; topicId: string | null } {
  const at = raw.lastIndexOf(' @');
  if (at === -1) return { key: patternSpellingKey(null, raw), topicId: null };
  return { key: patternSpellingKey(null, raw.slice(0, at)), topicId: raw.slice(at + 2).trim() || null };
}

interface IndexEntry { generic: readonly WordPattern[] | null; byTopic: Map<string, readonly WordPattern[]> }

export interface CatalogWordInfo { german: string; article: string; topicId: string; turkish?: string }

/** Devralma kuralı için katalog kaydı. */
export interface CatalogWordEntry { level: string; article: string; german: string; turkish?: string; topicId?: string }

const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2'] as const;

export type PatternSource = 'own' | 'inherited' | 'none' | 'ambiguous';
export type PatternAmbiguity = 'ambiguous-source' | 'ambiguous-target' | 'meaning-differs' | 'no-meaning';

export interface PatternInspection {
  patterns: readonly WordPattern[];
  source: PatternSource;
  /** Devralındıysa kalıbın yazıldığı seviye. */
  fromLevel?: string;
  /** source === 'ambiguous' ise kartın neden gizlendiği. */
  reason?: PatternAmbiguity;
}

export interface PatternResolverConfig {
  /** A1/A2/B1: yazılış anahtarlı veri (seviye başına). */
  spelling: Partial<Record<SpellingPatternLevel, PatternTable>>;
  /** B2: kelime kimliği anahtarlı veri (mevcut davranış). */
  byId: PatternTable;
  /** topicId → seviye. */
  topicLevels: ReadonlyMap<string, string>;
  /** Yalnızca kimlik verilmişse kelimenin yazılışını/konusunu bulmak için (katalog). */
  wordInfo?: (id: string) => CatalogWordInfo | undefined;
  /**
   * Devralma kuralı için katalog kelimeleri (tembel çağrılır). Verilmezse üst seviyede devralma KAPALIDIR
   * (anlam doğrulanamaz → kart gizli kalır).
   */
  catalog?: () => Iterable<CatalogWordEntry>;
}

export interface PatternResolver {
  get(input: string | PatternWordRef | null | undefined): readonly WordPattern[];
  /** `get` ile aynı sonuç + kalıbın kaynağı (kendi seviyesi / devralınan / belirsiz) ve gizlenme nedeni. */
  inspect(input: string | PatternWordRef | null | undefined): PatternInspection;
  /** Aynı seviyede normalize edilince çakışan (aynı konuya bağlanan) veri anahtarları; boş olmalıdır. */
  duplicates: readonly string[];
}

export function createPatternResolver(config: PatternResolverConfig): PatternResolver {
  const index = new Map<string, IndexEntry>();
  const duplicates: string[] = [];
  for (const level of Object.keys(config.spelling) as SpellingPatternLevel[]) {
    const table = config.spelling[level];
    if (!table) continue;
    for (const raw of Object.keys(table)) {
      const { key, topicId } = parsePatternKey(raw);
      const indexKey = `${level}|${key}`;
      const entry = index.get(indexKey) ?? { generic: null, byTopic: new Map<string, readonly WordPattern[]>() };
      if (topicId === null) {
        if (entry.generic) duplicates.push(`${level}: ${raw}`);
        else entry.generic = table[raw];
      } else if (entry.byTopic.has(topicId)) {
        duplicates.push(`${level}: ${raw}`);
      } else {
        entry.byTopic.set(topicId, table[raw]);
      }
      index.set(indexKey, entry);
    }
  }

  // Devralma kuralı için katalog dizini (tembel): `${seviye}|${normalize anahtar}` → o seviyedeki kelimelerin Türkçe anlamları.
  let catalogIndex: Map<string, Array<string | undefined>> | null = null;
  const wordsAt = (level: string, key: string): Array<string | undefined> => {
    if (!catalogIndex) {
      catalogIndex = new Map();
      for (const word of config.catalog ? config.catalog() : []) {
        const indexKey = `${word.level}|${patternSpellingKey(word.article, word.german)}`;
        const list = catalogIndex.get(indexKey);
        if (list) list.push(word.turkish);
        else catalogIndex.set(indexKey, [word.turkish]);
      }
    }
    return catalogIndex.get(`${level}|${key}`) ?? [];
  };

  const none: PatternInspection = { patterns: NONE, source: 'none' };
  const hidden = (reason: PatternAmbiguity): PatternInspection => ({ patterns: NONE, source: 'ambiguous', reason });

  /** Daha düşük seviyedeki aynı artikel+yazılışlı kelimenin kalıbını (en yakın alt seviye önce) KATI kurallarla devralır. */
  const inherit = (level: string, key: string, turkish: string | null | undefined): PatternInspection => {
    if (!config.catalog) return none; // anlam doğrulanamaz → devralma kapalı
    for (let i = LEVEL_ORDER.indexOf(level as (typeof LEVEL_ORDER)[number]) - 1; i >= 0; i -= 1) {
      const sourceLevel = LEVEL_ORDER[i];
      const entry = index.get(`${sourceLevel}|${key}`);
      if (!entry) continue;
      const sourceWords = wordsAt(sourceLevel, key);
      if (!entry.generic || sourceWords.length !== 1) return hidden('ambiguous-source');
      if (wordsAt(level, key).length > 1) return hidden('ambiguous-target');
      const sourceTurkish = sourceWords[0];
      if (typeof turkish !== 'string' || !turkish.trim() || typeof sourceTurkish !== 'string' || !sourceTurkish.trim()) return hidden('no-meaning');
      if (!turkishMeaningCovers(turkish, sourceTurkish)) return hidden('meaning-differs');
      return { patterns: entry.generic, source: 'inherited', fromLevel: sourceLevel };
    }
    return none;
  };

  const inspect = (input: string | PatternWordRef | null | undefined): PatternInspection => {
    if (input === null || input === undefined) return none;
    const ref: PatternWordRef = typeof input === 'string' ? { id: input } : input;
    // Kullanıcının kendi eklediği kelime hiçbir katalog kalıbı almaz.
    if (ref.isCustom === true) return none;
    // B2: mevcut kimlik tabanlı eşleşme (değişmedi).
    if (ref.id && hasOwn(config.byId, ref.id)) return { patterns: config.byId[ref.id] ?? NONE, source: 'own' };
    // Katalog aramasına yalnızca yazılış, konu ya da anlam eksikse (ör. salt kimlik verildiğinde) ihtiyaç vardır.
    const needsCatalog = ref.german == null || ref.topicId == null || ref.turkish == null;
    const info = needsCatalog && ref.id && config.wordInfo ? config.wordInfo(ref.id) : undefined;
    const german = ref.german ?? info?.german;
    if (!german) return none;
    const article = ref.article ?? info?.article ?? '';
    const topicId = ref.topicId ?? info?.topicId;
    if (!topicId) return none;
    const level = config.topicLevels.get(topicId);
    if (!level) return none;
    const key = patternSpellingKey(article, german);
    const entry = index.get(`${level}|${key}`);
    if (entry) {
      // Kendi seviyesinde kalıp varsa o gösterilir; yalnızca başka bir konuya bağlı kalıp varsa alt seviyeden DEVRALINMAZ (belirsiz → gizli).
      const own = entry.byTopic.get(topicId) ?? entry.generic;
      return own ? { patterns: own, source: 'own' } : hidden('ambiguous-target');
    }
    return inherit(level, key, ref.turkish ?? info?.turkish);
  };

  return { get: (input) => inspect(input).patterns, inspect, duplicates };
}

/** Türkçe küçük harfe çevirme (İ→i, I→ı); Intl/locale bağımlılığı yok. */
const turkishLower = (value: string): string => value.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();

/** "kahve", "tatil (izin)", "ne kadar; kaç" → birincil anlamlar (parantez dışı) ve parantez içi ek adaylar. */
function meaningSets(turkish: string): { primary: Set<string>; extras: Set<string> } {
  const split = (text: string): string[] =>
    text.split(/[,;/]/).map(part => turkishLower(part.normalize('NFC').replace(/\s+/g, ' ').trim())).filter(Boolean);
  const extras = new Set<string>();
  const outside = turkish.replace(/\(([^)]*)\)/g, (_match, inner: string) => {
    for (const part of split(inner)) extras.add(part);
    return ' ';
  });
  const primary = new Set(split(outside));
  if (primary.size === 0) for (const part of extras) primary.add(part);
  return { primary, extras };
}

/**
 * Hedef kelimenin Türkçe anlamları, kaynak kelimenin TÜM (parantez dışı) anlamlarını kapsıyor mu?
 * Tek ortak anlam yetmez: "sauer" (ekşi; kızgın) ile yalnızca "ekşi" anlamlı kayıt eşleşmez.
 */
export function turkishMeaningCovers(targetTurkish: string, sourceTurkish: string): boolean {
  const target = meaningSets(targetTurkish);
  const source = meaningSets(sourceTurkish);
  if (source.primary.size === 0) return false;
  for (const meaning of source.primary) if (!target.primary.has(meaning) && !target.extras.has(meaning)) return false;
  return true;
}

/** Seviye başına kalıp verisi (A1–B1: yazılış anahtarlı; B2: kimlik anahtarlı, pilot + diğer konular). Yalnızca okuma amaçlıdır. */
export const PATTERNS_BY_LEVEL: Readonly<Record<PatternLevel, PatternTable>> = {
  A1: A1_PATTERNS,
  A2: A2_PATTERNS,
  B1: B1_PATTERNS,
  B2: { ...B2_VERTRAG_PATTERNS, ...B2_PATTERNS },
};

let defaultResolver: PatternResolver | null = null;
let catalogWords: Map<string, CatalogWordInfo> | null = null;

function lookupCatalogWord(id: string): CatalogWordInfo | undefined {
  if (!catalogWords) {
    catalogWords = new Map();
    for (const topic of ALL_TOPICS) {
      for (const word of topic.words) catalogWords.set(word.id, { german: word.german, article: word.article, topicId: topic.id, turkish: word.turkish });
    }
  }
  return catalogWords.get(id);
}

function getDefaultResolver(): PatternResolver {
  if (!defaultResolver) {
    defaultResolver = createPatternResolver({
      spelling: { A1: A1_PATTERNS, A2: A2_PATTERNS, B1: B1_PATTERNS },
      byId: PATTERNS_BY_LEVEL.B2,
      topicLevels: new Map(ALL_TOPICS.map(topic => [topic.id, topic.level])),
      wordInfo: lookupCatalogWord,
      catalog: () => ALL_TOPICS.flatMap(topic => topic.words.map(word => ({ level: topic.level, article: word.article, german: word.german, turkish: word.turkish, topicId: topic.id }))),
    });
  }
  return defaultResolver;
}

/**
 * Kelimenin kalıpları. Kalıbı olmayan, bilinmeyen, anlamı belirsiz ya da kullanıcı eklediği kelime için BOŞ dizi döner (arayüz kartı
 * göstermez). Girdi bir kelime kimliği (dize) ya da kelime nesnesi olabilir. A1–B1'de eşleşme kimlikten bağımsızdır (seviye + yazılış)
 * ve kendi seviyesinde kalıbı olmayan kelime, daha düşük seviyedeki aynı kelimenin kalıbını (katı kurallarla) devralır.
 */
export function getWordPatterns(input: string | PatternWordRef | null | undefined): readonly WordPattern[] {
  return getDefaultResolver().get(input);
}

/**
 * Verilen seviyede kalıbı olan veri anahtarları. DİKKAT: A1–B1'de bunlar kelime kimliği değil, yazılış anahtarıdır
 * ('der Kaffee'); yalnızca B2'de kelime kimliğidir.
 */
export function getPatternWordIds(level: PatternLevel): string[] {
  return Object.keys(PATTERNS_BY_LEVEL[level]);
}

/** `getWordPatterns` ile aynı arama + kalıbın kaynağı (kendi / devralınan / belirsiz) ve gizlenme nedeni. */
export function inspectWordPatterns(input: string | PatternWordRef | null | undefined): PatternInspection {
  return getDefaultResolver().inspect(input);
}

/** Varsayılan veriyle normalize anahtar çakışmaları (boş olmalıdır). */
export function getPatternKeyDuplicates(): readonly string[] {
  return getDefaultResolver().duplicates;
}

/** Pilot konunun (b2-vertrag) kelime kimlikleri. */
export function getPilotWordIds(): string[] {
  return ALL_TOPICS.find(topic => topic.id === PATTERN_PILOT_TOPIC_ID)?.words.map(word => word.id) ?? [];
}
