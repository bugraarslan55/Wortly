import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createBlockedClient } from './blocked-client';
import { blockMessage, evaluateConnection, isProtectedBuild, type ConnectionVerdict } from './env-safety';
import { createSessionStorage } from './session-storage';
import { sessionSecureStore } from './session-secure-store';
// PKCE için güvenli kripto (crypto.getRandomValues + crypto.subtle.digest SHA-256; expo-crypto). Bu içe aktarma, istemci
// OLUŞTURULMADAN önce kurulumu yapar; S256 olmayan PKCE isteği ağa gitmez. Bkz. utils/secure-crypto.ts, docs/auth-links.md.
import { pkceGuardFetch } from './secure-crypto-runtime';

// Bu değişkenler Metro tarafından DERLEME SIRASINDA satır içine alınır (tam ifade olarak yazılmalıdır).
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const buildProfile = process.env.EXPO_PUBLIC_BUILD_PROFILE;
const appEnv = process.env.EXPO_PUBLIC_APP_ENV;
const productionRefs = process.env.EXPO_PUBLIC_PRODUCTION_PROJECT_REFS;
const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
// EAS'ın derleme sırasında verdiği profil adı (app.config.js → extra.buildProfile). EAS dışı yerel derlemede yoktur.
const easProfile = (Constants.expoConfig?.extra as { buildProfile?: string | null } | undefined)?.buildProfile ?? null;

// Hiçbir ağ/depolama erişimi yapmadan, istemci OLUŞTURULMADAN ÖNCE verilir. Değerlendirme beklenmedik şekilde hata verirse:
// korumalı (geliştirme/preview) derlemede bağlantı engellenir; yayın derlemesinde engellenmez (kilitlenme riski yok).
function decide(): ConnectionVerdict {
  try {
    return evaluateConnection({ isDev, buildProfile, easProfile, url: supabaseUrl, hasKey: !!supabasePublishableKey, appEnv, productionRefs });
  } catch {
    if (isProtectedBuild({ isDev, buildProfile, easProfile })) {
      return { allow: false, mode: 'blocked', reason: 'guard-error', userMessage: blockMessage('guard-error') };
    }
    return { allow: true, mode: 'release', verified: false, reason: 'guard-error-release', userMessage: null };
  }
}

/** Bağlantı kararı: adres, anahtar veya proje kimliği İÇERMEZ; yalnızca neden kodu ve açıklama taşır. */
export const connectionVerdict: ConnectionVerdict = decide();
export const isConnectionBlocked = !connectionVerdict.allow;

if (__DEV__ && !connectionVerdict.allow) console.warn(`[Wortly] Supabase bağlantısı engellendi (${connectionVerdict.reason}). Ayrıntı: docs/dev-environment.md`);

// Supabase'in varsayılan oturum anahtarıyla aynı (sb-<proje>-auth-token). Yeniden kurulum temizliği de bu anahtarları bilir.
const sessionStorageKey = (() => {
  try {
    return `sb-${new URL(supabaseUrl ?? '').hostname.split('.')[0]}-auth-token`;
  } catch {
    return 'sb-wortly-auth-token';
  }
})();

// Native: oturum SecureStore'da (parçalı); web: AsyncStorage. Eski AsyncStorage oturumu tek seferlik taşınır.
const sessionStorage = createSessionStorage({
  secure: sessionSecureStore,
  plain: AsyncStorage,
  knownKeys: [sessionStorageKey, `${sessionStorageKey}-code-verifier`],
});

// Engelliyse GERÇEK istemci hiç oluşturulmaz (oturum depolaması da okunmaz).
export const supabase: SupabaseClient = connectionVerdict.allow
  ? createClient(supabaseUrl as string, supabasePublishableKey as string, {
    auth: {
      storage: sessionStorage,
      storageKey: sessionStorageKey,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // PKCE: e-posta bağlantıları ham belirteç yerine tek kullanımlık kod taşır; kod yalnızca akışı başlatan cihazın yerel
      // doğrulayıcısıyla değiştirilir (derin bağlantıyla başkasının oturumu açılamaz). Bkz. docs/auth-links.md.
      flowType: 'pkce',
    },
    // Son kapı: code_challenge_method S256 değilse (kütüphane WebCrypto yoksa sessizce "plain"e düşer) istek ağa gönderilmez.
    global: { fetch: pkceGuardFetch },
  })
  : (createBlockedClient() as SupabaseClient);

/**
 * Şifre yeniden doğrulaması için GEÇİCİ istemci. Oturumu hiçbir yere kalıcı yazmaz ve uygulamanın oturumuna dokunmaz.
 * Bağlantı engelliyse (geliştirme/preview koruması) null döner.
 */
export function createReauthClient(): SupabaseClient | null {
  if (!connectionVerdict.allow) return null;
  return createClient(supabaseUrl as string, supabasePublishableKey as string, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
