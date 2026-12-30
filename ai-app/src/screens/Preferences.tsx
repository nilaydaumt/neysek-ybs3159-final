import { ObBrand, ObLeaf } from '../components/ObDecor';
import phTurkish from '../assets/food/library/temsili/kapak-iskender.webp';
import phWorld from '../assets/food/library/domatesli-spagetti.webp';
import phFastfood from '../assets/food/library/klasik-burger.webp';
import phVegetarian from '../assets/food/library/zeytinyagli-tabak.webp';
import phChicken from '../assets/food/library/tavuk-sis-bulgur.webp';
import phMeat from '../assets/food/library/temsili/izgara-kofte.webp';
import phEconomic from '../assets/food/library/temsili/kasarli-tost.webp';
import phHomestyle from '../assets/food/library/nohutlu-pilav.webp';
import phSoup from '../assets/food/library/gunun-corbasi.webp';
import phCafe from '../assets/food/library/latte.webp';
import { BackFloat } from '../components/common';
import { useState } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { useUI } from '../components/ui';
import { AVOIDS, CUISINES } from '../data/restaurants';
import type { AvoidId, CuisineId } from '../domain/types';
import { navigate } from '../state/router';
import { useApp } from '../state/store';

const CUISINE_ICON: Record<CuisineId, IconName> = {
  turkish: 'pot',
  world: 'globe',
  fastfood: 'burger',
  vegetarian: 'leaf',
  chicken: 'drumstick',
  meat: 'flame',
  economic: 'wallet',
  homestyle: 'home',
  soup: 'bowl',
  cafe: 'coffee',
};

// Kategori kartlarındaki temsili yemek fotoğrafları: uygulamanın kendi görsel kitaplığından (yeni dosya eklenmedi)
const CUISINE_PHOTO: Record<CuisineId, string> = {
  turkish: phTurkish,
  world: phWorld,
  fastfood: phFastfood,
  vegetarian: phVegetarian,
  chicken: phChicken,
  meat: phMeat,
  economic: phEconomic,
  homestyle: phHomestyle,
  soup: phSoup,
  cafe: phCafe,
};

/** Çoğunlukla damak zevki olan içerikler (yine de alerji olarak işaretlenebilir) */
const TASTE_FIRST: AvoidId[] = ['spicy', 'onion', 'garlic'];

