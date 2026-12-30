/**
 * M50 · Afişlerin görsel alanı. Her nesne BAĞIMSIZ bir katmandır ve kendi hareketini yapar (afişin tamamı sallanmaz).
 *
 * Katman düzeni: dış öğe (`.pb-l`) yalnız konum/ölçü/açı taşır; hareket içteki görsele uygulanır. Böylece hareketin
 * son karesi her zaman "olduğu yerde, tam görünür" durumdur ve sabit kompozisyonla birebir aynıdır.
 * Hareketler afiş `.is-play` sınıfını aldığında bir kez oynar (m50.css); oynamadan önce ilk karede bekler (`.is-pre`).
 *
 * Görseller: kullanıcının sağladığı şeffaf katmanlar (src/assets/banner/m50, WebP). Maskot ve tavuklu kâse projenin
 * kendi varlıklarıdır ve değiştirilmemiştir.
 */
import { heroBannerBowl, M50_ART } from '../../../data/images';
import { Mascot } from '../../../features/assistant/Mascot';
import type { BannerArtId } from './banners';

type ArtKey = keyof typeof M50_ART;
/** Her afişin kullandığı görseller (ön yükleme için dışa açık) */
export const ART_BY_BANNER: Record<BannerArtId, ArtKey[]> = {
  budget: ['burger', 'patates1', 'patates2', 'patates3', 'feslegen'],
  assistant: ['pizza', 'susi'],
  plan: ['takvim', 'sayfa', 'feslegen'],
  wallet: ['cuzdan', 'lira', 'kahve', 'kruvasan'],
  basket: ['sepet', 'kulp', 'kumas', 'paket'],
};
/** Kaynak ölçüler (yerleşim kayması olmasın diye width/height olarak yazılır) */
const SIZE: Record<ArtKey, [number, number]> = {
  burger: [540, 524], feslegen: [260, 79], patates1: [330, 34], patates2: [330, 52], patates3: [330, 26], pizza: [220, 239], susi: [220, 221],
  takvim: [330, 306], sayfa: [310, 244], cuzdan: [420, 285], kahve: [200, 318], kruvasan: [250, 174], lira: [200, 215],
  sepet: [420, 291], kulp: [400, 252], kumas: [440, 353], paket: [400, 256],
};

/** Tek görsel katmanı: `name` konumu (pb-l--name), `anim` hareket sınıfını belirler */
function Layer({ k, name = k, anim, eager }: { k: ArtKey; name?: string; anim?: string; eager?: boolean }) {
  return (
    <span className={`pb-l pb-l--${name}`}>
      <img className={anim ? `pb-a-${anim}` : undefined} src={M50_ART[k]} alt="" width={SIZE[k][0]} height={SIZE[k][1]} decoding="async" draggable={false} {...(eager ? { fetchpriority: 'high', loading: 'eager' as const } : {})} />
    </span>
  );
}

/** Kısa vurgu çizgileri (görünüp kaybolur) */
const Sparks = ({ name }: { name: string }) => (
  <svg className={`pb-sparks pb-sparks--${name}`} viewBox="0 0 60 40" aria-hidden focusable="false">
    <path d="M8 30 2 22M22 12 20 2M40 10l6-8" />
  </svg>
);

function BudgetArt({ amount, amountFinal, eager }: { amount: string | null; amountFinal?: string | null; eager?: boolean }) {
  return (
    <>
      {/* Patatesler ve fesleğen hamburgerin ARKASINDAN çıkar */}
      <Layer k="patates1" name="fry1" anim="fry1" />
      <Layer k="patates2" name="fry2" anim="fry2" />
      <Layer k="patates3" name="fry3" anim="fry3" />
      <Layer k="feslegen" name="basil" anim="leaf" />
      <Layer k="burger" anim="land" eager={eager} />
      {/* Fiyat etiketi değil: kullanıcının GÜNLÜK bütçesi (M57.1) — sol başlıktaki tutarla aynı kaynak, aynı sayma animasyonu */}
      {amount ? (
        <span className="pb-tag" aria-hidden>
          <span className="pb-tag__in pb-a-pop">
            <small>Günlük bütçen</small>
            <b className="tnum">
              <span className="pb__num" data-final={amountFinal ?? undefined}>
                {amount}
              </span>
              <span className="pb__cur">₺</span>
            </b>
          </span>
        </span>
      ) : null}
      <Sparks name="budget" />
    </>
  );
}

