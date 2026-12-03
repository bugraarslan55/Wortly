# Kimlik doğrulama derin bağlantıları (PKCE)

İstemci `flowType: 'pkce'` ile çalışır (`utils/supabase.ts`). `signUp` ve `resetPasswordForEmail`, istek anında cihazda bir **kod
doğrulayıcı** üretir (native'de SecureStore, web'de AsyncStorage; `utils/session-storage.ts`) ve yalnızca onun SHA-256 özetini
(`code_challenge`, yöntem `S256`) sunucuya gönderir. Hermes'te WebCrypto yoktur; bu yüzden güvenli rastgelelik ve SHA-256
`expo-crypto` ile sağlanır ve S256 olmayan istek ağa gönderilmez (bkz. "Güvenli kripto: S256 ve güvenli doğrulayıcı").
E-postadaki bağlantı ham belirteç değil, tek kullanımlık bir **kod** taşır; kod, o doğrulayıcıyla `exchangeCodeForSession` ile
değiştirilir.
Doğrulayıcı cihazdan hiç çıkmaz: başka bir uygulama veya site, kullanıcıya kendi (saldırganın) kodunu açtırsa da bu cihazda
oturum kurulamaz.

`store/auth.ts → handleAuthUrl` tek geçittir: URL önce `utils/auth-link.ts → parseAuthLink` ile süzülür; yalnızca geçerli
bağlantıda `exchangeCodeForSession` çağrılır. Uygulamada `setSession` kullanılmaz (`tests/auth-link.test.js` denetler).

## Kabul edilen bağlantılar
| Yol | İçerik | Üreten akış |
|---|---|---|
| `wortly://auth/callback?code=<kod>` | tek kullanımlık PKCE kodu | `signUp` → `emailRedirectTo` |
| `wortly://auth/reset?code=<kod>` | tek kullanımlık PKCE kodu | `resetPasswordForEmail` → `redirectTo` |

- Şema `app.json` içindeki `scheme` ile aynıdır (`APP_SCHEME`). `exp://`/`exps://` yalnızca `__DEV__`; web'de yalnızca
  uygulamanın kendi `window.location.origin` kökeni.
- **`access_token` / `refresh_token` taşıyan hiçbir bağlantı kabul edilmez** (yol ve tür ne olursa olsun, parça ya da sorgu).
  Belirteçle birlikte gelen kod da bağlantıyı geçersiz kılar. Yanlış yol, yüzde-kodlu/`..`/boşluklu yol, tekrarlanan anahtar,
  biçimi bozuk kod ve başka şema reddedilir; hiçbir oturum işlemi yapılmaz ve açık oturum değişmez.
- Şifre sıfırlamada yönlendirme, URL'ye değil kütüphanenin döndürdüğü `redirectType === 'recovery'` değerine bağlıdır
  (`resetPasswordForEmail` doğrulayıcıyı bu işaretle saklar).
- Aynı kod bir oturumda yalnızca bir kez gönderilir (layout ve `auth/callback` ekranı aynı bağlantıyı işleyebilir).

