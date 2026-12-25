# AKKAŞ İSG — Mobil Uygulama

React Native + Expo (SDK 58) + TypeScript + Expo Router. iOS ve Android için tek uygulama; giriş yapan kullanıcının rolüne göre (Admin, Firma Yetkilisi, Firma Çalışanı) farklı ekranlar açılır.

## Kurulum

```bash
cd mobile
npm install
cp .env.example .env.local
```

`.env.local` dosyasındaki `EXPO_PUBLIC_API_URL` backend'in adresidir.

## Telefonda çalıştırma (Expo Go)

1. Telefona **Expo Go** uygulamasını kurun (App Store / Google Play).
2. Telefon ve Mac aynı Wi-Fi ağında olmalı.
3. Mac'in yerel IP adresini öğrenin:
   ```bash
   ipconfig getifaddr en0
   ```
4. Bu adresi iki yere yazın (ör. `192.168.1.20`):
   - `mobile/.env.local` → `EXPO_PUBLIC_API_URL=http://192.168.1.20:3000`
   - `backend/.env` → `PUBLIC_BASE_URL=http://192.168.1.20:3000` (video ve PDF bağlantıları için)
5. Backend'i başlatın (`cd backend && npm run dev`), sonra:
   ```bash
   cd mobile
   npx expo start
   ```
6. Terminalde çıkan QR kodu iPhone'da kamera ile, Android'de Expo Go ile okutun.

`.env.local` değişince uygulamayı Expo Go'da yeniden yükleyin (cihazı sallayıp **Reload**).

## Komutlar

| Komut               | Açıklama              |
| ------------------- | --------------------- |
| `npx expo start`    | Geliştirme sunucusu   |
| `npm run typecheck` | Tip kontrolü          |
| `npm test`          | Birim testleri (Jest) |

## Klasör yapısı

```
src/
  app/                    Ekranlar (Expo Router: her dosya bir ekran)
    _layout.tsx           Kök: oturuma ve role göre hangi ekranların açılacağı
    index.tsx             Giriş noktası; doğru ana sayfaya yönlendirir
    login.tsx, register.tsx, pending.tsx
    set-password.tsx      İlk girişte zorunlu şifre belirleme
    change-password.tsx
    admin/                Admin: (tabs)/ sekmeler (Yetkililer, Eğitimler, Profil), managers/new, managers/[id],
                          trainings/[id] (başlık, açıklama, kapak, video sırası, tamamlayanlar)
    manager/              Firma yetkilisi: (tabs)/ sekmeler (Ana Sayfa, Çalışanlar, Sertifikalar, Profil),
                          employees/[id], certificates/pending, certificates/[id]
    employee/             Çalışan: (tabs)/ sekmeler (Eğitimler, Sertifikalarım, Profil),
                          trainings/[id] (sıralı videolar), videos/[id] (oynatıcı), certificates/[id]
  api/                    Backend istemcisi, tipler, oturum anahtarı deposu
  auth/AuthProvider.tsx   Oturum durumu (giriş, çıkış, açılışta oturumu geri yükleme)
  components/             Ortak arayüz bileşenleri
  i18n/                   Dil desteği: tr.ts (Türkçe), en.ts (İngilizce), t() ve useI18n()
  lib/                    Yardımcılar (form doğrulama, tarih/süre biçimleri, PDF, depolama)
  theme.ts                Renkler (açık/koyu palet), ölçüler, useTheme() ve makeStyles()
__tests__/                Birim testleri
```

## Dil desteği (Türkçe / İngilizce)

- Uygulama ilk açılışta telefonun diline göre açılır: telefon Türkçeyse Türkçe, değilse İngilizce.
- Dil, giriş ekranının sağ üstündeki TR/EN seçiciden veya Profil sekmesinden değiştirilir. Seçim cihazda saklanır ve hemen uygulanır.
- Bütün metinler `src/i18n/tr.ts` ve `src/i18n/en.ts` dosyalarındadır. Ekranlar metinleri `t("anahtar")` ile alır ve `useI18n()` kullanır; böylece dil değişince açık ekran da güncellenir. İngilizce sözlükte eksik anahtar olursa TypeScript hata verir.
- Sunucuya her istekte `Accept-Language` gönderilir; hata mesajları seçili dilde gelir.
- Eğitim ve video başlıkları ile açıklamalar admin'in girdiği gibi gösterilir. Sertifika PDF'i her zaman Türkçedir.

