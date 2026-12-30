import { useState } from 'react';
/**
 * M40.2 · Yemek detay ekranı (yeniden kullanılabilir).
 * Keşfet → Yemekler'deki kart ve ortak DishCard kullanılan her yer bu ekranı açar (uzun restoran menüsü yerine).
 * Gösterilen her bilgi KATALOGDA olan bilgidir: açıklama, fiyat türü, kaynak tarihi, alerjen durumu. Eksik içerik ya da
 * alerjen bilgisi UYDURULMAZ; kaynak yayımlamadıysa "bilgi yok" yazılır ve bu "içermez" anlamına gelmez.
 * Planlama mevcut öğün planı penceresini (openAddToPlan), favori mevcut favori altyapısını kullanır.
 */
import { CartButton } from '../cart/CartButton';
import { BackFloat, BrandLoader, EmptyState, FoodImage, Money, PriceMark } from '../../components/common';
import { FavButton } from '../../components/cards';
import { Icon } from '../../components/Icon';
import { Sheet } from '../../components/Sheet';
import { useUI } from '../../components/ui';
import { IS_DEMO } from '../../config/mode';
import { AVOIDS, dishById, restaurantById } from '../../data/restaurants';
import { fitStatus, uncertainFee } from '../../lib/cost';
import { personalCheck } from '../../lib/allergenCheck';
import { formatTL } from '../../lib/money';
import { allergenLine, allergenShort, kcalText, nutritionFor } from '../../lib/nutrition';
import { budgetContext } from '../../lib/recommend';
import { goBack, navigate } from '../../state/router';
import { useApp } from '../../state/store';
import { useCatalogStatus } from '../catalog/loadCatalog';
import { useFavoriteToggle } from '../favorites/useFavorites';
import { trDate } from '../venues/RealVenues';

/** Yemek detayının adresi (kartlar ve favoriler aynı işlevi kullanır) */
export const dishPath = (id: string) => `/dish/${encodeURIComponent(id)}`;

