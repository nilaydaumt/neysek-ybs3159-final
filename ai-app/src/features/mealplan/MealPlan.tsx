/**
 * Gerçek öğün planlama (Aşama 6 · docs/PLAN_5_1.md):
 *  - Asistan kartından ya da menüden seçilen yemek; restoran, kayıt anındaki fiyat ve fiyat tarihiyle plana eklenir.
 *  - İki seçenek: yalnız plana ekle / plana ekle ve öğüne ayrılan tutarı ayarla. Plandaki yemek HARCAMA SAYILMAZ.
 *  - Plan kalemi değiştirilebilir (başka öğüne taşı), kaldırılabilir ya da harcamaya dönüştürülebilir.
 *  - Güncel menü fiyatı farklıysa gösterilir; eski kayıt sessizce DEĞİŞTİRİLMEZ.
 *  - Belirsiz ek ücret (ör. servis ücreti) kesin toplam ya da kesin en kötü durum olarak sunulmaz.
 */
import { PersonalFlag } from '../../components/cards';
import { useRef, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Icon } from '../../components/Icon';
import { MealIcon } from '../../components/common';
import { useUI } from '../../components/ui';
import { dishById } from '../../data/restaurants';
import { dishCost } from '../../lib/cost';
import { fitMealTo, summarize } from '../../lib/budget';
import { formatTL, type Kurus } from '../../lib/money';
import type { MealItem } from '../../domain/types';
import { canAddMealItem, useApp } from '../../state/store';
import { newUuid } from '../../lib/ids';
import { navigate } from '../../state/router';
import { openCart } from '../cart/cartUi';

export interface PlanPick {
  dishId: string | null;
  venueId: string | null;
  dishName: string;
  venueName: string;
  price: Kurus;
  priceDate: string | null;
  addOn?: { dishId: string | null; name: string; price: Kurus } | null;
  fee?: { label: string; amount: Kurus } | null;
  source: 'assistant' | 'menu';
  mealId?: string | null;
  /** Tahmini fiyat (yalnız sunum modunda): kayıt ve toplamlar "tahmini" olarak gösterilir */
  estimated?: boolean;
  /** M26.1: 'delivery' = paket servis fiyatı */
  priceKind?: 'dine_in' | 'delivery';
}

export const pickTotal = (p: { price: Kurus; addOn?: { price: Kurus } | null }) => p.price + (p.addOn?.price ?? 0);

/** Belirsiz ücret cümlesi: kesin toplam ya da kesin en kötü durum DEĞİL */
export function feeNote(fee: { label: string; amount: Kurus } | null | undefined, total: Kurus): string | null {
  if (!fee) return null;
  return `İşletmenin menüsünde ${fee.label.toLocaleLowerCase('tr')} ${formatTL(fee.amount)} yazıyor; kişi, masa ya da sipariş başına mı alındığı belirsiz. Bir kez alınırsa yaklaşık ${formatTL(total + fee.amount)} olur; gerçek tutar farklı olabilir.`;
}

const MAIN_KINDS = ['breakfast', 'lunch', 'dinner'] as const;

/** Planım'daki boş öğünün "Yemek ekle" eylemi: kullanıcı menüden seçince pencere bu öğünle açılır (bir kez kullanılır) */
let planTarget: string | null = null;
export const setPlanTarget = (mealId: string | null) => {
  planTarget = mealId;
};

/**
 * Aynı adlı öğünleri ayırt eder (ör. Planım'dan iki kez "Kahve / tatlı" eklenmişse: "Kahve / tatlı", "Kahve / tatlı 2").
 * Yalnız GÖRÜNÜM içindir; kayıtlı öğün adı değiştirilmez (veri kaybı yok).
 */
export function mealDisplayNames(meals: { id: string; name: string }[]): Map<string, string> {
  const seen = new Map<string, number>();
  const out = new Map<string, string>();
  for (const m of meals) {
    const k = m.name.trim().toLocaleLowerCase('tr');
    const n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    out.set(m.id, n > 1 ? `${m.name} ${n}` : m.name);
  }
  return out;
}

