// Supabase Auth hata yanıtlarının kullanıcıya gösterilecek Türkçe mesaja çevrilmesi (saf; ağ/depolama/RN erişimi yok).
//
// Sınıflandırma önce kararlı alanlara (`code`, `status`, `name`), sonra mesaj metnine bakar. Sunucunun kendi mesajı kullanıcıya
// ASLA gösterilmez: bazı yanıtlar e-posta adresini içerir (ör. `Email address "x" cannot be used as it is not authorized`).
//
// Neden gerekli: yerleşik e-posta servisi (varsayılan SMTP) yalnızca ekip üyesi adreslerine gönderir, saatte 2 e-posta ile sınırlıdır
// ve aynı kullanıcı için 60 saniyelik bekleme uygular. Bu üç durum önceden ya genel "bir hata oluştu" mesajına düşüyordu
// ("For security purposes, you can only request this after N seconds" ve "Email address not authorized" metinleri "rate limit"
// içermediği için) ya da neden belli olmuyordu; kullanıcı tekrar tekrar deneyip kotayı daha da tüketiyordu.

import { PKCE_BLOCKED_CODE } from './secure-crypto';

export type AuthErrorKind =
  | 'secure-crypto-unavailable'
  | 'invalid-credentials'
  | 'already-registered'
  | 'weak-password'
  | 'email-not-confirmed'
  | 'rate-limited'
  | 'email-rate-limited'
  | 'email-not-allowed'
  | 'email-invalid'
  | 'network'
  | 'unknown';

export const AUTH_ERROR_MESSAGES: Record<AuthErrorKind, string> = {
  'secure-crypto-unavailable': 'Bu cihazda güvenli doğrulama kullanılamıyor, işlem durduruldu. Uygulamayı yeniden başlatıp tekrar dene; sürerse uygulamayı güncelle.',
  'invalid-credentials': 'E-posta veya şifre hatalı.',
  'already-registered': 'Bu e-posta zaten kayıtlı.',
  'weak-password': 'Şifre en az 6 karakter olmalı.',
  'email-not-confirmed': 'Önce e-posta adresini doğrulamalısın.',
  'rate-limited': 'Çok fazla deneme yapıldı. Biraz sonra tekrar dene.',
  'email-rate-limited': 'Kısa sürede çok fazla e-posta isteği yapıldı. En az 1 dakika bekleyip tekrar dene; olmazsa bir saat sonra dene.',
  'email-not-allowed': 'Bu e-posta adresine şu an e-posta gönderilemiyor. Farklı bir adres dene.',
  'email-invalid': 'Geçerli bir e-posta adresi gir.',
  'network': 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.',
  'unknown': 'İşlem sırasında bir hata oluştu. Lütfen tekrar dene.',
};

export const RESET_SENT_MESSAGE = 'Şifre sıfırlama bağlantısı e-posta adresine gönderildi.';

/** Yalnızca geliştirmede (Expo Go) gösterilir; yayın derlemesinde asla. */
export const DEV_EXPO_GO_REDIRECT_NOTE =
  "Geliştirme notu: Expo Go adresi (exp://) Staging'in izinli yönlendirme listesinde olmayabilir; bu durumda e-postadaki bağlantı uygulamaya dönmez.";

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Hata nesnesinden (AuthError, Error ya da herhangi bir değer) bir alanı güvenle okur. */
function field(error: unknown, key: string): unknown {
  return typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined;
}

export function classifyAuthError(error: unknown): AuthErrorKind {
  const message = text(field(error, 'message')).toLowerCase();
  const code = text(field(error, 'code'));
  const status = field(error, 'status');
  const name = text(field(error, 'name'));

  // PKCE güvenli kripto yok: istek ağa gönderilmeden durduruldu (utils/secure-crypto.ts → createPkceGuardFetch).
  if (code === PKCE_BLOCKED_CODE) return 'secure-crypto-unavailable';

  // E-posta gönderim sınırları (saatlik kota ve kullanıcı başına 60 sn kuralı) → neden açıkça söylenir.
  if (
    code === 'over_email_send_rate_limit'
    || message.includes('email rate limit')
    || message.includes('you can only request this after')
  ) return 'email-rate-limited';
  if (
    status === 429
    || code === 'over_request_rate_limit'
    || code === 'over_sms_send_rate_limit'
    || message.includes('rate limit')
    || message.includes('too many requests')
  ) return 'rate-limited';

  // Varsayılan SMTP yalnızca ekip üyesi adreslerine gönderir.
  if (code === 'email_address_not_authorized' || (message.includes('email address') && message.includes('not authorized'))) {
    return 'email-not-allowed';
  }
  if (code === 'email_address_invalid' || message.includes('unable to validate email address')) return 'email-invalid';

  // auth-js, ağ hatalarını ve 502/503/504 yanıtlarını AuthRetryableFetchError olarak döndürür.
  if (name === 'AuthRetryableFetchError' || /network request failed|failed to fetch|network error/.test(message)) return 'network';

  // Önceden var olan mesaj tabanlı eşlemeler (davranış korunur).
  if (message.includes('invalid login credentials')) return 'invalid-credentials';
  if (message.includes('user already registered')) return 'already-registered';
  if (message.includes('password should be at least')) return 'weak-password';
  if (message.includes('email not confirmed')) return 'email-not-confirmed';
  return 'unknown';
}

/** Kullanıcıya gösterilecek metin: sunucunun mesajını içermez (adres sızdırmaz). */
export function authErrorMessage(error: unknown): string {
  return AUTH_ERROR_MESSAGES[classifyAuthError(error)];
}

/**
 * Expo Go'da `Linking.createURL` `exp://<adres>/--/…` üretir; bu adres Staging'in izinli listesindeki `wortly://auth/reset` ile
 * eşleşmez. GoTrue izinsiz adreste hata VERMEZ, e-postadaki bağlantıyı sessizce Site URL'ye yönlendirir; bu yüzden geliştirici
 * başarı mesajının altında uyarılır. Yayın derlemesinde (isDev=false) ve uygulamanın kendi şemasında/webde null döner.
 */
export function devRedirectNote(redirectTo: string, isDev: boolean): string | null {
  if (!isDev) return null;
  const match = /^([a-z][a-z0-9+.-]*):\/\//i.exec(redirectTo);
  if (!match) return null;
  const scheme = match[1]!.toLowerCase();
  return scheme === 'exp' || scheme === 'exps' ? DEV_EXPO_GO_REDIRECT_NOTE : null;
}
