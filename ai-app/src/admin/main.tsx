/**
 * YÖNETİM PANELİ giriş noktası (Aşama 6.3). Normal uygulamadan AYRIDIR:
 *   geliştirme: npm run dev → http://localhost:5173/admin.html
 *   derleme:    npm run build:admin → dist-admin/ (normal paketlere girmez)
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AdminApp from './AdminApp';
import './admin.css';

const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><AdminApp /></StrictMode>);
