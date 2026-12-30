/**
 * Ana sayfa · "Sıradaki öğünün" kartı.
 * Görsel: kullanıcı o öğün için yemek seçtiyse o yemek → öğün türü temsili görsel → marka ikonu.
 * (Önerilerdeki ilk yemeğin görseli kullanılmaz.)
 */
import type { MealStatus } from '../../lib/budget';
import { formatTL } from '../../lib/money';
import { imagePosition, imageSrc } from '../../data/images/registry';
import { mealPhotoKey } from '../../lib/mealPhoto';
import { IcChev } from '../../features/location/icons';
import { navigate } from '../../state/router';
import { useApp } from '../../state/store';

export function NextMeal({ meal }: { meal: MealStatus | undefined }) {
  const { dayExpenses } = useApp();
  if (!meal) return null;
  const amount = formatTL(meal.planned);
  const sub = meal.kind === 'reserve' ? 'Yedek bütçe' : 'Planlanan bütçe';
  const photo = mealPhotoKey(meal, dayExpenses);
  return (
    <section className="nx" data-meal={meal.kind}>
      <div className="nx__head">
        <h2>Sıradaki öğünün</h2>
        <button type="button" className="link-btn" onClick={() => navigate('/plan')}>
          Planı gör
        </button>
      </div>
      <button type="button" className="nx__card" aria-label={`Sıradaki öğün: ${meal.name}, ${amount} ${sub}`} onClick={() => navigate('/plan')}>
        <span className="nx__media">
          <img className="nx__img" alt={photo ? 'Temsili görsel' : ''} src={photo ? imageSrc(photo) : undefined} style={photo ? { objectPosition: imagePosition(photo) } : undefined} hidden={!photo} />
        </span>
        <span className="nx__txt">
          <small>{meal.name}</small>
          <b className="tnum">{amount}</b>
          <em>{sub}</em>
        </span>
        <IcChev size={22} />
      </button>
    </section>
  );
}
