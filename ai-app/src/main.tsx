import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/theme.css';
import './styles/krem.css'; // Premium krem tema (beş ana ekran)
import './styles/mascot.css'; // M31: Yemek Asistanı maskotu ve sohbet düzeni
import './styles/gate.css'; // M33: akıllı ekran kapısı
import './styles/onboarding.css'; // Premium onboarding (açılış, hesap, konum, bütçe, tercihler)
import './styles/anasayfa.css'; // M34–M37: maskot simgesi, afişler, haftanın ilk 5'i (en sonda yüklenir)
import './styles/m39-m42.css'; // M39–M42: izin kartı, yemek detayı, restoran detayı, canlı şifre kuralları
import './styles/m43-m45.css'; // M43–M45: yerleşim düzeltmeleri, restoran kartı, afişler
import './styles/m48.css'; // M48: içerik, alerjen ve kalori satırları
import './styles/m49.css'; // M49: akıllı sepet ve sipariş yönlendirme
import './styles/m50.css'; // M50: animasyonlu ana sayfa afişleri
import './styles/m53.css'; // M53: mini sepet, kompakt bildirim, fiyat bilgisi
import './styles/m56.css'; // M56: yemek kartları, alerjen uyarıları, dinamik mini sepet, plan-bütçe satırı

const root = document.getElementById('root');
if (root) {
  document.documentElement.classList.add('js');
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
