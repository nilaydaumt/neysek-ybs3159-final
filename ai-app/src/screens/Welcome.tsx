import { useEffect } from 'react';
import { IS_DEMO } from '../config/mode';
import { Icon } from '../components/Icon';
import { ObFoodLine, ObLeaf } from '../components/ObDecor';
import { logoFullHd, welcomeBurger800, welcomeBurger1200 } from '../data/images';
import { setLocationStepDone } from '../features/location/locationStore';
import { navigate } from '../state/router';

/* ───────── Ekran 2 — Karşılama (Aşama 7.2.1, düzeltme) ─────────
 * Koyu yeşil zemin. Üstte ekranın iki kenarına uzanan krem renkli dalga (kart/kutu değil; tam genişlikte SVG):
 * sol üst köşede yeşil bir dil, alt kenarı akıcı bir S eğrisi. Dalganın içinde ORİJİNAL tam logo (simge + yazı +
 * slogan tek görsel, değiştirilmeden). Ortada yemek fotoğrafı zemine karışır; altta iki eşit düğme.
 * Düğmelerin işlevi öncekiyle aynı: Hemen Başla → kayıt/misafir akışı, Giriş Yap → giriş.
 * Yazı tipi (Plus Jakarta Sans) yalnız bu ekranda; logo bir görsel olduğundan yazı tipinden etkilenmez. */

export function Welcome() {
  // Karşılamaya dönüldüyse başlangıç akışı baştan başlar: konum adımı yeniden sorulur.
  useEffect(() => setLocationStepDone(false), []);

  return (
    <div className="wl wl--premium screen-in">
      <ObLeaf className="wl-leaf wl-leaf--a" />
      <ObLeaf className="wl-leaf wl-leaf--b" />
      <header className="wl__brand">
        <svg className="wl__wave" viewBox="0 0 390 300" preserveAspectRatio="none" aria-hidden focusable="false">
          <path d="M0 68C58 65 112 54 150 34C172 22 188 9 200 0H390V214C358 218 328 228 298 242C252 264 190 290 128 291C80 292 38 280 0 266Z" />
        </svg>
        <h1 className="wl__logo">
          <img className="wl__logo-img" src={logoFullHd} alt="NEYSEK? — Ne yesek? Bütçene göre seç." width={910} height={784} draggable={false} />
        </h1>
      </header>

      <div className="wl__hero" aria-hidden>
        <div className="wl__stage">
          <img
            className="wl__photo"
            src={welcomeBurger800}
            srcSet={`${welcomeBurger800} 800w, ${welcomeBurger1200} 1199w`}
            sizes="(max-width: 440px) 104vw, 460px"
            alt=""
            width={1199}
            height={1312}
            draggable={false}
            decoding="async"
            fetchPriority="high"
          />
          <svg className="wl__spark" viewBox="0 0 40 40" aria-hidden focusable="false">
            <path d="M6 26 15 31M14 13l7 12M29 9l-3 14" />
          </svg>
        </div>
      </div>

      <div className="wl__actions">
        <button className="wl-btn wl-btn--primary" onClick={() => navigate('/auth?mode=register')}>
          <span>Hemen Başla</span>
          <Icon name="arrow-right" size={24} strokeWidth={2.2} />
        </button>
        <button className="wl-btn wl-btn--ghost" onClick={() => navigate('/auth?mode=login')}>
          Giriş Yap
        </button>
        <ObFoodLine />
        {IS_DEMO ? <p className="wl__note">Geliştirici test modu · örnek verilerle hazırlanmıştır</p> : null}
      </div>
    </div>
  );
}
