'use strict';
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const readline = require('readline');
const https = require('https');
const crypto = require('crypto');
const os = require('os');

let ffmpegStatic = null;
try { ffmpegStatic = require('ffmpeg-static'); } catch (e) { /* aşağıda bildirilir */ }

let ffprobePath = null;
try {
    ffprobePath = require('ffprobe-static').path;
} catch (e) {
    ffprobePath = path.join(__dirname, 'node_modules', 'ffprobe-static', 'bin', 'win32', 'x64', 'ffprobe.exe');
}

// ─────────────────────────────────────────────
//  CONFIG
// ─────────────────────────────────────────────
const IS_PKG = typeof process.pkg !== 'undefined';
const IS_WIN = process.platform === 'win32';
const EXE = IS_WIN ? '.exe' : '';
// "Program yanı": EXE'de exe'nin klasörü, node ile çalışırken download.js'nin klasörü.
// (process.cwd() kullanılmaz: program başka klasörden başlatılınca araçlar/temizlik oraya kaymasın.)
const APP_DIR = IS_PKG ? path.dirname(process.execPath) : __dirname;
const BIN_FOLDER = 'yardimci-araclar';
const BIN_DIR = path.join(APP_DIR, BIN_FOLDER);
const MANIFEST_PATH = path.join(BIN_DIR, 'altay-manifest.json');

const YTDLP_LOCAL = 'yt-dlp' + EXE;
const FFMPEG_LOCAL = 'ffmpeg' + EXE;
const FFPROBE_LOCAL = 'ffprobe' + EXE;

// Resmî yt-dlp sürüm dosya adı (platforma göre)
function ytDlpAssetName() {
    if (IS_WIN) return 'yt-dlp.exe';
    if (process.platform === 'darwin') return 'yt-dlp_macos';
    if (process.platform === 'linux') return process.arch === 'arm64' ? 'yt-dlp_linux_aarch64' : 'yt-dlp_linux';
    return null;
}

// Güncelleme yalnızca resmî yt-dlp deposundan ve yalnızca bu GitHub sunucularından yapılır.
const YTDLP_REPO = 'yt-dlp/yt-dlp';
const ALLOWED_DOWNLOAD_HOSTS = new Set([
    'github.com',
    'api.github.com',
    'objects.githubusercontent.com',
    'release-assets.githubusercontent.com',
]);
const MAX_BINARY_BYTES = 250 * 1024 * 1024;

const C = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    dim: '\x1b[2m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    red: '\x1b[31m',
    white: '\x1b[37m',
    bgBlue: '\x1b[44m',
    bgCyan: '\x1b[46m',
};

// ─────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────
let rl = null;
let activeChild = null;   // çalışan yt-dlp süreci (Ctrl+C / çıkışta kapatılır)

function getRl() {
    if (!rl) {
        rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        rl.on('SIGINT', () => {
            if (activeChild) {
                console.log(`\n  ${C.yellow}⏹  İndirme iptal ediliyor...${C.reset}`);
                activeChild.cancelled = true;
                try { activeChild.kill(); } catch (e) { /* zaten kapanmış */ }
            } else {
                exitApp(0);
            }
        });
        rl.on('close', () => { if (!exiting) exitApp(0); });
    }
    return rl;
}

let exiting = false;
function exitApp(code) {
    exiting = true;
    if (activeChild) { try { activeChild.kill(); } catch (e) { /* yoksay */ } }
    if (rl) { try { rl.close(); } catch (e) { /* yoksay */ } }
    process.exit(code);
}

function cls() { process.stdout.write('\x1Bc'); }

function ask(question) {
    return new Promise(resolve => getRl().question(question, ans => resolve(String(ans))));
}

async function confirm(question) {
    const ans = await ask(question);
    return ans.trim().toLowerCase() === 'e';
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function hr(char = '─', len = 60) {
    return C.dim + char.repeat(len) + C.reset;
}

function printHeader() {
    cls();
    console.log(`${C.cyan}${C.bright}`);
    console.log(`  ██╗   ██╗██╗██████╗ ███████╗ ██████╗`);
    console.log(`  ██║   ██║██║██╔══██╗██╔════╝██╔═══██╗`);
    console.log(`  ██║   ██║██║██║  ██║█████╗  ██║   ██║`);
    console.log(`  ╚██╗ ██╔╝██║██║  ██║██╔══╝  ██║   ██║`);
    console.log(`   ╚████╔╝ ██║██████╔╝███████╗╚██████╔╝`);
    console.log(`    ╚═══╝  ╚═╝╚═════╝ ╚══════╝ ╚═════╝`);
    console.log(`${C.reset}${C.blue}${C.bright}`);
    console.log(`  ██████╗  ██████╗ ██╗    ██╗███╗   ██╗██╗      ██████╗  █████╗ ██████╗ `);
    console.log(` ██╔══██╗██╔═══██╗██║    ██║████╗  ██║██║     ██╔═══██╗██╔══██╗██╔══██╗`);
    console.log(` ██║  ██║██║   ██║██║ █╗ ║██║╔██╗ ██║██║     ██║   ██║███████║ ██║  ██║`);
    console.log(` ██║  ██║██║   ██║██║███╗██║██║╚██╗██║██║     ██║   ██║██╔══██║██║  ██║`);
    console.log(` ██████╔╝╚██████╔╝╚███╔███╔╝██║ ╚████║███████╗╚██████╔╝██║  ██║██████╔╝`);
    console.log(` ╚═════╝  ╚═════╝  ╚══╝╚══╝ ╚═╝  ╚═══╝╚══════╝ ╚═════╝ ╚═╝  ╚═╝╚═════╝ `);
    console.log(`${C.reset}`);
    console.log(`  ${C.dim}YouTube • TikTok • Instagram • Twitter • Vimeo • 1000+ Platform${C.reset}`);
    console.log(`  ${C.dim}Powered by yt-dlp + ffmpeg | Altai Squad Edition${C.reset}`);
    console.log(``);
}

// ─────────────────────────────────────────────
//  GÜVENLİK: GİRDİ DOĞRULAMA
// ─────────────────────────────────────────────
// Yalnızca http/https URL'leri kabul edilir. Boşluk/kontrol karakteri içeren,
// "-" ile başlayan (yt-dlp seçeneği gibi yorumlanabilecek) veya kullanıcı adı/şifre
// gömülü URL'ler reddedilir. URL ayrıca komutta "--" sonrasına konur.
function validateUrl(input) {
    const raw = String(input || '').trim();
    if (!raw || raw.length > 2048) return null;
    if (/[\s\x00-\x1f\x7f]/.test(raw)) return null;
    if (raw.startsWith('-')) return null;
    let u;
    try { u = new URL(raw); } catch (e) { return null; }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname) return null;
    if (u.username || u.password) return null;
    return u.href;
}

// Çıktı klasörü: mutlak yola çevrilir, kontrol karakterleri reddedilir.
function normalizeOutputDir(dir) {
    const raw = String(dir || '').trim().replace(/^"(.*)"$/, '$1');
    if (!raw || /[\x00-\x1f\x7f]/.test(raw)) return null;
    return path.resolve(raw);
}

// yt-dlp çıktı şablonunda "%" özel anlam taşır; klasör adındaki % kaçışlanır.
function escapeTemplate(s) { return String(s).replace(/%/g, '%%'); }

