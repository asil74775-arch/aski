# Askı · Akıllı gardırop

Telefondan giysinin fotoğrafını çek, türünü ve **kalınlık derecesini** seç, **Yükle**'ye bas. Giysi saniyesinde tablete düşer; tablet günün hava durumuna bakar ve sana kombin hazırlar.

- **Profiller:** Açılışta "Kim giyiniyor?" ekranından profil seçilir, **Profil ekle** ile isim ve renk verilerek yeni profil açılır. Her profilin kendi dolabı, kombini ve giyim geçmişi vardır. Telefondan yüklenen giysi seçili profilin dolabına gider. Profiller Ayarlar'dan silinebilir (giysileriyle birlikte).
- **Tablet ekranı:** hava kartı (saatlik tahmin, hissedilen sıcaklık, yağış, rüzgâr, UV), bugünün ve yarının kombini, hava uyumu yüzdesi, stilist notu, dolap ızgarası, karekodla telefon bağlama.
- **Telefon ekranı:** kamera ya da galeri, otomatik renk algılama, 6 giysi türü, 5 kademeli kalınlık seçici, "su geçirmez / resmi / spor" etiketleri.
- **Stilist (yapay zekâ):** cihaz üstünde çalışır, bulut ya da API anahtarı gerekmez. Gün boyu hissedilen sıcaklığı, rüzgârı ve yağmuru hesaba katar; her katman için ideal kalınlığı bulur, renk uyumuna bakar, son iki günde giydiklerini tekrar önermez.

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

Uygulama evdeki Wi-Fi'da çalışan küçük bir sunucuyla telefon ve tableti birbirine bağlar. Node.js 18+ yeter, başka paket gerekmez.

### Seçenek A: Sunucu tablette (Android, Termux)

1. Play Store ya da F-Droid'den **Termux**'u kur.
2. Termux'ta:

```bash
pkg install nodejs git
```

```bash
git clone <bu depo adresi> aski && cd aski
```

```bash
node server.js
```

3. Tablette tarayıcıda `http://localhost:8080` adresini aç, menüden **Ana ekrana ekle** de. Uygulama gibi tam ekran açılır.
4. **Telefondan ekle** sayfasındaki karekodu telefonla okut.

### Seçenek B: Sunucu evdeki bilgisayarda

```bash
node server.js
```

Terminal tablet ve telefon için adresleri yazar. Tablette `http://<bilgisayar-ip>:8080`, telefonda `http://<bilgisayar-ip>:8080/#telefon` açılır.

> Konum izni yalnızca `localhost` ya da https'te çalışır. Başka adresten açtıysan Ayarlar'dan şehri yazarak seç.

## Sunucusuz önizleme

`public/index.html` sunucu olmadan açılırsa **örnek moda** geçer: hazır örnek giysilerle çalışır, telefon ekranı aynı cihazda denenir, giysiler bu tarayıcıda saklanır. Ayarlar → Hava deneme ile stilisti farklı havalarda deneyebilirsin.

## Dosyalar

```
server.js            Bağımlılıksız Node sunucusu: profil ve giysi API'si, fotoğraf saklama, canlı bağlantı (SSE)
public/index.html    Tablet ve telefon ekranları
public/app.js        Arayüz, hava durumu, fotoğraf küçültme, renk algılama
public/stylist.js    Kombin zekâsı
public/kloro.css/js  Kloro tasarım dili (sıvı cam, yeşil vurgu)
public/vendor/       Karekod üretici (qrcode-generator, MIT)
data/                Profiller, yüklenen giysiler ve fotoğraflar (otomatik oluşur)
```

Hava durumu: [Open-Meteo](https://open-meteo.com) (ücretsiz, anahtarsız).
