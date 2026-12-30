/**
 * M49 · Sepet penceresi, platform seçimi ve sipariş dönüşü paneli. Uygulama kökünde bir kez çizilir.
 * Sepet, Planım'ın bugünkü "planlandı" kalemlerini gösterir; her değişiklik mevcut plan eylemleriyle yapılır.
 */
import { PersonalFlag } from '../../components/cards';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { Icon } from '../../components/Icon';
import { FoodImage } from '../../components/common';
import { Mascot } from '../assistant/Mascot';
import { useUI } from '../../components/ui';
import { dishById } from '../../data/restaurants';
import { typeImage } from '../../data/images/registry';
import { orderOptions, preferFirst, isAllowedUrl, type OrderOption } from '../../lib/delivery';
import { loadDelivery, useDelivery } from './deliveryStore';
import { formatTL, parseTL } from '../../lib/money';
import { newUuid } from '../../lib/ids';
import { navigate } from '../../state/router';
import { canAddMealItem, useApp } from '../../state/store';
import type { MealItem } from '../../domain/types';
import { buildCart, cartItems, itemTotalOf, orderText, pendingAskable, splitPaid, type CartGroup, type CartLine, type PendingOrder } from './cart';
import { closeCart, closePlatforms, lastPlatform, markPendingAsked, openPlatforms, pendingOrder, rememberPlatform, setPending, useCartView } from './cartUi';

const toInput = (k: number) => (k / 100).toFixed(k % 100 === 0 ? 0 : 2).replace('.', ',');

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** ≈ (tahmini) ve P (paket servis) işaretleri: uygulamanın geri kalanıyla aynı, kısa */
function Marks({ estimated }: { estimated: boolean; delivery?: boolean }) {
  return (
    <>
      {estimated ? <span className="cart-mark" title="Tahmini fiyat">≈</span> : null}
    </>
  );
}

