# ✦ Kod Asistanı

Telefonda çalışan, **sesli ve yazılı**, çok dilli bir kod asistanı.
Kod yazar, kodunu denetler, hatayı bulur; Python, Unity/C#, web, mobil,
Godot, Node.js, TypeScript, Go, Rust, PHP, C++, Java, SQL, Git, Docker
ve algoritmalar için geniş bir yerleşik kütüphane taşır.

- 🗣️ **Sesli + yazılı:** mikrofonla sor, cevabı sesli dinle.
- 🌍 **Her dilde:** Türkçe varsayılan; hangi dilde yazarsan o dilde yanıtlar.
- 🧠 **Gerçek yapay zekâ:** OpenRouter, OpenAI uyumlu sunucu veya yerel Ollama.
- 🔌 **Anahtarsız da çalışır:** API yoksa yerleşik kütüphaneden cevap verir.
- 🔍 **Kod denetimi:** güvenlik/hata/performans taraması + 100 üzerinden puan.
- 📱 **Telefon uyumlu:** PWA olarak ana ekrana eklenebilir.

---

## 1) En hızlı başlangıç (bilgisayar)

Gereken tek şey **Node.js 18+**. Başka paket kurmak gerekmez.

```bash
cd kod-asistani
node server.js
```

Terminalde şuna benzer bir çıktı görürsün:

```
Bilgisayar : http://localhost:4173
Telefon    : http://192.168.1.20:4173   (aynı Wi-Fi)
```

Bilgisayarda `http://localhost:4173` adresini aç. Uygulama açılır ve
**kütüphane modunda** hemen çalışmaya başlar (API anahtarı gerekmez).

## 2) Telefonda açma

1. Telefon ile bilgisayar **aynı Wi-Fi** ağında olsun.
2. Telefonun tarayıcısında terminalde yazan **Telefon** adresini aç
   (`http://192.168.1.20:4173` gibi).
3. Tarayıcı menüsünden **“Ana ekrana ekle”** seç → uygulama gibi açılır.

> Mikrofon, tarayıcılar tarafından yalnızca **HTTPS** veya `localhost`
> üzerinde izin verilir. Telefondan sesli giriş için HTTPS kullan:
> `HTTPS=1 node server.js` (aşağıda ayrıntı var) ya da uygulamayı
> Netlify/Vercel gibi HTTPS sunan bir yere yükle.

## 3) Gerçek yapay zekâyı bağlama (önerilen)

### OpenRouter (tek anahtar, yüzlerce model)

1. <https://openrouter.ai> adresinde ücretsiz hesap aç.
2. **Keys** bölümünden bir API anahtarı oluştur (`sk-or-v1-...`).
3. Uygulamada **Ayarlar → Yapay zekâ beyni**:
   - Sağlayıcı: **OpenRouter**
   - API anahtarı: anahtarını yapıştır
   - Model: `openrouter/auto` bırak (otomatik en uygun modeli seçer)
     veya ücretsiz bir model seç (`...:free` ile bitenler).
4. **Bağlantıyı test et** → **Kaydet ve devam et**.

Ücretsiz denemek için model alanına örneğin şunu yazabilirsin:

```
meta-llama/llama-3.3-70b-instruct:free
```

### Ollama / LM Studio (yerel, ücretsiz, çevrimdışı)

Bilgisayarda:

```bash
ollama pull qwen2.5-coder:7b
OLLAMA_ORIGINS=* ollama serve
```

Uygulamada **Ayarlar → Sağlayıcı: Ollama**:

- API adresi (bilgisayardan): `http://localhost:11434/v1`
- API adresi (telefondan): `http://192.168.1.20:11434/v1`
  (kendi bilgisayarının yerel IP'si)
- Model: `qwen2.5-coder:7b`

Telefondan bağlanırken `localhost` **telefonu** gösterir; bu yüzden
bilgisayarın yerel IP'sini yazmak zorunludur. `server.js` bu istekleri
proxy üzerinden ilettiği için CORS sorunu da yaşanmaz.

### OpenAI uyumlu başka bir sunucu

Sağlayıcı: **OpenAI uyumlu özel sunucu** → API adresi ve model adını gir.
LM Studio, vLLM, llama.cpp sunucusu vb. bu yolla çalışır.

## 4) Telefonda sesli kullanım (mikrofon)

Tarayıcılar mikrofona yalnızca **güvenli bağlamda** izin verir:

- `https://...` (gerçek sertifika) → sorunsuz.
- `http://localhost` (bilgisayarın kendisi) → sorunsuz.
- `http://192.168.x.x` (telefondan) → **mikrofon çalışmaz.**

Çözümler:

**A) Yerel HTTPS (en pratik):**

```bash
HTTPS=1 node server.js
```

