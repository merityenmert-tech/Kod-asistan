# Kod Asistanı

Sesli, çok dilli, geniş kütüphaneli kod yazma ve kod denetleme asistanı. Web uygulamasının kaynak kodu `www/` klasöründedir (daha önce `kod-asistani-web.zip` içindeydi, derleme sistemine dahil edilmek üzere açıldı).

## Android APK nasıl üretilir

Proje [Capacitor](https://capacitorjs.com/) ile Android'e paketlenir. İki yol var:

### 1) GitHub Actions ile otomatik (önerilen)

`main` dalına her push'ta `.github/workflows/android.yml` çalışır ve **debug APK**'yı derler.
Derleme bitince: GitHub reposunda **Actions** sekmesi → ilgili çalıştırma → **Artifacts** bölümünden `kod-asistani-debug-apk` dosyasını indirebilirsin. Dosyayı telefona atıp kurman yeterli (bilinmeyen kaynaklardan yükleme izni gerekebilir).

Elle tetiklemek için: Actions → "Android APK build" → **Run workflow**.

**Güncelleme (üzerine kurulum):** CI, her derlemede aynı sabit debug imzalama anahtarını (`android-debug.keystore`, repoda) kullanır. Bu sayede yeni bir debug APK indirip üzerine kurduğunda Android bunu "güncelleme" sayar; eski ayarların ve verilerin **silinmez**. Tek istisna: Eğer daha önce (bu düzeltmeden önceki bir derlemeyi) kurduysan, o sürüm farklı/rastgele bir anahtarla imzalanmıştı — bu yeni sürümü kurarken Android "İmza uyuşmuyor" diyip kurulumu reddedebilir; o durumda **bir kereliğine** eski uygulamayı kaldırıp yeni APK'yı kur, ondan sonraki tüm güncellemeler üzerine kurulacak.

### 2) Kendi bilgisayarında

```bash
npm install
npx cap add android       # android/ klasörünü oluşturur (git'e dahil değil)
npx capacitor-assets generate --android   # uygulama ikonu + açılış ekranı
npx cap sync android
npx cap open android      # Android Studio'da açar
```

Android Studio üzerinden **Build > Build Bundle(s) / APK(s) > Build APK(s)** diyerek de üretebilirsin.

### 3) İmzalı (release) APK / AAB — Play Store için

Senin için bir release keystore üretildi ve ayrıca sohbette dosya olarak gönderildi (`kod-asistani-release.keystore`). **Bu dosyayı ve şifreleri güvenli bir yere yedekle — kaybedersen Play Store'da uygulamayı bir daha güncelleyemezsin.**

GitHub Actions'ın imzalı derleme yapabilmesi için repo ayarlarına şu 4 **secret**'ı eklemen gerekiyor (**Settings → Secrets and variables → Actions → New repository secret**):

| Secret adı | Değer |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | keystore dosyasının base64 hali (aşağıda) |
| `ANDROID_KEYSTORE_PASSWORD` | sohbette verilen şifre |
| `ANDROID_KEY_ALIAS` | `kodasistani` |
| `ANDROID_KEY_PASSWORD` | sohbette verilen şifre (store şifresiyle aynı) |

`ANDROID_KEYSTORE_BASE64` değerini kendi bilgisayarında şu komutla üretebilirsin:

```bash
base64 -w0 kod-asistani-release.keystore   # macOS'ta: base64 -i kod-asistani-release.keystore
```

Bu 4 secret eklendikten sonra her workflow çalıştırmasında imzalı `app-release.apk` ve Play Store'a yüklenecek `app-release.aab` otomatik üretilip Actions → Artifacts altında `kod-asistani-release-apk` / `kod-asistani-release-aab` olarak görünür. Secret'lar eklenmeden önce workflow sadece imzasız debug APK üretir, hata vermez.

## Notlar

- Uygulama ikonu ve açılış ekranı `resources/icon.png` ve `resources/splash.png` dosyalarından üretilir (`capacitor-assets`).
- APK içinde yerel bir sunucu (`server.js`) çalışmaz; uygulama doğrudan tarayıcı modundan (API anahtarınızla OpenRouter / özel sunucu / Ollama) veya çevrimdışı kütüphane modundan çalışır. Ayarlar içinden "Bağlantı yolu" seçeneğini **Doğrudan tarayıcıdan** bırakman önerilir.
- Mikrofon (konuşma tanıma) ve bazı internet bağlantılı özellikler için Android'de ilgili izinlerin verilmesi gerekebilir.