// ─────────────────────────────────────────────
//  BINARY MANAGEMENT + BÜTÜNLÜK
// ─────────────────────────────────────────────
function ensureBinDir() {
    if (!fs.existsSync(BIN_DIR)) {
        fs.mkdirSync(BIN_DIR, { recursive: true });
    }
}

function sha256File(filePath) {
    return new Promise((resolve, reject) => {
        const h = crypto.createHash('sha256');
        fs.createReadStream(filePath)
            .on('data', d => h.update(d))
            .on('error', reject)
            .on('end', () => resolve(h.digest('hex')));
    });
}

function readManifest() {
    try { return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) || {}; } catch (e) { return {}; }
}

function writeManifest(m) {
    ensureBinDir();
    const tmp = MANIFEST_PATH + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(m, null, 2));
    fs.renameSync(tmp, MANIFEST_PATH);
}

// Paketle gelen ffmpeg/ffprobe'u yardimci-araclar'a kopyalar. Klasördeki kopya
// paketle gelenden farklıysa (bozulmuş/değiştirilmiş) yeniden kopyalanır.
const verifiedThisSession = new Set();
async function getBinaryPath(fileName, bundledSource) {
    ensureBinDir();
    const localPath = path.join(BIN_DIR, fileName);
    if (verifiedThisSession.has(fileName)) return localPath;
    if (!bundledSource || !fs.existsSync(bundledSource)) {
        if (!fs.existsSync(localPath)) {
            console.error(`  ${C.red}❌ ${fileName} bulunamadı (npm install çalıştırıldı mı?).${C.reset}`);
        }
        return localPath;
    }
    try {
        let needCopy = !fs.existsSync(localPath);
        if (!needCopy) {
            const a = fs.statSync(localPath), b = fs.statSync(bundledSource);
            needCopy = a.size !== b.size || (await sha256File(localPath)) !== (await sha256File(bundledSource));
            if (needCopy) console.log(`  ${C.yellow}⚠  ${fileName} paketle gelen sürümle eşleşmiyor, yeniden kopyalanıyor.${C.reset}`);
        }
        if (needCopy) {
            const tmp = localPath + '.tmp';
            fs.copyFileSync(bundledSource, tmp);
            if (!IS_WIN) fs.chmodSync(tmp, 0o755);
            fs.renameSync(tmp, localPath);
        }
        verifiedThisSession.add(fileName);
    } catch (e) {
        console.error(`${C.red}❌ ${fileName} dosyası hazırlanamadı: ${e.message}${C.reset}`);
    }
    return localPath;
}

// HTTPS GET: yalnızca izinli GitHub sunucuları, en fazla 5 yönlendirme, boyut sınırı.
function httpsGet(url, { onData, maxBytes, redirects = 0 } = {}) {
    return new Promise((resolve, reject) => {
        let u;
        try { u = new URL(url); } catch (e) { return reject(new Error('Geçersiz adres')); }
        if (u.protocol !== 'https:' || !ALLOWED_DOWNLOAD_HOSTS.has(u.hostname)) {
            return reject(new Error(`İzin verilmeyen indirme adresi: ${u.hostname}`));
        }
        if (redirects > 5) return reject(new Error('Çok fazla yönlendirme'));
        const req = https.get(u, { headers: { 'User-Agent': 'altayvideo-updater', 'Accept': '*/*' } }, (res) => {
            if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
                res.resume();
                const next = new URL(res.headers.location, u).toString();
                httpsGet(next, { onData, maxBytes, redirects: redirects + 1 }).then(resolve, reject);
                return;
            }
            if (res.statusCode !== 200) {
                res.resume();
                return reject(new Error(`HTTP ${res.statusCode}`));
            }
            const total = parseInt(res.headers['content-length'] || '0', 10);
            if (maxBytes && total > maxBytes) { res.destroy(); return reject(new Error('Dosya beklenenden büyük')); }
            const chunks = [];
            let received = 0;
            res.on('data', (chunk) => {
                received += chunk.length;
                if (maxBytes && received > maxBytes) { res.destroy(new Error('Dosya beklenenden büyük')); return; }
                if (onData) onData(chunk, received, total); else chunks.push(chunk);
            });
            res.on('error', reject);
            res.on('end', () => resolve(onData ? null : Buffer.concat(chunks)));
        });
        req.setTimeout(30000, () => req.destroy(new Error('Zaman aşımı')));
        req.on('error', reject);
    });
}

// SHA2-256SUMS içinden ilgili dosyanın özetini bul
function parseSha256Sums(text, fileName) {
    for (const line of String(text).split(/\r?\n/)) {
        const m = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
        if (m && m[2].trim() === fileName) return m[1].toLowerCase();
    }
    return null;
}

function runCapture(bin, args, timeoutMs = 30000) {
    return new Promise((resolve) => {
        let out = '';
        let child;
        try { child = spawn(bin, args, { windowsHide: true }); } catch (e) { return resolve(null); }
        const t = setTimeout(() => { try { child.kill(); } catch (e) { /* yoksay */ } }, timeoutMs);
        child.stdout.on('data', d => { out += d.toString(); });
        child.on('error', () => { clearTimeout(t); resolve(null); });
        child.on('close', (code) => { clearTimeout(t); resolve(code === 0 ? out.trim() : null); });
    });
}

async function getYtDlpVersion(ytDlpPath) {
    if (!fs.existsSync(ytDlpPath)) return null;
    return runCapture(ytDlpPath, ['--version']);
}

async function fetchLatestYtDlpTag() {
    const buf = await httpsGet(`https://api.github.com/repos/${YTDLP_REPO}/releases/latest`, { maxBytes: 2 * 1024 * 1024 });
    const tag = JSON.parse(buf.toString('utf8')).tag_name;
    if (!/^\d{4}\.\d{2}\.\d{2}(\.\d+)?$/.test(String(tag))) throw new Error('Beklenmeyen sürüm etiketi');
    return tag;
}