## Tasarım (v2)

- Yazı tipi **Plus Jakarta Sans** (`@expo-google-fonts/plus-jakarta-sans`). Android'de kalınlık `fontWeight` ile seçilemediği için stillerde her kalınlığın ailesi kullanılır: `fontFamily: fonts.bold` (`regular`, `medium`, `semibold`, `bold`, `extrabold`). Yazı tipleri açılışta `PreferencesGate` içinde yüklenir.
- Ortak parçalar `src/components/ui.tsx` içindedir: `Button` (degrade, basınca hafif küçülme ve titreşim), `TextField` (simgeli, odakta yeşil kenar), `Card` (gölgeli), `HeroCard` (koyu yeşil degrade kart), `PageHeader` (sekme ekranlarının büyük başlığı), `IconBox`, `Avatar`, `IconButton`.
- Sekme ekranlarında üst çubuk yoktur; başlığı ekran kendisi çizer (`PageHeader`) ve alt menü ekranın üstünde yüzer (`FloatingTabBar`). Sekme ekranlarının içeriği altta `TAB_BAR_SPACE` kadar boşluk bırakır: `Screen` ve `PagedList`'e `tab` verilir.
- Degradeler `expo-linear-gradient`, ilerleme halkası ve yumuşak ışık `react-native-svg` ile çizilir. Kapak görseli olmayan videolarda videoya özgü sabit bir degrade gösterilir (`VideoCover`).
- Gölgeler `shadow(colors, seviye)` ile verilir; koyu temada gölge görünmediği için kartlar ince bir kenarla ayrılır.

## Kendi derlemeyle test (iOS simülatörü / Android emülatörü)

Uygulama simgesi ve sistem açılış ekranı Expo Go'da görünmez; bunları görmek için uygulamanın kendi derlemesi gerekir. Mac'te ücretsiz olarak simülatör ve emülatörde denenebilir.

**Bir kez kurulacaklar**

- iOS: App Store'dan güncel **Xcode** (Expo SDK 58, iOS 27 SDK ister). Xcode'u bir kez açıp ek bileşenleri ve bir iOS simülatörünü yükleyin. CocoaPods yoksa ilk derlemede Expo CLI kurmayı önerir.
- Android: **Android Studio**. Kurulumda Android SDK'yı seçin; _Device Manager_ ile bir emülatör (ör. Pixel, güncel Android) oluşturun. `~/.zshrc` dosyasına:
  ```
  export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
  export ANDROID_HOME="$HOME/Library/Android/sdk"
  export PATH="$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools"
  ```

**Derleme ve çalıştırma** (`mobile` klasöründe, backend çalışırken)

```
npm run build:ios        # simülatörü açar, derleyip kurar
npm run build:android    # emülatör açıkken derleyip kurar
```

İlk derleme 5–15 dakika sürer; sonrakiler daha hızlıdır. Komutlar `ios/` ve `android/` klasörlerini üretir; bunlar git'e girmez ve her zaman `app.json`'dan yeniden üretilebilir. Simge veya açılış ekranı değişince güncel hâlini görmek için `npx expo prebuild --clean` ile klasörleri yeniden üretin, ardından derleyin.

**Backend adresi:** `.env.local` dosyasındaki `EXPO_PUBLIC_API_URL` için Mac'in yerel ağ IP adresini kullanın (telefondaki Expo Go ayarıyla aynı). Bu adres hem iOS simülatöründe hem Android emülatöründe çalışır; emülatörde `localhost` emülatörün kendisini gösterir. Hata ayıklama derlemeleri `http` bağlantısına izin verir; mağaza derlemesi `https` adresli sunucu ister.

