<p align="center">
  <img src="website/assets/logo/neysek-simge.png" alt="" height="80">
  <img src="website/assets/logo/neysek-yazi.png" alt="NEYSEK?" height="70">
</p>

<h3 align="center">Ne yesek? Bütçene göre seç.</h3>

<p align="center">
Bandırma Onyedi Eylül Üniversitesi · Yönetim Bilişim Sistemleri<br>
YBS3159 Üretici Yapay Zekâ · Final Projesi · Aralık 2026
</p>

<p align="center">
<a href="https://neysek-vercel.vercel.app"><b>Canlı web sitesi</b></a> ·
<a href="docs/istem-kitapcigi.pdf"><b>CO-STAR istem kitapçığı</b></a> ·
<a href="docs/tanitim-videosu.mp4"><b>Tanıtım videosu</b></a> ·
<a href="crm/NEYSEK_CRM_Final_Enterprise_Tested.html"><b>CRM demosu</b></a>
</p>

---

## İçindekiler

1. [Start-up tanıtımı](#1-start-up-tanıtımı)
2. [Ekip ve görev dağılımı](#2-ekip-ve-görev-dağılımı)
3. [Canlı bağlantılar](#3-canlı-bağlantılar)
4. [Ürünler ve bütünleşik yapı](#4-ürünler-ve-bütünleşik-yapı)
5. [Depo yapısı](#5-depo-yapısı)
6. [Yerelde çalıştırma](#6-yerelde-çalıştırma)
7. [Ekran görüntüleri](#7-ekran-görüntüleri)
8. [Kullanılan teknolojiler](#8-kullanılan-teknolojiler)
9. [Tanıtım videosu](#9-tanıtım-videosu)
10. [Güvenli demo ortamı ve erişim bilgileri](#10-güvenli-demo-ortamı-ve-erişim-bilgileri)
11. [Güvenlik](#11-güvenlik)
12. [Belgeler](#12-belgeler)
13. [Üretici yapay zekâ kullanımı](#13-üretici-yapay-zekâ-kullanımı)

---

## 1. Start-up tanıtımı

Üniversite öğrencisi her gün aynı iki soruyu sorar: **“Bugün ne yesek?”** ve **“Bütçem buna yeter mi?”**
Menüler farklı sitelerde, QR kodlarda ve sosyal medyada dağınıktır; bütçeye uygun bir seçenek bulmak ve günlük harcamayı takip etmek zaman alır.

**NEYSEK?**, Bandırma’daki öğrenciler ve genç yetişkinler için bir yemek ve bütçe planlama girişimidir. Kullanıcı günlük bütçesini girer, bütçeyi öğünlere paylaştırır, bütçesine uyan yemekleri bulur, planına ekler ve harcamasını takip eder. Girişimin ekibi ise kullanıcı ve işletme ilişkilerini CRM sistemiyle yönetir.

| | |
|---|---|
| **Sorun** | Dağınık menüler, belirsiz fiyatlar, plansız harcama |
| **Çözüm** | Bütçeye göre öneri yapan uygulama, tanıtım sitesi ve müşteri ilişkileri sistemi |
| **Hedef kitle** | Günlük yemek bütçesi sınırlı üniversite öğrencileri, genç yetişkinler ve yerel işletmeler |
| **Değerler** | Şeffaflık · Denge · Güven |
| **Ton** | Samimi. Dengeli. Güvenilir. |
| **Arketip** | Bilge Dost |

## 2. Ekip ve görev dağılımı

<table>
<tr>
<td align="center" width="33%"><img src="docs/ekip/nilayda-nur-umut.jpg" width="150" alt="Nilayda Nur Ümüt"><br><b>Nilayda Nur Ümüt</b><br>Web sitesi</td>
<td align="center" width="33%"><img src="docs/ekip/oznur-basboga.jpg" width="150" alt="Öznur Başboğa"><br><b>Öznur Başboğa</b><br>CRM sistemi</td>
<td align="center" width="33%"><img src="docs/ekip/kayra-acaroglu.jpg" width="150" alt="Kayra Acaroğlu"><br><b>Kayra Acaroğlu</b><br>Yapay zekâ uygulaması</td>
</tr>
</table>

| Ekip üyesi | Sorumluluk | Klasörler |
|---|---|---|
| **Nilayda Nur Ümüt** | Tanıtım web sitesi: tasarım, gerçek menü verisi, asistan, Vercel yayını | [`website/`](website) |
| **Öznur Başboğa** | CRM sistemi: müşteri, iş ortağı, kampanya, destek ve analitik modülleri; sentetik veri üreticisi; CRM testleri | [`crm/`](crm), [`database/crm-sentetik/`](database/crm-sentetik) |
| **Kayra Acaroğlu** | Yapay zekâ destekli yemek ve bütçe uygulaması, sunucu ve Supabase veritabanı şeması | [`ai-app/`](ai-app), [`backend/`](backend), [`database/supabase-semasi.sql`](database/supabase-semasi.sql) |

## 3. Canlı bağlantılar

| Ürün | Bağlantı | Not |
|---|---|---|
| **Web sitesi** | https://neysek-vercel.vercel.app | Vercel’de yayında |
| **CRM** | [`crm/NEYSEK_CRM_Final_Enterprise_Tested.html`](crm/NEYSEK_CRM_Final_Enterprise_Tested.html) | Herkese açık canlı adresi yok; dosya indirilip Chrome ile açılan çevrimdışı demo |
| **CRM (Supabase entegre)** | [`crm/NEYSEK_CRM_Supabase_Entegre.html`](crm/NEYSEK_CRM_Supabase_Entegre.html) | Herkese açık canlı adresi yok; Chrome ile açılır, ortak Supabase veritabanına bağlanır ([6.2](#62-crm)) |
| **Yapay zekâ uygulaması** | — | Herkese açık canlı adresi yok; yerelde sunum kipinde çalışır ([6.3](#63-yapay-zekâ-uygulaması)) |

## 4. Ürünler ve bütünleşik yapı

| Ürün | Ne yapar? |
|---|---|
| **Web sitesi** | Girişimi tanıtır. Bandırma’daki 6 kafe ve restoranın 616 gerçek menü ürününü bütçeye göre süzer; keşif, bütçe, menü, rota ve asistan sayfaları vardır. Ziyaretçiyi uygulamaya yönlendirir. |
| **Yapay zekâ uygulaması** | Kullanıcının günlük bütçesini öğünlere paylaştırır, bütçeye uyan yemekleri önerir, plan, sepet ve harcama kaydı tutar. Yemek Asistanı kural tabanlı çalışır; isteğe bağlı olarak kullanıcı izniyle Claude API’ye bağlanır. |
| **CRM** | Öğrenci, gezgin ve işletme müşterilerini; yemek planlarını, kampanyaları, destek taleplerini, RFM ve kohort analizlerini tek panelde gösterir. |

```text
 Ziyaretçi ──► Web sitesi ──(uygulamaya yönlendirme)──► Yapay zekâ uygulaması
                                                            │  yeni müşteri kaydı
                                                            ▼
                                                  Ortak veritabanı (Supabase)
                                                            │
                                                            ▼
                                                   CRM · müşteri ekranı
```

**Entegrasyon durumu:** Uygulamada oluşturulan yeni müşteri kaydının bağlantılı CRM sürümünde görüntülendiği, CRM sorumlusu tarafından elle doğrulandı. Kapsam ve sınırları: [`docs/crm-entegrasyon-aciklamasi.md`](docs/crm-entegrasyon-aciklamasi.md). Bu bağlantılı sürüm depoda [`crm/NEYSEK_CRM_Supabase_Entegre.html`](crm/NEYSEK_CRM_Supabase_Entegre.html) dosyasıdır: uygulamaya kayıt olan kullanıcıları ortak Supabase veritabanından okur. Çevrimdışı CRM demosu ise kendi sentetik verisiyle çalışır; ortak veritabanına bağlanmaz. Web sitesi ve uygulama aynı marka sistemini (renkler, Manrope ve Inter, logo) kullanır.

## 5. Depo yapısı

```text
neysek-ybs3159-final/
├── website/                 Tanıtım web sitesi (HTML, CSS, JavaScript)
│   ├── index.html
│   ├── assets/              Logo, ürün görselleri, hamburger katmanları
│   └── README.md
├── crm/                     CRM sistemi (React + Vite)
│   ├── src/  tests/
│   ├── index.html  vite.config.js  build-offline.mjs
│   ├── package.json  package-lock.json
│   ├── NEYSEK_CRM_Final_Enterprise_Tested.html   Çevrimdışı demo
│   ├── NEYSEK_CRM_Supabase_Entegre.html          Supabase'e bağlanan sürüm
│   └── README.md
├── ai-app/                  Yapay zekâ uygulaması (React + Vite + TypeScript)
│   ├── src/  server/  tests/  e2e/  scripts/  docs/
│   ├── assets/              Logo ve simgeler
│   ├── package.json  .env.example
│   ├── CALISTIRMA_TALIMATLARI.md
│   └── README.md
├── backend/                 Sunucu kaynak kodları (Node.js)
│   ├── src/  tests/  data/
│   ├── .env.example
│   └── README.md
├── database/
│   ├── supabase-semasi.sql  Uygulamanın Supabase şeması (25 tablo)
│   ├── crm-sentetik/        CRM şeması ve sentetik veri üreticisi
│   └── veri-sozlugu.md      İki veri yapısının sözlüğü
├── docs/
│   ├── istem-kitapcigi.md   CO-STAR istem kitapçığı (Markdown)
│   ├── istem-kitapcigi.pdf  CO-STAR istem kitapçığı (PDF, 322 sayfa)
│   ├── tanitim-videosu.mp4  Tanıtım videosu
│   ├── crm-test-raporu.md
│   ├── crm-teknik-dokumantasyon.md
│   ├── crm-entegrasyon-aciklamasi.md
│   ├── crm-istemleri.md  crm-istemleri.pdf
│   ├── ekip/                Ekip fotoğrafları
│   └── screenshots/
│       ├── website/  crm/  ai-app/
├── .gitignore
└── README.md
```

## 6. Yerelde çalıştırma

| Ürün | Gerekenler |
|---|---|
| Web sitesi | Yalnız tarayıcı (isteğe bağlı Python) |
| CRM | Çevrimdışı demo için yalnız Chrome; kaynaktan çalıştırmak için Node.js 24 |
| Yapay zekâ uygulaması | Node.js 22.18 veya üstü |

Hiçbiri API anahtarı, hesap ya da ücretli hizmet gerektirmez.

### 6.1 Web sitesi

`website/index.html` dosyasına çift tıklayın ya da yerel sunucuyla açın:

```bash
cd website
python3 -m http.server 8000      # Windows: py -m http.server 8000
```

Tarayıcıda `http://localhost:8000` adresine gidin. Ayrıntılar: [`website/README.md`](website/README.md)

### 6.2 CRM

**Hızlı demo:** [`crm/NEYSEK_CRM_Final_Enterprise_Tested.html`](crm/NEYSEK_CRM_Final_Enterprise_Tested.html) dosyasını Chrome ile açın. Terminal ve internet gerekmez.

**Supabase entegre sürüm:** [`crm/NEYSEK_CRM_Supabase_Entegre.html`](crm/NEYSEK_CRM_Supabase_Entegre.html) dosyasını Chrome ile açın. Bağlantı formuna Supabase proje adresini (`https://….supabase.co`), **Publishable key**'i ve `crm` rolü atanmış bir hesabın e-posta ve şifresini girin. Veritabanında [`database/supabase-semasi.sql`](database/supabase-semasi.sql) içindeki `crm_app_customers` fonksiyonu kurulu olmalıdır. Anahtar ve şifre dosyada saklanmaz; gizli (secret / service_role) anahtar kabul edilmez. İnternet bağlantısı gerekir.

**Kaynaktan:**

```bash
cd crm
npm ci
npm run dev -- --host 127.0.0.1      # http://127.0.0.1:3000/
node --test tests/*.test.js          # testler
node ../database/crm-sentetik/uret.mjs   # sentetik veri üretimi ve doğrulama
```

Ayrıntılar: [`crm/README.md`](crm/README.md)

### 6.3 Yapay zekâ uygulaması

```bash
cd ai-app
npm ci
npm run dev:sunum                    # http://localhost:5173/sunum.html
```

Sunum kipi sunucu, veritabanı ve anahtar olmadan çalışır. Sunucuyla çalışan normal kip, tek dosyalık sürüm ve testler: [`ai-app/CALISTIRMA_TALIMATLARI.md`](ai-app/CALISTIRMA_TALIMATLARI.md). Windows’ta `ai-app/NEYSEK_BASLAT.bat` dosyası gerekli paketleri kurup uygulamayı başlatır.

### 6.4 Back-end

```bash
cd backend
npm start                            # http://127.0.0.1:8787/api/health → {"ok":true,...}
npm test
```

Kurulum gerekmez; sunucunun dış paket bağımlılığı yoktur. `backend/` klasörü ortak iş kurallarını `../ai-app/src` altından aldığı için `ai-app/` ile aynı depoda durmalıdır. Sunucu `.env` olmadan da açılır ve kataloğu `backend/data/` içindeki JSON dosyalarından sunar. Supabase ve Claude API isteğe bağlıdır; değişkenler [`backend/.env.example`](backend/.env.example) içinde boş olarak listelenmiştir. Ayrıntılar: [`backend/README.md`](backend/README.md)

## 7. Ekran görüntüleri

### Web sitesi · bilgisayar

| | |
|---|---|
| ![](docs/screenshots/website/web-01-ana-sayfa.jpg) | ![](docs/screenshots/website/web-05-menuler.jpg) |
| Ana Sayfa | Menüler |
| ![](docs/screenshots/website/web-04-butce.jpg) | ![](docs/screenshots/website/web-03-kesfet.jpg) |
| Bütçe | Keşfet |

### Web sitesi · mobil

| | | | |
|---|---|---|---|
| ![](docs/screenshots/website/mobil-01-ana-sayfa.jpg) | ![](docs/screenshots/website/mobil-04-menuler.jpg) | ![](docs/screenshots/website/mobil-03-butce.jpg) | ![](docs/screenshots/website/mobil-06-asistan.jpg) |
| Ana Sayfa | Menüler | Bütçe | Asistan |

Tüm web ekranları: [`docs/screenshots/website/`](docs/screenshots/website)

### Yapay zekâ uygulaması · mobil

| | | | |
|---|---|---|---|
| ![](docs/screenshots/ai-app/01-giris.jpg) | ![](docs/screenshots/ai-app/06-ana-sayfa.jpg) | ![](docs/screenshots/ai-app/08-kesfet.jpg) | ![](docs/screenshots/ai-app/13-planim.jpg) |
| Giriş | Ana Sayfa | Keşfet | Planım |
| ![](docs/screenshots/ai-app/04-butce-belirleme.jpg) | ![](docs/screenshots/ai-app/15-yemek-asistani.jpg) | ![](docs/screenshots/ai-app/17-asistan-yaniti.jpg) | ![](docs/screenshots/ai-app/19-sepetim.jpg) |
| Bütçe belirleme | Yemek Asistanı | Asistan yanıtı | Sepetim |

### Yapay zekâ uygulaması · masaüstü

| | |
|---|---|
| ![](docs/screenshots/ai-app/masaustu-ana-sayfa.png) | ![](docs/screenshots/ai-app/masaustu-asistan.png) |
| Ana Sayfa | Yemek Asistanı |

Tüm uygulama ekranları (24): [`docs/screenshots/ai-app/`](docs/screenshots/ai-app)

### CRM

![Yönetim paneli](docs/screenshots/crm/01-panel.png)

| | |
|---|---|
| ![](docs/screenshots/crm/03-musteriler.png) | ![](docs/screenshots/crm/04-musteri-detay.png) |
| Müşteriler | Müşteri detayı |
| ![](docs/screenshots/crm/07-kampanyalar.png) | ![](docs/screenshots/crm/08-destek.png) |
| Pazarlama | Müşteri hizmetleri |
| ![](docs/screenshots/crm/10-rfm.png) | ![](docs/screenshots/crm/11-kohort.png) |
| RFM analizi | Kohort analizi |

Tüm CRM ekranları: [`docs/screenshots/crm/`](docs/screenshots/crm)

## 8. Kullanılan teknolojiler

| Alan | Web sitesi | CRM | Yapay zekâ uygulaması ve back-end |
|---|---|---|---|
| Arayüz | HTML5, CSS3, JavaScript (kütüphanesiz) | React 19, Vite 7, JavaScript, Lucide React | React 19, Vite, TypeScript |
| Sunucu | — (statik) | — (tarayıcıda çalışır) | Node.js 22 |
| Veri | Gömülü gerçek menü verisi | Bellekte 11 tablo, SQLite referans şeması | Supabase (PostgreSQL), JSON katalog |
| Yapay zekâ | Claude (Claude içinde açıldığında), kural tabanlı asistan | — | Claude API (isteğe bağlı, izinli), kural tabanlı asistan |
| Test | Playwright ile ekran kontrolleri | Node.js test koşucusu | Node test, Playwright (e2e), tsc |
| Yayın | Vercel, GitHub | Tek dosyalık çevrimdışı HTML | Yerel / tek dosyalık sunum sürümü |
| Tasarım | Manrope, Inter · #24685A, #E99A45, #F7F4EC, #20364A | Manrope, Inter | Marka kiti |

## 9. Tanıtım videosu

[![NEYSEK? tanıtım videosu](docs/tanitim-videosu-kapak.jpg)](docs/tanitim-videosu.mp4)

▶️ [`docs/tanitim-videosu.mp4`](docs/tanitim-videosu.mp4) · 50 saniye · 1920×1080. GitHub’da dosyaya tıklayınca video tarayıcıda oynatılır.

## 10. Güvenli demo ortamı ve erişim bilgileri

Bütün demolar yalnız **sentetik ya da herkese açık** veriyle çalışır; hiçbiri gerçek kişisel veri içermez ve giriş bilgisi gerektirmez.

| Ürün | Demo | Erişim | Veri |
|---|---|---|---|
| Web sitesi | https://neysek-vercel.vercel.app | Herkese açık, giriş yok | İşletmelerin herkese açık menüleri (4 Aralık 2026) |
| CRM | `crm/NEYSEK_CRM_Final_Enterprise_Tested.html` | Chrome ile açın; demo yönetici rolüyle açılır, şifre yok | 800 sentetik müşteri, 2.500 plan, 6 kampanya, 120 destek talebi (sabit başlangıç değeri 20261205) |
| CRM (Supabase entegre) | `crm/NEYSEK_CRM_Supabase_Entegre.html` | Chrome ile açın; proje adresi, Publishable key ve `crm` rolü atanmış bir hesapla bağlanılır. Erişim bilgileri depoda yer almaz | Sentetik portföy aynı; ek olarak uygulamaya kayıt olan kullanıcıların yalnız görünen adı ve kayıt tarihi gösterilir, bunlar analizlere katılmaz |
| Yapay zekâ uygulaması | `npm run dev:sunum` | Sunum kipi hesap istemez; sunucuyla çalışan normal kipte **“Misafir olarak devam et”** seçilir | Depodaki katalog verisi; örnek değerlendirmeler “örnek” etiketlidir |

> Demolarda gerçek isim, e-posta, telefon ya da şifre girmeyin.

## 11. Güvenlik

- Depoda ve ZIP’te **API anahtarı, şifre, `.env` dosyası, veritabanı yedeği ya da gerçek kişisel veri yoktur.** Yalnız boş `.env.example` şablonları vardır.
- `.gitignore`, `.env`, `node_modules`, derleme çıktıları ve yedek dosyaları depo dışında tutar.
- Testlerde geçen `sk-ant-test-placeholder-not-a-real-key` gerçek bir anahtar değildir; test için yazılmış bir yer tutucudur.
- Yapay zekâ uygulamasında anahtar yalnız sunucunun `.env` dosyasında durur; tarayıcıya ve derlenmiş dosyalara girmez (`npm run check:secrets` ile denetlenir).

## 12. Belgeler

| Belge | İçerik |
|---|---|
| [`docs/istem-kitapcigi.pdf`](docs/istem-kitapcigi.pdf) · [`.md`](docs/istem-kitapcigi.md) | CO-STAR istem kitapçığı: web sitesi (71 istem), CRM (73 kayıt), yapay zekâ uygulaması (49 istem) |
| [`docs/crm-test-raporu.md`](docs/crm-test-raporu.md) | CRM test sonuçları |
| [`docs/crm-teknik-dokumantasyon.md`](docs/crm-teknik-dokumantasyon.md) | CRM formülleri, veri modeli ve mimarisi |
| [`docs/crm-entegrasyon-aciklamasi.md`](docs/crm-entegrasyon-aciklamasi.md) | Uygulama–CRM müşteri kaydı entegrasyonu |
| [`database/veri-sozlugu.md`](database/veri-sozlugu.md) | Uygulama ve CRM veri sözlüğü |
| [`ai-app/docs/`](ai-app/docs) | Uygulamanın mimari, güvenlik, KVKK ve aşama raporları |

## 13. Üretici yapay zekâ kullanımı

| Araç | Görev |
|---|---|
| Claude (Anthropic) | Web sitesi, CRM ve uygulamanın kodu, testleri ve belgeleri; her adım ekip üyesinin istemi ve onayıyla |
| Claude API | Uygulamadaki Yemek Asistanı’nın isteğe bağlı yapay zekâ kipi (kullanıcı izni ve kota ile) |

Kullanılan bütün istemler sırasıyla [`docs/istem-kitapcigi.md`](docs/istem-kitapcigi.md) kitapçığındadır; PDF sürümü [`docs/istem-kitapcigi.pdf`](docs/istem-kitapcigi.pdf). Menü ve fiyatlar yapay zekâ ile üretilmemiştir; temsilî yemek görselleri gerçek ürünü göstermez.

---

<p align="center">© 2026 NEYSEK? · Ne yesek? Bütçene göre seç.</p>
