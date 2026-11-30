# Altai Video Downloader

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![Platform: Windows](https://img.shields.io/badge/Platform-Windows-0078D6?logo=windows&logoColor=white)

YouTube, TikTok, Instagram, Twitter/X ve [yt-dlp'nin desteklediği 1000+ siteden](https://github.com/yt-dlp/yt-dlp/blob/master/supportedsites.md) video indiren, Türkçe menülü terminal (CLI) uygulaması. İndirme altyapısı olarak [yt-dlp](https://github.com/yt-dlp/yt-dlp), birleştirme için [FFmpeg](https://ffmpeg.org/) kullanır.

## Özellikler

- **Tekli video ve playlist** indirme
- **Müzik indirme:** MP3 (320/192/128 kbps), M4A, Opus veya orijinal ses; başlık/sanatçı bilgisi ve kapak görseli dosyaya eklenir
- **Video bilgisi:** başlık, kanal, süre, izlenme ve mevcut kaliteler
- **Format:** MP4 (H.264 + AAC öncelikli), WebM, MKV
- **Kalite:** 360p · 480p · 720p · 1080p · 1440p · 2160p · En iyi. Seçilen kalite üst sınırdır; farklı kalite indirilirse bildirilir.
- **Konum:** program klasörü, Masaüstü, İndirilenler veya özel klasör
- **Canlı ilerleme:** yüzde, hız ve kalan süre
- **Yeniden kodlama yok:** gerekirse yalnızca kayıpsız kapsayıcı değişimi (remux)
- **Doğrulamalı yt-dlp güncellemesi:** yalnızca onayınızla, resmî sürüm ve SHA-256 kontrolüyle
- **Güvenli temizlik:** yalnızca programın araç dosyalarını siler, videolarınıza dokunmaz

## Kurulum ve çalıştırma

Gereksinimler: [Node.js 22 veya üzeri](https://nodejs.org/) ve Git.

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

İlk indirmede yt-dlp bulunamazsa program onay ister, ardından resmî [yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp/releases) sürümünü indirip SHA-256 ile doğrular. Program kendiliğinden hiçbir şeyi güncellemez.

## Menü

```
  1)  🎬  Tekli Video İndir
  2)  📋  Playlist İndir
  3)  🔍  Video Bilgisi Göster
  4)  🧹  Sistem Temizliği (Uninstall)
  5)  🚪  Çıkış
  6)  🔄  yt-dlp Güncelle (doğrulamalı)
  7)  🎵  Müzik İndir (MP3 / M4A / Opus)
```

## Windows .exe derleme (isteğe bağlı)

Henüz hazır bir sürüm yayınlanmadı. Tek dosyalık `.exe`'yi kaynak koddan kendiniz derleyebilirsiniz:

```bash
npm run build
```

Çıktı `dist/` klasörüne yazılır. İmzasız `.exe` dosyaları için Windows SmartScreen/Defender uyarı verebilir; yalnızca kendi derlediğiniz veya kaynağından emin olduğunuz dosyaları çalıştırın.

## Sık sorulan sorular

**YouTube'da `HTTP Error 403: Forbidden` alıyorum.**
Genellikle iki neden birlikte görülür: yt-dlp sürümü eskidir veya JavaScript çalışma zamanı kullanılmıyordur. yt-dlp 2025.11.12'den beri YouTube için Deno veya Node.js 22+ ister ve Node'u yalnızca açıkça etkinleştirilirse kullanır. Program Node 22+ ile çalıştırıldığında bunu otomatik yapar. Çözüm: menüden **6) yt-dlp Güncelle** seçip tekrar deneyin.

**Playlist'te bazı videolar inmiyor.**
Özel veya üyelere özel içerikler indirilemez; diğer videolar indirilmeye devam eder.

**Program internete ne gönderiyor?**
Yalnızca indirmek istediğiniz siteye yt-dlp üzerinden bağlanır; güncelleme için ise onayınızla GitHub'a bağlanır. Telemetri, çerez veya şifre toplama yoktur. yt-dlp'nin kişisel yapılandırma dosyaları ve eklentileri bilinçli olarak yüklenmez.

## Lisans

[MIT](LICENSE). Üçüncü taraf bileşenler kendi lisanslarına tabidir: [yt-dlp](https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE) (Unlicense), [FFmpeg](https://ffmpeg.org/legal.html) (ffmpeg-static / ffprobe-static paketleri aracılığıyla; LGPL/GPL).

Bu araç yalnızca indirme hakkına sahip olduğunuz içerikler için kullanılmalıdır; platformların kullanım koşullarına uymak kullanıcının sorumluluğundadır.