/**
 * Aşama 7.2.4 · Öğün planına ekleme penceresi.
 * Birincil eylem tek: "Planıma ekle". "Bütçe dağılımımı da güncelle" isteğe bağlıdır ve VARSAYILAN KAPALIDIR;
 * açılırsa yapılacak değişiklik önceden gösterilir. Hiçbir seçenek harcama kaydı oluşturmaz.
 */
export function AddToPlanSheet({ pick, onClose }: { pick: PlanPick; onClose: () => void }) {
  const { plan, dayExpenses, dispatch, state, today } = useApp();
  const { toast, notify } = useUI();
  const s = summarize(plan, dayExpenses);
  // Rezerv bir yemek öğünü değildir; yemek yalnız gerçek öğünlere eklenir
  const open = s.meals.filter((m) => !m.closed && m.kind !== 'reserve');
  const names = mealDisplayNames(s.meals.filter((m) => m.kind !== 'reserve'));
  const mains = open.filter((m) => (MAIN_KINDS as readonly string[]).includes(m.kind));
  const extras = open.filter((m) => !(MAIN_KINDS as readonly string[]).includes(m.kind));
  const [mealId, setMealId] = useState<string>(() => {
    const want = pick.mealId ?? planTarget;
    return want && open.some((m) => m.id === want) ? want : (open[0]?.id ?? '');
  });
  // Pencere başına tek kimlik + kilit: çift dokunmada aynı ürün iki kez kaydedilmez (reducer da aynı kimliği reddeder)
  const [itemId] = useState(newUuid);
  const busy = useRef(false);
  const [budgetOn, setBudgetOn] = useState(false);
  const total = pickTotal(pick);
  const meal = s.meals.find((m) => m.id === mealId);
  const fit = meal ? fitMealTo(plan, dayExpenses, meal.id, total) : { value: 0, fromReserve: 0 };
  const adjustTo = fit.value;
  const canAdjust = !!meal && meal.planned !== adjustTo;
  const mealName = meal ? (names.get(meal.id) ?? meal.name) : '';

  const add = (adjust: boolean) => {
    if (!meal || busy.current) return;
    const doAdjust = adjust && canAdjust;
    // Reducer ile aynı kural: kayıt yapılamayacaksa başarı bildirimi gösterilmez
    if (!canAddMealItem(state, { mealId: meal.id, price: pick.price })) {
      toast('Plana eklenemedi; öğün artık mevcut değil ya da fiyat bilinmiyor.', 'info');
      return;
    }
    busy.current = true;
    dispatch({
      type: 'ADD_MEAL_ITEM',
      item: { id: itemId, mealId: meal.id, dishId: pick.dishId, venueId: pick.venueId, dishName: pick.dishName, venueName: pick.venueName, price: pick.price, priceDate: pick.priceDate?.slice(0, 10) ?? null, addOn: pick.addOn ?? null, fee: pick.fee ?? null, source: pick.source, ...(pick.estimated ? { estimated: true } : {}), ...(pick.priceKind && !pick.estimated ? { priceKind: pick.priceKind } : {}) },
      ...(doAdjust ? { setPlannedTo: adjustTo } : {}),
    });
    planTarget = null;
    const dish = pick.addOn ? `${pick.dishName} + ${pick.addOn.name}` : pick.dishName;
    const target = meal.id;
    // M53: kompakt bildirim — ürün adı + kısa mesaj. Bugüne eklenen ürün sepettedir: "Sepeti gör" M49 sepetini açar.
    // Başka bir güne eklenen ürün sepette görünmez; onda "Planı gör" kalır. (Şu an ekleme yalnız bugüne yapılabiliyor.)
    const forToday = plan.date === today;
    notify({
      title: dish,
      text: `${mealName} planına eklendi${doAdjust ? ` · ayrılan ${formatTL(adjustTo)}` : ''}`,
      actions: [
        forToday ? { label: 'Sepeti gör', onClick: openCart } : { label: 'Planı gör', onClick: () => navigate(`/plan?meal=${encodeURIComponent(target)}`) },
        // Bütçe dağılımı da değiştiyse geri alma sunulmaz (yalnız kalemi silmek dağılımı geri getirmez)
        ...(doAdjust ? [] : [{ label: 'Geri al', onClick: () => dispatch({ type: 'REMOVE_MEAL_ITEM', id: itemId }) }]),
      ],
    });
    onClose();
  };

  const card = (m: (typeof open)[number]) => (
    <button key={m.id} type="button" role="radio" aria-checked={m.id === mealId} className={'meal-card' + (m.id === mealId ? ' is-on' : '')} onClick={() => setMealId(m.id)}>
      <MealIcon kind={m.kind} size={22} />
      <b>{names.get(m.id) ?? m.name}</b>
      <small className="tnum">{formatTL(m.planned)}</small>
    </button>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title="Öğün planına ekle"
      footer={
        <button className="btn btn-primary btn-lg plan2__cta" disabled={!meal} onClick={() => add(budgetOn)}>
          <Icon name="plus" size={18} strokeWidth={2.4} />
          Planıma ekle
        </button>
      }
    >
      <div className="plan2__pick">
        <div>
          <b>{pick.addOn ? `${pick.dishName} + ${pick.addOn.name}` : pick.dishName}</b>
          <small>{pick.venueName}</small>
        </div>
        <span className="plan2__price">
          <b className="tnum">{formatTL(total)}</b>
          {/* M47: fiyat tarihi gösterilmez; yalnız fiyat türü (tahmini / paket servis) */}
          {pick.estimated ? <small>tahmini fiyat</small> : null}
        </span>
      </div>
      {open.length === 0 ? (
        <p className="help help--warm">Bugünün bütün öğünlerine harcama girilmiş. Planım ekranından yeni öğün ekleyebilirsin.</p>
      ) : (
        <>
          <span className="plan2__label" id="plan2-meal">
            Hangi öğün?
          </span>
          <div className="meal-cards" role="radiogroup" aria-labelledby="plan2-meal">
            {mains.map(card)}
          </div>
          {extras.length ? (
            <>
              <span className="plan2__sublabel">Ek öğünler</span>
              <div className="meal-cards meal-cards--extra" role="radiogroup" aria-label="Ek öğünler">
                {extras.map(card)}
              </div>
            </>
          ) : null}
        </>
      )}
      {meal ? (
        <div className={'plan2__budget' + (budgetOn && canAdjust ? ' is-on' : '')}>
          <label className="plan2__switch">
            <span>
              <b>Bütçe dağılımımı da güncelle</b>
              <small>{canAdjust ? `${mealName} için ayrılan tutar yemeğe göre ayarlanır` : `${mealName} için ayrılan tutar zaten uygun`}</small>
            </span>
            <input type="checkbox" role="switch" checked={budgetOn && canAdjust} disabled={!canAdjust} onChange={(e) => setBudgetOn(e.target.checked)} />
            <span className="plan2__knob" aria-hidden />
          </label>
          {budgetOn && canAdjust ? (
            <p className="plan2__preview" role="status">
              {mealName}: <s className="tnum">{formatTL(meal.planned)}</s> → <b className="tnum">{formatTL(adjustTo)}</b>
              {fit.fromReserve > 0 ? ` · ${formatTL(fit.fromReserve)} rezervden` : ''}
              {adjustTo < total ? ` · diğer öğünler azaltılmaz, en fazla ${formatTL(adjustTo)} ayrılabilir` : ''}
            </p>
          ) : null}
        </div>
      ) : null}
      <p className="plan2__note">
        <Icon name="info" size={14} /> Plana eklenen yemek harcama sayılmaz; kalan bütçe yalnız gerçek harcamayla düşer.
      </p>
      {feeNote(pick.fee, total) ? (
        <p className="help help--warm">
          <Icon name="info" size={14} /> {feeNote(pick.fee, total)} Ayrılan tutara eklenmez.
        </p>
      ) : null}
    </Sheet>
  );
}

