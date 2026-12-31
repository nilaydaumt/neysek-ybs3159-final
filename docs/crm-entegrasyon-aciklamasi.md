# NEYSEK? CRM · Müşteri kaydı entegrasyonu

**Sonuç — Müşteri kaydı CRM’de görüntülendi.** Ekip, yapay zekâ uygulaması ile CRM arasındaki ortak veritabanı bağlantısını tamamladı. CRM sorumlusu, uygulamada oluşturulan yeni müşteri kaydının bağlantılı CRM ekranında göründüğünü manuel olarak doğruladı.

## Kayıt akışı

| Adım | İşlem | Sonucun kaynağı |
|---|---|---|
| 1 | Yapay zekâ uygulamasında yeni bir müşteri kaydı oluşturulur. | Ekip tarafından bildirilen kayıt akışı |
| 2 | Ortak veritabanı, kayıt bilgisini CRM’nin erişimine sunar. | Ekibin bildirdiği entegrasyon yapısı |
| 3 | CRM sorumlusu yeni müşteriyi CRM ekranında görüntüler. | Manuel kabul testi geçti |

## Doğrulama kapsamı

Kabul ölçütü, uygulamadan eklenen yeni müşterinin CRM’de görünmesiydi. Sonuç CRM sorumlusunun gözlemine dayanır. Bu belge müşteri kimliği, kişisel veri, erişim anahtarı veya bağlantı dizesi içermez.

Yeni kaydın sayfa yenilendikten sonra korunması ve yinelenen bir isteğin ikinci bir kayıt oluşturup oluşturmadığı için ayrı test sonucu bildirilmedi. Yerel destek ve kampanya güncellemelerinin kalıcılığı [CRM test raporunda](crm-test-raporu.md) ayrıca değerlendirilmiştir.

## Gösterim ortamları

- **Bağlantılı sürüm** ([`crm/NEYSEK_CRM_Supabase_Entegre.html`](../crm/NEYSEK_CRM_Supabase_Entegre.html)) dış uygulamadan gelen müşteri kaydını göstermek için kullanılır. Ortak Supabase veritabanındaki `crm_app_customers` fonksiyonunu, `crm` rolü atanmış bir hesabın oturumuyla çağırır; yalnız görünen ad ve kayıt tarihi alınır. Gösterimde yalnızca sentetik müşteri bilgileri kullanılmalıdır.
- **Bağımsız HTML** sabit başlangıç değeriyle üretilen 800 sentetik müşteriyle çevrimdışı çalışır. Ortak sistemdeki yeni kayıtlar bu dosyaya otomatik eklenmez.
- **Yerel SQL doğrulaması** referans şemayı bellekte sınar. Ortak veritabanında değişiklik yapmaz.

[CRM kullanım rehberi](../crm/README.md) · [Teknik dokümantasyon](crm-teknik-dokumantasyon.md)
