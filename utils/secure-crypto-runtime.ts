// Uygulama bağlantısı: PKCE için güvenli kripto. utils/supabase.ts bunu içe aktarır; kurulum, Supabase istemcisi
// OLUŞTURULMADAN önce (modül yüklenirken) yapılır. Mantık utils/secure-crypto.ts içindedir (saf, testli).
import {
  createPkceGuardFetch, createSecureCryptoCheck, installSecureCrypto, type InstallResult, type SecureCryptoStatus,
} from './secure-crypto';
import { secureCryptoLoadError, secureCryptoSource } from './secure-crypto-source';

function install(): InstallResult {
  try {
    return installSecureCrypto(globalThis, secureCryptoSource);
  } catch {
    // Kurulamadı (ör. `crypto` yeniden tanımlanamıyor): hiçbir yedek yok; PKCE akışları durur.
    return { provider: 'none' };
  }
}

export const secureCryptoInstall: InstallResult = install();

/** Cihazda kanıtlar: RFC 7636 test vektörü + rastgelelik. Sonuç saklanır. Başarısızsa PKCE akışı başlatılmaz. */
export const ensureSecureCrypto: () => Promise<SecureCryptoStatus> = createSecureCryptoCheck(globalThis);

/** Supabase istemcisinin `global.fetch`'i: global fetch ÇAĞRI ANINDA çözülür; S256 olmayan PKCE isteği ağa gitmez. */
export const pkceGuardFetch: typeof fetch = createPkceGuardFetch((input, init) => globalThis.fetch(input, init));

// Geliştirme: Metro'da durum görünür (e-posta göndermeden doğrulama). Gizli değer içermez.
if (typeof __DEV__ !== 'undefined' && __DEV__) {
  void ensureSecureCrypto().then((status) => {
    if (status.ok) console.log(`[Wortly] PKCE güvenli kripto hazır: SHA-256 (S256), kaynak: ${secureCryptoInstall.provider}.`);
    else {
      // Kaynak yoksa (provider 'none') çoğunlukla bu derleme expo-crypto yerel modülünü içermiyordur (eski/yenilenmemiş native derleme).
      const hint = secureCryptoInstall.provider === 'none'
        ? ` İpucu: bu native derlemede ExpoCrypto olmayabilir; native uygulamayı yeniden derle.${secureCryptoLoadError ? ` Yükleme hatası: ${secureCryptoLoadError}` : ''}`
        : '';
      console.warn(`[Wortly] PKCE güvenli kripto KULLANILAMIYOR (${status.reason}, kaynak: ${secureCryptoInstall.provider}); şifre sıfırlama ve kayıt isteği ağa gönderilmez.${hint}`);
    }
  });
}
