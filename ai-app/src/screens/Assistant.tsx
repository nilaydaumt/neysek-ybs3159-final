import { imageSrc } from '../data/images/registry';
import { preloadImages } from '../lib/imagePreload';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Mascot, type MascotState } from '../features/assistant/Mascot';
import { cuisineLabel } from '../data/restaurants';
import { IS_DEMO } from '../config/mode';
import { FoodImage, PriceMark, PriceNote, TopBar } from '../components/common';
import { MascotIcon } from '../components/MascotIcon';
import { useAiConsent } from '../features/assistant/consent';
import { Icon, type IconName } from '../components/Icon';
import { HScroll } from '../components/HScroll';
import { useUI } from '../components/ui';
import { dishById, RESTAURANTS } from '../data/restaurants';
import { resolveDishImage } from '../data/images/registry';
import { apiConfigured } from '../data/providers/api';
import { EXAMPLE_PROMPTS, respond, type AssistantReply, type Suggestion } from '../lib/assistant';
import { formatTL } from '../lib/money';
import { ask, fetchStatus, type AssistantStatus, type RemoteCard, type RemoteReply, type Turn } from '../features/assistant/remote';
import { loadLocation, locationLabel } from '../features/location/locationStore';
import { navigate } from '../state/router';
import { useApp } from '../state/store';

interface Msg {
  id: number;
  from: 'user' | 'bot';
  text?: string;
  /** Cihazdaki kural motorunun yanıtı (demo modu, selam/kapsam dışı ya da sunucuya ulaşılamadığında) */
  reply?: AssistantReply;
  /** Sunucunun (yapay zekâ ya da kural tabanlı) doğrulanmış yanıtı */
  remote?: RemoteReply;
  /** Yanıtın neden kural tabanlı olduğu / hata açıklaması */
  notice?: string;
  error?: boolean;
}

// Sohbet yalnız bu oturumda bellekte tutulur (kalıcı geçmiş kullanıcı hesabı aşamasında)
let history: Msg[] = [];
let seq = 1;

const REAL = !IS_DEMO && apiConfigured();
const REAL_PROMPTS = ['Bugün ne yesem?', '250 TL bütçem var, ne yiyebilirim?', 'Akşama da para kalsın, öğlen ne yiyeyim?', 'İçecek dahil toplam maliyeti göster.', 'Bütçem ne durumda?'];
/** Kapanış 1 (M09): kartta görünen kısa başlık; gönderilen soru tam metindir (uzun metin kartın dışına taşıyordu) */
const PROMPT_LABEL: Record<string, string> = {
  '250 TL bütçem var, ne yiyebilirim?': '250 TL’ye ne yenir?',
  'Akşama da para kalsın, öğlen ne yiyeyim?': 'Akşama da para kalsın',
  'İçecek dahil toplam maliyeti göster.': 'İçecek dahil öner',
  '150 TL bütçem var, tavuklu bir şey yemek istiyorum.': '150 TL’ye tavuklu',
  'Çok açım ama akşam için param kalsın.': 'Çok açım, akşama kalsın',
  'Bugün ekonomik bir yemek öner.': 'Ekonomik bir yemek',
  'Vejetaryen ve uygun fiyatlı bir şey istiyorum.': 'Vejetaryen ve uygun',
};
const PROMPT_ICON: Record<string, IconName> = {
  'Bugün ne yesem?': 'meal',
  '250 TL bütçem var, ne yiyebilirim?': 'wallet',
  'Akşama da para kalsın, öğlen ne yiyeyim?': 'moon',
  'İçecek dahil toplam maliyeti göster.': 'receipt',
  'Bütçem ne durumda?': 'wallet',
};