// Doğrulamalı kurulum/güncelleme:
//  1) Resmî depodan son sürüm etiketi alınır
//  2) Aynı sürümün SHA2-256SUMS dosyası indirilir
//  3) İkili geçici dosyaya indirilir, SHA-256 karşılaştırılır
//  4) Geçici dosya "--version" ile çalıştırılıp etiketle eşleştiği doğrulanır
//  5) Eski dosya yedeklenip yenisi yerine konur (hata olursa geri alınır)
// Bu işlem yalnızca kullanıcı onayıyla çağrılır.
async function installYtDlpVerified({ askConsent = true } = {}) {
    const asset = ytDlpAssetName();
    if (!asset) {
        console.log(`  ${C.red}❌ Bu platform için resmî yt-dlp dosyası bilinmiyor.${C.reset}`);
        return false;
    }
    ensureBinDir();
    const ytDlpPath = path.join(BIN_DIR, YTDLP_LOCAL);
    const current = await getYtDlpVersion(ytDlpPath);

    let tag;
    try {
        console.log(`\n  ${C.yellow}⚙  Son yt-dlp sürümü kontrol ediliyor (github.com/${YTDLP_REPO})...${C.reset}`);
        tag = await fetchLatestYtDlpTag();
    } catch (e) {
        console.log(`  ${C.red}❌ Sürüm bilgisi alınamadı: ${e.message}${C.reset}`);
        return false;
    }
    console.log(`  ${C.dim}Mevcut sürüm: ${current || 'yok'}   →   Son sürüm: ${tag}${C.reset}`);
    if (current === tag) {
        console.log(`  ${C.green}✅ yt-dlp zaten güncel.${C.reset}`);
        recordYtDlpManifest(ytDlpPath, tag, 'github-verified').catch(() => { });
        return 'already';
    }
    if (askConsent && !(await confirm(`  ${C.yellow}yt-dlp ${tag} indirilip doğrulanarak kurulsun mu? (e/h): ${C.reset}`))) {
        return false;
    }

    const base = `https://github.com/${YTDLP_REPO}/releases/download/${tag}`;
    const tmp = ytDlpPath + '.download';
    const bak = ytDlpPath + '.bak';
    try {
        const sums = await httpsGet(`${base}/SHA2-256SUMS`, { maxBytes: 256 * 1024 });
        const expected = parseSha256Sums(sums.toString('utf8'), asset);
        if (!expected) throw new Error(`SHA2-256SUMS içinde ${asset} bulunamadı`);

        const hash = crypto.createHash('sha256');
        const fd = fs.openSync(tmp, 'w');
        try {
            await httpsGet(`${base}/${asset}`, {
                maxBytes: MAX_BINARY_BYTES,
                onData: (chunk, received, total) => {
                    hash.update(chunk);
                    fs.writeSync(fd, chunk);
                    if (total > 0) {
                        const pct = ((received / total) * 100).toFixed(1);
                        process.stdout.write(`\r  ${C.cyan}⬇  ${asset} indiriliyor: ${C.bright}${pct}%${C.reset}   `);
                    }
                },
            });
        } finally {
            fs.closeSync(fd);
        }
        process.stdout.write('\n');
        const actual = hash.digest('hex');
        if (actual !== expected) throw new Error(`SHA-256 uyuşmuyor! Beklenen ${expected}, gelen ${actual}`);
        console.log(`  ${C.green}✅ SHA-256 doğrulandı:${C.reset} ${C.dim}${actual}${C.reset}`);

        if (!IS_WIN) fs.chmodSync(tmp, 0o755);
        const v = await runCapture(tmp, ['--version']);
        if (v !== tag) throw new Error(`İndirilen dosyanın sürümü beklenenle eşleşmiyor (${v || 'çalıştırılamadı'})`);

        if (fs.existsSync(bak)) fs.unlinkSync(bak);
        if (fs.existsSync(ytDlpPath)) fs.renameSync(ytDlpPath, bak);
        try {
            fs.renameSync(tmp, ytDlpPath);
        } catch (e) {
            if (fs.existsSync(bak)) fs.renameSync(bak, ytDlpPath);
            throw e;
        }
        if (fs.existsSync(bak)) { try { fs.unlinkSync(bak); } catch (e) { /* sonra silinir */ } }
        writeManifest({ ...readManifest(), ytdlp: { sha256: actual, version: tag, source: 'github-verified', asset } });
        console.log(`  ${C.green}${C.bright}✅ yt-dlp ${tag} kuruldu.${C.reset}`);
        return true;
    } catch (e) {
        if (fs.existsSync(tmp)) { try { fs.unlinkSync(tmp); } catch (er) { /* yoksay */ } }
        process.stdout.write('\n');
        console.log(`  ${C.red}❌ Güncelleme başarısız: ${e.message}${C.reset}`);
        console.log(`  ${C.dim}Mevcut yt-dlp dosyasına dokunulmadı.${C.reset}`);
        return false;
    }
}

async function recordYtDlpManifest(ytDlpPath, version, source) {
    const sha = await sha256File(ytDlpPath);
    writeManifest({ ...readManifest(), ytdlp: { sha256: sha, version, source } });
}

let ytDlpCheckedThisSession = false;
async function ensureYtDlp() {
    ensureBinDir();
    const ytDlpPath = path.join(BIN_DIR, YTDLP_LOCAL);
    const bundledYtDlp = path.join(__dirname, 'yt-dlp.exe');   // pkg ile paketlenmiş sürüm

    if (!fs.existsSync(ytDlpPath)) {
        if (IS_WIN && fs.existsSync(bundledYtDlp)) {
            fs.copyFileSync(bundledYtDlp, ytDlpPath);
            await recordYtDlpManifest(ytDlpPath, await getYtDlpVersion(ytDlpPath), 'bundled');
        } else {
            console.log(`\n  ${C.yellow}⚠  yt-dlp bulunamadı.${C.reset}`);
            console.log(`  ${C.dim}Resmî kaynaktan (github.com/${YTDLP_REPO}) indirilip SHA-256 ile doğrulanabilir.${C.reset}`);
            const ok = await installYtDlpVerified({ askConsent: true });
            if (!ok || !fs.existsSync(ytDlpPath)) {
                console.log(`  ${C.dim}Elle kurulum: https://github.com/${YTDLP_REPO}/releases adresinden ${ytDlpAssetName() || 'yt-dlp'}`);
                console.log(`  dosyasını '${path.join(BIN_DIR, YTDLP_LOCAL)}' olarak kaydedin.${C.reset}\n`);
                return null;
            }
        }
        ytDlpCheckedThisSession = true;
        return ytDlpPath;
    }

    if (!ytDlpCheckedThisSession) {
        const m = readManifest().ytdlp;
        const actual = await sha256File(ytDlpPath);
        if (!m || !m.sha256) {
            // Önceki sürümden kalan / elle konmuş dosya: kaydet ve kullanıcıyı bilgilendir
            const v = await getYtDlpVersion(ytDlpPath);
            await recordYtDlpManifest(ytDlpPath, v, 'unknown');
            console.log(`  ${C.dim}ℹ  Mevcut yt-dlp (${v || '?'}) kaydedildi. SHA-256: ${actual}${C.reset}`);
        } else if (m.sha256 !== actual) {
            console.log(`\n  ${C.red}${C.bright}⚠  yt-dlp dosyası kayıtlı özetle eşleşmiyor (program dışında değiştirilmiş).${C.reset}`);
            console.log(`  ${C.dim}Kayıtlı: ${m.sha256}\n  Şu an:   ${actual}${C.reset}`);
            if (await confirm(`  ${C.yellow}Resmî kaynaktan doğrulanmış sürüm yeniden kurulsun mu? (e/h): ${C.reset}`)) {
                try { fs.unlinkSync(ytDlpPath); } catch (e) { /* yoksay */ }
                const ok = await installYtDlpVerified({ askConsent: false });
                if (!ok) return null;
            } else if (!(await confirm(`  ${C.yellow}Bu dosyayla devam edilsin mi? (e/h): ${C.reset}`))) {
                return null;
            } else {
                await recordYtDlpManifest(ytDlpPath, await getYtDlpVersion(ytDlpPath), 'user-accepted');
            }
        }
        ytDlpCheckedThisSession = true;
    }
    return ytDlpPath;
}

// ─────────────────────────────────────────────
//  JAVASCRIPT ÇALIŞMA ZAMANI (YouTube için)
// ─────────────────────────────────────────────
// yt-dlp 2025.11.12+ YouTube'un JS doğrulamalarını çözmek için harici bir JS
// çalışma zamanı ister. Varsayılan olarak yalnızca Deno etkindir; Node.js
// açıkça etkinleştirilmelidir (yt-dlp EJS wiki: Node >= 22).
// "node download.js" ile çalışırken bu programı çalıştıran Node'un kendi mutlak
// yolu verilir (PATH araması yok). EXE modunda yt-dlp, PATH'teki Deno/Node'u kullanır.
function jsRuntimeArgs() {
    if (!IS_PKG) {
        const major = parseInt(process.versions.node.split('.')[0], 10);
        if (major >= 22) return ['--js-runtimes', `node:${process.execPath}`];
        return [];
    }
    return ['--js-runtimes', 'node'];
}

