# Kod Asistanı

Sesli, çok dilli, geniş kütüphaneli kod yazma ve kod denetleme asistanı. Web uygulamasının kaynak kodu `www/` klasöründedir (daha önce `kod-asistani-web.zip` içindeydi, derleme sistemine dahil edilmek üzere açıldı).

## Android APK nasıl üretilir

Proje [Capacitor](https://capacitorjs.com/) ile Android'e paketlenir. İki yol var:

### 1) GitHub Actions ile otomatik (önerilen)

`main` dalına her push'ta `.github/workflows/android.yml` çalışır ve **debug APK**'yı derler.
Derleme bitince: GitHub reposunda **Actions** sekmesi → ilgili çalıştırma → **Artifacts** bölümünden `kod-asistani-debug-apk` dosyasını indirebilirsin. Dosyayı telefona atıp kurman yeterli (bilinmeyen kaynaklardan yükleme izni gerekebilir).

Elle tetiklemek için: Actions → "Android APK build" → **Run workflow**.

### 2) Kendi bilgisayarında

```bash
npm install
npx cap add android       # android/ klasörünü oluşturur (git'e dahil değil)
npx capacitor-assets generate --android   # uygulama ikonu + açılış ekranı
npx cap sync android
npx cap open android      # Android Studio'da açar
```

Android Studio üzerinden **Build > Build Bundle(s) / APK(s) > Build APK(s)** diyerek de üretebilirsin.
Play Store'a yüklemek için `release` (imzalı) APK/AAB gerekir — bunun için bir keystore oluşturup `android/app/build.gradle` içinde imzalama bilgilerini tanımlaman gerekir.

## Notlar

- Uygulama ikonu ve açılış ekranı `resources/icon.png` ve `resources/splash.png` dosyalarından üretilir (`capacitor-assets`).
- APK içinde yerel bir sunucu (`server.js`) çalışmaz; uygulama doğrudan tarayıcı modundan (API anahtarınızla OpenRouter / özel sunucu / Ollama) veya çevrimdışı kütüphane modundan çalışır. Ayarlar içinden "Bağlantı yolu" seçeneğini **Doğrudan tarayıcıdan** bırakman önerilir.
- Mikrofon (konuşma tanıma) ve bazı internet bağlantılı özellikler için Android'de ilgili izinlerin verilmesi gerekebilir.
