// iOS/Android: PKCE için yerel kripto kaynağı expo-crypto'dur (iOS: SecRandomCopyBytes + CommonCrypto; Android: SecureRandom +
// MessageDigest). Yalnızca `getRandomValues` ve `digest` kullanılır; `getRandomBytes` KULLANILMAZ (geliştirmede Math.random'a düşer).
//
// expo-crypto'nun yerel modülü bu derlemede yoksa (bu pakedi içermeyen eski bir ikili), paketi içe aktarmak modül yüklenirken
// FIRLATIR. Uygulamanın açılışı çökmesin diye yükleme try/catch içindedir; kaynak yoksa null döner ve PKCE akışları (şifre
// sıfırlama, kayıt) güvenli biçimde durur. Oturum açma ve diğer işlevler etkilenmez.
import type * as ExpoCryptoModule from 'expo-crypto';
import type { CryptoSource } from './secure-crypto';

// Yalnızca GELİŞTİRMEDE saklanır (yayında null): eksik yerel modülün adı dev günlüğünde görünsün (ör. "Cannot find native module 'ExpoCrypto'").
let loadError: string | null = null;

function loadSource(): CryptoSource | null {
  try {
    const Crypto = require('expo-crypto') as typeof ExpoCryptoModule;
    if (typeof Crypto.getRandomValues !== 'function' || typeof Crypto.digest !== 'function') return null;
    return {
      getRandomValues: (array) => Crypto.getRandomValues(array),
      sha256: (data) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data),
    };
  } catch (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) loadError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

export const secureCryptoSource: CryptoSource | null = loadSource();
export const secureCryptoLoadError: string | null = loadError;