## E-postayı başka cihazda açmanın etkisi (PKCE'nin bilinçli bedeli)
Doğrulayıcı yalnızca isteği başlatan cihazda olduğundan:
- **Kayıt doğrulaması:** bağlantı başka cihazda/tarayıcıda açılırsa uygulama oturum açmaz. Supabase e-postayı sunucuda
  doğrular (bağlantıya dokunulduğunda); kullanıcı e-posta + parolasıyla giriş yapar. *(Staging'de uçtan uca denenmedi.)*
- **Şifre sıfırlama:** bağlantı başka cihazda açılırsa şifre belirlenemez; kullanıcı sıfırlamayı Wortly'nin kurulu olduğu
  cihazdan yeniden başlatmalıdır. Özel şema (`wortly://`) zaten yalnızca uygulamanın kurulu olduğu cihazda açılır; masaüstü
  e-posta istemcisinde bu bağlantı eskiden de çalışmıyordu. Önceden "başka cihazda uygulama kuruluysa oturum açılırdı"; artık
  açılmaz (güvenlik kazanımının karşılığı).
- **Yeni istek, eskisini geçersiz kılar:** cihazda en son başlatılan akışın doğrulayıcısı kullanılır. Kayıt isteğinden sonra
  şifre sıfırlama istenirse eski kayıt bağlantısı çalışmaz (e-posta yine de doğrulanmıştır).
- Oturum kapatma ve hesap silme (`signOut({ scope: 'local' })`) bekleyen tüm doğrulayıcıları temizler.
- **Geçiş dönemi:** eski bir sürümden (implicit akış) istenmiş e-postalardaki bağlantılar ham belirteç taşır ve artık
  reddedilir. Kayıt: e-posta sunucuda doğrulanır, kullanıcı parolasıyla girer. Sıfırlama: yeniden istenmelidir.

## Bilinen sınır (hizmet engelleme; veri sızıntısı/oturum ele geçirme değil)
Kullanıcı bekleyen bir akışı varken saldırganın kodunu içeren bir bağlantıya dokunursa sunucu kodu reddeder ve bekleyen
doğrulayıcı tüketilir (kütüphane akış kimliği olmadan "son doğrulayıcıyı" kullanır). Kullanıcı e-posta bağlantısını yeniden
istemelidir (`tests/auth-pkce-flow.test.js`, "BİLİNEN SINIR"). Akış kimliğini bağlantıya ekleyen
`experimental.appendPkceFlowIdToRedirects` bilerek AÇILMADI: kütüphane, Redirect URL listesinin sorgu dizisini de
karşılaştırdığını ve ek parametrenin tam eşleşen girdileri bozabileceğini belirtiyor; liste bu depodan doğrulanamıyor.

## Güvenli kripto: S256 ve güvenli doğrulayıcı
**Sorun (düzeltildi).** supabase-js, SHA-256 için `crypto.subtle`, doğrulayıcı için `crypto.getRandomValues` kullanır. Hermes'te
global `crypto` yoktur (RN 0.88.1 ve Expo 58 kaynaklarında polyfill yok). Kütüphane tek başına sessizce `code_challenge_method=plain`
gönderir (Metro: `WebCrypto API is not supported. Code challenge method will default to use plain instead of sha256.`); global
`crypto` hiç yoksa doğrulayıcıyı ayrıca `Math.random`'dan üretir. Bu, Expo Go'ya özgü değildi: yayın derlemesi de aynı çalışma
zamanını kullanır. Kütüphanenin korumasız davranışı `tests/auth-reset-errors.test.js` → "KÜTÜPHANE DAVRANIŞI (korumasız)" ile
sabitlenmiştir; testler Node'da (WebCrypto var) koştuğundan asıl kanıt `tests/secure-crypto.test.js` içindeki simüle edilmiş
React Native ortamıdır.

**Çözüm: üç katman** (mantık `utils/secure-crypto.ts`, saf ve testli; bağlantı `utils/secure-crypto-runtime.ts`):
1. **Kurulum.** `utils/supabase.ts`, `secure-crypto-runtime`'ı Supabase istemcisi OLUŞTURULMADAN önce içe aktarır. Native kaynak
   `expo-crypto`'dur (`utils/secure-crypto-source.native.ts`): `getRandomValues` (iOS `SecRandomCopyBytes`, Android `SecureRandom`;
   `Math.random` yedeği yok) ve `digest` (SHA-256). `getRandomBytes` KULLANILMAZ (geliştirmede `Math.random`'a düşer). Platform tam
   WebCrypto sunuyorsa (Node, web) hiçbir şeye dokunulmaz; platform kısmi ise yalnızca eksik parçalar tamamlanır; kaynak yoksa
   hiçbir şey kurulmaz (yarım crypto bırakılmaz). Kabuk yalnızca `getRandomValues` ve `subtle.digest('SHA-256')` sağlar:
   uygulama `getClaims()` KULLANMAZ (asimetrik JWT için `importKey`/`verify` yoktur; test denetler).
2. **Cihazda doğrulama** (`ensureSecureCrypto`). RFC 7636 Ek B test vektörü (kesin kanıt: `dBjftJeZ…` → `E9Melhoa…`, auth-js'in
   `TextEncoder → digest → btoa → base64url` adımlarıyla) ve rastgelelik SAĞLIK denetimi (auth-js'in boyutunda `Uint32Array(56)`,
   iki çekim: birbirinden farklı, en fazla 1 sıfır öğe; kısmi dolduran ya da sabit değer yazan kaynağı yakalar, kaynağın CSPRNG
   olduğunu KANITLAMAZ; güven yerel CSPRNG'ye ve kaynak kodunda `Math.random` bulunmamasına dayanır). `signUp` ve
   `resetPasswordForEmail` bunu istek atmadan ve doğrulayıcı üretmeden ÖNCE çağırır. Başarı saklanır; başarısızlık saklanmaz
   (geçici bir hata sonraki denemede düzelir).
3. **Son kapı** (`pkceGuardFetch`, Supabase `global.fetch`). `code_challenge_method` `S256` değilse ya da challenge 43 karakterli
   base64url değilse istek AĞA GİTMEZ; auth-js, hata kodu `wortly_pkce_s256_required` olan sentetik bir 400 görür ve bekleyen
   doğrulayıcıyı kendi temizler. Kapsam: sorgu dizisi her adreste; gövde yalnızca `/auth/v1/` uçlarında (anahtarlar büyük/küçük
   harf duyarsız; bozuk yüzde-kodlu `code_challenge` anahtarları reddedilir) ve `/auth/v1/` uçlarında dize olmayan gövde ile
   `Request` girdisi reddedilir. REST/functions/storage gövdeleri ASLA ayrıştırılmaz (serbest metin yanlışlıkla engellenmesin;
   inceleme bulgusu, regresyon testi var). Kapsam DIŞI: URL üretip `fetch` çağırmayan `signInWithOAuth`/`linkIdentity`; uygulama
   bunları kullanmaz.

**Güvenli kripto yoksa:** `Math.random` ya da `plain` yedeği YOKTUR; kayıt ve şifre sıfırlama Supabase'e hiç istek atmadan
"Bu cihazda güvenli doğrulama kullanılamıyor…" mesajıyla durur. Parola ile giriş, oturum geri yükleme ve diğer işlevler etkilenmez.

**Doğrulayıcı:** auth-js 56 × `Uint32` değerin düşük baytını onaltılık yazar: 112 karakter, 448 bit; RFC 7636 §4.1 (43–128, korunmamış
karakter kümesi) ile uyumlu. auth-js `generatePKCEFlowId` (`Math.random`) yalnızca bir depolama yuvasının adıdır, gizlilik açısından
önemsizdir.

### Yayına taşımak: yeni native derleme gerekir
- `expo-crypto` yerel koddur (otomatik bağlanır, config plugin gerekmez) ve OTA yoktur (`expo-updates` yok). Bu değişiklik cihaza
  yalnızca yeni bir EAS derlemesiyle gider. Çalışma ağacı zaten SDK 58 + `expo-secure-store` içerdiğinden yeni derleme, `expo-crypto`
  olmasa da gereklidir.
- Eski bir ikilide (ExpoCrypto yok) uygulama ÇÖKMEZ: `require('expo-crypto')` try/catch içindedir; kayıt ve şifre sıfırlama güvenli
  mesajla durur, parola girişi çalışır.
- Yerel `ios/` klasörü eski bir SDK 57 prebuild'idir (gitignore'da); yerel derleme için önce `npx expo prebuild --clean` gerekir.
  EAS derlemesi `ios/`'u yeniden üretir.

### Expo Go'da doğrulama (e-posta göndermeden)
1. `npx expo start`, iPhone'da Expo Go (SDK 58) ile projeyi aç. Her paket yüklemesinde Metro'da (yalnızca geliştirme):
   - Hazır: `[Wortly] PKCE güvenli kripto hazır: SHA-256 (S256), kaynak: native-source.` (`platform` = motor zaten tam WebCrypto sunuyor.)
   - Engelli: `[Wortly] PKCE güvenli kripto KULLANILAMIYOR (<neden>, kaynak: <kaynak>); …`. Nedenler: `text-encoder-missing`,
     `btoa-missing`, `webcrypto-missing` (kaynak yok ya da ExpoCrypto olmayan ikili; satır sonundaki ipucu ve "Yükleme hatası"
     eksik modülü söyler), `random-failed`, `sha256-failed` (test vektörü tutmadı).
2. `WebCrypto API is not supported` uyarısı yalnızca bir PKCE akışı başlayınca çıkar (başlangıçta değil). İsteğe bağlı, e-postasız
   deneme: kayıtlı OLMAYAN bir adres yaz, Wi-Fi'yi ve mobil veriyi kapat (paket yüklü), "Şifremi unuttum?"a dokun.
   Beklenen: ekranda "Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene." ve LogBox'ta `WebCrypto` uyarısı YOK
   (doğrulayıcı ve S256 challenge üretildi, istek guard'dan geçti, ağda düştü). "Bu cihazda güvenli doğrulama kullanılamıyor…"
   görünürse ön kontrol ya da guard durdurmuştur. Çevrimdışı Metro günlükleri gelmez; ekranı ve LogBox'ı oku. Cihazda denenmedi;
   bağlantı kapalı değilse kayıtlı olmayan adrese e-posta gitmemesi beklenir ama GoTrue davranışı doğrulanmadı.
3. Expo Go'da `exp://` adresi Staging'in izinli listesinde olmadığından e-postadaki bağlantı uygulamaya dönmez (aşağıya bak);
   uçtan uca sıfırlama ve kayıt yalnızca `wortly://` şemalı bir derlemede denenebilir.

### Cihazda doğrulanmayanlar
Hermes (RN 0.88.1, `260318099.0.5`) çalışma zamanında `TextEncoder`/`btoa` (eski Hermes sürümlerinde mevcut olduğu görüldü; bu sürüm
çalıştırılamadı: eksikse yukarıdaki günlükte `text-encoder-missing`/`btoa-missing` görünür ve akış güvenli biçimde durur);
Android'de `CryptoModule` kaydı (`expo-module.config.json` yalnızca `AesCryptoModule` listeler, `CryptoModule` `@ExpoModule`
ile işaretlidir); Expo Go SDK 58 ikilisinin ExpoCrypto ve ExpoCryptoAES içermesi (belge "Included in Expo Go" der); gerçek
cihazda e-posta ile uçtan uca sıfırlama/kayıt.

## Expo Go ile test ve e-posta sınırları
- Expo Go'da `Linking.createURL('auth/reset')` `exp://<adres>/--/auth/reset` üretir (`resolveScheme` Expo Go'da `exp` döndürür).
  Bu adres Staging'in izinli listesindeki `wortly://auth/callback` / `wortly://auth/reset` ile eşleşmez. GoTrue izinsiz adreste
  hata döndürmez, e-postadaki bağlantıyı Site URL'ye yönlendirir (Supabase belgesi bunu açıkça yazmıyor; Staging'de doğrulanmadı).
  Bu yüzden şifre sıfırlama ve kayıt doğrulaması uçtan uca `wortly://` şemalı bir derlemede denenmelidir. Uygulama, geliştirmede
  `exp://` adresi kullanıldığında başarı mesajının altına uyarı ekler (`utils/auth-errors.ts → devRedirectNote`).
