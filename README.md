<div align="center">

<img src="https://readme-typing-svg.herokuapp.com?font=Fira+Code&size=30&pause=1000&color=00B4FF&center=true&vCenter=true&width=600&lines=🎬+Altai+Video+Downloader;YouTube+%E2%80%A2+TikTok+%E2%80%A2+Instagram+%26+1000%2B" alt="Typing SVG" />

<br/>

[![Release](https://img.shields.io/github/v/release/studentclaude/videodownloadmanager?style=for-the-badge&color=00B4FF&label=Son+Sürüm)](https://github.com/studentclaude/videodownloadmanager/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/studentclaude/videodownloadmanager/total?style=for-the-badge&color=00cc66&label=İndirme)](https://github.com/studentclaude/videodownloadmanager/releases)
[![License](https://img.shields.io/github/license/studentclaude/videodownloadmanager?style=for-the-badge&color=yellow)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows-0078D6?style=for-the-badge&logo=windows)](https://github.com/studentclaude/videodownloadmanager/releases/latest)

<br/>

**YouTube, TikTok, Instagram, Twitter/X ve 1000+ platformdan video indiren,  
tamamen bağımsız (standalone) Windows CLI uygulaması.**

*Kurulum yok · Bağımlılık yok · Tek .exe dosyası*

</div>

---

## ⚡ Hızlı Başlangıç

### Önerilen: Node.js ile çalıştırma

Gereksinim: [Node.js 22 veya üzeri](https://nodejs.org/) (YouTube için yt-dlp'nin JavaScript doğrulamalarını bu Node çözer).

```bash
git clone https://github.com/studentclaude/videodownloadmanager.git
```

```bash
cd videodownloadmanager
```

```bash
npm install
```

```bash
node download.js
```

İlk indirmede yt-dlp yoksa program **onayınızı sorar**, resmî `yt-dlp/yt-dlp` GitHub sürümünü indirir ve SHA-256 ile doğrular. Program kendi kendine hiçbir şeyi güncellemez; güncelleme yalnızca menüdeki **6) yt-dlp Güncelle** veya hata sonrası onayınızla yapılır.

### Alternatif: Hazır .exe

<div align="center">

[**📥 altayvideo.exe İndir (Son Sürüm)**](https://github.com/studentclaude/videodownloadmanager/releases/latest)

</div>

> Bu repoda henüz yayınlanmış bir `.exe` sürümü yoksa bağlantı boş açılır; o durumda yukarıdaki **Node.js ile çalıştırma** yöntemini kullanın veya `npm run build` ile kendiniz derleyin.

1. Yukarıdaki bağlantıdan `altayvideo.exe` dosyasını indirin
2. İstediğiniz bir klasöre koyun
3. Çift tıklayın — başka bir şey gerekmez

> **Güvenlik notu:** İmzasız `.exe` dosyaları için Windows SmartScreen/Defender uyarı verebilir. Uyarıyı **körü körüne geçmeyin**:
> yalnızca bu reponun Releases sayfasından indirdiğiniz dosyayı çalıştırın, dosyayı Defender ile taratın ve mümkünse
> `Get-FileHash altayvideo.exe -Algorithm SHA256` çıktısını sürüm notlarındaki özetle karşılaştırın. Emin değilseniz
> kaynak koddan `node download.js` ile çalıştırın. Defender bir dosyayı **zararlı** olarak işaretlerse çalıştırmayın.

---

## 🎬 Ekran Görüntüsü

```
  ██╗   ██╗██╗██████╗ ███████╗ ██████╗
  ██║   ██║██║██╔══██╗██╔════╝██╔═══██╗
  ██║   ██║██║██║  ██║█████╗  ██║   ██║
  ╚██╗ ██╔╝██║██║  ██║██╔══╝  ██║   ██║
   ╚████╔╝ ██║██████╔╝███████╗╚██████╔╝
    ╚═══╝  ╚═╝╚═════╝ ╚══════╝ ╚═════╝

  ██████╗  ██████╗ ██╗    ██╗███╗   ██╗██╗      ██████╗  █████╗ ██████╗
 ██╔══██╗██╔═══██╗██║    ██║████╗  ██║██║     ██╔═══██╗██╔══██╗██╔══██╗
 ██║  ██║██║   ██║██║ █╗ ██║██╔██╗ ██║██║     ██║   ██║███████║██║  ██║
 ██║  ██║██║   ██║██║███╗██║██║╚██╗██║██║     ██║   ██║██╔══██║██║  ██║
 ██████╔╝╚██████╔╝╚███╔███╔╝██║ ╚████║███████╗╚██████╔╝██║  ██║██████╔╝
 ╚═════╝  ╚═════╝  ╚══╝╚══╝ ╚═╝  ╚═══╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝╚═════╝

  YouTube • TikTok • Instagram • Twitter • Vimeo • 1000+ Platform
  Powered by yt-dlp + ffmpeg | Altai Squad Edition

  Lütfen bir işlem seçin:

  1)  🎬  Tekli Video İndir
  2)  📋  Playlist İndir
  3)  🔍  Video Bilgisi Göster
  4)  🧹  Sistem Temizliği (Uninstall)
  5)  🚪  Çıkış
```

---

## ✨ Özellikler

| Özellik | Detay |
|---|---|
| 🌍 **1000+ Platform** | YouTube, TikTok, Instagram, Twitter/X, Facebook, Vimeo, Dailymotion, Reddit, Twitch ve daha fazlası |
| 🎞 **3 Format** | MP4 · WebM · MKV |
| 📐 **7 Kalite** | 360p · 480p · 720p · 1080p · 1440p · 4K · En İyi |
| 📋 **Playlist** | Tüm playlist'i tek seferde indir |
| 🔍 **Video Bilgisi** | İndirmeden önce başlık, kanal, süre, izlenme ve mevcut kaliteleri görüntüle |
| 📁 **Konum Seçimi** | Program yanı · Masaüstü · İndirilenler · Özel klasör |
| 🚀 **Canlı İlerleme** | `İndiriliyor: 73.4%  ⚡ 4.2MiB/s  ⏱ ETA 00:18` |
| 🔧 **Codec Uyumu** | MP4→H.264+AAC · WebM→VP9+Opus · MKV→Her codec |
| 🧹 **Güvenli Kaldırma** | Yalnızca programın araç dosyalarını siler — indirdiğiniz videolara dokunmaz |
| 📦 **Standalone** | Node.js, Python, ffmpeg kurulumu **gerekmez** |


## 🔒 Nasıl Çalışır?

```
altayvideo.exe başlar
        │
        ▼
yardimci-araclar/ klasörü oluşturulur
ffmpeg.exe + ffprobe.exe oraya kopyalanır
yt-dlp yoksa onayınızla resmî GitHub sürümünden indirilir (SHA-256 doğrulamalı)
        │
        ▼
Kullanıcı menüsü → URL gir → Format + Kalite seç
        │
        ▼
yt-dlp, seçilen platforma istek atar
Ayrı video + audio stream indirir
ffmpeg ile birleştirir (codec-uyumlu)
        │
        ▼
Seçilen klasöre .mp4 / .webm / .mkv kaydedilir
```

---

## 🌍 Desteklenen Platformlar

<details>
<summary>Tüm listeyi göster (seçilen örnekler)</summary>

| Platform | Durum | Not |
|---|---|---|
| YouTube | ✅ | Video · Shorts · Playlist · Kanal |
| TikTok | ✅ | Watermark'sız |
| Instagram | ✅ | Reel · Post · IGTV |
| Twitter / X | ✅ | |
| Facebook | ✅ | |
| Vimeo | ✅ | |
| Dailymotion | ✅ | |
| Reddit | ✅ | |
| Twitch | ✅ | VOD |
| Pinterest | ✅ | |
| **1000+ site** | ✅ | [yt-dlp desteklenen siteler](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md) |

</details>

---

## ❓ Sık Sorulan Sorular

**Windows Defender uyarı veriyor, virüs mü?**  
`pkg` ile derlenen Node.js uygulamaları imzasız olduğu için sık sık uyarı alır; bu tek başına dosyanın güvenli olduğunu **kanıtlamaz**. Dosyayı yalnızca resmî Releases sayfasından alın, taratın ve SHA-256 özetini karşılaştırın. Şüphedeyseniz `node download.js` ile kaynak koddan çalıştırın.

**YouTube'da `HTTP Error 403: Forbidden` alıyorum?**  
Genellikle iki neden birlikte görülür: (1) yt-dlp eski — YouTube değişikliklerine karşı yeni sürümler gerekir (ör. `android_vr` istemcisindeki 403 sorunu 2026.08.19 sürümünde giderildi); (2) JavaScript çalışma zamanı yok — yt-dlp 2025.11.12'den beri YouTube için Deno veya Node.js 22+ ister ve Node'u yalnızca açıkça etkinleştirilirse kullanır. Bu durumda yalnızca kısıtlı formatlar (ör. format 18) kalır. Program artık Node 22+ ile çalıştırıldığında Node'u otomatik olarak yt-dlp'ye verir. Çözüm: menüden **6) yt-dlp Güncelle**, ardından tekrar deneyin.

**Neden 200MB?**  
Node.js runtime (~90MB) + ffmpeg (~120MB) + uygulama kodu exe içinde gömülüdür. Kullanıcı bilgisayarına ek kurulum gerekmez.

**Playlist indirirken hata alıyorum?**  
Üye-yalnızca (members-only) veya özel içerikler indirilemez. Herkese açık playlist'lerde sorun yaşanmamalıdır.

**yt-dlp neden ayrı bir dosya?**  
yt-dlp çok sık güncelleniyor (YouTube API değişiklikleri). Ayrı tutularak `.exe`'yi yeniden derlemeden, menüdeki doğrulamalı güncelleme ile yenilenebilir. Program `yardimci-araclar/altay-manifest.json` içinde kurulu yt-dlp'nin SHA-256 özetini tutar ve dosya dışarıdan değiştirilirse uyarır.

---

## 📄 Lisans

Bu proje [MIT Lisansı](LICENSE) ile lisanslanmıştır.

```
Copyright (c) 2026 Taka-source14 / Altai Squad
```

---

<div align="center">

**Altai Squad tarafından ❤️ ile yapıldı**

[⭐ Star](https://github.com/studentclaude/videodownloadmanager) · [🐛 Sorun Bildir](https://github.com/studentclaude/videodownloadmanager/issues) · [📥 İndir](https://github.com/studentclaude/videodownloadmanager/releases/latest)

</div>
