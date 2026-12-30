/**
 * Konum adımı (başlangıç: "Adım 1 / 3") ve konum düzenleme (Ana sayfa konum çipi).
 * Prototipteki DOM ve sınıflarla birebir aynıdır (theme.css: .nl-*). .app içine portal ile çizilir;
 * böylece animasyonlu ekranların transform'u sabit konumlamayı bozmaz.
 */
import { ObBrand, ObMapPin } from '../../components/ObDecor';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BackFloat } from '../../components/common';
import { api, apiConfigured } from '../../data/providers/api';
import { IS_DEMO } from '../../config/mode';
import { mahalleFromPlace, mahalleId, type AreaInfo, type LatLon } from '../../lib/geo';
import { MAHALLE_SINIR_KAYNAK } from '../../lib/mahalleLocate';
import { useBackClose } from '../../state/router';
import { osGeocoderOn, PositionError, positionErrorText } from './position';
import { areaToLocation, currentFix, getPendingLocation, hadLegacyLocation, isMahalleId, loadLocation, MAHALLELER, officialAreas, saveLocation, setLocationStepDone, setPendingLocation, type SavedLocation } from './locationStore';
import { IcCheck, IcChev, IcPin, IcSearch, IcShield } from './icons';

export function LocationLayer({ mode, onDone, onBack }: { mode: 'setup' | 'edit'; onDone: (loc: SavedLocation) => void; onBack: () => void }) {
  const [sel, setSelState] = useState<SavedLocation | null>(() => {
    const p = getPendingLocation();
    return p && isMahalleId(p.id) ? p : loadLocation();
  });
  const setSel = (l: SavedLocation) => {
    setPendingLocation(l);
    setSelState(l);
  };
  const [q, setQ] = useState('');
  const [perm, setPerm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const allowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (perm) allowRef.current?.focus();
  }, [perm]);

  const leave = (then: () => void) => {
    setLeaving(true);
    window.setTimeout(then, 180);
  };
  // M14: sistem geri hareketi — düzenleme katmanını (Ana sayfa/Profil) ve izin penceresini kapatır.
  // Başlangıç adımında katman bir sayfadır; geri hareketi normal sayfa geçmişiyle çalışır.
  useBackClose(mode === 'edit', onBack);
  useBackClose(perm, () => setPerm(false));

  const query = q.trim().toLocaleLowerCase('tr');
  // M15: liste YALNIZ resmî mahallelerdir (55), alfabetik. Sunucu işletme sayısını/merkezini ekler; ulaşılamazsa adlar yine gelir.
  const [areas, setAreas] = useState<AreaInfo[]>(officialAreas);
  /** Konumdan mahalle bulma sunucuda açık mı ('nominatim') — izin metni ve akış buna göre */
  const [locate, setLocate] = useState<'off' | 'nominatim'>('off');
  useEffect(() => {
    if (IS_DEMO || !apiConfigured()) return;
    let live = true;
    api
      .areas()
      .then((r) => {
        if (!live) return;
        const mah = r.areas.filter((a) => a.kind === 'mahalle' && isMahalleId(a.id));
        if (mah.length) setAreas(mah);
        setLocate(r.locate === 'nominatim' ? 'nominatim' : 'off');
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  const mahList = areas.filter((a) => !query || a.label.toLocaleLowerCase('tr').includes(query));

  /* Gerçek konum: yaklaşık koordinat bellekte tutulur; mahalle ONAYLANMADAN hiçbir şey seçilmez/kaydedilmez. */
  const [fix, setFix] = useState<LatLon | null>(null);
  const [suggest, setSuggest] = useState<{ area: AreaInfo; attribution?: string; rough?: boolean } | null>(null);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const pick = (a: AreaInfo) => {
    setSuggest(null);
    // Konum paylaşıldı ama mahalle otomatik bulunamadıysa: elle seçilen mahalleye gerçek (yaklaşık) konum eşlik eder → gerçek mesafe
    setSel(fix ? { ...areaToLocation(a), gps: true, lat: fix.lat, lon: fix.lon } : areaToLocation(a));
  };
  const useGps = async () => {
    setPerm(false);
    setSuggest(null);
    if (IS_DEMO || !apiConfigured()) return setGpsMsg('Bu modda gerçek konum alınmaz · listeden mahalleni seç');
    setGpsBusy(true);
    setGpsMsg(null);
    try {
      const { place, mahalle, accuracyM, ...c } = await currentFix();
      setFix(c);
      // 1) Telefonun kendi konum servisi (Expo kabuğunda açıksa) — adres parçaları CİHAZDA resmî listeyle eşleştirilir
      const own = mahalleFromPlace(place, MAHALLELER);
      const ownArea = own ? areas.find((a) => a.id === mahalleId(own.name)) : undefined;
      // 2) Cihazdaki mahalle sınırları (konum bunun için hiçbir yere gönderilmez)
      const localArea = !ownArea && mahalle ? areas.find((a) => a.id === mahalle.id) : undefined;
      // 3) Sunucuda açıksa tersine coğrafi kodlama (varsayılan kapalı)
      const r = !ownArea && !localArea && locate === 'nominatim' ? await api.locateArea(c).catch(() => null) : null;
      const area = ownArea ?? localArea ?? (r?.status === 'found' && r.mahalle ? areas.find((a) => a.id === r.mahalle!.id) : undefined);
      // Konum kaba ise (ör. masaüstünde Wi-Fi konumu) ya da sınırın hemen yanındaysa bunu söyle: kullanıcı yine kendi onaylar
      const rough = !ownArea && !!localArea && ((accuracyM != null && accuracyM > 150) || mahalle?.how === 'near' || (mahalle?.edgeM ?? 999) < 60);
      if (area) setSuggest({ area, attribution: ownArea ? 'telefonunun konum servisi' : localArea ? MAHALLE_SINIR_KAYNAK : r?.attribution, rough });
      else setGpsMsg(r?.status === 'outside' ? positionErrorText('outside') : 'Konum alındı · mahallen otomatik belirlenemedi, listeden seç');
    } catch (e) {
      const code = e instanceof PositionError ? e.code : (e as Error)?.message;
      setFix(null);
      setGpsMsg(positionErrorText(code === 'outside' || code === 'low_accuracy' || code === 'denied' || code === 'timeout' || code === 'unsupported' ? code : 'unavailable'));
    } finally {
      setGpsBusy(false);
    }
  };
  const legacy = hadLegacyLocation() && !sel;

  const host = document.querySelector('.app') ?? document.body;
  return createPortal(
    <div className={'nl-layer' + (leaving ? ' is-leaving' : '')} role="dialog" aria-modal="true" aria-labelledby="nl-title">
      <div className="nl-scroll">
        <div className="setup nl ob ob--loc">
          <ObBrand />
          {/* M17: 55 mahallelik listenin sonunda da Geri tuşu sol üstte durur */}
          <BackFloat onBack={() => leave(onBack)} attrs={{ 'data-nl': 'back' }} />
          <header className="setup__head">
            <span className="topbar__back-slot" aria-hidden />
            {mode === 'edit' ? (
              <span className="setup__title">Konum</span>
            ) : (
              <div className="steps" aria-label="Adım 1 / 3">
                <span className="is-on" />
                <span />
                <span />
              </div>
            )}
            <span className="topbar__spacer" />
          </header>
          <span className="eyebrow">Konum</span>
          <h1 className="h1" id="nl-title" tabIndex={-1} ref={titleRef}>
            Bugün <em className="ob-hl">nerede</em> yiyeceksin?
          </h1>
          <p className="muted">Mahalleni seç. Hangi mahalleyi seçersen seç, tüm restoran kataloğu görünür.</p>
          {legacy ? (
            <p className="notice notice--info nl-legacy" role="status" data-testid="konum-eski-kayit">
              Konum seçenekleri güncellendi: artık yalnız Bandırma mahalleleri var. Lütfen mahalleni yeniden seç.
            </p>
          ) : null}
          <button type="button" className={'nl-gps' + (sel?.gps ? ' is-on' : '')} data-nl="gps" disabled={gpsBusy} onClick={() => setPerm(true)}>
            <span className="nl-gps__icon">
              <IcPin />
            </span>
            <span>
              <b>Mevcut konumumu kullan</b>
              <small data-testid="gps-durum">{gpsBusy ? 'Konum alınıyor…' : gpsMsg ? gpsMsg : sel?.gps ? `Konum alındı · ${sel.label} · yaklaşık, yalnız bu cihazda` : 'Telefonunun konumu · isteğe bağlı'}</small>
            </span>
            <IcChev />
          </button>
          {suggest ? (
            <div className="nl-suggest" role="group" aria-label="Tespit edilen mahalle" data-testid="mahalle-onay">
              <p>
                {suggest.rough ? (
                  <>
                    Konumuna göre <b>{suggest.area.label}</b> içinde ya da hemen yakınında görünüyorsun. Doğru mu?
                  </>
                ) : (
                  <>
                    Konumuna göre <b>{suggest.area.label}</b> içindesin. Doğru mu?
                  </>
                )}
              </p>
              <div className="nl-suggest__btns">
                <button
                  type="button"
                  className="btn btn-primary"
                  data-nl="suggest-yes"
                  onClick={() => {
                    if (fix) setSel({ ...areaToLocation(suggest.area), gps: true, lat: fix.lat, lon: fix.lon });
                    setSuggest(null);
                    setGpsMsg(null);
                  }}
                >
                  Evet, bu mahalle
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  data-nl="suggest-no"
                  onClick={() => {
                    // Tespit yanlışsa konum da güvenilmez sayılır: saklanmaz, mahalle elle seçilir
                    setSuggest(null);
                    setFix(null);
                    setGpsMsg('Listeden mahalleni seç');
                  }}
                >
                  Hayır, listeden seçeceğim
                </button>
              </div>
              {suggest.attribution ? <small className="muted">Mahalle bilgisi: {suggest.attribution}</small> : null}
            </div>
          ) : null}
          <div className="nl-or">ya da mahalle seç</div>
          <label className="nl-search">
            <IcSearch />
            <input type="search" placeholder="Mahalle ara" aria-label="Mahalle ara" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {mahList.length ? (
            <div className="nl-list nl-list--mah" role="radiogroup" aria-label="Mahalleler" data-testid="mahalle-listesi">
              {mahList.map((a) => {
                const on = sel?.id === a.id;
                return (
                  <button key={a.id} type="button" role="radio" aria-checked={on} className={'nl-opt' + (on ? ' is-on' : '')} data-id={a.id} onClick={() => pick(a)}>
                    <span className="nl-opt__icon">
                      <IcPin />
                    </span>
                    <span>
                      <b>{a.label}</b>
                      <small>{a.count > 0 ? `${a.count} işletme · tüm katalog gösterilir` : 'Tüm katalog gösterilir'}</small>
                    </span>
                    <i>{on ? <IcCheck /> : null}</i>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="nl-empty">Aramanla eşleşen mahalle yok. Yazımı kontrol et ya da listeden seç.</p>
          )}
          <p className="nl-note">
            <IcShield />
            <span>Konum izni isteğe bağlıdır. Seçtiğin mahalle ve (izin verirsen) yaklaşık konumun yalnız bu cihazda saklanır.</span>
          </p>
          <ObMapPin className="ob-loc-art" />
          <div className="setup__foot">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              data-nl="next"
              disabled={!sel}
              onClick={() => {
                if (!sel) return;
                saveLocation(sel);
                if (mode !== 'edit') setLocationStepDone(true);
                leave(() => onDone(sel));
              }}
            >
              {mode === 'edit' ? 'Konumu kaydet' : 'Konumu onayla'}
            </button>
          </div>
        </div>
      </div>
      {perm ? (
        <div className="nl-perm">
          <div className="sheet-backdrop" data-nl="deny" onClick={() => setPerm(false)} />
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="nl-perm-t">
            <div className="sheet__grab" />
            <div className="sheet__body">
              <span className="nl-perm__icon">
                <IcPin />
              </span>
              <h2 className="h1" id="nl-perm-t" style={{ fontSize: 24 }}>
                Konumunu kullanalım mı?
              </h2>
              <ul>
                <li>
                  <IcCheck sw={2.4} />
                  <span>
                    <b>Ne için:</b> mahalleni bulmak ve işletmeleri gerçek mesafeye göre sıralamak. Yürüme süresi hesaplanmaz.
                  </span>
                </li>
                <li>
                  <IcCheck sw={2.4} />
                  <span>
                    <b>Nerede kalır:</b> yaklaşık konumun (≈ 100 m) yalnız bu cihazda saklanır; kesin koordinat saklanmaz, hesabına yazılmaz.
                  </span>
                </li>
                <li>
                  <IcCheck sw={2.4} />
                  <span>
                    <b>Kontrol sende:</b> izin vermeden de mahalleni listeden seçebilirsin; bulunan mahalleyi sen onaylarsın.
                  </span>
                </li>
              </ul>
              <p className="muted small" style={{ marginTop: 12 }} data-testid="konum-aciklama">
                {IS_DEMO || !apiConfigured()
                  ? 'Bu modda gerçek konum alınmaz; mahalleni listeden seçersin.'
                  : osGeocoderOn()
                    ? 'Mahalleni bulmak için yaklaşık konumun telefonunun kendi konum servisine (iPhone’da Apple, Android’de Google) sorulur. Yani konumun NEYSEK dışındaki bu sistem sağlayıcısı tarafından, onun gizlilik koşullarına göre işlenebilir. Adın ya da hesabın gönderilmez; sonuç bu cihazda mahalle listesiyle eşleştirilir. “İzin ver”e basarsan bunu kabul etmiş olursun; istemezsen “Şimdi değil” deyip mahalleni listeden seç.'
                    : locate === 'nominatim'
                    ? 'Mahalleni bulmak için yaklaşık konumun NEYSEK sunucusu üzerinden OpenStreetMap (Nominatim) hizmetine sorulur. Adın, hesabın ya da cihaz bilgin gönderilmez; konum sunucuda kaydedilmez.'
                    : 'Mahallen bu cihazda bulunur: konumun, uygulamadaki mahalle sınırlarıyla karşılaştırılır ve bunun için hiçbir yere gönderilmez. Yaklaşık konumun yalnız mesafe sıralaması için NEYSEK sunucusuna gönderilir; kaydedilmez.'}
              </p>
            </div>
            <div className="sheet__foot btn-col">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                ref={allowRef}
                data-nl="allow"
                onClick={() => void useGps()}
              >
                İzin ver
              </button>
              <button type="button" className="btn btn-secondary btn-lg" data-nl="deny" onClick={() => setPerm(false)}>
                Şimdi değil
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>,
    host,
  );
}