- Varsayılan e-posta servisi: yalnızca ekip üyesi adreslerine gönderir (`email_address_not_authorized`), saatte 2 e-posta ile
  sınırlıdır (`over_email_send_rate_limit`) ve aynı kullanıcıya 60 sn aralık uygular. Uygulama bu üç durumu ayrı mesajlarla
  gösterir (`utils/auth-errors.ts`); her yeniden deneme kotayı tüketir.

## Elle doğrulama (e-posta gönderen adımlar otomatik testle yapılamaz)
Supabase Dashboard (Auth) → her ortam (Staging, Production) için:
1. **Redirect URLs** listesinde tam olarak `wortly://auth/callback` ve `wortly://auth/reset` kayıtlı olmalı.
2. **E-posta şablonları** (Confirm signup, Reset password) `{{ .ConfirmationURL }}` kullanmalı; özel bağlantı/`token_hash`
   şablonu kullanılıyorsa bağlantı `?code=` ile dönmeyebilir.
3. Cihazda: kayıt → e-postadaki bağlantı → oturum açılır; şifre sıfırla → bağlantı → "Yeni şifreni belirle" ekranı → şifre
   değişir; aynı bağlantıyı ikinci kez açmak oturum kurmaz.
4. Cihazda (yeni derleme): Metro/dev günlüğünde `PKCE güvenli kripto hazır` satırı; üretimde günlük yoktur, yalnızca ekran davranışı
   (sıfırlama isteği "Şifre sıfırlama bağlantısı…" der, "güvenli doğrulama kullanılamıyor" demez) gözlenir.