İlk çalıştırmada `cert.pem` ve `key.pem` otomatik üretilir.
Telefonda `https://192.168.1.20:4173` adresini aç, sertifika uyarısını
bir kez kabul et. Mikrofon artık çalışır.

**B) Ücretsiz HTTPS barındırma:** Uygulamayı Netlify / Vercel / GitHub Pages'e
yükle. OpenRouter doğrudan tarayıcıdan çalışır (CORS destekler). Yalnızca
yerel Ollama proxy'si barındırmada çalışmaz.

**C) Tünel:** `cloudflared tunnel --url http://localhost:4173` gibi bir araçla
HTTPS adresi al.

## 5) Nasıl kullanılır?

- **💬 Sohbet:** normal soru-cevap, kavram açıklama, hata çözme.
- **⌨️ Kod yaz:** “Unity'de envanter sistemi yaz”, “Python'da CSV analizi yap”.
- **🔍 Kod denetle:** kodu yapıştır; güvenlik, hata, performans ve okunabilirlik
  taraması + puan + düzeltme önerisi al.
- **📚 Kütüphane:** üstteki kitap simgesi. Arama yap, şablonu incele,
  “Sohbete ekle” ile doğrudan kullan.
- **💬 Sohbetler:** geçmiş sohbetlere dön, sil.
- **🔊 Dinle:** her cevabın altındaki “Dinle” düğmesi veya otomatik sesli okuma.

Sesli girişte **Ayarlar → Mikrofon dili**ni seç. Yanıt dili “Otomatik” ise
yazdığın dili algılar; istersen sabit bir dil de seçebilirsin.

## 6) Dosya yapısı

```
kod-asistani/
├── index.html            # arayüz
├── styles.css            # stiller (mobil öncelikli)
├── app.js                # sohbet, ses, API, denetim, dil algılama
├── library.js            # yerleşik kod kütüphanesi (50+ şablon)
├── server.js             # statik sunucu + güvenli API proxy
├── manifest.webmanifest  # PWA (ana ekrana ekleme)
├── sw.js                 # çevrimdışı önbellek
├── icon.svg / icon-*.png # simgeler
├── package.json
└── README.md
```

## 7) Güvenlik ve gizlilik

- API anahtarı **yalnızca cihazın `localStorage`'ında** durur; sunucuya kaydedilmez.
- Proxy anahtarı saklamaz; her istekte tarayıcıdan alıp sağlayıcıya iletir.
- Proxy yalnızca bilinen sağlayıcılara ve yerel ağdaki (`localhost`, `192.168.x.x`,
  `10.x.x.x`, `172.16–31.x.x`) adreslere izin verir. Tümüne açmak için:
  `ALLOW_ANY_HOST=1 node server.js` (yalnızca güvendiğin ağda kullan).
- `Ayarlar → Tüm sohbetleri ve anahtarı sil` ile her şeyi temizleyebilirsin.

## 8) Sorun giderme

| Belirti | Çözüm |
|---|---|
| “API anahtarı yok” | Ayarlar → anahtar ekle veya kütüphane modunu kullan. |
| 401 / 403 | Anahtar yanlış/süresi dolmuş. Yeni anahtar oluştur. |
| 404 model | Model adını kontrol et; `openrouter/auto` ile dene. |
| 402 | OpenRouter bakiyesi bitmiş; ücretsiz (`:free`) model seç. |
| Ağ hatası / CORS | `node server.js` ile aç; Bağlantı yolu: **Sunucu üzerinden** seç. |
| Mikrofon çalışmıyor | HTTPS kullan (`HTTPS=1`) ve tarayıcı iznini ver. |
| Ses çıkmıyor | Ayarlar → “Sesi dene”; cihaz sesi ve tarayıcı ses izni. |
| Telefondan Ollama'ya bağlanamıyorum | `localhost` değil, bilgisayarın `192.168.x.x` IP'sini yaz. |
| Port kullanımda | `PORT=5000 node server.js`. |

### Hızlı komutlar

```bash
npm start        # http://localhost:4173
npm run https    # HTTPS + otomatik sertifika
npm run check    # JS sözdizimi kontrolü
PORT=5000 node server.js
```

## 9) Dürüst sınırlar

- “Hiç takılmadan her soruyu cevaplama” bir garanti değildir. Bu uygulama
  zaman aşımı, otomatik yeniden deneme, akış kesilince kısmi yanıtı koruma ve
  bağlantı kopunca kütüphaneye düşme ile bunu en sağlam hâle getirir.
- Yerleşik kütüphane sınırlıdır; gerçek yapay zekâ bağlandığında çok daha
  geniş ve akıllı yanıtlar alırsın.
- Sesli okuma, tarayıcının yüklü seslerine bağlıdır. Türkçe ses yoksa
  işletim sistemine Türkçe ses paketi ekleyebilirsin.
- Kod denetimi bir ön taramadır; kritik projelerde insan incelemesi ve test
  süreci her zaman gereklidir.