**Kontrol listesi:** ana ekrandaki simge ve adı, açılış ekranı (koyu yeşil, ortada A), ardından logo ve telif yazılı ekran, giriş ekranına geçiş; Android'de uzun basınca simge şekli ve Ayarlar > Duvar kâğıdı ve stil'de tema simgesi.

## Canlı ve test sunucusuna bağlanan APK

Canlı backend: `https://akkas-isg.213-32-21-117.sslip.io` (kurulum: `backend/deploy/README.md`).

| Komut | Bağlandığı sunucu | Uygulama |
| --- | --- | --- |
| `npm run apk:release` | Canlı: `https://akkas-isg.213-32-21-117.sslip.io` | AKKAŞ İSG (`com.akkas.isg`) |
| `npm run apk:staging` | Test: `https://akkas-isg-test.213-32-21-117.sslip.io` | AKKAŞ İSG Test (`com.akkas.isg.staging`) |

Sunucu adresi komutun içinde verilir; `.env.local` dosyasındaki adres (yerel geliştirme için) bu derlemeleri etkilemez. Test sürümü ayrı bir uygulama olarak kurulur, canlı sürümle aynı telefonda yan yana durabilir.

Çıktı: `android/app/build/outputs/apk/release/app-release.apk`

Bu derlemede şifresiz `http` izni yoktur; uygulama yalnızca HTTPS sunucuya bağlanır. APK test anahtarıyla imzalanır: ekibe dağıtmak için uygundur, Google Play'e yüklenemez (mağaza yayını ayrı bir adımdır).

## Test APK'sı (gerçek Android telefonlar)

Ekibe dağıtmak ve gerçek telefonlarda denemek için. Uygulama aynı Wi-Fi'deki Mac'te çalışan backend'e bağlanır.