// Her yt-dlp çağrısında ortak, güvenlik odaklı argümanlar
function commonYtDlpArgs() {
    return [
        '--ignore-config',      // kullanıcı/sistem yapılandırma dosyaları (ör. --exec, çerez) yüklenmez
        '--no-plugin-dirs',     // varsayılan eklenti klasörlerinden kod yüklenmez
        ...jsRuntimeArgs(),
    ];
}

// ─────────────────────────────────────────────
//  PLATFORM DETECTION
// ─────────────────────────────────────────────
function hostMatches(url, domains) {
    let host;
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) { return false; }
    return domains.some(d => host === d || host.endsWith('.' + d));
}

function detectPlatform(url) {
    if (hostMatches(url, ['youtube.com', 'youtu.be', 'youtube-nocookie.com'])) return '🎥 YouTube';
    if (hostMatches(url, ['tiktok.com'])) return '🎵 TikTok';
    if (hostMatches(url, ['instagram.com'])) return '📷 Instagram';
    if (hostMatches(url, ['twitter.com', 'x.com'])) return '🐦 Twitter / X';
    if (hostMatches(url, ['facebook.com', 'fb.watch'])) return '👥 Facebook';
    if (hostMatches(url, ['vimeo.com'])) return '🎞  Vimeo';
    if (hostMatches(url, ['dailymotion.com'])) return '📺 Dailymotion';
    if (hostMatches(url, ['reddit.com'])) return '🤖 Reddit';
    if (hostMatches(url, ['twitch.tv'])) return '🎮 Twitch';
    if (hostMatches(url, ['pinterest.com'])) return '📌 Pinterest';
    return '🌐 Web Sitesi';
}

// ─────────────────────────────────────────────
//  MENUS
// ─────────────────────────────────────────────
async function mainMenu() {
    printHeader();
    console.log(`  ${C.bright}Lütfen bir işlem seçin:${C.reset}\n`);
    console.log(`  ${C.green}${C.bright}1)${C.reset}  🎬  Tekli Video İndir`);
    console.log(`  ${C.cyan}${C.bright}2)${C.reset}  📋  Playlist İndir`);
    console.log(`  ${C.blue}${C.bright}3)${C.reset}  🔍  Video Bilgisi Göster`);
    console.log(`  ${C.yellow}${C.bright}4)${C.reset}  🧹  Sistem Temizliği (Uninstall)`);
    console.log(`  ${C.red}${C.bright}5)${C.reset}  🚪  Çıkış`);
    console.log(`  ${C.magenta}${C.bright}6)${C.reset}  🔄  yt-dlp Güncelle ${C.dim}(doğrulamalı)${C.reset}`);
    console.log(`  ${C.green}${C.bright}7)${C.reset}  🎵  Müzik İndir ${C.dim}(MP3 / M4A / Opus)${C.reset}\n`);
    console.log(hr());

    const choice = (await ask(`\n  ${C.cyan}Seçiminiz (1-7): ${C.reset}`)).trim();

    if (choice === '1') await videoDownloadFlow(false);
    else if (choice === '2') await videoDownloadFlow(true);
    else if (choice === '3') await showVideoInfo();
    else if (choice === '4') await handleUninstall();
    else if (choice === '5') { console.log(`\n  ${C.magenta}Güle güle! Altai Squad iyi günler diler. 🎬${C.reset}\n`); exitApp(0); }
    else if (choice === '6') {
        await installYtDlpVerified({ askConsent: true });
        await ask(`\n  ${C.cyan}Ana menüye dönmek için Enter'a basın... ${C.reset}`);
    }
    else if (choice === '7') await musicDownloadFlow();
    else {
        console.log(`\n  ${C.red}⚠  Geçersiz seçim. Tekrar deneyin.${C.reset}`);
        await sleep(1200);
    }
}

// ─────────────────────────────────────────────
//  FORMAT / QUALITY SELECTION
// ─────────────────────────────────────────────
async function selectFormatAndQuality() {
    console.log(`\n  ${C.bright}Konteyner Format Seçin:${C.reset}`);
    console.log(`  ${C.green}1)${C.reset}  MP4  ${C.dim}(Evrensel, önerilen)${C.reset}`);
    console.log(`  ${C.cyan}2)${C.reset}  WebM ${C.dim}(YouTube yerli format, küçük boyut)${C.reset}`);
    console.log(`  ${C.blue}3)${C.reset}  MKV  ${C.dim}(Altyazı ve çok ses desteği)${C.reset}`);

    const fChoice = (await ask(`\n  ${C.cyan}Format (1-3) [Varsayılan: 1]: ${C.reset}`)).trim();
    const formatMap = { '1': 'mp4', '2': 'webm', '3': 'mkv' };
    const container = formatMap[fChoice] || 'mp4';

    console.log(`\n  ${C.bright}Video Kalitesi Seçin:${C.reset}`);
    console.log(`  ${C.green}1)${C.reset}  360p  ${C.dim}(Hızlı indirme, küçük dosya)${C.reset}`);
    console.log(`  ${C.green}2)${C.reset}  480p  ${C.dim}(Standart kalite)${C.reset}`);
    console.log(`  ${C.yellow}3)${C.reset}  720p  ${C.dim}(HD - önerilen)${C.reset}`);
    console.log(`  ${C.cyan}4)${C.reset}  1080p ${C.dim}(Full HD)${C.reset}`);
    console.log(`  ${C.blue}5)${C.reset}  1440p ${C.dim}(2K)${C.reset}`);
    console.log(`  ${C.magenta}6)${C.reset}  2160p ${C.dim}(4K - varsa)${C.reset}`);
    console.log(`  ${C.bright}7)${C.reset}  En İyi ${C.dim}(Mevcut en yüksek kalite)${C.reset}`);

    const qChoice = (await ask(`\n  ${C.cyan}Kalite (1-7) [Varsayılan: 3]: ${C.reset}`)).trim();
    const heightMap = { '1': 360, '2': 480, '3': 720, '4': 1080, '5': 1440, '6': 2160, '7': null };
    const height = heightMap[qChoice] !== undefined ? heightMap[qChoice] : 720;

    return { container, height };
}

// Seçilen çözünürlük ÜST SINIRDIR. "<=?" yüksekliği bilinmeyen formatlara da izin verir
// (TikTok/Instagram gibi). Sınırın altında hiç format yoksa en küçük format seçilir
// (sınırı en az aşan seçenek) ve indirme öncesi kullanıcıya bildirilir.
function buildFormatString(height, container) {
    const h = height ? `[height<=?${height}]` : '';
    const capped = container === 'webm'
        ? [`bv*[ext=webm]${h}+ba[ext=webm]`, `bv*${h}+ba`, `b${h}`]
        : [`bv*${h}+ba`, `b${h}`];
    if (!height) return capped.join('/');
    return [...capped, 'wv*+ba', 'w'].join('/');
}

