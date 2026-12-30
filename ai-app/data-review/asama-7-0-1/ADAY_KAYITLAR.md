# Aşama 7.0.1 · Aday kayıtlar ve bekleyen menü aktarımları

Bu klasördeki hiçbir kayıt canlı veritabanına **aktarılmadı**. Canlı aktarım yalnız kullanıcı onayıyla ve yönetim panelinin "Toplu aktarım (Excel/CSV)" önizlemesinden geçerek yapılır.

## 1. Marka menüleri (6 şube) — `aday-menuler/*.csv`

Ürün adları markanın genel menüsünden (aşağıdaki kaynaklar) alındı. **Fiyat sütunu bilerek boştur**: Bandırma şubesinde ürünün bulunduğu ve fiyatı yerinde/şube kanalında doğrulanmadan içe aktarım önizlemesi satırları kabul etmez ("Fiyat geçersiz"). "Sunum tahmini" sütunu yalnız bilgi içindir; aktarılmaz ve gerçek fiyat yerine kullanılmamalıdır. Aktif sütunu varsayılan olarak "hayır"dır.

| Şube | Ürün | Kaynak |
|---|---:|---|
| Burger King (Liman AVM) | 20 | [karekod.org — Burger King menü fiyatları (6 Eylül 2026, çevrimiçi sipariş örnekleri)](https://www.karekod.org/blog/burger-king-menu-fiyatlari/) (2026-11-28)<br>[Migros Yemek — Burger King (başka şube) ürün listesi](https://www.migros.com.tr/yemek/burger-king-merkez-1-murat-mah-st-1b66d) (2026-11-28) |
| Popeyes (Liman AVM) | 14 | [karekod.org — Popeyes menü fiyatları (8 Eylül 2026, Tıkla Gelsin fiyat örnekleri)](https://www.karekod.org/blog/popeyes-menu-fiyatlari-2022/) (2026-11-28)<br>[karekod.org — Popeyes menü listesi (kemikli/kemiksiz tavuk, sandviçler)](https://www.karekod.org/blog/popeyes-menu-fiyatlari/) (2026-11-28) |
| Arby's (Liman AVM) | 18 | [karekod.org — Arby's menü fiyatları (13 Mart 2026 güncellemesi; fiyatlar 2025 etiketli)](https://www.karekod.org/blog/arbys-menu-fiyatlari/) (2026-11-28) |
| Baydöner (Liman AVM) | 13 | [karekod.org — Baydöner menü fiyatları (2 Eylül 2026)](https://www.karekod.org/blog/baydoner-menu-fiyatlari) (2026-11-28)<br>[karekod.org — Baydöner menü fiyatları (Mart 2026)](https://www.karekod.org/blog/?p=12587) (2026-11-28) |
| Pasaport Pizza (Liman AVM) | 19 | [karekod.org — Pasaport Pizza menü fiyatları (9 Eylül 2026, çevrimiçi en yüksek fiyatlar)](https://www.karekod.org/blog/pasaport-pizza-menu-fiyatlari/) (2026-11-28) |
| Komagene (Haydar Çavuş) | 9 | [Komagene resmî sitesi — menü (ürün adları; fiyat yayımlanmıyor)](https://www.komagene.com.tr/menu) (2026-11-28) |

## 2. Örnek menüler (12 şube) — aktarılmaz

Gerçek menüsü bulunamayan şubeler için sunumda "Örnek menü" etiketiyle gösterilen ürünler mutfak türüne göre seçilmiş örneklerdir. Bunlar gerçek veri değildir; canlıya aktarım için hazırlanmadı.

- Terra Pizza (Liman AVM) — 13 örnek ürün
- Tatlıses Çiğ Köfte (Liman AVM) — 11 örnek ürün
- Mado (Liman AVM) — 14 örnek ürün
- Bursa Kebap Evi (Liman AVM) — 14 örnek ürün
- Tavada Tavuk (Liman AVM) — 12 örnek ürün
- Mantı Keyfi (Liman AVM) — 13 örnek ürün
- Kumpir Box (Liman AVM) — 11 örnek ürün
- Kurtuluş Pide & Lahmacun & Kebap — 15 örnek ürün
- Neya Street Food — 13 örnek ürün
- Snack & Rice Food's — 14 örnek ürün
- Green Cafe Bandırma — 15 örnek ürün
- Albatros (Albo) Cafe — 14 örnek ürün · not: İşletmenin sitesi (albocafe.com) 28.11.2026'da açılamadı; menü doğrulanamadı.

## 3. Doğrulama bekleyen işletmeler (16) — değişiklik yok

`server/data/verified-bandirma.json` içindeki `pending` listesi. Bu aşamada hiçbiri bağımsız ve güncel bir kaynakla (resmî site, şube bulucu, resmî QR menü) Bandırma şubesi olarak teyit edilemedi; bu yüzden yayımlanmadı ve menü/fiyat hazırlanmadı.

| İşletme | Bekleme nedeni |
|---|---|
| Noir Cafe & Kitchen | Menü bulunamadı |
| İnegöl Et Restoran | Bağımsız kaynakla adres/şube teyidi yok |
| Tarihi Bandırma İskendercisi | Yakında benzer adlı ikinci OSM kaydı var (way/1183760425) — tekrar olabilir |
| Şeyhmus Usta | Paşakent'te ikinci şube kaydı (node/13282948700) |
| Şehir Restoran | Alkollü servis olabilir |
| Riva Et Balık Restaurant | Bağımsız kaynakla adres/şube teyidi yok |
| ByBalık Lokantası | Bağımsız kaynakla adres/şube teyidi yok |
| Goldfingers | Bağımsız kaynakla adres/şube teyidi yok |
| Nuvola Coffee | Bağımsız kaynakla adres/şube teyidi yok |
| Lobi Coffee Roasting | Bağımsız kaynakla adres/şube teyidi yok |
| Tostçu Mehmet'in Yeri | Bağımsız kaynakla adres/şube teyidi yok |
| Tostçu Demir | Bağımsız kaynakla adres/şube teyidi yok |
| Kahve Diyarı | Bağımsız kaynakla adres/şube teyidi yok |
| Burger King | Resmî şube bulucuyla teyit edilmeli |
| Starbucks (Palas Otel) | Bağlantı tarafımızdan açılmadı |
| Starbucks (Opet) | Bağlantı tarafımızdan açılmadı |

## 4. Önerilen (1) — onay bekliyor

- **Öncü Döner (İskenderun usulü soslu dürüm)** (`bnd-oncu-doner`) — resmî site: https://bandirma.oncudoner.online/, https://www.openstreetmap.org/way/1182993634. Canlıya eklenmesi için kullanıcı onayı gerekir; menü ve fiyatlar resmî siteden ayrıca doğrulanmalıdır.

## 5. Canlıya aktarım planı (onay sonrası)

1. Şubede ürün varlığı ve fiyatı doğrulanır (tarih ve kaynakla).
2. CSV'de Fiyat sütunu doğrulanmış tutarla doldurulur, Aktif "evet" yapılır.
3. Yönetim paneli → şube → Menü → Toplu aktarım: önizleme incelenir, sonra uygulanır (her işlem denetim kaydına yazılır).
4. Sunum ek menüsü, şubenin doğrulanmış menüsü olunca otomatik devre dışı kalır (gerçek menü önceliklidir).