function SuggestionCard({ s }: { s: Suggestion }) {
  const { openExpense, openAddToPlan } = useUI();
  const d = dishById(s.dishId);
  // Cihazdaki kural motorunun önerisi (sunum modu / sunucuya ulaşılamadığında): sunucu kartıyla aynı "Planıma ekle" akışı
  const addToPlan = () =>
    openAddToPlan({
      dishId: s.dishId,
      venueId: s.restaurantId,
      dishName: s.dishName,
      venueName: s.restaurantName,
      price: s.price,
      priceDate: d?.source?.checkedAt?.slice(0, 10) ?? d?.source?.priceDate ?? null,
      fee: d?.possibleFee ? { label: d.possibleFee.label, amount: d.possibleFee.amount } : null,
      source: 'assistant',
      mealId: s.mealId ?? null,
      estimated: !!d?.estimated,
      ...(d?.priceKind ? { priceKind: d.priceKind } : {}),
    });
  return (
    <div className={'sugg' + (s.fits ? '' : ' sugg--over')}>
      <FoodImage images={[d?.image]} alt={s.dishName} className="sugg__img" />
      <div className="sugg__body">
        <div className="sugg__top">
          <b>{s.dishName}</b>
          <b className="tnum">
            <PriceMark est={d?.estimated} kind={d?.priceKind} />
            {formatTL(s.price)}
          </b>
        </div>
        <small className="muted">{s.restaurantName}</small>
        <p className="sugg__why">
          <Icon name={s.fits ? 'check' : 'info'} size={14} />
          {s.reason}
        </p>
        <div className="sugg__actions">
          <button className="btn btn-secondary btn-xs" onClick={() => navigate(`/restaurant/${s.restaurantId}?dish=${encodeURIComponent(s.dishId)}`)}>
            İncele
          </button>
          {s.fits ? (
            <>
              <button className="btn btn-primary btn-xs" onClick={addToPlan}>
                Planıma ekle
              </button>
              <button className="btn btn-ghost btn-xs" onClick={() => openExpense({ mode: 'add', dishId: s.dishId, restaurantId: s.restaurantId, mealId: s.mealId })}>
                Harcama olarak kaydet
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Yapay zekâ / sunucu öneri kartı — fiyat ve hesaplar sunucunun doğruladığı katalogdan; düğmeler gerçek işlem yapar */
function RemoteCardView({ c, onAlternative, disabled }: { c: RemoteCard; onAlternative: (c: RemoteCard) => void; disabled: boolean }) {
  const { openExpense, openAddToPlan } = useUI();
  const { summary } = useApp();
  const d = dishById(c.dishId);
  const image = d?.image ?? resolveDishImage({ id: c.dishId, name: c.dishName, tags: [], category: c.category });
  const meal = summary.meals.find((m) => m.id === c.mealId);
  const title = c.addOn ? `${c.dishName} + ${c.addOn.name}` : c.dishName;

  // Seçilen yemek gerçek bilgileriyle (restoran, kayıt anındaki fiyat, fiyat tarihi, öğün) plana eklenir; harcama oluşmaz
  const addToPlan = () => {
    if (!meal) return;
    openAddToPlan({
      dishId: c.dishId,
      venueId: c.venueId,
      dishName: c.dishName,
      venueName: c.venueName,
      price: c.price,
      priceDate: d?.source?.checkedAt?.slice(0, 10) ?? d?.source?.priceDate ?? null,
      addOn: c.addOn ? { dishId: c.addOn.dishId, name: c.addOn.name, price: c.addOn.price } : null,
      fee: c.fee ? { label: c.fee.label, amount: c.fee.amount } : null,
      source: 'assistant',
      mealId: meal.id,
      estimated: !!(d?.estimated || (c.addOn?.dishId && dishById(c.addOn.dishId)?.estimated)),
      ...(d?.priceKind ? { priceKind: d.priceKind } : {}),
    });
  };

  return (
    <div className={'sugg sugg--ai' + (c.fit === 'fits' ? '' : ' sugg--over')}>
      <FoodImage images={[image]} alt={c.dishName} className="sugg__img" />
      <div className="sugg__body">
        <div className="sugg__top">
          <b>{title}</b>
          <b className="tnum">
            <PriceMark est={!!(d?.estimated || (c.addOn?.dishId && dishById(c.addOn.dishId)?.estimated))} kind={d?.priceKind} />
            {formatTL(c.total)}
          </b>
        </div>
        <small className="muted">
          {c.venueName}
          {c.area ? ` · ${c.area}` : ''}
          {c.addOn ? ` · ${formatTL(c.price)} + ${formatTL(c.addOn.price)}` : ''}
        </small>
        {c.reason ? (
          <p className="sugg__why">
            <Icon name="check" size={14} />
            {c.reason}
          </p>
        ) : null}
        <p className="sugg__why">
          <Icon name="info" size={14} />
          Seçersen günün kalanı {formatTL(c.dayRemainingAfter)}
          {c.mealLeftAfter != null && meal
            ? c.mealLeftAfter >= 0
              ? ` · ${meal.name} için ${formatTL(c.mealLeftAfter)} kalır`
              : ` · ${meal.name} için ayırdığın tutarı ${formatTL(-c.mealLeftAfter)} aşar`
            : ''}
        </p>
        {c.fee ? (
          <p className="sugg__why">
            <Icon name="info" size={14} />
            Olası {c.fee.label.toLocaleLowerCase('tr')} {formatTL(c.fee.amount)}: kişi, masa ya da sipariş başına mı alındığı belirsiz. Bir kez alınırsa yaklaşık{' '}
            {formatTL(c.worst)} olur ve günün kalanı yaklaşık {formatTL(c.dayRemainingAfterWorst)} kalır; gerçek tutar farklı olabilir
            {c.fit === 'maybe' ? ' — üst sınırını aşabilir' : ''}.
          </p>
        ) : null}
        {!c.openingHours ? (
          <p className="sugg__why muted">
            <Icon name="info" size={14} />
            Açılış saati bilinmiyor; gitmeden kontrol et.
          </p>
        ) : null}
      </div>
      <div className="sugg__actions sugg__actions--wrap">
          <button className="btn btn-secondary btn-xs" onClick={() => navigate(`/venue/${encodeURIComponent(c.venueId)}`)}>
            Restoranı incele
          </button>
          <button className="btn btn-secondary btn-xs" onClick={() => navigate(`/restaurant/${encodeURIComponent(c.venueId)}?dish=${encodeURIComponent(c.dishId)}`)}>
            Menüye git
          </button>
          {meal && !meal.closed ? (
            <button className="btn btn-secondary btn-xs" onClick={addToPlan}>
              Planıma ekle
            </button>
          ) : null}
          <button className="btn btn-secondary btn-xs" disabled={disabled} onClick={() => onAlternative(c)}>
            Alternatif öner
          </button>
          {c.fit !== 'over' ? (
            <button
              className="btn btn-primary btn-xs"
              onClick={() =>
                // Yalnız harcama formunu açar; kullanıcı "Kaydet" demeden kayıt OLUŞMAZ
                openExpense({ mode: 'add', dishId: c.dishId, restaurantId: c.venueId, mealId: c.mealId ?? undefined, amount: c.total, label: `${title} · ${c.venueName}` })
              }
            >
              Harcama olarak kaydet
            </button>
          ) : null}
      </div>
    </div>
  );
}

function Who({ mode }: { mode?: 'ai' | 'rules' | null }) {
  return (
    <div className="bubble__who">
      <span className="bubble__avatar" aria-hidden>
        {/* M34: asistanın kimliği maskotun yüzüyle gösterilir (hazır "parıltı" ikonu kaldırıldı) */}
        <MascotIcon size={20} />
      </span>
      {IS_DEMO ? 'Demo Asistan' : 'Yemek Asistanı'}
      {/* M38: yanıt gerçek yapay zekâdan geldiyse küçük bir etiketle belirtilir (kural tabanlı yanıtlarda etiket yok) */}
      {mode === 'ai' ? (
        <span className="bubble__ai" data-testid="ai-etiket" title="Bu yanıt yapay zekâ ile hazırlandı">
          AI
        </span>
      ) : null}
    </div>
  );
}

export function Assistant({ query }: { query: URLSearchParams }) {
  const app = useApp();
  const { state, stats, plan, dayExpenses } = app;
  // Kapanış 1 (M08): asistan bugün planlanan (henüz yenmemiş) yemekleri de bilir
  const plannedToday = (state.mealItems ?? [])
    .filter((i) => i.date === plan.date && i.status === 'planned')
    .slice(0, 10)
    .map((i) => ({ name: i.dishName, venue: i.venueName, price: i.price + (i.addOn?.price ?? 0), meal: plan.meals.find((m) => m.id === i.mealId)?.name ?? '', estimated: !!i.estimated }));
  const [msgs, setMsgs] = useState<Msg[]>(history);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  // M38: gerçek yapay zekâ (Claude) sunucuda açık mı? Açıksa kullanıcının açık rızası aranır.
  const ai = useAiConsent();
  const aiAvailable = REAL && !!status?.configured && status.provider === 'claude';
  const busy = useRef(false);
  // M33: yeni sohbet / yeni istek başlayınca bekleyen (görseli hazırlanan) eski yanıt gösterilmez
  const sendGen = useRef(0);
  const ctl = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const handled = useRef<string | null>(null);

  useEffect(() => {
    history = msgs;
    // Yalnız sohbet alanı kayar; sayfa ve alt menü yerinde kalır
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [msgs, thinking]);

  useEffect(() => {
    if (!REAL) return;
    const c = new AbortController();
    fetchStatus(c.signal).then((s) => !c.signal.aborted && setStatus(s));
    return () => c.abort();
  }, []);
  useEffect(() => () => ctl.current?.abort(), []);

  const shownIds = () => msgs.flatMap((m) => m.remote?.cards.map((c) => c.dishId) ?? []);
  const turns = (): Turn[] =>
    msgs
      .filter((m) => !m.error)
      .map((m) => ({ role: m.from === 'user' ? ('user' as const) : ('assistant' as const), text: (m.from === 'user' ? m.text : (m.remote?.reply ?? m.reply?.text)) ?? '' }))
      .filter((t) => t.text);

  const send = (text: string, extraExclude: string[] = []) => {
    const t = text.trim();
    // Aynı mesajın yanlışlıkla birden çok kez gönderilmesini engeller (yanıt gelene kadar kilit)
    if (!t || busy.current) return;
    busy.current = true;
    setMsgs((m) => [...m, { id: seq++, from: 'user', text: t }]);
    setInput('');
    setThinking(true);
    const show = (msg: Omit<Msg, 'id' | 'from'>) => {
      setMsgs((m) => [...m, { id: seq++, from: 'bot', ...msg }]);
      setThinking(false);
      busy.current = false;
    };
    // M33: öneri kartları görselleriyle BİRLİKTE görünsün — yanıt geldikten sonra kart görselleri hazırlanır (en çok 2,5 sn);
    // bu sırada mevcut sohbet açık kalır, yalnız "hazırlanıyor" göstergesi sürer. Görsel gelmezse kart yer tutucuyla açılır.
    const done = (msg: Omit<Msg, 'id' | 'from'>) => {
      const ids = [...(msg.remote?.cards ?? []).map((c) => c.dishId), ...(msg.remote?.over ?? []).map((c) => c.dishId), ...(msg.reply?.suggestions ?? []).map((x) => x.dishId), ...(msg.reply?.alternatives ?? []).map((x) => x.dishId)];
      const urls = ids.slice(0, 8).map((id) => imageSrc(dishById(id)?.image));
      if (!urls.some(Boolean)) return show(msg);
      const gen = sendGen.current;
      preloadImages(urls, { budgetMs: 2500 }).then(() => gen === sendGen.current && show(msg));
    };
    sendGen.current += 1;
    const ctx = { restaurants: RESTAURANTS, stats, prefs: state.prefs, plan, dayExpenses, now: new Date() };

    if (!REAL) {
      // Demo / sunucu tanımsız: yanıt cihazda, kurallarla üretilir
      // M31: yapay bekleme yok — yanıt hesaplanır hesaplanmaz gösterilir (bir sonraki çizim karesinde)
      window.setTimeout(() => done({ reply: respond(t, ctx) }), 0);
      return;
    }
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    const prior = turns();
    ask(t, { ...ctx, aiConsent: aiAvailable && ai.consent === 'granted', planned: plannedToday, plans: state.plans, expenses: state.expenses, defaultBudget: state.defaultBudget, area: (() => { const l = loadLocation(); return l ? locationLabel(l) : null; })() }, prior, [...shownIds(), ...extraExclude], c.signal)
      .then((r) => {
        if (c.signal.aborted) return;
        if (r.kind === 'remote') done({ remote: r.reply, notice: r.reply.notice ?? undefined });
        else if (r.kind === 'fallback') done({ reply: r.reply, notice: r.notice });
        else if (r.kind === 'local') done({ reply: r.reply });
        else done({ error: true, notice: r.text });
      })
      .catch(() => {
        if (!c.signal.aborted) done({ error: true, notice: 'Yanıt alınamadı. Lütfen yeniden dene.' });
        else {
          setThinking(false);
          busy.current = false;
        }
      });
  };

  const newChat = () => {
    ctl.current?.abort();
    sendGen.current += 1;
    busy.current = false;
    setThinking(false);
    setMsgs([]);
  };

  useEffect(() => {
    const q = query.get('q');
    if (q && handled.current !== q) {
      handled.current = q;
      send(q);
      navigate('/assistant', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  const aiOn = REAL && !!status?.ai && (!status.consentRequired || ai.consent === 'granted');
  // M31: hazır sorular kullanıcının kalan bütçesine ve sevdiği kategorilere göre zenginleşir (ilk ikisi sabit kalır)
  const prompts = useMemo(() => {
    const base = REAL ? REAL_PROMPTS : EXAMPLE_PROMPTS;
    const extra: string[] = [];
    const likes = state.prefs.cuisines.filter((c) => c !== 'economic').slice(0, 2);
    for (const c of likes) extra.push(`${cuisineLabel(c)} kategorisinden bütçeme uygun ne önerirsin?`);
    return [...base.slice(0, 2), ...extra.filter((e) => !base.includes(e)), ...base.slice(2)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.prefs.cuisines.join(',')]);

  // M31: maskot durumu GERÇEK uygulama durumundan türetilir (istek sürüyor mu, son yanıt ne, kullanıcı yazıyor mu)
  const [greet, setGreet] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setGreet(false), 2600);
    return () => window.clearTimeout(t);
  }, []);
  const [flash, setFlash] = useState(false);
  const itemCount = (state.mealItems ?? []).length;
  const seenItems = useRef(itemCount);
  useEffect(() => {
    if (itemCount > seenItems.current) {
      setFlash(true);
      const t = window.setTimeout(() => setFlash(false), 2200);
      seenItems.current = itemCount;
      return () => window.clearTimeout(t);
    }
    seenItems.current = itemCount;
  }, [itemCount]);
  const mascotState: MascotState = (() => {
    if (flash) return 'confirm';
    if (thinking) return 'think';
    if (input.trim()) return 'curious';
    const last = msgs[msgs.length - 1];
    if (last?.from === 'bot') {
      if (last.error) return 'error';
      const found = (last.remote?.cards.length ?? 0) + (last.reply?.suggestions?.length ?? 0) > 0;
      const text = `${last.remote?.reply ?? ''} ${(last.remote?.notes ?? []).join(' ')} ${last.reply?.text ?? ''} ${last.reply?.detail ?? ''}`;
      if (!found && /alerjen/i.test(text)) return 'careful';
      if (found) return 'happy';
      if (last.remote || last.reply?.limited) return 'thoughtful';
    }
    return msgs.length === 0 && greet ? 'wave' : 'idle';
  })();

  return (
    <div className="screen assistant screen-in">
      <TopBar
        title={IS_DEMO ? 'Demo Asistan' : 'Yemek Asistanı'}
        subtitle={IS_DEMO ? 'Kurallara dayalı öneri motoru' : 'Bütçene uygun yemek önerileri'}
        right={
          msgs.length ? (
            <button className="link-btn as-new" onClick={newChat} aria-label="Yeni sohbet başlat">
              <Icon name="plus" size={16} />
              Yeni sohbet
            </button>
          ) : undefined
        }
      />
      <div className="assistant__scroll" ref={scrollRef}>
      {/* M31: karşılama kartı maskotla; sohbet başlayınca küçülür (yer açar), maskot durumları göstermeye devam eder */}
      <section className={'as-intro as-intro--mascot' + (msgs.length ? ' as-intro--mini' : '')}>
        <Mascot state={mascotState} size={msgs.length ? 56 : 108} className="as-intro__mascot" />
        <div className="as-intro__say">
          <h2>Ne yesem, bütçem yeter mi?</h2>
          {/* Açıklama paragrafı kullanıcı isteğiyle kaldırıldı (15.12.2026): kartta yalnız maskot ve soru balonu var */}
        </div>
      </section>
      <p className="as-foot">
        <Icon name="info" size={13} />
        {aiOn
          ? 'Yanıtlar yapay zekâ ile hazırlanır; mesajın Anthropic’in Claude hizmetine gönderilir, kişisel bilgi yazma. Fiyatlar menülerden alınır; alerjenleri her zaman menüden kontrol et.'
          : 'Öneriler hazır kurallarla hesaplanır. Alerjen bilgisini her zaman menüden kontrol et.'}{' '}
        Fotoğraflar temsilidir.
      </p>

      {/* M38: gerçek yapay zekâ sunucuda açıksa ve kullanıcı henüz karar vermediyse izin sorulur (varsayılan: izin yok) */}
      {aiAvailable && ai.consent === 'none' ? (
        <section className="ai-consent" data-testid="ai-riza" aria-labelledby="ai-riza-baslik">
          {/* M39: kısa ve sade izin kartı. Yalnız görünüm ve metin değişti; izin mekanizması (ai.grant / ai.revoke) aynıdır.
              Seçenekler önceden işaretli değildir; iki düğme eşit ağırlıktadır, kullanıcı izin vermeye zorlanmaz. */}
          <div className="ai-consent__head">
            <MascotIcon size={30} />
            <b id="ai-riza-baslik">Yapay zekâ kullanım izni</b>
          </div>
          <p>Mesajın ve bütçe özetin, yanıt oluşturmak için Claude hizmetine (yurt dışına) gönderilir. İzin vermeden de temel asistanı kullanabilirsin.</p>
          <div className="ai-consent__row">
            <button type="button" className="btn btn-primary btn-sm" onClick={ai.grant}>
              İzin ver
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={ai.revoke}>
              Şimdi değil
            </button>
          </div>
          <button type="button" className="link-btn ai-consent__more" onClick={() => navigate('/legal/acik_riza_yapay_zeka')}>
            Gizlilik detayları
            <Icon name="chevron-right" size={14} />
          </button>
        </section>
      ) : null}

      <div className="chat" aria-live="polite">
        <div className="bubble bubble--bot">
          <Who />
          <p>
            Merhaba! Bütçeni ve canının ne çektiğini yaz; planındaki tutarlara göre {IS_DEMO ? 'örnek verilerden' : 'menülerden'} seçenek çıkarayım. Bütçeni aşan bir şeyi uygunmuş gibi göstermem.
          </p>
        </div>

        {msgs.map((m) =>
          m.from === 'user' ? (
            <div key={m.id} className="bubble bubble--user">
              <p>{m.text}</p>
            </div>
          ) : m.remote ? (
            <div key={m.id} className="bubble bubble--bot">
              <Who mode={m.remote.mode} />
              {m.notice ? <p className="muted small">{m.notice}</p> : null}
              <p>{m.remote.reply}</p>
              {m.remote.cards.length ? (
                <div className="sugg-list">
                  {m.remote.cards.map((c) => (
                    <RemoteCardView key={c.dishId + (c.addOn?.dishId ?? '')} c={c} disabled={thinking} onAlternative={(x) => send(`${x.dishName} yerine bütçeme uygun farklı alternatifler öner.`, [x.dishId])} />
                  ))}
                </div>
              ) : null}
              {m.remote.over.length ? (
                <>
                  <span className="eyebrow">Bilgi için: bütçeni aşan en yakın seçenekler</span>
                  <div className="sugg-list">
                    {m.remote.over.map((c) => (
                      <RemoteCardView key={c.dishId} c={c} disabled={thinking} onAlternative={(x) => send(`${x.dishName} yerine bütçeme uygun farklı alternatifler öner.`, [x.dishId])} />
                    ))}
                  </div>
                </>
              ) : null}
              {/* M21: bu yanıttaki kartlardan biri tahmini fiyatlıysa tek kısa açıklama */}
              <PriceNote est={[...m.remote.cards, ...m.remote.over].some((c) => dishById(c.dishId)?.estimated || (c.addOn?.dishId && dishById(c.addOn.dishId)?.estimated))} del={[...m.remote.cards, ...m.remote.over].some((c) => dishById(c.dishId)?.priceKind === 'delivery')} />
              {m.remote.notes.length ? (
                <details className="why">
                  <summary>
                    <Icon name="info" size={14} /> Neden bu öneriler?
                  </summary>
                  {m.remote.notes.map((t) => (
                    <p key={t}>{t}</p>
                  ))}
                </details>
              ) : null}
              {m.remote.followups.length ? (
                <div className="chip-wrap">
                  {m.remote.followups.map((f) => (
                    <button key={f} className="chip" disabled={thinking} onClick={() => send(f)}>
                      {f}
                      <Icon name="chevron-right" size={14} />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div key={m.id} className={'bubble bubble--bot' + (m.reply?.limited || m.error ? ' bubble--limited' : '')}>
              <Who mode={REAL && m.reply ? 'rules' : null} />
              {m.notice ? <p className={m.error ? '' : 'muted small'}>{m.notice}</p> : null}
              {m.reply ? <p>{m.reply.text}</p> : null}
              {m.reply?.suggestions?.length ? (
                <div className="sugg-list">
                  {m.reply.suggestions.map((s) => (
                    <SuggestionCard key={s.dishId} s={s} />
                  ))}
                </div>
              ) : null}
              {m.reply?.alternatives?.length ? (
                <>
                  <span className="eyebrow">{m.reply.alternativesTitle}</span>
                  <div className="sugg-list">
                    {m.reply.alternatives.map((s) => (
                      <SuggestionCard key={s.dishId} s={s} />
                    ))}
                  </div>
                </>
              ) : null}
              <PriceNote est={[...(m.reply?.suggestions ?? []), ...(m.reply?.alternatives ?? [])].some((x) => dishById(x.dishId)?.estimated)} del={[...(m.reply?.suggestions ?? []), ...(m.reply?.alternatives ?? [])].some((x) => dishById(x.dishId)?.priceKind === 'delivery')} />
              {m.reply?.detail ? (
                <details className="why">
                  <summary>
                    <Icon name="info" size={14} /> Neden bu öneriler?
                  </summary>
                  <p>{m.reply.detail}</p>
                </details>
              ) : null}
              {m.reply?.actions?.length ? (
                <div className="chip-wrap">
                  {m.reply.actions.map((a) => (
                    <button key={a.to} className="chip" onClick={() => navigate(a.to)}>
                      {a.label}
                      <Icon name="chevron-right" size={14} />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ),
        )}
        {thinking ? (
          <div className="bubble bubble--bot bubble--typing" aria-label="Yanıt hazırlanıyor">
            <span />
            <span />
            <span />
          </div>
        ) : null}
        <div ref={endRef} />
      </div>
      </div>

      <div className="composer">
        <HScroll className="prompt-row" label="Örnek sorular">
          {prompts.map((p) => (
            <button key={p} className="prompt-chip prompt-chip--light" onClick={() => send(p)} disabled={thinking} aria-label={p} title={p}>
              <Icon name={PROMPT_ICON[p] ?? 'message'} size={15} />
              <span>{PROMPT_LABEL[p] ?? (p.includes(' kategorisinden ') ? `${p.split(' kategorisinden ')[0]} öner` : p)}</span>
            </button>
          ))}
        </HScroll>
        <form className="composer__bar" onSubmit={submit}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={(e) => {
              // Mobil klavye açılınca yazma alanı görünür kalsın
              const t = e.currentTarget;
              window.setTimeout(() => t.scrollIntoView({ block: 'nearest' }), 250);
            }}
            enterKeyHint="send"
            placeholder="ör. 120 TL’ye vejetaryen bir şey" aria-label="Mesaj" maxLength={500} />
          <button className="send-btn" type="submit" disabled={!input.trim() || thinking} aria-label="Gönder">
            <Icon name="send" size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