// Yeniden kodlama (re-encode) YOK; yalnızca gerekirse kapsayıcı değiştirilir (remux, kayıpsız).
function containerArgs(container) {
    if (container === 'mp4') {
        return [
            // Eşit çözünürlükte H.264 + AAC tercih edilir (Canva / Windows oynatıcı uyumu)
            '-S', 'res,vcodec:h264,acodec:aac',
            '--merge-output-format', 'mp4',
            '--remux-video', 'mp4',
            // Hızlı başlatma yalnızca birleştirme çıktısına uygulanır
            '--postprocessor-args', 'Merger+ffmpeg_o:-movflags +faststart',
        ];
    }
    if (container === 'webm') {
        // WebM yalnızca VP8/VP9/AV1 + Opus/Vorbis taşıyabilir; uyumsuz codec'te MKV'ye düşülür
        return ['--merge-output-format', 'webm/mkv', '--remux-video', 'webm>webm/mkv'];
    }
    return ['--merge-output-format', 'mkv', '--remux-video', 'mkv'];
}

async function selectOutputDir() {
    console.log(`\n  ${C.bright}İndirme Konumu:${C.reset}`);
    console.log(`  ${C.green}1)${C.reset}  Program yanı ${C.dim}(${APP_DIR})${C.reset}`);
    console.log(`  ${C.cyan}2)${C.reset}  Masaüstü`);
    console.log(`  ${C.blue}3)${C.reset}  İndirilenler klasörü`);
    console.log(`  ${C.yellow}4)${C.reset}  Özel konum gir`);

    const dChoice = (await ask(`\n  ${C.cyan}Konum (1-4) [Varsayılan: 1]: ${C.reset}`)).trim();

    if (dChoice === '2') return path.join(os.homedir(), 'Desktop');
    if (dChoice === '3') return path.join(os.homedir(), 'Downloads');
    if (dChoice === '4') {
        const custom = normalizeOutputDir(await ask(`\n  ${C.cyan}Klasör yolu girin: ${C.reset}`));
        if (custom) {
            if (fs.existsSync(custom) && !fs.statSync(custom).isDirectory()) {
                console.log(`  ${C.red}⚠  Bu yol bir klasör değil, program yanı kullanılacak.${C.reset}`);
            } else {
                return custom;
            }
        }
    }
    return APP_DIR;
}

// ─────────────────────────────────────────────
//  VIDEO DOWNLOAD FLOW
// ─────────────────────────────────────────────
async function askUrl() {
    for (let i = 0; i < 3; i++) {
        const url = validateUrl(await ask(`  ${C.blue}URL girin: ${C.reset}`));
        if (url) return url;
        console.log(`\n  ${C.red}❌ Geçerli bir URL girin! (http:// veya https:// ile başlamalı)${C.reset}\n`);
    }
    return null;
}

async function videoDownloadFlow(isPlaylist) {
    printHeader();
    const label = isPlaylist ? 'Playlist' : 'Tekli Video';
    console.log(`  ${C.bright}${C.cyan}--- ${label} İndirme Paneli ---${C.reset}\n`);

    const url = await askUrl();
    if (!url) return;

    const platform = detectPlatform(url);
    console.log(`\n  ${C.green}✅ Platform tespit edildi: ${C.bright}${platform}${C.reset}`);

    const { container, height } = await selectFormatAndQuality();
    const outputDir = await selectOutputDir();

    await runDownload({ url, container, height, outputDir, isPlaylist });
    console.log(`\n  ${C.blue}Ana menüye dönülüyor... (4 sn)${C.reset}`);
    await sleep(4000);
}

// ─────────────────────────────────────────────
//  MÜZİK İNDİRME
// ─────────────────────────────────────────────
// Ses akışı indirilir. Kaynak codec seçilen formatla aynıysa dönüştürme yapılmaz
// (M4A/Opus/Orijinal); MP3 için dönüştürme zorunludur (kaynak hiçbir platformda MP3 değil).
async function selectAudioFormat() {
    console.log(`\n  ${C.bright}Müzik Formatı Seçin:${C.reset}`);
    console.log(`  ${C.green}1)${C.reset}  MP3  ${C.dim}(Her cihaz ve araçta çalışır, önerilen)${C.reset}`);
    console.log(`  ${C.cyan}2)${C.reset}  M4A  ${C.dim}(AAC, telefon/Apple uyumlu; YouTube'da çoğunlukla dönüştürmesiz)${C.reset}`);
    console.log(`  ${C.blue}3)${C.reset}  Opus ${C.dim}(Küçük boyut, yüksek kalite; YouTube'da dönüştürmesiz)${C.reset}`);
    console.log(`  ${C.magenta}4)${C.reset}  Orijinal ${C.dim}(Kaynak ne ise o, hiç dönüştürme yok)${C.reset}`);
    const fChoice = (await ask(`\n  ${C.cyan}Format (1-4) [Varsayılan: 1]: ${C.reset}`)).trim();
    const format = { '1': 'mp3', '2': 'm4a', '3': 'opus', '4': 'best' }[fChoice] || 'mp3';

    let quality = '0';   // dönüştürme gerekirse en iyi VBR kalite
    if (format === 'mp3') {
        console.log(`\n  ${C.bright}MP3 Kalitesi:${C.reset}`);
        console.log(`  ${C.green}1)${C.reset}  320 kbps ${C.dim}(En yüksek)${C.reset}`);
        console.log(`  ${C.yellow}2)${C.reset}  192 kbps ${C.dim}(Önerilen)${C.reset}`);
        console.log(`  ${C.cyan}3)${C.reset}  128 kbps ${C.dim}(Küçük dosya)${C.reset}`);
        const qChoice = (await ask(`\n  ${C.cyan}Kalite (1-3) [Varsayılan: 2]: ${C.reset}`)).trim();
        quality = { '1': '320K', '2': '192K', '3': '128K' }[qChoice] || '192K';
    }
    return { format, quality };
}

function audioArgs({ format, quality }) {
    const formatPref = {
        m4a: 'ba[ext=m4a]/ba/b',
        opus: 'ba[acodec=opus]/ba/b',
    }[format] || 'ba/b';
    const args = ['-f', formatPref, '-x', '--audio-format', format, '--embed-metadata'];
    if (format !== 'best') args.push('--audio-quality', quality);
    // Kapak görseli: MP3 ve M4A'da ffmpeg ile güvenilir şekilde gömülür
    if (format === 'mp3' || format === 'm4a') args.push('--embed-thumbnail', '--convert-thumbnails', 'jpg');
    return args;
}

async function musicDownloadFlow() {
    printHeader();
    console.log(`  ${C.bright}${C.cyan}--- Müzik İndirme Paneli ---${C.reset}\n`);

    const url = await askUrl();
    if (!url) return;
    console.log(`\n  ${C.green}✅ Platform tespit edildi: ${C.bright}${detectPlatform(url)}${C.reset}`);

    const isPlaylist = await confirm(`\n  ${C.cyan}Playlist / albümün tamamı indirilsin mi? (e/h) [h]: ${C.reset}`);
    const audio = await selectAudioFormat();
    const outputDir = await selectOutputDir();

    await runDownload({ url, container: audio.format, height: null, outputDir, isPlaylist, audio });
    console.log(`\n  ${C.blue}Ana menüye dönülüyor... (4 sn)${C.reset}`);
    await sleep(4000);
}