export function DishDetail({ id }: { id: string }) {
  const status = useCatalogStatus();
  const { state, plan, dayExpenses } = useApp();
  const { openAddToPlan } = useUI();
  const favs = useFavoriteToggle();
  const d = dishById(id);
  const r = d ? restaurantById(d.restaurantId) : undefined;
  const back = () => goBack('/discover?tab=dishes');

  if (!d || !r) {
    return (
      <div className="screen screen-in" data-testid="yemek-detay-yok">
        <BackFloat onBack={back} />
        <span className="topbar__back-slot" aria-hidden />
        {status === 'loading' ? (
          <BrandLoader text="Yemek hazırlanıyor…" />
        ) : (
          <EmptyState
            icon="search"
            title="Yemek bulunamadı"
            text="Bu ürün artık menüde olmayabilir."
            action={
              <button className="btn btn-secondary btn-sm" onClick={() => navigate('/discover?tab=dishes')}>
                Yemeklere dön
              </button>
            }
          />
        )}
      </div>
    );
  }

  const ctx = budgetContext(plan, dayExpenses);
  const fit = ctx.limit > 0 ? fitStatus(d, ctx.limit) : null;
  const fee = uncertainFee(d);
  const [priceInfo, setPriceInfo] = useState(false);
  const avoid = state.prefs.avoid;
  const personal = personalCheck(d, avoid);
  const known = d.allergensKnown !== false; // demo verisi: temsili içerik listesi
  // M48: içerik, alerjen ve kalori — resmî kayıt varsa o, yoksa ada göre yaklaşık bilgi
  const nut = known ? null : nutritionFor(d);
  const kcal = nut ? kcalText(nut.kcal) : null;
  const algLine = nut ? allergenLine(nut.allergens) : null;
  const anyEstimate = !!nut && [nut.kcal, nut.ingredients, nut.allergens].some((x) => x && !x.official);
  const containsLabels = d.contains.map((c) => AVOIDS.find((a) => a.id === c)?.label ?? c);
  const openMenu = () => navigate(IS_DEMO ? `/restaurant/${d.restaurantId}?dish=${encodeURIComponent(d.id)}` : `/venue/${encodeURIComponent(d.restaurantId)}?item=${encodeURIComponent(d.id)}`);
  const addToPlan = () =>
    openAddToPlan({
      dishId: d.id,
      venueId: d.restaurantId,
      dishName: d.name,
      venueName: r.name,
      price: d.price,
      priceDate: d.estimated ? null : (d.source?.checkedAt?.slice(0, 10) || (d.source?.priceDate && /^\d{4}-\d{2}-\d{2}$/.test(d.source.priceDate) ? d.source.priceDate : null)),
      fee: d.possibleFee ? { label: d.possibleFee.label, amount: d.possibleFee.amount } : null,
      source: 'menu',
      ...(d.estimated ? { estimated: true } : {}),
      ...(d.priceKind ? { priceKind: d.priceKind } : {}),
    });

  return (
    <div className="screen detail dd screen-in" data-testid="yemek-detay" data-dish={d.id}>
      <BackFloat glass inset onBack={back} attrs={{ 'data-testid': 'yemek-geri' }} />
      <div className="detail__hero dd__hero">
        <FoodImage images={[d.image]} alt={d.name} className="detail__img" />
        <div className="detail__hero-bar">
          <span className="topbar__back-slot" aria-hidden />
          <FavButton floating on={favs.isDishFav(d.id)} onToggle={() => favs.toggleDish(d.id, d.name)} label={d.name} />
          <CartButton variant="float" />
        </div>
      </div>

      <div className="detail__sheet dd__sheet">
        <button type="button" className="dd__venue" onClick={openMenu} data-testid="yemek-restoran">
          <Icon name="pin" size={15} />
          <span>{r.name}</span>
          <Icon name="chevron-right" size={14} />
        </button>
        <h1 className="h1 dd__name">{d.name}</h1>

        <div className="dd__price-row">
          <b className="dd__price tnum" data-testid="yemek-fiyat">
            <PriceMark est={d.estimated} kind={d.priceKind} />
            <Money value={d.price} />
          </b>
          {/* M53: fiyat türü, kaynağı ve kontrol tarihi kartlarda yazmaz; buradaki küçük bilgi düğmesinden açılır */}
          <button type="button" className="dd__price-info" aria-label="Fiyat bilgisi" aria-haspopup="dialog" data-testid="fiyat-bilgi-dugme" onClick={() => setPriceInfo(true)}>
            <Icon name="info" size={17} />
          </button>
          {fit === 'fits' ? (
            <span className="fit fit--ok">
              <Icon name="check" size={14} />
              {ctx.label}
            </span>
          ) : fit === 'over' ? (
            <span className="fit fit--over">Planı {formatTL(d.price - ctx.limit)} aşar</span>
          ) : null}
        </div>
        {/* M53: fiyat türü açıklaması kaldırıldı (bilgi düğmesinde). Yalnız olası ek ücret varsa tek kısa satır kalır. */}
        {fee ? (
          <p className="dd__price-note muted small" data-testid="yemek-fiyat-notu">
            Olası {(d.possibleFee?.label ?? 'ek ücret').toLocaleLowerCase('tr')} {formatTL(fee)}
          </p>
        ) : null}

        {d.desc ? (
          <p className="dd__desc" data-testid="yemek-aciklama">
            {d.desc}
          </p>
        ) : null}

        <section className="dd__info" aria-label="İçerik ve alerjen bilgisi" data-testid="yemek-alerjen">
          <span className="dd__info-ic">
            <Icon name="info" size={16} />
          </span>
          <div>
            <b>İçerik ve alerjen</b>
            {/* M56: kullanıcıya özel uyarı — küçük kartla AYNI merkezi değerlendirme (lib/allergenCheck) */}
            {personal.label ? (
              <p className={`dd__warn dd__warn--${personal.level}`} data-testid="alerjen-durum" data-level={personal.level} role="note">
                <Icon name="info" size={15} />
                <span>
                  <b>{personal.label}</b>
                  {personal.level === 'verified'
                    ? ' · belirttiğin içerikle eşleşiyor.'
                    : personal.level === 'possible'
                      ? ' · tipik içeriğe göre; kesin bilgi için işletmeye sor.'
                      : ' · belirttiğin içerikler için doğrulanmış bilgi yok; işletmeye sor.'}
                </span>
              </p>
            ) : null}
            {known ? (
              <p>{containsLabels.length ? `İçerir: ${containsLabels.join(', ')} · temsili bilgi, işletmeden teyit et` : 'Temsili veride işaretli alerjen yok · işletmeden teyit et'}</p>
            ) : nut && (kcal || nut.ingredients || algLine) ? (
              <>
                {/* M48: resmî değer işaretsiz, tahmin "≈" ile. Tahmin hiçbir zaman "alerjen yok" demez. */}
                <dl className="dd__nut">
                  {kcal ? (
                    <div data-testid="yemek-kalori" data-official={nut.kcal?.official ? '1' : '0'}>
                      <dt>Kalori</dt>
                      <dd className="tnum">{kcal}</dd>
                    </div>
                  ) : null}
                  {nut.ingredients ? (
                    <div data-testid="yemek-icerik" data-official={nut.ingredients.official ? '1' : '0'}>
                      <dt>{nut.ingredients.official ? 'İçerik' : 'Tipik içerik'}</dt>
                      <dd>{nut.ingredients.list.join(', ')}</dd>
                    </div>
                  ) : null}
                  {algLine ? (
                    <div data-testid="yemek-alerjen-liste" data-official={nut.allergens?.official ? '1' : '0'}>
                      <dt>{nut.allergens?.official ? 'Doğrulanmış alerjen' : 'Olası alerjen'}</dt>
                      <dd>{allergenShort(nut.allergens!.list)}</dd>
                    </div>
                  ) : null}
                </dl>
                <p className="dd__nut-note" data-testid="yemek-besin-notu">
                  {[
                    nut.kcal?.official ? (nut.kcal.note ?? 'Kalori markanın yayımladığı değerdir.') : '',
                    anyEstimate ? '≈ yaklaşık bilgidir; işletmeye göre değişir. Alerjin varsa işletmeye sor.' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                </p>
              </>
            ) : (
              <>
                <p>İçerik ve alerjen bilgisi yok. Bu, içermediği anlamına gelmez.</p>
              </>
            )}
          </div>
        </section>

        <div className="dd__cta">
          <button type="button" className="btn btn-primary btn-lg" onClick={addToPlan} data-testid="yemek-plan">
            <Icon name="plus" size={18} strokeWidth={2.4} />
            Planıma ekle
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={openMenu} data-testid="yemek-menu">
            <Icon name="list" size={18} />
            Restoranın menüsünü gör
          </button>
        </div>
        <p className="dd__foot muted small">Fotoğraf temsilidir.</p>
      </div>
      {/* M53: fiyat bilgisi — ürünün mevcut verisinden; veri yoksa satır gösterilmez (kaynak ya da tarih uydurulmaz) */}
      <Sheet open={priceInfo} onClose={() => setPriceInfo(false)} title="Fiyat bilgisi" className="pi-sheet">
        <dl className="pi" data-testid="fiyat-bilgi">
          <div>
            <dt>Fiyat türü</dt>
            <dd>{d.estimated ? 'Tahmini fiyat' : d.priceKind === 'delivery' ? 'Paket servis fiyatı' : d.priceKind === 'dine_in' ? 'Restoran içi fiyat' : IS_DEMO ? 'Örnek veri' : 'Menü fiyatı'}</dd>
          </div>
          {d.source?.title ? (
            <div>
              <dt>Kaynak</dt>
              <dd>{d.source.title}</dd>
            </div>
          ) : null}
          {d.source?.checkedAt ? (
            <div>
              <dt>Son kontrol</dt>
              <dd>{trDate(d.source.checkedAt)}</dd>
            </div>
          ) : null}
        </dl>
        {d.estimated ? (
          <p className="pi__note">Bu fiyat tahminidir; işletmedeki fiyat farklı olabilir.</p>
        ) : d.priceKind === 'delivery' ? (
          <p className="pi__note">Restoran içi fiyat farklı olabilir.</p>
        ) : null}
      </Sheet>
    </div>
  );
}
