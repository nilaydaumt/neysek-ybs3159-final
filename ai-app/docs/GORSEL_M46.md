# M46 · Tavada Tavuk (Liman AVM) görselleri (26.12.2026)

## Sorun
İşletmenin kapağı ve sunum modundaki örnek menü kartları "tavada tavuk sote" fotoğrafını kullanıyordu. Marka sade sote
satmıyor; görsel gerçek menüyü yansıtmıyordu.

## Araştırma (26.12.2026)
- Bandırma şubesi Liman AVM'nin yeme-içme listesinde yer alıyor (limanavm.com.tr). Şubenin kendi çevrim içi menüsü bulunamadı;
  markanın resmî sitesi (tavadatavuk.net) bu ortamdan açılamadı.
- Markanın başka şubelerinin Migros Yemek ve Yemeksepeti sayfalarına göre ana ürün **tavada soslu tavuk bonfile**:
  köri, acılı köri, kremalı mantar ("Mantar Tarlası"), kekikli kremalı ("Kekik Tarlası"), cheddar, cipsli cheddar, barbekü,
  sweet chili, peri peri. Tabakta **pesto soslu makarna ve salata** ile servis ediliyor.
- Diğer kategoriler: çıtır küp tabağı / popcorn tavuk, tavuklu penne çeşitleri, soslu bonfile, ızgaralar, çorbalar, mantı.
- Bandırma şubesine özgü ipuçları: kullanıcı şikâyetlerinde "peri peri soslu tavuk" ve "çıtır küp tabağı" geçiyor.
- Bu bilgiler yalnız **görsel türünü** seçmek için kullanıldı. Bandırma şubesi için doğrulanmış fiyat/menü kaynağı hâlâ yok;
  normal modda menü gösterilmiyor, kataloğa ürün ya da fiyat eklenmedi.

## Görsel kaynağı
İşletmenin, Migros Yemek'in ve Yemeksepeti'nin kendi fotoğrafları **alınmadı** (izin yok). 16 aday Pexels fotoğrafı
(`data-review/gorsel-adaylari-m46.json`) kullanıcının bilgisayarında `NEYSEK_GORSEL_INDIR_M46.bat` ile indirildi, tek tek
gözle incelendi; 9'u seçildi, 7'si elendi.

| Dosya (temsili/) | Pexels | Kullanım |
|---|---|---|
| soslu-tavuk-makarna | 23996341 | **Kapak** ve soslu tavuk tavalar: soslu tavuk + makarna + salata aynı tabakta |
| soslu-tavuk-patates | 35872317 | Soslu tavuk (alternatif) |
| kremali-tavuk | 8739084 | Kremalı soslu tavuk (alternatif) |
| soslu-bonfile | 16845753 | Soslu bonfile |
| tavuklu-penne | 33515064 | Tavuklu penne |
| tavuklu-makarna-kase | 9760210 | Tavuklu makarna (alternatif) |
| citir-kup | 39853099 | Çıtır küp tabağı |
| citir-kup-2 | 31300944 | Çıtır küp (alternatif) |
| citir-tavuk-serit | 33254639 | Çıtır tavuk (alternatif) |

Elenenler: pilavlı köri (marka makarna ile servis ediyor), mantıya benzeyen tabak, ekmekli karışık tabak, masada dizüstü
bilgisayar görünen kare, baskılı ambalaj kâğıdı görünen sepet, iki benzer kare.
Hepsi 720×540 WebP (23–81 KB), EXIF'siz; kaynak, lisans ve kırpma odağı `data-review/gorsel-kaynaklari.json` ve
`data-review/gorsel-odak.json` içinde. Hepsi **temsili**dir; işletmenin kendi fotoğrafı değildir.

## Kod ve veri
- `src/data/images/registry.ts`: 9 yeni görsel; kurallar — "tavada tavuk / soslu tavuk / Mantar Tarlası / Kekik Tarlası" →
  soslu tavuk tabağı, "çıtır küp / popcorn tavuk" → çıtır küp, "tavuklu penne" → penne, "soslu bonfile" → bonfile.
  "Tavuk sote" eski görselinde kaldı. Başka hiçbir işletmenin ataması değişmedi (atama dosyalarının farkı yalnız dört
  Tavada Tavuk satırı).
- `server/data/verified-bandirma.json`: yalnız Tavada Tavuk kapak anahtarı (`temsili__soslu-tavuk-makarna`); sunum verisi ve
  tohum SQL'i yeniden üretildi.
- **Canlı Supabase:** kapak anahtarı canlıda `branches.cover_key` alanından gelir. Güncelleme hazır, **onay bekliyor**:
  `supabase/fixes/m46_tavada_tavuk_kapak.sql`. Onaylanana kadar normal modda eski kapak görünür.

## Açık karar
Sunum modundaki örnek menüde ürün adları hâlâ genel ("Tavada Tavuk (Porsiyon)", "Kaşarlı Tavada Tavuk"…). Markanın gerçek
ürün adlarıyla değiştirilmesi kullanıcı onayına bırakıldı; fiyatlar her durumda "örnek" kalır.