function AssistantArt({ active }: { active: boolean }) {
  return (
    <>
      <span className="pb-q" aria-hidden>
        <span className="pb-a-q">?</span>
      </span>
      <Layer k="pizza" anim="float" />
      <Layer k="susi" anim="float2" />
      <span className="pb-mascot" aria-hidden>
        {/* Maskotun kendi çizimi ve animasyonları değişmez: etkin afişte el sallar, sonra bekleme durumuna döner */}
        <span className="pb-a-rise">
          <Mascot state={active ? 'wave' : 'idle'} className="pb-mascot__mc" decorative />
        </span>
      </span>
    </>
  );
}

function PlanArt() {
  return (
    <>
      <span className="pb-l pb-l--cal">
        <span className="pb-cal pb-a-land">
          <img src={M50_ART.takvim} alt="" width={SIZE.takvim[0]} height={SIZE.takvim[1]} decoding="async" draggable={false} />
          {/* Onay işareti çizilerek oturur (gerçek çizim: SVG yolu) */}
          <svg className="pb-cal__check" viewBox="0 0 100 100" aria-hidden focusable="false">
            <path d="M18 54 40 76 84 24" pathLength={1} />
          </svg>
          {/* Yaprak takvimin ön yüzünde durur, üst kenarından çevrilir */}
          <img className="pb-cal__page" src={M50_ART.sayfa} alt="" width={SIZE.sayfa[0]} height={SIZE.sayfa[1]} decoding="async" draggable={false} />
        </span>
      </span>
      <Layer k="feslegen" name="basil2" anim="leaf" />
      <span className="pb-l pb-l--bowl">
        <img className="pb-a-rise" src={heroBannerBowl} alt="" width={752} height={662} decoding="async" draggable={false} />
      </span>
      <Sparks name="plan" />
    </>
  );
}

function WalletArt() {
  return (
    <>
      <Layer k="kahve" anim="rise" />
      {/* Para cüzdan katmanının arkasındadır: cüzdanın üst kenarının altına inen kısmı görünmez (cüzdana girer) */}
      <span className="pb-coinbox" aria-hidden>
        <span className="pb-l pb-l--lira">
          <img className="pb-a-coin" src={M50_ART.lira} alt="" width={SIZE.lira[0]} height={SIZE.lira[1]} decoding="async" draggable={false} />
        </span>
      </span>
      <Layer k="cuzdan" anim="catch" />
      <Layer k="kruvasan" anim="rise2" />
      <Sparks name="wallet" />
    </>
  );
}

function BasketArt({ count }: { count: number }) {
  return (
    <>
      <Layer k="kumas" anim="sway" />
      {/* Paket sepetin ön kenarının arkasına iner (ön kenarın altında kalan kısmı maskelenir) */}
      <span className="pb-packbox" aria-hidden>
        <span className="pb-l pb-l--paket">
          <img className="pb-a-drop" src={M50_ART.paket} alt="" width={SIZE.paket[0]} height={SIZE.paket[1]} decoding="async" draggable={false} />
        </span>
      </span>
      <Layer k="sepet" anim="catch2" />
      {/* Kulp bağlantı noktalarından döner */}
      <Layer k="kulp" anim="handle" />
      {/* Sepetin gerçek durumu: yalnız ürün varken sayı rozeti */}
      {count > 0 ? (
        <span className="pb-count" aria-hidden>
          <b className="tnum pb-a-pop">{count}</b>
        </span>
      ) : null}
      <Sparks name="basket" />
    </>
  );
}

export function BannerArt({ art, active, amount, amountFinal, cartCount, eager }: { art: BannerArtId; active: boolean; amount: string | null; amountFinal?: string | null; cartCount: number; eager?: boolean }) {
  switch (art) {
    case 'budget':
      return <BudgetArt amount={amount} amountFinal={amountFinal} eager={eager} />;
    case 'assistant':
      return <AssistantArt active={active} />;
    case 'plan':
      return <PlanArt />;
    case 'wallet':
      return <WalletArt />;
    case 'basket':
      return <BasketArt count={cartCount} />;
  }
}