export function Preferences({ mode }: { mode: 'onboarding' | 'settings' }) {
  const { state, dispatch } = useApp();
  const { toast } = useUI();
  const [cuisines, setCuisines] = useState<CuisineId[]>(state.prefs.cuisines);
  const [avoid, setAvoid] = useState<AvoidId[]>(state.prefs.avoid);
  // M55.1 · Damak zevki ayrı tutulur: eleme yapmaz, yalnız sıralamayı etkiler
  const [dislike, setDislike] = useState<AvoidId[]>((state.prefs.dislike ?? []).filter((x) => !state.prefs.avoid.includes(x)));

  const toggleC = (id: CuisineId) => setCuisines((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  // Bir içerik aynı anda yalnız bir grupta olabilir: birinde seçilince diğerinden çıkar
  const toggleA = (id: AvoidId) => {
    setAvoid((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    setDislike((l) => l.filter((x) => x !== id));
  };
  const toggleD = (id: AvoidId) => {
    setDislike((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    setAvoid((l) => l.filter((x) => x !== id));
  };
  // Daha önce tek listede seçilmiş "acı" gibi içerikler kendiliğinden damak zevkine TAŞINMAZ; kullanıcıya sorulur
  const tasteLike = avoid.filter((a) => TASTE_FIRST.includes(a));

  const finish = (save: boolean) => {
    if (save) dispatch({ type: 'SET_PREFS', cuisines, avoid, dislike });
    if (mode === 'onboarding') {
      dispatch({ type: 'COMPLETE_ONBOARDING' });
      navigate('/home', { replace: true });
    } else {
      toast('Yemek tercihlerin kaydedildi');
      window.history.back();
    }
  };

  return (
    <div className="setup ob ob--prefs screen-in">
      <ObBrand />
      <ObLeaf className="ob-deco ob-deco--a" />
      {/* M17: Geri tuşu kaydırmada sol üstte sabit kalır */}
      <BackFloat
        onBack={() => {
            if (mode === 'onboarding') {
              // Geri: seçimler kaybolmasın (kullanıcı geri dönüp değiştirebilir)
              dispatch({ type: 'SET_PREFS', cuisines, avoid, dislike });
              dispatch({ type: 'SET_ONBOARDING_STEP', step: 'budget' });
              navigate('/onboarding/budget', { replace: true });
            } else window.history.back();
          }}
      />
      <header className="setup__head">
        <span className="topbar__back-slot" aria-hidden />
        {mode === 'onboarding' ? (
          <div className="steps" aria-label="Adım 3 / 3">
            <span className="is-on" />
            <span className="is-on" />
            <span className="is-on" />
          </div>
        ) : (
          <span className="setup__title">Yemek tercihleri</span>
        )}
        {mode === 'onboarding' ? (
          <button className="link-btn" onClick={() => finish(false)}>
            Atla
          </button>
        ) : (
          <span className="topbar__spacer" />
        )}
      </header>

      <span className="eyebrow">Tercihler</span>
      <h1 className="h1">
        Neler yemeyi <em className="ob-hl">seversin?</em>
      </h1>
      <p className="muted">Önerileri buna göre sıralarız. Birden çok seçebilir, sonra değiştirebilirsin.</p>

      <div className="pref-grid">
        {CUISINES.map((c) => {
          const on = cuisines.includes(c.id);
          return (
            <button key={c.id} className={'pref-tile' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => toggleC(c.id)}>
              <span className="pref-tile__photo" aria-hidden>
                <img src={CUISINE_PHOTO[c.id]} alt="" loading="lazy" decoding="async" draggable={false} />
              </span>
              <span className="pref-tile__icon">
                <Icon name={CUISINE_ICON[c.id]} size={22} />
              </span>
              <span className="pref-tile__text">
                <b>{c.label}</b>
                <small>{c.hint}</small>
              </span>
              <span className="pref-tile__check" aria-hidden>
                <Icon name="check" size={14} strokeWidth={2.4} />
              </span>
            </button>
          );
        })}
      </div>

      <div className="card soft-card" data-testid="tercih-alerji">
        <h2 className="h3">
          Alerjilerim ve sağlık kısıtlarım <span className="muted small">(isteğe bağlı · yalnız bu cihazda saklanır)</span>
        </h2>
        <div className="chip-wrap">
          {AVOIDS.map((a) => (
            <button key={a.id} className={'chip' + (avoid.includes(a.id) ? ' is-on' : '')} aria-pressed={avoid.includes(a.id)} aria-label={`${a.label} — alerjim ya da sağlık kısıtım var`} data-testid={`alerji-${a.id}`} onClick={() => toggleA(a.id)}>
              {avoid.includes(a.id) ? <Icon name="check" size={16} /> : null}
              {a.label}
            </button>
          ))}
        </div>
        {tasteLike.length ? (
          <p className="pref-hint" data-testid="tercih-sor" role="note">
            <Icon name="info" size={14} />
            <span>
              {tasteLike.map((a) => AVOIDS.find((x) => x.id === a)?.label).join(', ')} şu an alerji gibi değerlendiriliyor ve önerileri ciddi biçimde daraltır. Yalnızca sevmiyorsan aşağıdan “Sevmediklerim”e al.
            </span>
          </p>
        ) : null}
      </div>

      <div className="card soft-card" data-testid="tercih-sevmedigim">
        <h2 className="h3">
          Sevmediklerim <span className="muted small">(damak zevki · yalnız bu cihazda saklanır)</span>
        </h2>
        <div className="chip-wrap">
          {[...TASTE_FIRST, ...AVOIDS.map((a) => a.id).filter((id) => !TASTE_FIRST.includes(id))].map((id) => {
            const a = AVOIDS.find((x) => x.id === id)!;
            const on = dislike.includes(id);
            return (
              <button key={id} className={'chip' + (on ? ' is-on' : '')} aria-pressed={on} aria-label={`${a.label} — sevmiyorum`} data-testid={`sevmedigim-${id}`} onClick={() => toggleD(id)}>
                {on ? <Icon name="check" size={16} /> : null}
                {a.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="setup__foot">
        <button className="btn btn-primary btn-lg" onClick={() => finish(true)}>
          {mode === 'onboarding' ? 'Planımı oluştur' : 'Kaydet'}
          {mode === 'onboarding' ? <Icon name="arrow-right" size={20} /> : null}
        </button>
      </div>
    </div>
  );
}
