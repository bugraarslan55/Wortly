// Web ve Node: kaynak yok; platformun kendi WebCrypto'su kullanılır (tarayıcıda güvenli bağlam: https/localhost gerekir).
// Eksik/erişilemezse PKCE isteği `createPkceGuardFetch` tarafından ağa gönderilmeden durdurulur.
// Native (iOS/Android) karşılığı: secure-crypto-source.native.ts (expo-crypto).
import type { CryptoSource } from './secure-crypto';

export const secureCryptoSource: CryptoSource | null = null;

/** Native uyarlayıcıyla aynı dışa aktarma (yalnızca geliştirme günlüğü için). */
export const secureCryptoLoadError: string | null = null;