1. Mac'in yerel IP'sini öğren: `ipconfig getifaddr en0` (örnek: `192.168.1.25`).
2. `mobile/.env.local` → `EXPO_PUBLIC_API_URL=http://192.168.1.25:3000`
   (adres derleme anında APK'nın içine yazılır; IP değişirse APK yeniden derlenmelidir).
3. Backend `.env` → `PUBLIC_BASE_URL=http://192.168.1.25:3000` (video ve sertifika bağlantıları için), sonra backend'i başlat.
4. `cd mobile && npm install && npm run apk:test`
5. Çıktı: `android/app/build/outputs/apk/release/app-release.apk`
6. Telefona kur: USB ile `adb install -r android/app/build/outputs/apk/release/app-release.apk`,
   ya da dosyayı (Drive, WhatsApp vb.) gönderip telefonda açarak ("Bilinmeyen kaynaklar" izni istenir).

Notlar:

- `ALLOW_HTTP=1` yalnızca bu komutta verilir ve şifresiz `http` bağlantısına izin verir (`app.config.js`).
  Mağaza derlemelerinde verilmez; uygulama yalnızca `https` sunucuya bağlanır.
- APK yalnızca 64-bit ARM (`arm64-v8a`) içindir: 2017 sonrası telefonların hemen hepsi. Emülatöre kurulmaz; emülatörde `npm run build:android` kullan.
- APK Expo'nun hata ayıklama anahtarıyla imzalanır: test dağıtımı için yeterli, Google Play'e yüklenemez
  (mağaza yayını için ayrı yükleme anahtarı gerekir).
- Telefonlar ve Mac aynı Wi-Fi'de olmalı; macOS güvenlik duvarı açıksa Node'a gelen bağlantılara izin ver.

## Açılış ekranı

- Uygulama simgesi de aynı koyu yeşil degrade zeminde A'dır (`assets/icon.png`, Android: `android-icon-background.png` + `android-icon-foreground.png`).
- Sistem açılış ekranı: koyu yeşil zemin (#0B2E1B), ortada A (`app.json` > `expo-splash-screen`). Android 12 ve üstünde sistem açılış ekranına yalnızca ortada simge konabildiği için yazı burada yoktur.
- Ardından uygulamanın kendi açılış ekranı (`src/components/BrandSplash.tsx`) aynı zeminde başlar: A tam logoya dönüşür, altta telif yazısı görünür; oturum bilgisi yüklenince yumuşakça kaybolur (en az 1,2 sn görünür). Zemin rengi değişirse iki yerde birlikte değiştirilmelidir.
- Expo Go kendi açılış ekranını gösterir; sistem açılış ekranı yalnızca uygulamanın kendi derlemesinde görünür. Uygulamanın kendi açılış ekranı Expo Go'da da görünür.

## Koyu tema

- Uygulama telefonun açık/koyu ayarını izler. Profil > Görünüm bölümünden **Sistem / Açık / Koyu** seçilebilir; seçim cihazda saklanır.
- Renkler `src/theme.ts` içindeki iki palettedir (`light`, `dark`; aynı renk adları). Bileşenler renkleri `useTheme()` ile, stilleri `makeStyles((colors) => ({ ... }))` ile alır; tema değişince ekranlar yeniden çizilir. Sabit renk yazmak yerine palete renk eklenmelidir.
- Renk adlarının görevi: `primary` dolgular (butonlar, ilerleme çubuğu), `header` üst çubuk, `tint` zemin üzerindeki vurgulu yazı ve simgeler, `danger` kırmızı yazı, `dangerFill` kırmızı buton.
- `__tests__/theme.test.ts` iki temada da yazıların okunur kontrastta olduğunu (WCAG 4.5:1) kontrol eder.
- Koyu temada giriş ekranında açık renk yazılı logo (`assets/logo-dark.png`), açılış ekranında koyu zemin kullanılır.

## Eğitimler

Bir eğitim bir veya daha çok videodan oluşur; sertifika eğitime verilir (kurallar: `backend/README.md` → "Eğitimler ve videolar").

- **Çalışan:** Eğitimler listesinde her eğitimin ilerlemesi ("1/3 video") görünür. Eğitim ekranında videolar sırayla listelenir: tamamlananlar ✓, sıradaki numaralı, kilitliler 🔒. "Eğitime başla / Devam et" sıradaki videoyu açar. Bir video bitince "Sonraki Video" çıkar; son video bitince eğitim tamamlanır.
- **Firma yetkilisi:** Çalışan detayında her eğitimin ilerlemesi ve "Videoları göster" ile video ayrıntısı görünür. Sertifika eğitim için oluşturulur.
- **Admin:** Eğitim detayında (sıra: kapak ve bilgiler, durum, videolar, firmalar, tamamlayanlar; silme sağ üstteki çöp kutusunda) başlık, açıklama, kapak ve durum düzenlenir; videoların sırası (↑ ↓), adı değiştirilir veya video eğitimden çıkarılır. Yeni eğitim ve video sunucuda komutla eklenir.
- **Firma–eğitim ataması:** Firma yalnızca adminin kendisine atadığı eğitimleri görür. Admin bunu iki yerden yapar: eğitim detayındaki **Firmalar** satırı (ayrı ekranda açılır: bu eğitimi hangi firmalar görsün?) ve yetkili detayındaki **Eğitimler** bölümü (bu firma hangi eğitimleri görsün?). Her aç/kapa hemen kaydedilir; "Tümünü seç / Tümünü kaldır" vardır. Eğitim listesinde her kartta atandığı firma sayısı, hiç atanmamışsa "Atanmadı" görünür.

## Video oynatıcı

`src/components/TrainingPlayer.tsx` (`expo-video`):

- Sistem kontrolleri kapalıdır; oynat/duraklat, 10 sn geri ve ilerleme çubuğu uygulamanındır.
- **İleri sarma kapalı, geri sarma açık.** İlerleme çubuğunda yalnızca izlenmiş kısma (açık renkli bölüm) dokunulabilir. Herhangi bir yolla izlenmemiş kısma atlanırsa oynatıcı geri alınır (`src/lib/playback.ts`). Tamamlanmış eğitimde sarma serbesttir.
- Tam ekran ve resim içinde resim kapalıdır, çünkü tam ekranda sistem kontrolleri ileri sarmaya izin verir. Oynatma hızı 1x'e sabitlenir.
- Video açılınca kaldığı yerden başlar. Oynatma başlarken, oynarken 15 saniyede bir, duraklatınca, video bitince ve ekrandan çıkarken konum backend'e bildirilir. Uygulama arka plana geçince video duraklar.
- Asıl doğrulamayı backend yapar (gerçekte geçen süre). Bildirimlerin bir kısmı sunucuya ulaşmazsa video sonunda kullanıcı doğrulanmış noktaya geri alınır ve uyarılır.

## Oturum ve güvenlik

- Erişim ve yenileme anahtarları cihazın güvenli deposunda (iOS Keychain / Android Keystore, `expo-secure-store`) saklanır.
- Erişim anahtarının süresi dolunca istemci anahtarı otomatik yeniler ve isteği tekrarlar. Aynı anda gelen istekler tek bir yenilemeyi bekler.
- Yenileme reddedilirse (hesap pasife alındı, şifre başka cihazda değişti) oturum kapanır ve giriş ekranı açılır.
- Uygulama açılırken sunucuya ulaşılamazsa oturum silinmez; "Tekrar Dene" ekranı gösterilir.
- Ekranların rol bazlı gizlenmesi yalnızca kullanım kolaylığı içindir; asıl yetki kontrolü backend'dedir.

## Hesap silme

App Store kuralı gereği uygulamadan hesap açan çalışan, hesabını da uygulamadan silebilir: **Profil → Hesabımı Sil**. Silinecekler ve saklananlar (firmanın İSG kaydı olan sertifikalar) ekranda açıkça yazar; şifre ve onay istenir. Yetkili ve admin hesaplarını admin açtığı için profillerinde yalnızca iletişim notu görünür.

## Mağaza sürüm numaraları

Sürüm bilgisi yalnızca `app.json` dosyasından değiştirilir; Xcode'daki Version/Build alanları `expo prebuild` ile her seferinde `app.json`'dan yeniden yazılır.

| Alan | Ne zaman değişir |
| --- | --- |
| `version` (ör. `1.0.0`) | Mağazada görünen sürüm. App Store Connect'teki sürüm numarasıyla aynı olmalı. Yeni sürümde artırılır (`1.0.1`, `1.1.0`). |
| `ios.buildNumber` | Aynı sürüm için App Store'a her yeni yüklemede 1 artırılır (`"1"`, `"2"`...). Yeni sürümde tekrar `"1"` olabilir. |
| `android.versionCode` | Google Play'e her yüklemede 1 artırılır ve **hiç geri dönmez** (1, 2, 3...). |

## Google Play derlemesi (AAB)

Google Play'e `.apk` değil `.aab` yüklenir ve dosya **yükleme anahtarı** (upload key) ile imzalanır. Anahtar repoya girmez; Mac'te durur.

**1. Anahtarı bir kez oluşturun** (şifreyi kaydedin; anahtar ve şifre kaybolursa Google'dan anahtar sıfırlama talep etmek gerekir):

```bash
mkdir -p ~/keys && keytool -genkeypair -v -keystore ~/keys/akkas-isg-upload.keystore \
  -alias akkas-isg -keyalg RSA -keysize 2048 -validity 10000
```

**2. Bilgileri `~/.gradle/gradle.properties` dosyasına ekleyin** (yalnızca bu Mac'te durur):

```properties
AKKAS_UPLOAD_STORE_FILE=/Users/KULLANICI/keys/akkas-isg-upload.keystore
AKKAS_UPLOAD_STORE_PASSWORD=...
AKKAS_UPLOAD_KEY_ALIAS=akkas-isg
AKKAS_UPLOAD_KEY_PASSWORD=...
```

`plugins/withReleaseSigning.js` bu bilgiler varsa release derlemelerini bu anahtarla imzalar; yoksa (ör. test APK'ları) eskisi gibi hata ayıklama anahtarı kullanılır.

**3. Derleyin:**

| Komut | Sunucu | Çıktı |
| --- | --- | --- |
| `npm run aab:release` | Canlı | `android/app/build/outputs/bundle/release/app-release.aab` |
| `npm run aab:review` | Test (mağaza incelemesi için) | aynı yer |

Her yüklemede `app.json` → `android.versionCode` 1 artırılır.