// yt-dlp'nin --progress-template çıktısı: ALTAYPROG|yüzde|hız|kalan süre
function formatProgress(line) {
    if (line.startsWith('ALTAYPROG|')) {
        const [, pct, speed, eta] = line.split('|').map(s => (s || '').trim());
        const sp = speed && !/^(NA|Unknown)/i.test(speed) ? `  ${C.yellow}⚡ ${speed}${C.reset}` : '';
        const et = eta && !/^(NA|Unknown)/i.test(eta) ? `  ${C.blue}⏱  ETA ${eta}${C.reset}` : '';
        return `\r  ${C.cyan}🚀 İndiriliyor: ${C.bright}${pct.padStart(6)}${C.reset}${sp}${et}      `;
    }
    if (/^\[(Merger|ffmpeg|VideoRemuxer|FixupM3u8|FixupM4a|ExtractAudio|EmbedThumbnail|Metadata)\]/i.test(line)) {
        return `\r  ${C.magenta}⚙  Dönüştürülüyor...${C.reset}                               `;
    }
    return null;
}

// Hata çıktısına göre kullanıcıya somut ipucu ver
function diagnose(errText) {
    const t = String(errText).toLowerCase();
    const hints = [];
    if (/javascript runtime|js runtime|n challenge|nsig|signature solving|challenge solving/.test(t)) {
        hints.push('YouTube için JavaScript çalışma zamanı gerekli: Node.js 22+ ile "node download.js" çalıştırın veya Deno kurun (winget install DenoLand.Deno).');
    }
    if (/po token|http error 403|forbidden|unable to download video data|requested format is not available/.test(t)) {
        hints.push('yt-dlp sürümü eski olabilir (YouTube sık değişiyor). Menüdeki "yt-dlp Güncelle" seçeneğini kullanın.');
    }
    if (/sign in to confirm|not a bot|login required|use --cookies/.test(t)) {
        hints.push('Platform giriş/doğrulama istiyor. Program çerez/şifre okumaz; gerekirse yt-dlp\'yi kendi isteğinizle elle --cookies-from-browser ile kullanabilirsiniz.');
    }
    if (/unsupported url/.test(t)) hints.push('Bu URL desteklenmiyor.');
    if (/no space left|errno 28/.test(t)) hints.push('Diskte yer kalmamış olabilir.');
    return hints;
}

// Başarısız/iptal edilen indirmede YALNIZCA bu çalıştırmada oluşturulan geçici dosyaları siler.
// Tamamlanmış video dosyalarına dokunulmaz.
function cleanupPartials(destinations, finishedFiles) {
    let removed = 0;
    const tryUnlink = (p) => { try { if (fs.existsSync(p)) { fs.unlinkSync(p); removed++; } } catch (e) { /* yoksay */ } };
    for (const d of destinations) {
        if (finishedFiles.has(d)) continue;
        tryUnlink(d + '.part');
        tryUnlink(d + '.ytdl');
        // Parça (fragment) dosyaları
        try {
            const dir = path.dirname(d), base = path.basename(d);
            for (const f of fs.readdirSync(dir)) {
                if (f.startsWith(base + '.part-Frag')) tryUnlink(path.join(dir, f));
            }
        } catch (e) { /* yoksay */ }
        // Birleştirilmeyi bekleyen ara akış dosyaları (ör. "Başlık.f137.mp4")
        if (/\.f[\w-]+\.[a-z0-9]+$/i.test(d)) tryUnlink(d);
    }
    return removed;
}

