# Askı · Akıllı gardırop

Telefondan giysinin fotoğrafını çek, türünü ve **kalınlık derecesini** seç, **Yükle**'ye bas. Giysi saniyesinde tablete düşer; tablet günün hava durumuna bakar ve sana kombin hazırlar.

- **Profiller:** Açılışta "Kim giyiniyor?" ekranından profil seçilir, **Profil ekle** ile isim ve renk verilerek yeni profil açılır. Her profilin kendi dolabı, kombini ve giyim geçmişi vardır. Telefondan yüklenen giysi seçili profilin dolabına gider. Profiller açılış ekranındaki **Profilleri düzenle** ya da Ayarlar'dan silinebilir (giysileriyle birlikte, iki adımlı onayla).
- **Tablet ekranı:** hava kartı (saatlik tahmin, hissedilen sıcaklık, yağış, rüzgâr, UV), bugünün ve yarının kombini, hava uyumu yüzdesi, stilist notu, dolap ızgarası, karekodla telefon bağlama.
- **Tablet kamerası:** Giysi ekle sayfasından tabletin kendi kamerasıyla da çekilebilir.
- **Giysi tanıma (yapay zekâ):** Fotoğraf çekilince MobileNet modeli cihazın içinde giysinin ne olduğunu bulur (tişört, kot, trençkot, bot, sandalet, çorap, şal/başörtü, şapka...). Türü, kalınlığı ve adı ("Lacivert tişört" gibi) kendisi doldurur; istersen değiştirirsin. Fotoğraf internete gitmez. Model yaklaşık 7 MB'tır, ilk fotoğrafta bir kez iner.
- **Telefon ekranı:** kamera ya da galeri, otomatik renk algılama, 8 giysi türü (üst, alt, elbise, dış giyim, ayakkabı, çorap, başörtü, aksesuar), 5 kademeli kalınlık seçici, "su geçirmez / resmi / spor" etiketleri.
- **Stilist (yapay zekâ):** cihaz üstünde çalışır, bulut ya da API anahtarı gerekmez. Gün boyu hissedilen sıcaklığı, rüzgârı ve yağmuru hesaba katar; her katman için ideal kalınlığı bulur, renk uyumuna bakar, son iki günde giydiklerini tekrar önermez. Kapalı ayakkabıya havaya göre çorap ekler; dolabında başörtü olan profile her gün havaya ve renklere uygun başörtüsünü seçer.

## 2 GB RAM'de de çalışır

| Ne yapıldı | Neden |
| --- | --- |
| Çerçeve yok, düz JavaScript (toplam ~90 KB) | Açılışta az bellek, az işlemci |
| Fotoğraf **telefonda** 640 px'e küçültülüp gönderilir (~40 KB) | Tablet büyük fotoğraf çözmez |
| Bellek ≤ 2 GB ise **hafif mod** kendiliğinden açılır | Cam bulanıklığı ve kırılma efekti GPU'yu yorar, kapatılır |
| Dolap sayfa sayfa yüklenir, görseller tembel yüklenir | Yüzlerce giysi olsa da RAM sabit kalır |
| Hava 30 dakika önbellekte tutulur | Az ağ, az pil |

Ayarlar → Performans'tan elle **Hafif / Tam** seçilebilir.

## Kurulum

### Tablet: APK (önerilen)

1. **[Releases](https://github.com/asil74775-arch/aski/releases/latest)** sayfasından `Aski.apk` dosyasını tablete indir.
2. Dosyaya dokun. Android "bilinmeyen kaynak" uyarısı verirse o tarayıcıya/dosya yöneticisine **bu kaynaktan yüklemeye izin ver** de.
3. **Askı**'yı aç. Tablet artık hem ekran hem sunucu: başka bir şey kurmana gerek yok.

APK'nın içinde küçük bir sunucu çalışır, web arayüzü ve yapay zekâ modeli de içindedir (~9 MB). Android 7.0 ve üstü, 2 GB RAM yeterli. Uygulama açıkken ekran kararmaz; tablet duvar ekranı gibi açık kalabilir.

Her `main` güncellemesinde GitHub Actions APK'yı yeniden derler ve Releases'a koyar. Tüm sürümler aynı anahtarla imzalandığı için yeni APK eskisinin üstüne kurulur, dolap ve profiller silinmez.

### Telefon: hiçbir şey kurma

Telefona uygulama gerekmez, tarayıcı yeter:

1. Telefon ve tablet **aynı Wi-Fi**'da olsun.
2. Tablette **Giysi ekle** sayfasındaki **karekodu** telefonun kamerasıyla okut. (Ya da altındaki adresi, örn. `http://192.168.1.34:8080/#telefon`, tarayıcıya yaz.)
3. Profilini seç, fotoğrafı çek, **Yükle**'ye bas. Giysi saniyesinde tablete düşer.

İstersen tarayıcı menüsünden **Ana ekrana ekle** de; telefonda uygulama gibi simgesi olur. Fotoğraf internete çıkmaz, evdeki ağda telefondan doğrudan tablete gider.

> Telefon bağlanamıyorsa: tablette Askı açık mı, ikisi aynı Wi-Fi'da mı? Misafir ağları ve bazı modemlerin "AP izolasyonu" cihazların birbirini görmesini engeller.

### Tablet olmadan: bilgisayarda ya da Termux'ta sunucu

Node.js 18+ yeter, başka paket gerekmez:

```bash
git clone https://github.com/asil74775-arch/aski.git && cd aski
```

```bash
node server.js
```

Terminal tablet ve telefon için adresleri yazar. Android'de Termux ile (`pkg install nodejs git`) tablette de çalışır.

> Konum izni yalnızca `localhost` ya da https'te çalışır. Başka adresten açtıysan Ayarlar'dan şehri yazarak seç.

### APK'yı kendin derlemek

```bash
cd android && ./gradlew assembleRelease
```

Çıktı: `android/app/build/outputs/apk/release/app-release.apk` (JDK 17+ ve Android SDK 34 gerekir).

## Sunucusuz önizleme

`public/index.html` sunucu olmadan açılırsa **örnek moda** geçer: hazır örnek giysilerle çalışır, telefon ekranı aynı cihazda denenir, giysiler bu tarayıcıda saklanır. Ayarlar → Hava deneme ile stilisti farklı havalarda deneyebilirsin.

## Dosyalar

```
android/             Tablet APK'sı: tam ekran web görünümü + içinde Java sunucu (AskiServer)
server.js            Bağımlılıksız Node sunucusu: profil ve giysi API'si, fotoğraf saklama, canlı bağlantı (SSE)
public/index.html    Tablet ve telefon ekranları
public/app.js        Arayüz, hava durumu, fotoğraf küçültme, renk algılama
public/stylist.js    Kombin zekâsı
public/classifier.js Giysi tanıma (TensorFlow.js + MobileNet)
public/kloro.css/js  Kloro tasarım dili (sıvı cam, yeşil vurgu)
public/vendor/       Karekod üretici (qrcode-generator, MIT), TensorFlow.js (Apache-2.0), MobileNet v1 0.50 modeli (Apache-2.0)
data/                Profiller, yüklenen giysiler ve fotoğraflar (otomatik oluşur)
```

Hava durumu: [Open-Meteo](https://open-meteo.com) (ücretsiz, anahtarsız).
