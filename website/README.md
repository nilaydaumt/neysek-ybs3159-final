<p align="center">
  <img src="assets/logo/neysek-simge.png" alt="" height="72">
  <img src="assets/logo/neysek-yazi.png" alt="NEYSEK?" height="64">
</p>

<h3 align="center">Ne yesek? Bütçene göre seç.</h3>

<p align="center">
Bandırma’daki kafe ve restoranların gerçek menülerinden bütçene uyanı bulan yemek rehberi.<br>
Web sitesi · YBS3159 Üretici Yapay Zekâ · Final projesi · Aralık 2026<br>Ekip, görev dağılımı ve projenin diğer bölümleri (CRM, yapay zekâ uygulaması, back-end) için <a href="../README.md">ana README</a>’ye bakın.
</p>

---

## İçindekiler

- [Start-up tanıtımı](#start-up-tanıtımı)
- [Canlı bağlantılar](#canlı-bağlantılar)
- [Özellikler](#özellikler)
- [Ekran görüntüleri](#ekran-görüntüleri)
- [Kullanılan teknolojiler](#kullanılan-teknolojiler)
- [Proje yapısı](#proje-yapısı)
- [Yerelde çalıştırma](#yerelde-çalıştırma)
- [Vercel’de yayınlama](#vercelde-yayınlama)
- [Veri ve kaynaklar](#veri-ve-kaynaklar)
- [Yapay zekâ asistanı](#yapay-zekâ-asistanı)
- [Güvenlik ve demo ortamı](#güvenlik-ve-demo-ortamı)
- [Belgeler](#belgeler)
- [Tanıtım videosu](#tanıtım-videosu)

---

## Start-up tanıtımı

Üniversite öğrencisi her gün aynı iki soruyu sorar: **“Bugün ne yesek?”** ve **“Bütçem buna yeter mi?”**
Menüler farklı sitelerde, QR kodlarda ve sosyal medyada dağınık; hangi mekânda bütçeye uygun ne olduğunu görmek için tek tek bakmak gerekiyor.

**NEYSEK?** Bandırma’daki kafe ve restoranların gerçek menülerini tek yerde toplar. Ziyaretçi bütçesini ve kişi sayısını yazar; NEYSEK? hangi mekânda hangi ürünün bütçeye uyduğunu, mekânın nerede olduğunu ve yürüyerek kaç dakika sürdüğünü gösterir.

| | |
|---|---|
| **Hedef kitle** | Bandırma’da bütçesini düşünen üniversite öğrencileri ve genç yetişkinler |
| **Değerler** | Şeffaflık · Denge · Güven |
| **Ton** | Samimi. Dengeli. Güvenilir. |
| **Veri** | 6 gerçek mekân, 616 menü ürünü (işletmelerin kendi menü sayfalarından) |

Site yalnız tanıtım amaçlıdır: sipariş almaz, ödeme yapmaz, üyelik istemez.

## Canlı bağlantılar

| | Bağlantı |
|---|---|
| Web sitesi (Vercel) | https://neysek-vercel.vercel.app |
| Web sitesi (Claude artifact) | https://claude.ai/artifact/ShxX6zCqTC2dC5BvrFwztC |

Web sitesi **Nilayda Nur Ümüt** tarafından geliştirildi.

## Özellikler

| Sayfa | Ne yapar? |
|---|---|
| **Ana Sayfa** | Başlığın çevresinde dönen, tıklanabilir ve sürüklenebilir menü görselleri; aşağı kaydırınca parça parça birleşen hamburger |
| **Keşfet** | Mekânlar harita üzerinde; ad ya da yemeğe göre arama, fiyat süzgeci |
| **Bütçe** | Toplam tutar ve kişi sayısı öğünlere dağıtılır; her öğüne uyan gerçek ürünler listelenir |
| **Menüler** | 616 ürün kategorilere ayrılmış katalog; içeceklerle başlar, açılır kapanır filtreler |
| **Rota** | Birkaç mekânı sıraya koyup yürüyüş rotası çıkarma |
| **Asistan** | “2 kişi 500 TL akşam” gibi doğal dille soru; gerçek menülerden öneri |
| **Hakkımızda** | Marka değerleri, verinin kaynağı ve alınma tarihi, her mekânın menü bağlantısı |

## Ekran görüntüleri

### Web

| | |
|---|---|
| ![Ana Sayfa](../docs/screenshots/website/web-01-ana-sayfa.jpg) | ![Birleşen hamburger](../docs/screenshots/website/web-02-hamburger.jpg) |
| Ana Sayfa | Kaydırınca birleşen hamburger |
| ![Keşfet](../docs/screenshots/website/web-03-kesfet.jpg) | ![Bütçe](../docs/screenshots/website/web-04-butce.jpg) |
| Keşfet | Bütçe |
| ![Menüler](../docs/screenshots/website/web-05-menuler.jpg) | ![Rota](../docs/screenshots/website/web-06-rota.jpg) |
| Menüler | Rota |
| ![Asistan](../docs/screenshots/website/web-07-asistan.jpg) | ![Hakkımızda](../docs/screenshots/website/web-08-hakkimizda.jpg) |
| Asistan | Hakkımızda |

### Mobil

| | | | |
|---|---|---|---|
| ![](../docs/screenshots/website/mobil-01-ana-sayfa.jpg) | ![](../docs/screenshots/website/mobil-02-kesfet.jpg) | ![](../docs/screenshots/website/mobil-03-butce.jpg) | ![](../docs/screenshots/website/mobil-04-menuler.jpg) |
| Ana Sayfa | Keşfet | Bütçe | Menüler |
| ![](../docs/screenshots/website/mobil-05-filtreler.jpg) | ![](../docs/screenshots/website/mobil-06-asistan.jpg) | ![](../docs/screenshots/website/mobil-07-hakkimizda.jpg) | ![](../docs/screenshots/website/mobil-08-uygulama-sayfasi.jpg) |
| Açılır filtreler | Asistan | Hakkımızda | Uygulama sayfası |

> Ekran görüntüleri test ortamında alınmıştır; orada Manrope yazı tipi yüklenemediği için başlıklar yedek yazı tipiyle görünür.

## Kullanılan teknolojiler

| Alan | Teknoloji |
|---|---|
| Arayüz | HTML5, CSS3, JavaScript (ES2020) — dış kütüphane yok |
| Yazı tipleri | Manrope (başlık), Inter (metin) — Google Fonts |
| Görseller | WebP ürün görselleri, SVG ikonlar |
| Harita | Sitenin içinde çizilen sadeleştirilmiş SVG harita |
| Yapay zekâ | Claude (site Claude içinde açıldığında), kural tabanlı asistan (diğer her yerde) |
| Yayın | Vercel (statik site), GitHub |
| Geliştirme | Claude (Anthropic) ile; istemler `../docs/istem-kitapcigi.md` içinde |

## Proje yapısı

```text
neysek-ybs3159-final/
├── website/                     ← bu klasör
│   ├── index.html               Sitenin tamamı (HTML, CSS, JavaScript ve menü verisi)
│   ├── README.md
│   └── assets/
│       ├── logo/                NEYSEK? yazısı ve simgesi
│       ├── urunler/             93 temsilî ürün görseli (Q_*.webp)
│       ├── gorseller/           Tanıtım görselleri
│       └── hamburger/           Ana sayfadaki hamburgerin katmanları
└── docs/
    └── screenshots/website/     Bu README’deki web ve mobil ekranlar
```

Menü verisi `index.html` içinde `const BV=[…]` dizisinde, ürün–görsel eşleşmeleri `const NIMG={…}` içindedir.

## Yerelde çalıştırma

Ek kurulum gerekmez. Komutları `website/` klasöründe çalıştırın. İki yol var:

**1. Doğrudan açmak:** `index.html` dosyasına çift tıklayın.

**2. Yerel sunucuyla (önerilen):** `website/` klasöründe terminal açıp çalıştırın, ardından tarayıcıda `http://localhost:8000` adresine gidin.

```bash
# Windows
py -m http.server 8000

# macOS / Linux
python3 -m http.server 8000
```

Sayfalara doğrudan gitmek için adresin sonuna `#kesfet`, `#butce`, `#menuler`, `#rota`, `#asistan` ya da `#hakkimizda` ekleyin.

## Vercel’de yayınlama

1. vercel.com → **Add New → Project**.
2. **Install** ile Vercel’in GitHub uygulamasına bu depoya erişim verin.
3. Depoyu **Import** edin. **Root Directory** olarak `website` klasörünü seçin; Framework Preset **Other** kalsın ve **Deploy**’a basın.
4. Sonraki her commit Vercel’de otomatik olarak yayına çıkar.


## Veri ve kaynaklar

- Menü ve fiyatlar işletmelerin **kendi menü sayfalarından 4 Aralık 2026** tarihinde alındı; konumlar Google Haritalar’dan 6 Aralık 2026’da alındı.
- Örnek restoran, uydurma ürün ya da tahmini fiyat yoktur. Menüsüne ulaşılamayan mekân listelenmez.
- Her mekânın menü kaynağı sitede **Hakkımızda** sayfasında bağlantı olarak verilir.
- Ürün fotoğrafları **temsilîdir**; işletmenin kendi fotoğrafı değildir.
- Fiyatlar zamanla değişebilir; siparişten önce mekândan teyit edilmelidir.

| Mekân | Ürün |
|---|---|
| Patron Cafe | 68 |
| Berlin Coffee | 89 |
| Latife Türk Kahvesi | 115 |
| Mum Kafe | 182 |
| Melankoli Çikolata | 70 |
| Boston Drink & Dessert | 92 |

## Yapay zekâ asistanı

Asistanın iki kipi vardır:

- **Claude kipi:** Site Claude’un görüntüleyicisinde açıldığında Claude’a bağlanır. Model ürün, fiyat ve mekânı yalnız sitenin `menu_ara` ve `mekanlari_listele` araçlarından alır; listede olmayanı uydurmaz.
- **Kural tabanlı kip:** Vercel’de ve diğer her yerde çalışır. Mesajdaki bütçe, kişi sayısı ve öğünü çözer, gerçek menülerden öneri çıkarır. Ekranda “Kural tabanlı mod” yazar.

Asistan alerji ya da sağlık konusunda bir ürünün güvenli olduğunu garanti etmez.

## Güvenlik ve demo ortamı

- Depoda **API anahtarı, şifre, `.env` dosyası ya da kişisel veri yoktur**; site çalışmak için bunlara ihtiyaç duymaz.
- Sitede üyelik ve giriş yoktur; kullanıcıdan veri toplanmaz. Bu yüzden ayrı bir demo hesabı gerekmez: canlı site herkese açık demo ortamıdır.
- Sitedeki tüm veriler işletmelerin herkese açık menüleridir.

## Belgeler

- Projenin CO-STAR istem kitapçığı: [`../docs/istem-kitapcigi.md`](../docs/istem-kitapcigi.md) · [PDF](../docs/istem-kitapcigi.pdf) 
- Web sitesi ekran görüntüleri: [`../docs/screenshots/website/`](../docs/screenshots/website/)

## Tanıtım videosu

[![NEYSEK? tanıtım videosu](../docs/tanitim-videosu-kapak.jpg)](../docs/tanitim-videosu.mp4)

---

<p align="center">© 2026 NEYSEK? · Ne yesek? Bütçene göre seç.</p>