async function runDownload({ url, container, height, outputDir, isPlaylist, audio = null, retried = false }) {
    const ytDlpPath = await ensureYtDlp();
    if (!ytDlpPath) return;
    await getBinaryPath(FFMPEG_LOCAL, ffmpegStatic);
    await getBinaryPath(FFPROBE_LOCAL, ffprobePath);

    const outputTemplate = path.join(escapeTemplate(outputDir), '%(title).150B [%(id)s].%(ext)s');

    const args = [
        ...commonYtDlpArgs(),
        '--newline',
        '--progress',
        '--no-quiet', '--no-simulate',   // --print kullanıldığı için gerekli
        '--progress-template', 'download:ALTAYPROG|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s',
        '--print', 'before_dl:ALTAYFMT|%(height)s|%(vcodec)s|%(acodec)s|%(title).80B',
        '--print', 'after_move:ALTAYFILE|%(filepath)s',
        '-o', outputTemplate,
        '--ffmpeg-location', BIN_DIR,
        ...(audio ? audioArgs(audio) : ['-f', buildFormatString(height, container), ...containerArgs(container)]),
        '--no-mtime',
        '--windows-filenames',
        '--retries', '5',
        '--fragment-retries', '5',
        isPlaylist ? '--yes-playlist' : '--no-playlist',
        '--',
        url,
    ];

    console.log(`\n  ${C.dim}${hr()}${C.reset}`);
    console.log(`  ${C.yellow}⚙  İndirme başlatılıyor, lütfen bekleyin...${C.reset}\n`);

    const result = await new Promise((resolve) => {
        let child;
        try {
            child = spawn(ytDlpPath, args, { windowsHide: true });
        } catch (e) {
            return resolve({ code: -1, spawnError: e });
        }
        activeChild = child;

        const state = { lastWasProgress: false, errorLines: [], stderrLines: [], destinations: new Set(), finished: new Set(), notices: [] };
        let settled = false;
        const finish = (res) => {
            if (settled) return;
            settled = true;
            activeChild = null;
            resolve({ ...res, state, cancelled: !!child.cancelled });
        };

        const out = readline.createInterface({ input: child.stdout });
        out.on('line', (rawLine) => {
            const line = rawLine.trim();
            if (!line) return;
            const prog = formatProgress(line);
            if (prog) { process.stdout.write(prog); state.lastWasProgress = true; return; }
            if (state.lastWasProgress) { process.stdout.write('\n'); state.lastWasProgress = false; }

            if (line.startsWith('ALTAYFMT|')) {
                const [, hStr, vcodec, acodec, ...rest] = line.split('|');
                const title = rest.join('|');
                const got = parseInt(hStr, 10);
                console.log(`  ${C.dim}🎞  ${title || ''}  →  ${Number.isFinite(got) ? got + 'p' : '?'} · ${vcodec} / ${acodec}${C.reset}`);
                if (height && Number.isFinite(got)) {
                    if (got > height) state.notices.push(`Seçilen ${height}p sınırının altında format yoktu; mevcut en düşük kalite (${got}p) indirildi.`);
                    else if (got < height) state.notices.push(`Bu video ${height}p sunmuyor; mevcut en yüksek uygun kalite (${got}p) indirildi.`);
                }
                if (container === 'mp4' && vcodec && vcodec !== 'none' && !/^(avc1|h264)/i.test(vcodec)) {
                    state.notices.push(`Video codec'i H.264 değil (${vcodec}). Canva ve bazı eski oynatıcılar açamayabilir; uyumluluk için 1080p veya altını seçin.`);
                }
                return;
            }
            if (line.startsWith('ALTAYFILE|')) {
                const f = line.slice('ALTAYFILE|'.length);
                state.finished.add(f);
                return;
            }
            const dest = line.match(/^\[download\] Destination: (.+)$/);
            if (dest) state.destinations.add(dest[1].trim());
            const merge = line.match(/^\[Merger\] Merging formats into "(.+)"$/);
            if (merge) state.destinations.add(merge[1]);
            if (/\[download\] Destination:|^\[youtube\]|^\[info\]|\[Merger\]|\[ffmpeg\]|^\[download\] Downloading (item|playlist)/i.test(line)) {
                console.log(`  ${C.dim}${line}${C.reset}`);
            }
        });

        const err = readline.createInterface({ input: child.stderr });
        err.on('line', (rawLine) => {
            const l = rawLine.trim();
            if (!l) return;
            state.stderrLines.push(l);
            if (state.stderrLines.length > 80) state.stderrLines.shift();
            if (l.includes('ERROR:')) state.errorLines.push(l);
            else if (/WARNING:.*(javascript runtime|po token|challenge)/i.test(l)) {
                if (state.lastWasProgress) { process.stdout.write('\n'); state.lastWasProgress = false; }
                console.log(`  ${C.yellow}${l}${C.reset}`);
            }
        });

        child.on('error', (e) => finish({ code: -1, spawnError: e }));
        child.on('close', (code) => finish({ code }));
    });

    const { state } = result;
    if (state && state.lastWasProgress) process.stdout.write('\n');
    console.log();

    if (result.spawnError) {
        console.log(`  ${C.red}❌ yt-dlp başlatılamadı: ${result.spawnError.message}${C.reset}`);
        return;
    }

    if (result.code === 0 && !result.cancelled) {
        const files = [...state.finished];
        console.log(`  ${C.green}${C.bright}✅ BAŞARILI! ${files.length > 1 ? files.length + ' video' : 'Video'} '${outputDir}' klasörüne kaydedildi.${C.reset}`);
        if (files.length === 1) console.log(`  ${C.dim}${path.basename(files[0])}${C.reset}`);
        const wrongExt = (audio && audio.format === 'best') ? [] : files.filter(f => path.extname(f).slice(1).toLowerCase() !== container);
        if (wrongExt.length) state.notices.push(`${wrongExt.length} dosya codec uyumu nedeniyle ${container.toUpperCase()} yerine ${path.extname(wrongExt[0]).slice(1).toUpperCase()} olarak kaydedildi.`);
        [...new Set(state.notices)].forEach(n => console.log(`  ${C.yellow}ℹ  ${n}${C.reset}`));
        return;
    }

    const removed = cleanupPartials(state.destinations, state.finished);
    if (result.cancelled) {
        console.log(`  ${C.yellow}⏹  İndirme iptal edildi.${C.reset}`);
    } else {
        console.log(`  ${C.red}${C.bright}❌ HATA: İndirme başarısız oldu (Kod: ${result.code})${C.reset}`);
        if (state.errorLines.length) {
            console.log(`  ${C.red}${state.errorLines.slice(-3).join('\n  ')}${C.reset}`);
        }
        if (isPlaylist && state.finished.size) {
            console.log(`  ${C.yellow}ℹ  Playlist'teki ${state.finished.size} video başarıyla indirildi; bazı öğeler indirilemedi.${C.reset}`);
        }
        console.log(`\n  ${C.dim}İpuçları:${C.reset}`);
        diagnose(state.stderrLines.join('\n')).forEach(h => console.log(`  ${C.yellow}• ${h}${C.reset}`));
        console.log(`  ${C.dim}• URL'nin doğru olduğundan emin olun${C.reset}`);
        console.log(`  ${C.dim}• Özel/üye-yalnızca videolar indirilemeyebilir${C.reset}`);
        console.log(`  ${C.dim}• İnternet bağlantınızı kontrol edin${C.reset}`);
    }
    if (removed) console.log(`  ${C.dim}🧹 ${removed} yarım kalmış geçici dosya temizlendi.${C.reset}`);

    // Kullanıcı onaylarsa yt-dlp doğrulamalı olarak güncellenir ve bir kez daha denenir
    if (!result.cancelled && !retried) {
        if (await confirm(`\n  ${C.yellow}yt-dlp güncellemesi kontrol edilip tekrar denensin mi? (e/h): ${C.reset}`)) {
            const ok = await installYtDlpVerified({ askConsent: false });
            if (ok === true) {
                await runDownload({ url, container, height, outputDir, isPlaylist, audio, retried: true });
            }
        }
    }
}

// ─────────────────────────────────────────────
//  VIDEO INFO
// ─────────────────────────────────────────────
async function showVideoInfo() {
    printHeader();
    console.log(`  ${C.bright}${C.blue}--- Video Bilgisi ---${C.reset}\n`);

    const url = await askUrl();
    if (!url) return;

    const ytDlpPath = await ensureYtDlp();
    if (!ytDlpPath) { await sleep(3000); return; }
    console.log(`\n  ${C.yellow}⚙  Bilgi alınıyor...${C.reset}\n`);

    const { code, jsonStr, errStr, spawnError } = await new Promise((resolve) => {
        const args = [...commonYtDlpArgs(), '--dump-json', '--no-playlist', '--', url];
        let child;
        try { child = spawn(ytDlpPath, args, { windowsHide: true }); } catch (e) { return resolve({ code: -1, spawnError: e }); }
        activeChild = child;
        let jsonStr = '', errStr = '', settled = false;
        const finish = (r) => { if (!settled) { settled = true; activeChild = null; resolve({ jsonStr, errStr, ...r }); } };
        child.stdout.on('data', d => { jsonStr += d.toString(); });
        child.stderr.on('data', d => { errStr += d.toString(); });
        child.on('error', (e) => finish({ code: -1, spawnError: e }));
        child.on('close', (c) => finish({ code: c }));
    });

    if (code === 0) {
        try {
            const info = JSON.parse(jsonStr.trim().split('\n')[0]);
            const dur = info.duration ? formatDuration(info.duration) : 'N/A';
            const views = info.view_count ? Number(info.view_count).toLocaleString('tr-TR') : 'N/A';
            const likes = info.like_count ? Number(info.like_count).toLocaleString('tr-TR') : 'N/A';
            const upload = info.upload_date ? `${info.upload_date.substring(0, 4)}-${info.upload_date.substring(4, 6)}-${info.upload_date.substring(6, 8)}` : 'N/A';

            console.log(hr());
            console.log(`  ${C.bright}${C.cyan}📹 Başlık:    ${C.reset}${info.title || 'N/A'}`);
            console.log(`  ${C.bright}${C.green}📺 Kanal:     ${C.reset}${info.channel || info.uploader || 'N/A'}`);
            console.log(`  ${C.bright}${C.yellow}⏱  Süre:      ${C.reset}${dur}`);
            console.log(`  ${C.bright}${C.blue}📅 Tarih:     ${C.reset}${upload}`);
            console.log(`  ${C.bright}${C.magenta}👁  İzlenme:  ${C.reset}${views}`);
            console.log(`  ${C.bright}${C.cyan}👍 Beğeni:   ${C.reset}${likes}`);

            if (info.formats && info.formats.length) {
                const videoFormats = info.formats
                    .filter(f => f.height && f.vcodec !== 'none')
                    .map(f => `${f.height}p`)
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .sort((a, b) => parseInt(a) - parseInt(b));
                if (videoFormats.length) {
                    console.log(`  ${C.bright}${C.green}🎞  Kaliteler: ${C.reset}${videoFormats.join(' · ')}`);
                }
            }
            console.log(hr());
        } catch (e) {
            console.log(`  ${C.red}⚠  JSON ayrıştırma hatası: ${e.message}${C.reset}`);
        }
    } else if (spawnError) {
        console.log(`  ${C.red}❌ yt-dlp başlatılamadı: ${spawnError.message}${C.reset}`);
    } else {
        console.log(`  ${C.red}❌ Bilgi alınamadı. URL'yi kontrol edin.${C.reset}`);
        const errLine = errStr.split('\n').find(l => l.includes('ERROR:'));
        if (errLine) console.log(`  ${C.dim}${errLine}${C.reset}`);
        diagnose(errStr).forEach(h => console.log(`  ${C.yellow}• ${h}${C.reset}`));
    }

    await ask(`\n  ${C.cyan}Ana menüye dönmek için Enter'a basın... ${C.reset}`);
}

