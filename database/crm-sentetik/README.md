# NEYSEK? CRM · Sentetik veri üretimi

Node.js 24.x ile depo kökünden çalıştırın. Ayrı bir npm kurulumu gerekmez.

```sh
node database/crm-sentetik/uret.mjs
```

Üretici 20261205 sabit başlangıç değeriyle 1 Ocak–31 Ekim 2027 dönemini oluşturur. Betik iki üretimi karşılaştırır, CRM iş kurallarını ve bellekteki SQLite kopyasını denetler. Başarılı çalışmada 11 tablo ve toplam 14.668 satır bulunur. `--json` seçeneği yalnızca sentetik başlangıç kayıtlarını standart çıktıya yazar.

[Veri sözlüğü](../veri-sozlugu.md) alanları ve ilişkileri gösterir. [SQLite referans şeması](schema.sql) yerel doğrulama içindir. Supabase üzerinde çalıştırmayın. Bu klasör tek başına taşınabildiği için gerekli CRM üretim ve doğrulama modüllerini kendi içinde barındırır.
