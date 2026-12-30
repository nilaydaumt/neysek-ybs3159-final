import { useMemo, useRef, useState } from 'react';
import { newUuid } from '../lib/ids';
import { itemTotal } from '../lib/budget';
import { IS_DEMO } from '../config/mode';
import { currentMeal, expensesFor, previewImpact, proposeReplan, summarize } from '../lib/budget';
import { MAX_AMOUNT, formatTL, parseTL } from '../lib/money';
import { dishById, restaurantById } from '../data/restaurants';
import { useApp } from '../state/store';
import { FoodImage, MealIcon, Money } from './common';
import { Icon } from './Icon';
import { Sheet } from './Sheet';
import { dishCost, uncertainFee } from '../lib/cost';

export interface ExpensePrefill {
  mode: 'add' | 'edit';
  expenseId?: string;
  amount?: number;
  mealId?: string;
  restaurantId?: string;
  dishId?: string;
  label?: string;
  /** Öğün planı kalemi harcamaya dönüştürülüyorsa kalemin kimliği (kalem "yenildi" olur ve harcamaya bağlanır) */
  mealItemId?: string;
}

const toInput = (k?: number) => (k === undefined ? '' : (k / 100).toFixed(k % 100 === 0 ? 0 : 2).replace('.', ','));

export function ExpenseSheet({
  prefill,
  onClose,
  onSaved,
}: {
  prefill: ExpensePrefill;
  onClose: () => void;
  onSaved: (needsReplan: boolean, message: string) => void;
}) {
  const { state, dispatch, today } = useApp();
  const editing = prefill.mode === 'edit' ? state.expenses.find((e) => e.id === prefill.expenseId) : undefined;
  // Planlanan yemek harcamaya dönüştürülüyor: ürün, planlanan fiyat ve öğün önceden gösterilir
  const planItem = prefill.mealItemId ? (state.mealItems ?? []).find((i) => i.id === prefill.mealItemId && i.status === 'planned') : undefined;
  // Çift dokunmaya karşı: pencere başına tek harcama kimliği ve kilit (reducer aynı kimliği ikinci kez kabul etmez)
  const [expenseId] = useState(newUuid);
  const saving = useRef(false);
  const date = editing?.date ?? today;
  const plan = state.plans[date] ?? { date, budget: state.defaultBudget, meals: state.template };
  const others = expensesFor(date, state.expenses).filter((e) => e.id !== editing?.id);

  const dish = prefill.dishId ? dishById(prefill.dishId) : editing?.dishId ? dishById(editing.dishId) : undefined;
  const rest = prefill.restaurantId ? restaurantById(prefill.restaurantId) : dish ? restaurantById(dish.restaurantId) : undefined;

  const defaultMeal =
    editing?.mealId ??
    (prefill.mealId && plan.meals.some((m) => m.id === prefill.mealId) ? prefill.mealId : currentMeal(plan, others)?.id) ??
    plan.meals[0]?.id;

  const [amountText, setAmountText] = useState(toInput(editing?.amount ?? prefill.amount ?? (dish ? dishCost(dish) : undefined)));
  // Aşama 7.2.6: kullanıcı tutarı değiştirdiyse dışarıya dokunmak pencereyi kapatmaz (yanlışlıkla kayıp olmasın)
  const [initialAmount] = useState(amountText);
  const [mealId, setMealId] = useState<string>(defaultMeal ?? '');
  const [label, setLabel] = useState(editing?.label ?? prefill.label ?? (dish ? `${dish.name}${rest ? ' · ' + rest.name : ''}` : ''));
  const [touched, setTouched] = useState(false);
  // Belirsiz ek ücret (ör. servis ücreti) otomatik eklenmez; kullanıcı ödediyse bu harcamaya BİR KEZ ekler
  const fee = dish ? uncertainFee(dish) : 0;
  const [feeOn, setFeeOn] = useState(false);
  const toggleFee = () => {
    const cur = parseTL(amountText) ?? 0;
    setAmountText(toInput(Math.max(0, feeOn ? cur - fee : cur + fee)));
    setFeeOn(!feeOn);
  };

  const amount = parseTL(amountText);
  const error =
    amountText.trim() === ''
      ? 'Harcama tutarını gir.'
      : /^[-−]/.test(amountText.trim())
        ? 'Tutar 0’dan büyük olmalı.'
      : amount === null
        ? 'Geçerli bir tutar gir (ör. 120 ya da 87,50).'
        : amount <= 0
          ? 'Tutar 0’dan büyük olmalı.'
          : amount > MAX_AMOUNT
            ? 'Tutar en fazla 100.000 ₺ olabilir.'
          : !mealId
            ? 'Bir öğün seç.'
            : null;

  const s = useMemo(() => summarize(plan, others), [plan, others]);
  const impact = useMemo(() => {
    if (error || amount === null || !mealId) return null;
    return previewImpact(plan, others, mealId, amount, (k) => formatTL(k));
  }, [error, amount, mealId, plan, others]);

  const save = () => {
    setTouched(true);
    if (error || amount === null || saving.current) return;
    if (prefill.mealItemId && !planItem) {
      // Kalem bu arada harcamaya dönüştürülmüş ya da silinmiş: ikinci kayıt oluşturulmaz
      onClose();
      return;
    }
    saving.current = true;
    if (editing) {
      dispatch({ type: 'UPDATE_EXPENSE', id: editing.id, patch: { amount, mealId, label: label.trim() || undefined } });
    } else if (prefill.mealItemId) {
      dispatch({ type: 'MEAL_ITEM_EATEN', id: prefill.mealItemId, expense: { id: expenseId, amount, mealId, label: label.trim() || undefined } });
    } else {
      dispatch({
        type: 'ADD_EXPENSE',
        expense: { id: expenseId, amount, mealId, label: label.trim() || undefined, restaurantId: rest?.id, dishId: dish?.id },
      });
    }
    const sim = [...others, { id: '__new', date, mealId, amount, createdAt: 0 }];
    const after = summarize(plan, sim);
    const needs = date === today && proposeReplan(plan, sim).needed;
    onSaved(needs, `${editing ? 'Harcama güncellendi' : 'Harcama kaydedildi'} · Kalan ${formatTL(after.remaining)}`);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      keepOnBackdrop={amountText !== initialAmount}
      title={editing ? 'Harcamayı düzenle' : planItem ? 'Harcamayı kaydet' : 'Harcama ekle'}
      footer={
        <div className="btn-row">
          <button className="btn btn-secondary" onClick={onClose}>
            Vazgeç
          </button>
          <button className="btn btn-primary" onClick={save} disabled={touched && !!error}>
            <Icon name="check" size={20} />
            {editing ? 'Güncelle' : planItem ? 'Harcamayı kaydet' : 'Kaydet'}
          </button>
        </div>
      }
    >
      {planItem ? (
        <div className="convert-card">
          <span className="convert-card__eyebrow">Planlanan yemek</span>
          <b>{planItem.addOn ? `${planItem.dishName} + ${planItem.addOn.name}` : planItem.dishName}</b>
          <span className="muted small">{planItem.venueName}</span>
          <dl>
            <div>
              <dt>Planlanan fiyat</dt>
              <dd className="tnum">{formatTL(itemTotal(planItem))}</dd>
            </div>
            <div>
              <dt>Öğün</dt>
              <dd>{plan.meals.find((m) => m.id === mealId)?.name ?? '—'}</dd>
            </div>
          </dl>
        </div>
      ) : dish ? (
        <div className="mini-dish">
          <FoodImage images={[dish.image]} alt={dish.name} className="mini-dish__img" />
          <div>
            <b>{dish.name}</b>
            <span className="muted small">
              {rest?.name} · menü fiyatı <Money value={dish.price} /> {IS_DEMO ? '(örnek)' : dish.source?.priceDate ? `(kaynak fiyatı · ${dish.source.priceDate})` : '(kaynak fiyatı)'}
            </span>
          </div>
        </div>
      ) : null}
      {fee && !editing ? (
        <label className="field-label" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontWeight: 400 }}>
          <input type="checkbox" checked={feeOn} onChange={toggleFee} />
          <span>
            {(dish?.possibleFee?.label ?? 'Ek ücret')} ödendiyse ekle (+{formatTL(fee)}, bu harcamaya bir kez). İşletme kişi, masa ya da sipariş
            başına mı aldığını belirtmiyor.
          </span>
        </label>
      ) : null}

      <label className="field-label" htmlFor="exp-amount">
        {planItem ? 'Gerçek ödenen tutar' : 'Gerçekte ne kadar harcadın?'}
      </label>
      <div className={'amount-field' + (touched && error ? ' has-error' : '')}>
        <input
          id="exp-amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,\-−]/g, ''))}
          onBlur={() => setTouched(true)}
          aria-invalid={touched && !!error}
          aria-describedby="exp-amount-help"
        />
        <span className="amount-field__cur">₺</span>
      </div>
      <p id="exp-amount-help" className={'help' + (touched && error ? ' help--error' : '')}>
        {touched && error ? error : 'Planladığın tutardan farklı olabilir; kalan bütçe gerçek harcamaya göre hesaplanır.'}
      </p>

      <span className="field-label">Hangi öğün?</span>
      <div className="meal-pick" role="radiogroup" aria-label="Öğün">
        {s.meals.map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={mealId === m.id}
            className={'meal-pick__item' + (mealId === m.id ? ' is-on' : '')}
            onClick={() => setMealId(m.id)}
          >
            <MealIcon kind={m.kind} size={18} />
            <span>
              <b>{m.name}</b>
              <small className="tnum">
                {m.closed ? `${formatTL(m.spent)} harcandı` : `${formatTL(m.planned)} plan`}
              </small>
            </span>
          </button>
        ))}
      </div>

      <label className="field-label" htmlFor="exp-label">
        Not <span className="muted">(isteğe bağlı)</span>
      </label>
      <input id="exp-label" className="input" value={label} maxLength={80} placeholder="Ne yedin?" onChange={(e) => setLabel(e.target.value)} />

      {impact ? (
        <div className={'impact impact--' + impact.tone} aria-live="polite">
          <div className="impact__row">
            <span>Kaydedersen günün kalanı</span>
            <b className="tnum">{formatTL(impact.remainingAfter)}</b>
          </div>
          <p>{impact.message}</p>
        </div>
      ) : null}
      {date !== today ? <p className="help">Bu harcama {date} tarihine ait; o günün kalanı yeniden hesaplanır.</p> : null}
    </Sheet>
  );
}
