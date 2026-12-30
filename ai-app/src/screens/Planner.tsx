import { PersonalFlag } from '../components/cards';
import { mealDisplayNames, setPlanTarget } from '../features/mealplan/MealPlan';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { FoodImage, MealIcon, Money, TopBar } from '../components/common';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { useUI } from '../components/ui';
import type { Expense, MealItem, MealKind } from '../domain/types';
import { canRemoveMeal, itemTotal, proposeReplan, rebalanceMeal, rebalanceNote, restorePlanned, suggestedMeals, type MealOverview, type MealStatus } from '../lib/budget';
import { formatLongDate, formatTime } from '../lib/date';
import { dishById } from '../data/restaurants';
import { dishCost } from '../lib/cost';
import { resolveDishImage } from '../data/images/registry';
import { formatTL, parseTL, TL } from '../lib/money';
import { imagePosition, imageSrc } from '../data/images/registry';
import { mealPhotoKey } from '../lib/mealPhoto';
import { navigate } from '../state/router';
import { plannedFloors, useApp } from '../state/store';

const toText = (k: number) => String(k / 100).replace('.', ',');

function MealEditor({ m, useReserve = false }: { m: MealStatus; useReserve?: boolean }) {
  const { state, plan, dayExpenses, dispatch } = useApp();
  const { confirm, toast } = useUI();
  const [text, setText] = useState(toText(m.planned));
  useEffect(() => setText(toText(m.planned)), [m.planned]);
  const floors = useMemo(() => plannedFloors(state.mealItems ?? [], plan.date), [state.mealItems, plan.date]);
  const opts = { floors, useReserve };
  // Bir lira daha artırılabilir mi? (dağıtılmamış tutar ya da başka öğünde düşülebilecek pay var mı)
  const canRaise = rebalanceMeal(plan, dayExpenses, m.id, m.planned + TL(1), opts).value > m.planned;

  // Geri alma ve açıklama: art arda yapılan değişiklikler (ör. basılı tutma) TEK düzenleme sayılır.
  // `base` dizinin başındaki plandır; 6 sn boyunca değişiklik olmazsa sonraki dokunuş yeni bir dizi başlatır.
  const base = useRef<{ plan: typeof plan; at: number } | null>(null);
  const [last, setLast] = useState<ReturnType<typeof rebalanceMeal> | null>(null);
  const [undone, setUndone] = useState(false);
  const note = base.current && !undone ? rebalanceNote(m.id, base.current.plan, plan, last, formatTL) : null;
  const changed = !!base.current && !undone && base.current.plan.meals.some((x) => plan.meals.find((y) => y.id === x.id)?.planned !== x.planned);

  // Tam TL; artışta dağıtılmamış tutar yetmezse diğer öğünlerden dengeli düşülür (src/lib/budget.ts → rebalanceMeal)
  const commit = (requested: number) => {
    const now = Date.now();
    if (!base.current || undone || now - base.current.at > 6000) base.current = { plan, at: now };
    else base.current.at = now;
    // Art arda dokunuşlar dizinin başındaki plana göre hesaplanır: liralar hep aynı öğünden değil, dengeli düşer;
    // geri azaltınca da diğer öğünler eski tutarlarına döner.
    const start = Object.fromEntries(base.current.plan.meals.map((x) => [x.id, x.planned]));
    const r = rebalanceMeal(restorePlanned(plan, start), dayExpenses, m.id, requested, opts);
    setUndone(false);
    setLast(r);
    dispatch({ type: 'SET_MEAL_PLANNED', mealId: m.id, amount: requested, useReserve, base: start });
    setText(toText(r.value));
  };
  const undo = () => {
    if (!base.current) return;
    dispatch({ type: 'RESTORE_MEAL_PLANNED', planned: Object.fromEntries(base.current.plan.meals.map((x) => [x.id, x.planned])) });
    setUndone(true);
    setLast(null);
    toast('Bütçe dağılımı geri alındı');
  };
  const hold = useHoldRepeat();

  const removable = canRemoveMeal(m.id, dayExpenses);
  // Görsel alanı: seçilen yemek → öğün türü temsili → marka ikonu (theme.css: .meal-editor[data-photo])
  const photo = mealPhotoKey(m, dayExpenses);
  const photoStyle = photo ? ({ '--meal-photo': `url("${imageSrc(photo)}")`, '--meal-pos': imagePosition(photo) } as CSSProperties) : undefined;
  // Günlük bütçedeki payı: dağılım çubuğu ve yüzde
  const share = plan.budget > 0 ? Math.round((m.planned / plan.budget) * 100) : 0;
  const pct = m.planned > 0 ? Math.min(100, (m.spent / m.planned) * 100) : m.spent > 0 ? 100 : 0;

  return (
    <div className="meal-editor" data-photo={photo ? 'dish' : 'none'} data-photo-k={photo ?? '-'} style={photoStyle}>
      <div className="meal-editor__top">
        <MealIcon kind={m.kind} />
        <div className="meal-editor__name">
          <b>{m.name}</b>
          <small className="muted">
            {m.closed ? (
              <>
                Harcanan <Money value={m.spent} />
                {m.left < 0 ? <> · planı {formatTL(-m.left)} aştı</> : m.left > 0 ? <> · {formatTL(m.left)} arttı</> : null}
              </>
            ) : m.kind === 'reserve' ? (
              'Beklenmedik harcamalar için yedek'
            ) : (
              'Henüz harcama yok'
            )}
          </small>
        </div>
        {removable ? (
          <button
            className="icon-btn icon-btn--soft"
            aria-label={`${m.name} öğününü kaldır`}
            onClick={async () => {
              if (await confirm({ title: `${m.name} kaldırılsın mı?`, text: `Bu öğün için planlanan ${formatTL(m.planned)} dağıtılmamış tutara geri döner.`, confirmLabel: 'Kaldır', danger: true })) {
                dispatch({ type: 'REMOVE_MEAL', mealId: m.id });
                toast(`${m.name} kaldırıldı`);
              }
            }}
          >
            <Icon name="trash" size={18} />
          </button>
        ) : (
          <span className="lock-note" title="Harcaması olan öğün kaldırılamaz">
            <Icon name="lock" size={14} /> Harcama var
          </span>
        )}
      </div>
      <div className="stepper" data-pct={`%${share}`} style={{ '--pctn': Math.min(100, share) / 100 } as CSSProperties}>
        <button className="round-btn round-btn--sm" {...hold(() => commit(m.planned - TL(1)))} aria-label={`${m.name} 1 ₺ azalt`} disabled={m.planned <= 0}>
          <Icon name="minus" size={18} />
        </button>
        <label className="stepper__field">
          <span className="autosize" data-value={text || '0'}>
          <input
            inputMode="numeric"
            value={text}
            aria-label={`${m.name} planlanan tutar`}
            size={1}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onBlur={() => {
              const v = parseTL(text);
              if (v === null || v === m.planned) setText(toText(m.planned));
              else commit(v);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
          </span>
          <span>₺</span>
        </label>
        <button className="round-btn round-btn--sm" {...hold(() => commit(m.planned + TL(1)))} aria-label={`${m.name} 1 ₺ artır`} disabled={!canRaise}>
          <Icon name="plus" size={18} />
        </button>
      </div>
      {m.closed ? (
        <span className="progress progress--thick" aria-hidden>
          <span className={m.spent > m.planned ? 'is-over' : ''} style={{ width: `${pct}%` }} />
        </span>
      ) : null}
      {note ? (
        <p className={'help meal-editor__note' + (note.warn ? ' help--warm' : '')} role="status">
          {note.text}{' '}
          {changed ? (
            <button type="button" className="link-btn meal-editor__undo" onClick={undo}>
              Geri al
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Dokununca bir kez, basılı tutunca hızlanarak yineleyen düğme davranışı (1 ₺ adımını pratik kılar).
 * Eylem her yinelemede güncel değeri görsün diye son işlev bir ref'te tutulur.
 */
function useHoldRepeat() {
  const fn = useRef<() => void>(() => {});
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  const stop = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => stop, [stop]);
  return (action: () => void) => {
    fn.current = action;
    return {
      onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        held.current = false;
        let n = 0;
        const tick = () => {
          held.current = true;
          fn.current();
          n += 1;
          timer.current = window.setTimeout(tick, n > 12 ? 45 : 110);
        };
        stop();
        timer.current = window.setTimeout(tick, 420);
      },
      onPointerUp: stop,
      onPointerLeave: stop,
      onPointerCancel: stop,
      onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
      // Kısa dokunuş ve klavye (Enter/Boşluk): tek adım. Basılı tutma zaten uygulandıysa yinelenmez.
      onClick: () => {
        if (held.current) return void (held.current = false);
        fn.current();
      },
    };
  };
}

const ADDABLE: { kind: MealKind; label: string }[] = [
  { kind: 'coffee', label: 'Kahve / tatlı' },
  { kind: 'snack', label: 'Ara öğün' },
  { kind: 'custom', label: 'Diğer' },
];

export function Planner({ query }: { query?: URLSearchParams }) {
  const { plan, dayExpenses, summary: s, overview: o, state, today, dispatch } = useApp();
  const { openExpense, openReplan, confirm, toast } = useUI();
  const [adding, setAdding] = useState(false);
  const [reserveOn, setReserveOn] = useState(false);
  const [priceText, setPriceText] = useState('');
  const [distOpen, setDistOpen] = useState(false);
  const [newKind, setNewKind] = useState<MealKind>('coffee');
  const [newName, setNewName] = useState('Kahve / tatlı');
  const [newAmt, setNewAmt] = useState('');
  const [mealMenu, setMealMenu] = useState<string | null>(null);
  const [itemMenu, setItemMenu] = useState<MealItem | null>(null);
  // Ürün işlemleri açılınca fiyat alanı o ürünün güncel tutarıyla dolar
  useEffect(() => setPriceText(itemMenu ? String(itemMenu.price / 100).replace('.', ',') : ''), [itemMenu]);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const proposal = proposeReplan(plan, dayExpenses);
  const free = s.unallocated;
  const focusMeal = query?.get('meal') ?? null;
  const items = (state.mealItems ?? []).filter((i) => i.date === today);
  const names = mealDisplayNames(s.meals.filter((m) => m.kind !== 'reserve'));
  const mains = s.meals.filter((m) => m.kind === 'breakfast' || m.kind === 'lunch' || m.kind === 'dinner');
  const extras = s.meals.filter((m) => !mains.includes(m) && m.kind !== 'reserve');
  const reserve = s.meals.filter((m) => m.kind === 'reserve');
  // Planı gör: ilgili öğün kartına kaydır ve kısa süre vurgula
  const [hl, setHl] = useState<string | null>(focusMeal);
  useEffect(() => {
    if (!focusMeal) return;
    setHl(focusMeal);
    const t = window.setTimeout(() => document.getElementById('meal-' + focusMeal)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
    const off = window.setTimeout(() => setHl(null), 2600);
    return () => (window.clearTimeout(t), window.clearTimeout(off));
  }, [focusMeal]);

  const addMeal = () => {
    const v = parseTL(newAmt || '0');
    if (v === null) return;
    // Aynı adla ikinci öğün eklenirse ayırt edilebilsin diye numaralandırılır (ör. "Kahve / tatlı 2"); mevcut öğünlere dokunulmaz
    const base = newName.trim() || ADDABLE.find((x) => x.kind === newKind)?.label || 'Öğün';
    const taken = new Set(plan.meals.map((m) => m.name.trim().toLocaleLowerCase('tr')));
    let name = base;
    for (let n = 2; taken.has(name.toLocaleLowerCase('tr')); n++) name = `${base} ${n}`;
    dispatch({ type: 'ADD_MEAL', name, kind: newKind, amount: v });
    toast(v > Math.max(0, free) ? `Öğün eklendi; en fazla ${formatTL(Math.max(0, free))} ayrılabildi` : 'Öğün eklendi');
    setAdding(false);
    setNewAmt('');
  };

  const menuMeal = mealMenu ? s.meals.find((m) => m.id === mealMenu) : undefined;
  const showReplan = dayExpenses.length > 0 && proposal.needed;
  const planOver = o.remaining >= 0 && o.afterPlan < 0;

  const mealCard = (m: MealStatus) => (
    <MealCard
      key={m.id}
      m={m}
      name={names.get(m.id) ?? m.name}
      ov={o.meals.get(m.id)!}
      items={items.filter((i) => i.mealId === m.id)}
      expenses={dayExpenses.filter((e) => e.mealId === m.id)}
      highlight={hl === m.id}
      onMenu={() => setMealMenu(m.id)}
      onItemMenu={setItemMenu}
    />
  );

  return (
    <div className="screen screen-in planim">
      <TopBar
        title="Planım"
        subtitle={formatLongDate(new Date())}
        right={
          <button className="icon-btn icon-btn--soft" onClick={() => navigate('/library?tab=history')} aria-label="Harcama geçmişi">
            <Icon name="history" size={20} />
          </button>
        }
      />

      <section className={'pl-budget' + (o.remaining < 0 ? ' is-over' : '')} aria-label="Bütçe özeti">
        <div className="pl-budget__top">
          <div className="pl-budget__main">
            <span className="pl-budget__label">{o.remaining < 0 ? 'Bütçeni aştın' : 'Kalan bütçen'}</span>
            <b className="pl-budget__value tnum" aria-live="polite">
              {o.remaining < 0 ? '−' : ''}
              {formatTL(Math.abs(o.remaining))}
            </b>
            <button className="pl-budget__of" onClick={() => navigate('/settings/budget')} aria-label="Günlük bütçeyi düzenle">
              <span className="tnum">
                Günlük bütçe {formatTL(o.budget)}
                {state.budgetPeriod === 'weekly' && state.weeklyBudget ? ` · haftalık ${formatTL(state.weeklyBudget)}` : ''}
              </span>
              <Icon name="edit" size={14} />
            </button>
          </div>
          <Ring pct={o.pctLeft} over={o.remaining < 0} />
        </div>
        <dl className="pl-budget__stats">
          <div>
            <dt>Gerçek harcama</dt>
            <dd className="tnum">{formatTL(o.spent)}</dd>
          </div>
          <div>
            <dt>Planlanan</dt>
            <dd className="tnum">{formatTL(o.plannedOpen)}</dd>
          </div>
        </dl>
        <div className={'pl-budget__after' + (o.afterPlan < 0 ? ' is-short' : '')}>
          <Icon name="wallet" size={17} />
          <span>{o.afterPlan < 0 ? 'Plan kalan bütçeyi aşıyor' : 'Plan sonrası tahmini bakiye'}</span>
          <b className="tnum">
            {o.afterPlan < 0 ? '−' : ''}
            {formatTL(Math.abs(o.afterPlan))}
          </b>
        </div>
      </section>

      {showReplan || planOver ? (
        <div className={'pl-alert' + (o.remaining < 0 ? ' is-over' : '')} role="status">
          <Icon name={showReplan ? 'refresh' : 'info'} size={18} />
          <div>
            <p>
              {o.remaining < 0
                ? `Bugünkü harcamaların günlük bütçeni ${formatTL(o.overBy)} geçti. Kalan öğünleri buna göre düzenleyebilirsin.`
                : showReplan
                  ? `Harcamalarından sonra ${formatTL(o.remaining)} kaldı; öğünlere ayrılan tutarlar buna göre güncellenebilir.${o.afterPlan < 0 ? ` Planladığın yemekler de kalan bütçeni ${formatTL(-o.afterPlan)} aşıyor.` : ''}`
                  : `Planladığın yemekler kalan bütçeni ${formatTL(-o.afterPlan)} aşıyor. Planını değiştirebilir, bütçeni artırabilir ya da böyle bırakabilirsin.`}
            </p>
            <div className="pl-alert__actions">
              {showReplan ? (
                <button className="btn btn-primary btn-sm" onClick={() => openReplan()}>
                  Kalan bütçemi planla
                </button>
              ) : null}
              {!showReplan || o.remaining < 0 || o.afterPlan < 0 ? (
                <button className="btn btn-secondary btn-sm" onClick={() => navigate('/settings/budget')}>
                  Bütçemi güncelle
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <div className="section-head pl-head">
        <h2>Bugünün öğünleri</h2>
        <button className="link-btn" onClick={() => setDistOpen(true)}>
          <Icon name="sliders" size={16} /> Bütçe dağılımı
        </button>
      </div>
      <div className="pl-meals">{mains.map(mealCard)}</div>
      {extras.length ? (
        <>
          <span className="pl-sub">Ek öğünler</span>
          <div className="pl-meals">{extras.map(mealCard)}</div>
        </>
      ) : null}
      {reserve.map((r) => (
        <button key={r.id} className="pl-reserve" onClick={() => setDistOpen(true)}>
          <MealIcon kind="reserve" size={18} />
          <span>
            <b>Rezerv</b>
            <small>Beklenmedik harcamalar için ayrılan</small>
          </span>
          <b className="tnum">{formatTL(r.planned)}</b>
        </button>
      ))}

      <button className="btn btn-orange btn-lg pl-addmeal" onClick={() => setAdding(true)}>
        <Icon name="plus" size={20} />
        Yeni öğün ekle
      </button>

      <div className="section-head">
        <h2>Bugünün harcamaları</h2>
        <button className="link-btn" onClick={() => openExpense({ mode: 'add' })}>
          <Icon name="plus" size={16} /> Harcama ekle
        </button>
      </div>
      {dayExpenses.length === 0 ? (
        <p className="pl-empty-note">Henüz harcama yok. Bir şey satın aldığında kaydet; kalan bütçen hemen güncellenir.</p>
      ) : (
        <div className="card list-card">
          {dayExpenses.map((e) => (
            <ExpenseRow key={e.id} e={e} />
          ))}
          <button className="pl-history-link" onClick={() => navigate('/library?tab=history')}>
            Tüm harcama geçmişi <Icon name="chevron-right" size={16} />
          </button>
        </div>
      )}

      {/* Öğün işlemleri */}
      <Sheet open={!!menuMeal} onClose={() => setMealMenu(null)} title={menuMeal ? (names.get(menuMeal.id) ?? menuMeal.name) : ''}>
        {menuMeal ? (
          <div className="pl-actions">
            {menuMeal.kind !== 'reserve' ? (
              <button
                onClick={() => {
                  setPlanTarget(menuMeal.id);
                  setMealMenu(null);
                  navigate('/discover');
                }}
              >
                <Icon name="plus" size={18} /> Yemek ekle
              </button>
            ) : null}
            <button
              onClick={() => {
                setMealMenu(null);
                openExpense({ mode: 'add', mealId: menuMeal.id });
              }}
            >
              <Icon name="receipt" size={18} /> Harcama ekle
            </button>
            {menuMeal.kind !== 'reserve' ? (
              <button
                onClick={() => {
                  setRenaming({ id: menuMeal.id, name: menuMeal.name });
                  setMealMenu(null);
                }}
              >
                <Icon name="edit" size={18} /> Öğün adını düzenle
              </button>
            ) : null}
            <div className="pl-actions__editor">
              <span className="field-label">Öğün bütçesi</span>
              <MealEditor m={menuMeal} useReserve={reserveOn} />
              <p className="help">Artırırken önce dağıtılmamış tutar kullanılır; yetmezse diğer öğünlerden dengeli düşülür. Rezerv korunur.</p>
            </div>
            {canRemoveMeal(menuMeal.id, dayExpenses) ? (
              <button
                className="is-danger"
                onClick={async () => {
                  const n = items.filter((i) => i.mealId === menuMeal.id).length;
                  setMealMenu(null);
                  if (n) return toast('Önce bu öğündeki planlanan yemekleri taşı ya da kaldır', 'info');
                  if (await confirm({ title: `${menuMeal.name} kaldırılsın mı?`, text: `Bu öğün için ayrılan ${formatTL(menuMeal.planned)} tekrar dağıtılabilir olur.`, confirmLabel: 'Kaldır', danger: true })) {
                    dispatch({ type: 'REMOVE_MEAL', mealId: menuMeal.id });
                    toast(`${menuMeal.name} kaldırıldı`);
                  }
                }}
              >
                <Icon name="trash" size={18} /> Öğünü kaldır
              </button>
            ) : (
              <p className="help">Harcaması olan öğün kaldırılamaz.</p>
            )}
          </div>
        ) : null}
      </Sheet>

      {/* Planlanan yemek işlemleri */}
      <Sheet open={!!itemMenu} onClose={() => setItemMenu(null)} title={itemMenu?.dishName}>
        {itemMenu ? (
          <div className="pl-actions">
            <label className="field-label" htmlFor="pl-item-price">
              Fiyatı düzenle
            </label>
            <div className="pl-price-edit">
              <div className="amount-field amount-field--sm">
                <input id="pl-item-price" inputMode="decimal" value={priceText} onFocus={(e) => e.target.select()} onChange={(e) => setPriceText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 8))} />
                <span className="amount-field__cur">₺</span>
              </div>
              <button
                className="btn btn-primary btn-sm"
                disabled={!(Number(parseTL(priceText || '0')) > 0) || parseTL(priceText) === itemMenu.price}
                onClick={() => {
                  const v = parseTL(priceText);
                  if (v === null || v <= 0) return;
                  dispatch({ type: 'SET_MEAL_ITEM_PRICE', id: itemMenu.id, price: v });
                  toast(`${itemMenu.dishName} fiyatı ${formatTL(v)} olarak güncellendi`);
                  setItemMenu(null);
                }}
              >
                Kaydet
              </button>
            </div>
            <p className="help">Ödeyeceğin tutar farklıysa düzelt. Düzenlenen fiyat “tahmini” olarak gösterilir; ek ürün tutarı değişmez.</p>
            <span className="field-label">Başka öğüne taşı</span>
            <div className="pl-move">
              {s.meals
                .filter((m) => m.kind !== 'reserve' && m.id !== itemMenu.mealId)
                .map((m) => (
                  <button
                    key={m.id}
                    className="chip"
                    onClick={() => {
                      dispatch({ type: 'MOVE_MEAL_ITEM', id: itemMenu.id, mealId: m.id });
                      toast(`${itemMenu.dishName}, ${(names.get(m.id) ?? m.name).toLocaleLowerCase('tr')} planına taşındı`);
                      setItemMenu(null);
                    }}
                  >
                    <MealIcon kind={m.kind} size={16} /> {names.get(m.id) ?? m.name}
                  </button>
                ))}
            </div>
            <button
              className="is-danger"
              onClick={async () => {
                const it = itemMenu;
                setItemMenu(null);
                if (await confirm({ title: 'Plandan kaldırılsın mı?', text: `${it.dishName} öğün planından kaldırılır. Bütçe ve harcamaların değişmez.`, confirmLabel: 'Kaldır' })) {
                  dispatch({ type: 'REMOVE_MEAL_ITEM', id: it.id });
                  toast('Plandan kaldırıldı');
                }
              }}
            >
              <Icon name="trash" size={18} /> Plandan kaldır
            </button>
          </div>
        ) : null}
      </Sheet>

      {/* Öğün adı */}
      <Sheet
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Öğün adını düzenle"
        footer={
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={() => setRenaming(null)}>
              Vazgeç
            </button>
            <button
              className="btn btn-primary"
              disabled={!renaming?.name.trim()}
              onClick={() => {
                if (!renaming) return;
                dispatch({ type: 'RENAME_MEAL', mealId: renaming.id, name: renaming.name });
                toast('Öğün adı güncellendi');
                setRenaming(null);
              }}
            >
              Kaydet
            </button>
          </div>
        }
      >
        <input className="input" aria-label="Öğün adı" maxLength={24} value={renaming?.name ?? ''} onChange={(e) => setRenaming((r) => (r ? { ...r, name: e.target.value } : r))} />
      </Sheet>

      {/* Tüm öğün bütçeleri (eski ayrıntılı düzenleme) */}
      <Sheet open={distOpen} onClose={() => setDistOpen(false)} title="Bütçe dağılımı">
        <p className="help">Bir öğünü artırdığında önce dağıtılmamış tutar kullanılır; yetmezse diğer öğünlerden dengeli düşülür. Toplam, günlük bütçeyi aşmaz.</p>
        {s.meals.some((x) => x.kind === 'reserve') ? (
          <label className="check-row pl-reserve-opt">
            <input type="checkbox" checked={reserveOn} onChange={(e) => setReserveOn(e.target.checked)} />
            <span>
              <b>Rezervden aktar</b>
              <small className="muted">Kapalıyken Rezerv korunur. Açarsan artışlar önce Rezerv’den karşılanır.</small>
            </span>
          </label>
        ) : null}
        <div className="stack">
          {s.meals.map((m) => (
            <MealEditor key={m.id} m={m} useReserve={reserveOn} />
          ))}
        </div>
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button
            className="btn btn-ghost"
            onClick={async () => {
              if (dayExpenses.length > 0) {
                setDistOpen(false);
                return openReplan();
              }
              if (await confirm({ title: 'Önerilen dağılım uygulansın mı?', text: `${formatTL(s.budget)} bütçe Kahvaltı %20, Öğle %33, Akşam %37 ve kalan rezerv olarak dağıtılır. Eklediğin öğünler kaldırılır.`, confirmLabel: 'Uygula' })) {
                dispatch({ type: 'APPLY_MEALS', meals: suggestedMeals(s.budget) });
                toast('Önerilen dağılım uygulandı');
              }
            }}
          >
            <Icon name="sliders" size={18} />
            {dayExpenses.length > 0 ? 'Kalan bütçemi planla' : 'Önerilen dağılım'}
          </button>
        </div>
      </Sheet>

      <Sheet
        open={adding}
        onClose={() => setAdding(false)}
        title="Öğün ekle"
        footer={
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={() => setAdding(false)}>
              Vazgeç
            </button>
            <button className="btn btn-primary" onClick={addMeal} disabled={parseTL(newAmt || '0') === null || !newName.trim()}>
              Ekle
            </button>
          </div>
        }
      >
        <span className="field-label">Tür</span>
        <div className="chip-wrap">
          {ADDABLE.map((a) => (
            <button
              key={a.kind}
              className={'chip' + (newKind === a.kind ? ' is-on' : '')}
              onClick={() => {
                setNewKind(a.kind);
                setNewName(a.label === 'Diğer' ? '' : a.label);
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
        <label className="field-label" htmlFor="new-meal-name">
          Ad
        </label>
        <input id="new-meal-name" className="input" value={newName} maxLength={24} onChange={(e) => setNewName(e.target.value)} placeholder="ör. Gece atıştırması" />
        <label className="field-label" htmlFor="new-meal-amt">
          Öğün bütçesi
        </label>
        <div className="amount-field amount-field--sm">
          <input id="new-meal-amt" inputMode="decimal" placeholder="0" value={newAmt} onChange={(e) => setNewAmt(e.target.value.replace(/[^\d.,]/g, ''))} />
          <span className="amount-field__cur">₺</span>
        </div>
        <p className="help">
          Öğünlere dağıtılabilir tutar: <b className="tnum">{formatTL(Math.max(0, free))}</b>. Daha fazlası için öğünü ekledikten sonra bütçesini artırabilirsin; diğer öğünlerden dengeli düşülür.
        </p>
      </Sheet>
    </div>
  );
}

function Ring({ pct, over }: { pct: number; over: boolean }) {
  const R = 29;
  const C = 2 * Math.PI * R;
  return (
    <div className="hm-ring pl-ring" role="img" aria-label={over ? 'Bütçe aşıldı' : `Günlük bütçenin yüzde ${pct}'i kaldı`}>
      <svg viewBox="0 0 70 70" width="70" height="70" aria-hidden>
        <circle cx="35" cy="35" r={R} className="hm-ring__track" />
        <circle cx="35" cy="35" r={R} className="hm-ring__val" strokeDasharray={`${over ? C : (C * pct) / 100} ${C}`} transform="rotate(-90 35 35)" />
      </svg>
      <span className="hm-ring__txt">
        <b className="tnum">{over ? '!' : `%${pct}`}</b>
        <small>{over ? 'aşım' : 'kalan'}</small>
      </span>
    </div>
  );
}

const STATUS_TEXT = (ov: MealOverview, allocated: number) =>
  ov.state === 'spent'
    ? 'Harcama kaydedildi'
    : ov.state === 'planned'
      ? `${ov.plannedCount} yemek planlandı`
      : allocated > 0
        ? `Henüz yemek eklenmedi · ${formatTL(allocated)} ayrıldı`
        : 'Henüz yemek eklenmedi';

/** Öğün kartı: boş · planlanan · harcaması kaydedilmiş durumları metin, ikon ve renkle ayrılır */
function MealCard({
  m,
  name,
  ov,
  items,
  expenses,
  highlight,
  onMenu,
  onItemMenu,
}: {
  m: MealStatus;
  name: string;
  ov: MealOverview;
  items: MealItem[];
  expenses: Expense[];
  highlight: boolean;
  onMenu: () => void;
  onItemMenu: (i: MealItem) => void;
}) {
  const [all, setAll] = useState(false);
  const linked = new Set(items.map((i) => i.expenseId).filter(Boolean));
  const loose = expenses.filter((e) => !linked.has(e.id));
  const rows = [...items.filter((i) => i.status === 'eaten'), ...items.filter((i) => i.status === 'planned')];
  const LIMIT = 3;
  const shown = all ? rows : rows.slice(0, LIMIT);
  const headAmount = ov.state === 'spent' ? ov.spent : ov.state === 'planned' ? ov.plannedSum : null;
  return (
    <article id={'meal-' + m.id} className={'pl-meal pl-meal--' + ov.state + (highlight ? ' is-highlight' : '')} aria-label={`${name}: ${STATUS_TEXT(ov, m.planned)}`}>
      <header className="pl-meal__head">
        <MealIcon kind={m.kind} size={20} />
        <div className="pl-meal__title">
          <b>{name}</b>
          <small>
            {ov.state === 'spent' ? <Icon name="check" size={12} strokeWidth={2.6} /> : ov.state === 'planned' ? <Icon name="clock" size={12} strokeWidth={2.2} /> : null}
            {STATUS_TEXT(ov, m.planned)}
          </small>
        </div>
        {headAmount !== null ? <b className="pl-meal__amount tnum">{formatTL(headAmount)}</b> : null}
        <button className="icon-btn pl-meal__more" onClick={onMenu} aria-label={`${name} öğün işlemleri`}>
          <Icon name={ov.state === 'empty' ? 'plus' : 'more'} size={18} />
        </button>
      </header>
      {ov.state !== 'empty' ? (
        <ul className="pl-meal__facts">
          <li>
            Ayrılan <b className="tnum">{formatTL(m.planned)}</b>
          </li>
          {ov.plannedCount ? (
            <li>
              Planlanan <b className="tnum">{formatTL(ov.plannedSum)}</b>
            </li>
          ) : null}
          {ov.spent ? (
            <li>
              Harcanan <b className="tnum">{formatTL(ov.spent)}</b>
            </li>
          ) : null}
        </ul>
      ) : null}
      {shown.length || loose.length ? (
        <div className="pl-items">
          {shown.map((i) => (
            <PlannedItemCard key={i.id} i={i} onMenu={() => onItemMenu(i)} />
          ))}
          {rows.length > LIMIT ? (
            <button className="pl-more" onClick={() => setAll(!all)} aria-expanded={all}>
              {all ? 'Daha az göster' : `Tümünü göster (${rows.length})`}
              <Icon name="chevron-down" size={16} style={all ? { transform: 'rotate(180deg)' } : undefined} />
            </button>
          ) : null}
          {loose.map((e) => (
            <LooseExpense key={e.id} e={e} />
          ))}
        </div>
      ) : null}
    </article>
  );
}

function itemImage(i: MealItem) {
  const d = i.dishId ? dishById(i.dishId) : undefined;
  return d?.image ?? resolveDishImage(i.dishId ? { id: i.dishId, name: i.dishName } : undefined);
}

/** Planlanan / satın alınan yemek kartı */
function PlannedItemCard({ i, onMenu }: { i: MealItem; onMenu: () => void }) {
  const { state } = useApp();
  const { openExpense } = useUI();
  const eaten = i.status === 'eaten';
  const exp = eaten && i.expenseId ? state.expenses.find((e) => e.id === i.expenseId) : undefined;
  const total = itemTotal(i);
  // M26.1: katalog fiyatı değiştiyse plan kaydı SESSİZCE değişmez; kullanıcıya tek satırla bildirilir (harcamaya dönüşmüş kalemde gösterilmez)
  const cur = !eaten && !i.addOn && i.dishId ? dishById(i.dishId) : undefined;
  const curPrice = cur ? dishCost(cur) : null;
  const priceChanged = curPrice != null && curPrice !== i.price;
  return (
    <div className={'pl-item' + (eaten ? ' is-eaten' : '')}>
      <FoodImage images={[itemImage(i)]} alt={i.dishName} className="pl-item__img" />
      <div className="pl-item__body">
        <div className="pl-item__top">
          <b className="pl-item__name">{i.addOn ? `${i.dishName} + ${i.addOn.name}` : i.dishName}</b>
          <b className="pl-item__price tnum">{formatTL(eaten && exp ? exp.amount : total)}</b>
        </div>
        <small className="pl-item__venue">{i.venueName}</small>
        {!eaten ? <PersonalFlag name={i.dishName} restaurantId={i.venueId} dishId={i.dishId} /> : null}
        {priceChanged ? (
          <small className="pl-item__chg" data-testid="plan-fiyat-degisti">
            Menüdeki güncel fiyat {formatTL(curPrice!)}
            {cur?.priceKind === 'delivery' ? ' (paket servis)' : cur?.estimated ? ' (tahmini)' : ''} · kaydın değiştirilmedi
          </small>
        ) : null}
        <div className="pl-item__foot">
          {eaten ? (
            <span className="pl-tag pl-tag--done">
              <Icon name="check" size={12} strokeWidth={2.6} /> Harcama kaydedildi
              {exp && exp.amount !== total ? <span className="pl-tag__note"> · plan {formatTL(total)}</span> : null}
            </span>
          ) : (
            <span className="pl-tag pl-tag--plan">
              <Icon name="clock" size={12} strokeWidth={2.2} /> Planlandı{i.estimated ? ' · tahmini fiyat' : ''}
            </span>
          )}
          {eaten ? (
            exp ? (
              <button className="pl-item__link" onClick={() => openExpense({ mode: 'edit', expenseId: exp.id })}>
                Düzenle
              </button>
            ) : null
          ) : (
            <button className="icon-btn pl-item__more" onClick={onMenu} aria-label={`${i.dishName} için işlemler`}>
              <Icon name="more" size={18} />
            </button>
          )}
        </div>
        {!eaten ? (
          <button
            className="pl-item__buy"
            onClick={() =>
              openExpense({ mode: 'add', mealId: i.mealId, amount: total, label: `${i.dishName} · ${i.venueName}`, dishId: i.dishId ?? undefined, restaurantId: i.venueId ?? undefined, mealItemId: i.id })
            }
          >
            <Icon name="wallet" size={16} /> Harcamayı kaydet
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Plan kalemine bağlı olmayan (doğrudan girilen) harcama */
function LooseExpense({ e }: { e: Expense }) {
  const { openExpense } = useUI();
  return (
    <div className="pl-item pl-item--loose is-eaten">
      <span className="pl-item__icon" aria-hidden>
        <Icon name="receipt" size={20} />
      </span>
      <div className="pl-item__body">
        <div className="pl-item__top">
          <b className="pl-item__name">{e.label || 'Harcama'}</b>
          <b className="pl-item__price tnum">{formatTL(e.amount)}</b>
        </div>
        <div className="pl-item__foot">
          <span className="pl-tag pl-tag--done">
            <Icon name="check" size={12} strokeWidth={2.6} /> Harcama kaydedildi · {formatTime(e.createdAt)}
          </span>
          <button className="pl-item__link" onClick={() => openExpense({ mode: 'edit', expenseId: e.id })}>
            Düzenle
          </button>
        </div>
      </div>
    </div>
  );
}

function ExpenseRow({ e }: { e: Expense }) {
  const { plan, state, dispatch } = useApp();
  const { openExpense, confirm, toast } = useUI();
  const meal = plan.meals.find((m) => m.id === e.mealId);
  const it = (state.mealItems ?? []).find((i) => i.expenseId === e.id);
  return (
    <div className="exp-row">
      <MealIcon kind={meal?.kind ?? 'custom'} size={18} />
      <div className="exp-row__text">
        <b>{it ? it.dishName : e.label || meal?.name || 'Harcama'}</b>
        <small className="muted">
          {[it?.venueName, meal?.name ?? 'Silinmiş öğün', formatTime(e.createdAt)].filter(Boolean).join(' · ')}
        </small>
      </div>
      <b className="tnum">{formatTL(e.amount)}</b>
      <button className="icon-btn icon-btn--soft" aria-label="Harcamayı düzenle" onClick={() => openExpense({ mode: 'edit', expenseId: e.id })}>
        <Icon name="edit" size={18} />
      </button>
      <button
        className="icon-btn icon-btn--soft"
        aria-label="Harcamayı sil"
        onClick={async () => {
          if (await confirm({ title: 'Harcama silinsin mi?', text: `${formatTL(e.amount)} tutarındaki kayıt silinir ve kalan bütçe yeniden hesaplanır.${it ? ' Bağlı yemek planında "planlandı" olarak kalır.' : ''}`, confirmLabel: 'Sil', danger: true })) {
            dispatch({ type: 'DELETE_EXPENSE', id: e.id });
            toast('Harcama silindi');
          }
        }}
      >
        <Icon name="trash" size={18} />
      </button>
    </div>
  );
}