/** Planım: bir öğünün altındaki planlanan yemekler */
export function MealItems({ mealId }: { mealId: string }) {
  const { state, today, summary, dispatch } = useApp();
  const { openExpense, confirm, toast } = useUI();
  const [moving, setMoving] = useState<MealItem | null>(null);
  const items = (state.mealItems ?? []).filter((i) => i.date === today && i.mealId === mealId);
  if (!items.length) return null;
  const hasEstimate = items.some((i) => i.estimated);

  return (
    <div className="meal-items">
      {hasEstimate ? <p className="muted small">Bu öğünde tahmini fiyatlı ürün var; tutarlar ve toplam tahminidir.</p> : null}
      {items.map((i) => {
        const total = pickTotal(i);
        const cur = i.dishId ? dishById(i.dishId) : undefined;
        const curPrice = cur ? dishCost(cur) : null;
        const changed = curPrice != null && !i.addOn && curPrice !== i.price;

        return (
          <div className={'meal-item' + (i.status === 'eaten' ? ' is-done' : '')} key={i.id}>
            <div className="meal-item__text">
              <b>{i.addOn ? `${i.dishName} + ${i.addOn.name}` : i.dishName}</b>
              <small className="muted">
                {i.venueName} · {formatTL(total)}{i.estimated ? ' (tahmini fiyat)' : ''}
                {i.status === 'eaten' ? ' · harcamaya dönüştü' : ' · planlandı, harcama sayılmaz'}
              </small>
              {changed ? (
                <small className="help--warm">
                  Menüdeki güncel fiyat {formatTL(curPrice!)} (kaydettiğin {formatTL(i.price)}). Kaydın değiştirilmedi.
                </small>
              ) : i.dishId && !cur && state.mealItems ? (
                <small className="muted">Bu ürün şu an listelenen menülerde görünmüyor.</small>
              ) : null}
              {i.fee && i.status === 'planned' ? <small className="muted">{feeNote(i.fee, total)}</small> : null}
              {i.status === 'planned' ? <PersonalFlag name={i.dishName} restaurantId={i.venueId} dishId={i.dishId} /> : null}
            </div>
            {i.status === 'planned' ? (
              <div className="meal-item__actions">
                <button
                  className="btn btn-secondary btn-xs"
                  onClick={() =>
                    openExpense({ mode: 'add', mealId: i.mealId, amount: total, label: `${i.dishName} · ${i.venueName}`, dishId: i.dishId ?? undefined, restaurantId: i.venueId ?? undefined, mealItemId: i.id })
                  }
                >
                  Harcama olarak kaydet
                </button>
                {summary.meals.filter((m) => !m.closed && m.kind !== 'reserve' && m.id !== i.mealId).length ? (
                  <button className="btn btn-ghost btn-xs" onClick={() => setMoving(i)}>
                    Başka öğüne taşı
                  </button>
                ) : null}
                <button
                  className="btn btn-ghost btn-xs"
                  onClick={async () => {
                    if (await confirm({ title: 'Plandan kaldırılsın mı?', text: `${i.dishName} öğün planından kaldırılır. Bütçe dağılımın değişmez.`, confirmLabel: 'Kaldır' })) {
                      dispatch({ type: 'REMOVE_MEAL_ITEM', id: i.id });
                      toast('Plandan kaldırıldı');
                    }
                  }}
                >
                  Kaldır
                </button>
              </div>
            ) : null}
          </div>
        );
      })}
      <Sheet open={!!moving} onClose={() => setMoving(null)} title="Başka öğüne taşı">
        <div className="preset-row">
          {summary.meals
            .filter((m) => !m.closed && m.kind !== 'reserve' && m.id !== moving?.mealId)
            .map((m) => (
              <button
                key={m.id}
                className="chip"
                onClick={() => {
                  dispatch({ type: 'MOVE_MEAL_ITEM', id: moving!.id, mealId: m.id });
                  toast(`${m.name} öğününe taşındı`);
                  setMoving(null);
                }}
              >
                <MealIcon kind={m.kind} size={16} /> {m.name}
              </button>
            ))}
        </div>
      </Sheet>
    </div>
  );
}