Staging'in herkese açık Auth ayarlarından okunabilenler (2026-11-16): e-posta doğrulaması AÇIK (`mailer_autoconfirm=false`),
kayıt açık. Şablonlar ve Redirect URL listesi herkese açık uçtan okunamaz; Dashboard erişimi gerekir.

## Şifre sıfırlama kapısı (yanlış hesaba şifre yazılmasını önler)
`supabase.auth.updateUser({ password })` her zaman **o anda açık olan oturumun** hesabını günceller. Sıfırlama bağlantısı bu
cihazda doğrulanmadıysa (kod bir tarayıcıda harcandı, doğrulayıcı başka cihazda, süre doldu) açık oturum başka bir hesabınki
olabilir ve yeni şifre YANLIŞ hesaba uygulanır. Staging'de 2026-11-16/17'de tam olarak bu oldu: sıfırlama e-postası hotmail test
hesabına gitti, kod değiştirilemedi, açık gmail oturumu kaldı ve yeni şifre gmail hesabında geçerli oldu.

Düzeltme (`utils/recovery-gate.ts`, `store/auth.ts`, `app/auth/reset.tsx`, `app/_layout.tsx`):
- Store `recoveryStatus` / `recoveryUserId` tutar. Yetki yalnızca, bu cihazda başarıyla değiştirilen bir **recovery** kodunun
  (`redirectType === 'recovery'` / `PASSWORD_RECOVERY` olayı) kurduğu oturumun hesabına verilir.
- Şifre formu yalnızca yetki varsa ve oturum == sıfırlama hesabı ise açılır. Aksi halde "Bağlantı doğrulanamadı. Hiçbir hesabın
  şifresi değiştirilmedi." gösterilir. Form, şifresi belirlenecek hesabı maskeli gösterir (`bu***@hotmail.com`).
- Oturum başka hesaba geçerse, çıkış yapılırsa veya parolayla giriş yapılırsa yetki düşer; şifre güncellenince tüketilir.
- `auth/reset` yalnızca oturum varken açılır (`Stack.Protected`). Oturum kurulur kurulmaz yapılan anlık `router.replace`,
  koruma güncellenmediği için ana ekrana düşerdi; yönlendirme bu yüzden `app/_layout.tsx` efektinde, oturum ve koruma
  güncellendikten sonra yapılır.
- Testler: `tests/password-reset-gate.test.js` (olayın kopyası dahil) ve `tests/auth-pkce-flow.test.js` ("KÖK NEDEN KANITI").