function formatDuration(seconds) {
    seconds = Math.round(seconds);
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}s ${m}d ${s}sn`;
    if (m > 0) return `${m}d ${s}sn`;
    return `${s}sn`;
}

// ─────────────────────────────────────────────
//  UNINSTALL
// ─────────────────────────────────────────────
// Yalnızca programın kendi oluşturduğu dosyalar silinir. Video dosyalarına ASLA dokunulmaz.
const KNOWN_BIN_FILES = [
    'yt-dlp.exe', 'yt-dlp', 'ffmpeg.exe', 'ffmpeg', 'ffprobe.exe', 'ffprobe',
    'altay-manifest.json', 'altay-manifest.json.tmp',
];

function isKnownBinFile(name) {
    if (KNOWN_BIN_FILES.includes(name)) return true;
    return /^(yt-dlp|ffmpeg|ffprobe)(\.exe)?\.(tmp|bak|download)$/.test(name);
}

async function handleUninstall() {
    printHeader();
    console.log(`  ${C.red}${C.bright}!!! DİKKAT !!!${C.reset}\n`);
    console.log(`  Bu işlem aşağıdakileri kalıcı olarak SİLECEKTİR:\n`);
    console.log(`  ${C.dim}•${C.reset} ${C.yellow}'${BIN_DIR}'${C.reset} klasöründeki program araçları (ffmpeg, ffprobe, yt-dlp)`);
    console.log(`  ${C.dim}•${C.reset} Eski sürümden kalma program dizinindeki ffmpeg/ffprobe/yt-dlp dosyaları\n`);
    console.log(`  ${C.green}İndirdiğiniz videolar SİLİNMEZ.${C.reset}\n`);

    if (!(await confirm(`  ${C.yellow}Devam etmek istiyor musunuz? (e/h): ${C.reset}`))) return;

    try {
        if (fs.existsSync(BIN_DIR)) {
            const st = fs.lstatSync(BIN_DIR);
            if (st.isSymbolicLink() || !st.isDirectory()) throw new Error(`'${BIN_DIR}' beklenen bir klasör değil, dokunulmadı.`);
            const leftovers = [];
            for (const name of fs.readdirSync(BIN_DIR)) {
                const p = path.join(BIN_DIR, name);
                if (isKnownBinFile(name) && fs.lstatSync(p).isFile()) fs.unlinkSync(p);
                else leftovers.push(name);
            }
            if (leftovers.length === 0) {
                fs.rmdirSync(BIN_DIR);
                console.log(`\n  ${C.green}✅ '${BIN_FOLDER}' klasörü silindi.${C.reset}`);
            } else {
                console.log(`\n  ${C.yellow}⚠  '${BIN_FOLDER}' içinde programa ait olmayan dosyalar var, onlara dokunulmadı:${C.reset}`);
                leftovers.slice(0, 10).forEach(n => console.log(`     ${C.dim}${n}${C.reset}`));
            }
        }

        // Eski sürümden kalan kök dizin araçları
        ['ffmpeg.exe', 'ffprobe.exe', 'yt-dlp.exe'].forEach(bin => {
            const rootBin = path.join(APP_DIR, bin);
            if (fs.existsSync(rootBin) && fs.lstatSync(rootBin).isFile()) fs.unlinkSync(rootBin);
        });

        // Yarım kalmış indirme dosyaları (.part/.ytdl): listelenir, ayrı onayla silinir
        const partials = fs.readdirSync(APP_DIR).filter(f => /\.(part|ytdl)$/i.test(f) || /\.part-Frag\d+/i.test(f));
        if (partials.length) {
            console.log(`\n  ${C.yellow}Program klasöründe ${partials.length} yarım kalmış indirme dosyası bulundu:${C.reset}`);
            partials.slice(0, 10).forEach(n => console.log(`     ${C.dim}${n}${C.reset}`));
            if (await confirm(`  ${C.yellow}Bu yarım dosyalar silinsin mi? (e/h): ${C.reset}`)) {
                partials.forEach(f => { try { fs.unlinkSync(path.join(APP_DIR, f)); } catch (e) { /* yoksay */ } });
                console.log(`  ${C.green}✅ Yarım dosyalar silindi.${C.reset}`);
            }
        }

        console.log(`\n  ${C.green}${C.bright}✅ Temizlik tamamlandı! Geriye kalan program dosyasını silerek tamamen kaldırabilirsiniz.${C.reset}`);
        console.log(`  ${C.blue}5 saniye içinde kapanıyor...${C.reset}`);
        await sleep(5000);
        exitApp(0);
    } catch (e) {
        console.log(`\n  ${C.red}❌ Temizlik sırasında hata: ${e.message}${C.reset}`);
        await sleep(3000);
    }
}

// ─────────────────────────────────────────────
//  BOOT
// ─────────────────────────────────────────────
async function boot() {
    cls();
    process.stdout.write(`\n  ${C.yellow}⚙  Sistem dosyaları kontrol ediliyor...${C.reset}\n`);

    process.on('SIGINT', () => { if (activeChild) { activeChild.cancelled = true; try { activeChild.kill(); } catch (e) { /* yoksay */ } } else exitApp(0); });

    ensureBinDir();
    await getBinaryPath(FFMPEG_LOCAL, ffmpegStatic);
    await getBinaryPath(FFPROBE_LOCAL, ffprobePath);

    // pkg ile paketlenmiş yt-dlp varsa kopyala (internet erişimi YOK; indirme yalnızca onayla)
    const ytDlpInBin = path.join(BIN_DIR, YTDLP_LOCAL);
    const ytDlpBundled = path.join(__dirname, 'yt-dlp.exe');
    if (IS_WIN && !fs.existsSync(ytDlpInBin) && fs.existsSync(ytDlpBundled)) {
        fs.copyFileSync(ytDlpBundled, ytDlpInBin);
        await recordYtDlpManifest(ytDlpInBin, await getYtDlpVersion(ytDlpInBin), 'bundled');
    }

    // Menü döngüsü (özyineleme yok; program arka planda asılı kalmaz)
    while (!exiting) {
        await mainMenu();
    }
}

if (require.main === module) {
    boot().catch(err => {
        console.error(`\n${C.red}Kritik hata: ${err.message}${C.reset}`);
        exitApp(1);
    });
}

module.exports = {
    validateUrl, normalizeOutputDir, escapeTemplate, buildFormatString, containerArgs,
    parseSha256Sums, diagnose, detectPlatform, formatProgress, formatDuration, isKnownBinFile,
    cleanupPartials, jsRuntimeArgs, audioArgs,
};