function LineRow({ line }: { line: CartLine }) {
  const { state, dispatch } = useApp();
  const { toast } = useUI();
  const last = line.items[line.items.length - 1];
  const dish = last.dishId ? dishById(last.dishId) : undefined;
  const img = dish?.image ?? typeImage(last.dishName) ?? undefined;
  const inc = () => {
    if (!canAddMealItem(state, { mealId: last.mealId, price: last.price })) {
      toast('Adet artırılamadı; öğün artık mevcut değil.', 'info');
      return;
    }
    const { id: _id, date: _d, status: _s, expenseId: _e, createdAt: _c, ...copy } = last;
    void _id, _d, _s, _e, _c;
    dispatch({ type: 'ADD_MEAL_ITEM', item: { ...copy, id: newUuid() } });
  };
  const dec = () => dispatch({ type: 'REMOVE_MEAL_ITEM', id: last.id });
  const removeAll = () => {
    for (const i of line.items) dispatch({ type: 'REMOVE_MEAL_ITEM', id: i.id });
    toast('Sepetten kaldırıldı');
  };
  return (
    <li className="cart-line" data-testid="sepet-satir" data-qty={line.qty}>
      <FoodImage images={[img]} alt="" className="cart-line__img" />
      <div className="cart-line__body">
        <b className="cart-line__name">{line.name}</b>
        <span className="cart-line__price tnum">
          <Marks estimated={line.estimated} delivery={line.delivery} />
          {formatTL(line.total)}
        </span>
        <PersonalFlag name={last.dishName} restaurantId={last.venueId} dishId={last.dishId} />
        <div className="cart-line__ctrl">
          <div className="cart-qty" role="group" aria-label={`${line.name} adedi`}>
            <button type="button" onClick={line.qty > 1 ? dec : removeAll} aria-label={line.qty > 1 ? 'Azalt' : 'Kaldır'} data-testid="adet-azalt">
              <Icon name={line.qty > 1 ? 'minus' : 'trash'} size={16} />
            </button>
            <span className="tnum" aria-live="polite" data-testid="adet">
              {line.qty}
            </span>
            <button type="button" onClick={inc} aria-label="Artır" data-testid="adet-artir">
              <Icon name="plus" size={16} />
            </button>
          </div>
          {line.qty > 1 ? (
            <button type="button" className="cart-line__rm" onClick={removeAll} aria-label={`${line.name} ürününü kaldır`} data-testid="satir-kaldir">
              <Icon name="trash" size={17} />
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function CartSheet({ groups, total, count, estimated, delivery }: { groups: CartGroup[]; total: number; count: number; estimated: boolean; delivery: boolean }) {
  const { overview } = useApp();
  const after = overview.afterPlan;
  const go = (path: string) => {
    closeCart();
    navigate(path);
  };
  if (!count)
    return (
      <Sheet open onClose={closeCart} title="Sepetim" className="cart-sheet">
        <div className="cart-empty" data-testid="sepet-bos">
          <Mascot state="idle" size={96} />
          <h3>Sepetin henüz boş</h3>
          <p>Bugün ne yemek istersin?</p>
          <div className="cart-empty__cta">
            <button type="button" className="btn btn-primary" onClick={() => go('/discover?tab=dishes')} data-testid="bos-kesfet">
              Yemekleri keşfet
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => go('/assistant')} data-testid="bos-asistan">
              Asistana sor
            </button>
          </div>
        </div>
      </Sheet>
    );
  return (
    <Sheet
      open
      onClose={closeCart}
      title="Sepetim"
      className="cart-sheet"
      headExtra={<span data-testid="sepet-sayi">{count} ürün</span>}
      footer={
        <div className="cart-foot" data-testid="sepet-alt">
          <dl className="cart-sum">
            <div>
              <dt>Toplam</dt>
              <dd className="tnum" data-testid="sepet-toplam">
                <Marks estimated={estimated} delivery={delivery} />
                {formatTL(total)}
              </dd>
            </div>
            <div>
              <dt>Kalan bütçe</dt>
              <dd className="tnum" data-testid="sepet-kalan">
                {formatTL(overview.remaining)}
              </dd>
            </div>
          </dl>
          <p className={'cart-fit' + (after < 0 ? ' is-over' : '')} data-testid="sepet-uygunluk">
            <Icon name={after < 0 ? 'info' : 'check'} size={15} />
            {after < 0 ? `Bütçeni ${formatTL(-after)} aşıyor` : `Bütçene uygun · ${formatTL(after)} kalır`}
          </p>
          <button type="button" className="btn btn-orange btn-lg cart-foot__cta" onClick={() => openPlatforms(groups[0].key)} data-testid="siparise-gec">
            Siparişe geç
          </button>
          <button type="button" className="link-btn cart-foot__plan" onClick={() => go('/plan')} data-testid="plani-gor">
            Planımı görüntüle
          </button>
        </div>
      }
    >
      <div className="cart-groups">
        {groups.map((g) => (
          <section className="cart-group" key={g.key} data-testid="sepet-grup" data-venue={g.venueId ?? ''}>
            <header className="cart-group__head">
              <h3>{g.venueName}</h3>
              <span className="tnum" data-testid="ara-toplam">
                <Marks estimated={g.estimated} delivery={g.delivery} />
                {formatTL(g.subtotal)}
              </span>
            </header>
            <ul className="cart-lines">
              {g.lines.map((l) => (
                <LineRow line={l} key={l.key} />
              ))}
            </ul>
            {groups.length > 1 ? (
              <button type="button" className="cart-group__order" onClick={() => openPlatforms(g.key)} data-testid="grup-siparis">
                Bu restorandan sipariş ver
                <Icon name="chevron-right" size={16} />
              </button>
            ) : null}
          </section>
        ))}
        {groups.length > 1 ? <p className="cart-note">Her restoranın siparişi ayrı verilir.</p> : null}
      </div>
    </Sheet>
  );
}

function PlatformSheet({ groups, groupKey }: { groups: CartGroup[]; groupKey: string }) {
  const { toast } = useUI();
  const { today } = useApp();
  const { data } = useDelivery();
  const group = groups.find((g) => g.key === groupKey) ?? groups[0];
  // Seçenekler veriden üretilir (Supabase → cihazdaki son kopya → yerel dosya); burada sabit platform yoktur
  const options = useMemo(() => preferFirst(orderOptions(group?.venueId, data), lastPlatform()), [group?.venueId, data]);
  const [picked, setPicked] = useState<string | null>(null);
  const [opened, setOpened] = useState<OrderOption | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => void loadDelivery(), []);
  useEffect(() => {
    setPicked((cur) => (cur && options.some((o) => o.platform.id === cur) ? cur : (options[0]?.platform.id ?? null)));
    setOpened(null);
    setError(false);
  }, [options]);
  if (!group) return null;
  const opt = options.find((o) => o.platform.id === picked) ?? null;
  const by = (m: OrderOption['mode']) => options.filter((o) => o.mode === m);
  const direct = by('direct');
  const search = by('search');
  const generic = by('generic');

  const onGo = (e: React.MouseEvent) => {
    // Yalnız izinli alan adındaki https adres açılır; değilse bağlantı izlenmez ve hata gösterilir
    if (!opt || !isAllowedUrl(opt.url, opt.platform)) {
      e.preventDefault();
      setError(true);
      return;
    }
    setError(false);
    rememberPlatform(opt.platform.id);
    const ids = group.lines.flatMap((l) => l.items.map((i) => i.id));
    // Yönlendirme sipariş sayılmaz: yalnız "dönünce bir kez sor" kaydı tutulur
    setPending({ groupKey: group.key, venueName: group.venueName, platformId: opt.platform.id, platformName: opt.platform.name, itemIds: ids, expenseIds: Object.fromEntries(ids.map((id) => [id, newUuid()])), date: today, at: Date.now(), asked: false });
    setOpened(opt);
  };
  const copy = async (text: string, ok: string) => toast((await copyText(text)) ? ok : 'Kopyalanamadı; metni elle seçebilirsin.', 'info');

  const TAG = { direct: 'Restoran sayfası', search: 'Platformda ara', generic: 'Genel sayfa' } as const;
  const card = (o: OrderOption) => {
    const on = o.platform.id === picked;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={on}
        key={o.platform.id}
        className={'pf-card pf-card--' + o.mode + (on ? ' is-on' : '')}
        onClick={() => {
          setPicked(o.platform.id);
          setOpened(null);
        }}
        data-testid="platform"
        data-platform={o.platform.id}
        data-mode={o.mode}
      >
        {/* Logo kullanım izni kayıtlı değilse ad tipografik yazılır; marka rengi yalnız ince bir şerit olarak kullanılır */}
        <span className="pf-card__bar" style={o.platform.brandColor ? { background: o.platform.brandColor } : undefined} aria-hidden />
        <b className="pf-card__name">{o.platform.name}</b>
        <span className="pf-card__tag">{TAG[o.mode]}</span>
        <span className="pf-card__check" aria-hidden>
          {on ? <Icon name="check" size={14} strokeWidth={2.8} /> : null}
        </span>
      </button>
    );
  };
  // Doğrudan sayfa yalnız şubesi doğrulanmış kayıtta "ile devam et" der; diğerlerinde restoranın orada olduğu ima edilmez
  const cta = opt ? (opt.mode === 'direct' ? `${opt.platform.name} ile devam et` : `${opt.platform.name} sayfasını aç`) : '';

  return (
    <Sheet
      open
      onClose={closePlatforms}
      title="Nereden sipariş vereceksin?"
      className="pf-sheet"
      footer={
        <div className="pf-foot">
          {opt ? (
            <a className="btn btn-orange btn-lg pf-foot__cta" href={opt.url} target="_blank" rel="noopener noreferrer" onClick={onGo} data-testid="platform-devam">
              {cta}
              <Icon name="external" size={17} />
            </a>
          ) : null}
          <div className="pf-foot__row">
            <button type="button" className="pf-foot__mini" onClick={() => copy(orderText(group), 'Sipariş listesi kopyalandı')} data-testid="liste-kopyala">
              <Icon name="copy" size={16} /> Sipariş listesini kopyala
            </button>
            {opt && opt.mode !== 'direct' ? (
              <button type="button" className="pf-foot__mini" onClick={() => copy(group.venueName, 'Restoran adı kopyalandı')} data-testid="ad-kopyala">
                <Icon name="copy" size={16} /> Restoran adını kopyala
              </button>
            ) : null}
          </div>
        </div>
      }
    >
      <div className="pf" data-testid="platform-secim" data-venue={group.venueId ?? ''}>
        {groups.length > 1 ? (
          <div className="pf__venues" role="radiogroup" aria-label="Restoran">
            {groups.map((g) => (
              <button type="button" role="radio" aria-checked={g.key === group.key} key={g.key} className={'chip' + (g.key === group.key ? ' is-on' : '')} onClick={() => openPlatforms(g.key)}>
                {g.venueName}
              </button>
            ))}
          </div>
        ) : null}
        <p className="pf__summary" data-testid="platform-ozet">
          <b>{group.venueName}</b>
          <span className="tnum">
            {group.count} ürün · <Marks estimated={group.estimated} delivery={group.delivery} />
            {formatTL(group.subtotal)}
          </span>
        </p>
        {/* M53: fiyat açıklaması olarak yalnız bu kısa cümle */}
        {options.length ? (
          <p className="pf__price" data-testid="platform-fiyat">
            Fiyatlar platforma göre değişebilir.
          </p>
        ) : null}
        <div role="radiogroup" aria-label="Sipariş platformu" className="pf__list">
          {direct.map(card)}
          {search.length ? (
            <>
              <p className="pf__sep">Restoran sayfası bulunamadı · platformda ara</p>
              {search.map(card)}
            </>
          ) : null}
          {generic.length ? (
            <>
              <p className="pf__sep" data-testid="genel-baslik">
                {direct.length || search.length ? 'Diğer platformlar · restoran orada olmayabilir' : 'Sipariş bağlantısı bulunamadı · platformlarda kendin ara'}
              </p>
              {generic.map(card)}
            </>
          ) : null}
        </div>
        {!options.length ? (
          <p className="pf__none" data-testid="platform-yok">
            Şu an açılabilecek bir sipariş platformu yok. Listeyi kopyalayıp telefonla ya da yerinde sipariş verebilirsin.
          </p>
        ) : !direct.length ? (
          <p className="pf__none" data-testid="platform-uyari">
            Bu restoranın sipariş sayfası doğrulanmadı. Platformu açıp restoran adıyla arayabilirsin; orada olmayabilir.
          </p>
        ) : null}
        {error ? (
          <p className="pf__err" role="alert" data-testid="platform-hata">
            Bağlantı açılamadı. <button type="button" className="link-btn" onClick={() => setError(false)}>Tekrar dene</button>
          </p>
        ) : opened ? (
          <p className="pf__opened" data-testid="platform-acildi">
            Sayfa açılmadıysa{' '}
            <a className="link-btn" href={opened.url} target="_blank" rel="noopener noreferrer" data-testid="tekrar-dene">
              tekrar dene
            </a>{' '}
            ya da{' '}
            <button type="button" className="link-btn" onClick={() => copy(opened.url, 'Bağlantı kopyalandı')}>
              bağlantıyı kopyala
            </button>
            .
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}

function ReturnSheet({ pending, items, onDone }: { pending: PendingOrder; items: MealItem[]; onDone: () => void }) {
  const { dispatch } = useApp();
  const { toast } = useUI();
  const estimate = items.reduce((a, i) => a + itemTotalOf(i), 0);
  const [text, setText] = useState(toInput(estimate));
  const [touched, setTouched] = useState(false);
  const busy = useRef(false);
  const [saved, setSaved] = useState(false);
  const paid = parseTL(text);
  const invalid = paid === null || paid < items.length;
  const lines = buildCart(items, pending.date).groups[0]?.lines ?? [];

  const add = () => {
    setTouched(true);
    if (invalid || busy.current) return;
    busy.current = true;
    const shares = splitPaid(items, paid!);
    for (const i of items) {
      const amount = shares.get(i.id);
      // Kimlik yönlendirme anında üretildi: aynı kalem için ikinci harcama oluşamaz (reducer da reddeder)
      if (amount) dispatch({ type: 'MEAL_ITEM_EATEN', id: i.id, expense: { id: pending.expenseIds[i.id], amount, mealId: i.mealId, label: `${i.dishName} · ${i.venueName}` } });
    }
    setPending(null);
    toast(`Harcamana eklendi · ${formatTL(paid!)}`);
    // Çift dokunmanın ikinci dokunuşu alttaki ekrana düşmesin: pencere kısa bir an sonra kapanır
    setSaved(true);
    window.setTimeout(onDone, 320);
  };
  const no = () => {
    // Hiçbir plan ya da bütçe kaydı değişmez
    setPending(null);
    onDone();
  };
  return (
    <Sheet
      open
      onClose={onDone}
      title="Siparişini verdin mi?"
      className="ret-sheet"
      keepOnBackdrop
      footer={
        <div className="btn-row ret-foot">
          <button type="button" className="btn btn-secondary" onClick={no} disabled={saved} data-testid="siparis-vermedim">
            Sipariş vermedim
          </button>
          <button type="button" className="btn btn-primary" onClick={add} disabled={saved} data-testid="harcamaya-ekle">
            {saved ? 'Eklendi' : 'Harcamaya ekle'}
          </button>
        </div>
      }
    >
      <div className="ret" data-testid="siparis-donus">
        <p className="ret__q">Harcamana ekleyelim mi?</p>
        <div className="ret__box">
          <b>{pending.venueName}</b>
          <ul>
            {lines.map((l) => (
              <li key={l.key}>
                <span>
                  {l.qty} × {l.name}
                </span>
                <span className="tnum">{formatTL(l.total)}</span>
              </li>
            ))}
          </ul>
        </div>
        <label className="ret__field">
          <span>Ödediğin tutar</span>
          <span className="ret__input">
            <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && invalid} data-testid="odenen-tutar" />
            <i aria-hidden>₺</i>
          </span>
        </label>
        {touched && invalid ? (
          <p className="ret__err" role="alert">
            Geçerli bir tutar yaz.
          </p>
        ) : (
          <p className="ret__hint">Teslimat ücreti ya da indirim varsa tutarı düzelt.</p>
        )}
      </div>
    </Sheet>
  );
}

export function CartHost() {
  const { state, today } = useApp();
  const view = useCartView();
  const cart = useMemo(() => buildCart(state.mealItems, today), [state.mealItems, today]);
  const [asking, setAsking] = useState<PendingOrder | null>(null);
  const left = useRef(false);

  useEffect(() => {
    const ask = () => {
      const p = pendingOrder();
      if (!pendingAskable(p, today, Date.now())) return;
      // Soru bir kez gösterilir; kapatılırsa her girişte yeniden sorulmaz
      markPendingAsked();
      closeCart();
      setAsking(p);
    };
    // Uygulama yeniden açıldıysa (sayfa yüklendi) ve bekleyen yönlendirme varsa bir kez sor
    ask();
    const onHide = () => {
      if (document.visibilityState === 'hidden') left.current = true;
      else if (left.current) (left.current = false), ask();
    };
    const onBlur = () => (left.current = true);
    const onFocus = () => {
      if (left.current) (left.current = false), ask();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [today]);

  // Sepet boşaldıysa platform penceresi açık kalmaz
  useEffect(() => {
    if (view.platformFor && !cart.count) closePlatforms();
  }, [view.platformFor, cart.count]);

  const askItems = asking ? cartItems(state.mealItems, today).filter((i) => asking.itemIds.includes(i.id)) : [];
  // Pencere açıldığı andaki kalemler tutulur: "Harcamaya ekle" sonrası kısa kapanış gecikmesinde içerik kaybolmaz
  const [askSnapshot, setAskSnapshot] = useState<MealItem[]>([]);
  useEffect(() => {
    if (!asking) return setAskSnapshot([]);
    if (askItems.length) setAskSnapshot(askItems);
    // Kalemler soru gösterilmeden önce silinmiş ya da harcamaya dönüşmüşse soru anlamsızdır
    else if (!askSnapshot.length) {
      setPending(null);
      setAsking(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asking, askItems.length]);

  return (
    <>
      {view.cart && !view.platformFor && !asking ? <CartSheet groups={cart.groups} total={cart.total} count={cart.count} estimated={cart.estimated} delivery={cart.delivery} /> : null}
      {view.platformFor && cart.count && !asking ? <PlatformSheet groups={cart.groups} groupKey={view.platformFor} /> : null}
      {asking && askSnapshot.length ? <ReturnSheet pending={asking} items={askSnapshot} onDone={() => setAsking(null)} /> : null}
    </>
  );
}
