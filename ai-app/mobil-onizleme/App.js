/**
 * NEYSEK — Expo Go erken önizleme kabuğu (Aşama 7.2.6.1).
 *
 * Bu dosya uygulamayı yeniden YAZMAZ: bilgisayarda çalışan NORMAL sürüm geliştirme sunucusunu
 * (Vite) aynı Wi-Fi üzerinden bir WebView içinde açar. Burada Supabase/Gemini adresi ya da anahtarı
 * YOKTUR; yalnız bilgisayarın yerel ağ adresi (gizli değil) bulunur ve o da başlatma betiğinden gelir.
 * Kalıcı React Native sürümü ayrı bir aşamadır (9.1); bu kabuk onun yerine geçmez.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';

const CREAM = '#f7f4ec';
const STAGE = '#10312a';
const GREEN = '#24685a';
const INK = '#17302a';

// Yalnız özel (yerel ağ) IPv4 adresleri kabul edilir: 10.x, 172.16–31.x, 192.168.x
const LAN_RE = /^http:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}):\d{2,5}$/;

function resolveWebUrl() {
  const fromEnv = (process.env.EXPO_PUBLIC_NEYSEK_WEB_URL || '').trim().replace(/\/+$/, '');
  if (LAN_RE.test(fromEnv)) return fromEnv;
  // Yedek: Expo'nun bağlandığı bilgisayar adresi + betiğin bildirdiği Vite kapısı
  const host = (Constants.expoConfig && Constants.expoConfig.hostUri) || '';
  const ip = host.split(':')[0];
  const port = (process.env.EXPO_PUBLIC_NEYSEK_WEB_PORT || '').trim();
  const guess = ip && /^\d{2,5}$/.test(port) ? `http://${ip}:${port}` : '';
  return LAN_RE.test(guess) ? guess : null;
}

/**
 * Aşama 7.3.1 — Telefonun KENDİ konum servisiyle mahalle bulma (expo-location reverseGeocodeAsync). AÇIK (proje sahibi onayladı, 8 Ara 2026).
 * Koşullar:
 *  - YALNIZ kullanıcı "Mevcut konumumu kullan"a basıp sayfadaki açıklamayı (konumun Apple/Google tarafından işlenebileceği) okuyarak
 *    "İzin ver" dediğinde çalışır: sayfa isteğe `geo: true` koyar; bu işaret yoksa adres servisine hiçbir şey sorulmaz.
 *  - Tek seferlik, ön planda: arka planda konum izni istenmez, konum takibi yapılmaz.
 *  - Kesin koordinat değil, 3 ondalığa (≈ 100 m) yuvarlanmış konum sorulur (iPhone'da Apple, Android'de Google). Kabuk hiçbir şey saklamaz.
 *  - Sonuçtan yalnız dört kısa metin (semt/mahalle, ilçe, şehir, il) sayfaya verilir; mahalle eşleştirmesi cihazda yapılır ve kullanıcı
 *    onaylamadan seçilmez. Eşleşme yoksa kullanıcı listeden seçer.
 * Kapatmak için: aşağıdaki değeri false yapıp önizlemeyi yeniden başlat. Nominatim ayrı bir özelliktir ve kapalıdır.
 */
const OS_GEOCODER = true;

const EXTERNAL_RE = /^(https?:|tel:|mailto:|geo:|maps:)/i;

/**
 * Sayfaya enjekte edilen küçük köprü (M01). Uygulama mantığına dokunmaz:
 *  - html.is-native sınıfını ve gerçek çentik / alt çubuk ölçülerini (--native-safe-t/b) yazar; web tarafındaki
 *    --safe-t/--safe-b bunları kullanır, böylece sayfa tam ekran çizilir ama içerik çentiğin altına girmez.
 *  - M11: görsellerde uzun basma menüsünü ve sürüklemeyi engeller (CSS -webkit-touch-callout ile birlikte); giriş alanlarına dokunmaz.
 *  - Üstte koyu zeminli ekranları (açılış, karşılama) bildirir; kabuk durum çubuğu simgelerini buna göre açık/koyu yapar.
 */
const bridgeScript = (top, bottom) => `(function(){
  var T=${Math.round(top)},B=${Math.round(bottom)};
  function apply(){var e=document.documentElement;if(!e)return;e.classList.add('is-native');${OS_GEOCODER ? "e.dataset.osGeocoder='1';" : ''}e.style.setProperty('--native-safe-t',T+'px');e.style.setProperty('--native-safe-b',B+'px');}
  apply();document.addEventListener('readystatechange',apply);document.addEventListener('DOMContentLoaded',apply);
  if(!window.__neysekBar){window.__neysekBar=1;var last='';setInterval(function(){apply();
    var dark=!!document.querySelector('.wl, .splash');var v=dark?'light':'dark';
    if(!window.__neysekImg){window.__neysekImg=1;var isImg=function(e){var t=e.target;return t&&t.closest&&t.closest('img,svg,picture,.food-img,[class*=\"__img\"],[class*=\"__media\"]')&&!t.closest('input,textarea');};
      document.addEventListener('contextmenu',function(e){if(isImg(e))e.preventDefault();},true);
      document.addEventListener('dragstart',function(e){if(isImg(e))e.preventDefault();},true);}
    if(v!==last&&window.ReactNativeWebView){last=v;window.ReactNativeWebView.postMessage(JSON.stringify({t:'bar',v:v}));}},350);}
})();true;`;

export default function App() {
  return (
    <SafeAreaProvider>
      <Preview />
    </SafeAreaProvider>
  );
}

function Preview() {
  const insets = useSafeAreaInsets();
  const [bar, setBar] = useState('light');
  const script = useMemo(() => bridgeScript(insets.top, insets.bottom), [insets.top, insets.bottom]);
  const webUrl = useMemo(resolveWebUrl, []);
  const ref = useRef(null);
  const canGoBack = useRef(false);
  const webDepth = useRef(0);
  // Ölçüler sonradan değişirse (ör. sistem çubuğu) sayfaya yeniden bildir
  useEffect(() => {
    if (ref.current) ref.current.injectJavaScript(script);
  }, [script]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);

  // Android geri tuşu: önce uygulama içi geçmiş, geçmiş bitince Expo Go'ya dön
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // M14: sayfa kendi geçmiş derinliğini bildirir (açık pencere dâhil). WebView'in canGoBack bilgisi, adres değişmeden
      // eklenen kayıtlarda (pencere açılması) güncellenmeyebildiği için ikisinden biri yeterlidir.
      if ((canGoBack.current || webDepth.current > 0) && ref.current) {
        ref.current.injectJavaScript('window.history.back();true;');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  // Yalnız NEYSEK geliştirme sunucusu WebView içinde açılır; dış bağlantılar (harita, kaynak) sistem uygulamasına gider
  const onShouldStart = useCallback(
    (req) => {
      const url = req.url || '';
      if (url === 'about:blank' || url === webUrl || url.startsWith(`${webUrl}/`)) return true;
      if (EXTERNAL_RE.test(url)) Linking.openURL(url).catch(() => {});
      return false;
    },
    [webUrl],
  );

  // Aşama 7.2.8: sayfa yerel ağ adresinden (http) açıldığı için tarayıcı konumu kapalıdır; konum yerel izinle alınıp sayfaya
  // bildirilir. Konum yalnız sayfaya (bu cihaza) verilir; kabuk hiçbir yere göndermez ya da saklamaz.
  const sendGps = useCallback(async (id, geo) => {
    if (!/^[0-9-]{1,40}$/.test(String(id))) return;
    const reply = (d) => {
      if (ref.current) ref.current.injectJavaScript(`window.dispatchEvent(new CustomEvent('neysek:gps',{detail:${JSON.stringify({ id, ...d })}}));true;`);
    };
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return reply({ ok: false, error: 'denied' });
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      let place = null;
      if (OS_GEOCODER && geo === true) {
        try {
          // Kesin koordinat değil, 3 ondalığa (≈ 100 m) yuvarlanmış konum sorulur
          const r3 = (v) => Math.round(v * 1000) / 1000;
          const list = await Location.reverseGeocodeAsync({ latitude: r3(p.coords.latitude), longitude: r3(p.coords.longitude) });
          const a = list && list[0];
          const t = (v) => (typeof v === 'string' ? v.slice(0, 80) : null);
          if (a) place = { district: t(a.district), subregion: t(a.subregion), city: t(a.city), region: t(a.region) };
        } catch (_) {
          place = null; // servis yanıt vermezse kullanıcı mahallesini listeden seçer
        }
      }
      reply({ ok: true, lat: p.coords.latitude, lon: p.coords.longitude, accuracy: typeof p.coords.accuracy === 'number' ? p.coords.accuracy : null, place });
    } catch (_) {
      reply({ ok: false, error: 'unavailable' });
    }
  }, []);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  if (!webUrl) {
    return (
      <Shell bar="dark" padded insets={insets}>
        <Message
          title="Bilgisayar adresi bulunamadı"
          lines={[
            'Önizlemeyi bilgisayarda "npm run mobil" komutuyla başlat.',
            'Telefon ve bilgisayar aynı Wi-Fi ağında olmalı.',
          ]}
        />
      </Shell>
    );
  }

  return (
    <Shell bar={error || loading ? 'dark' : bar} padded={!!error} insets={insets}>
      {error ? (
        <Message
          title="NEYSEK'e ulaşılamadı"
          lines={[
            `Adres: ${webUrl}`,
            'Bilgisayardaki başlatma penceresi açık mı?',
            'Telefon ve bilgisayar aynı Wi-Fi ağında mı?',
            'Windows güvenlik duvarı Node.js için "Özel ağlar" iznini istediyse onayla.',
            `Ayrıntı: ${error}`,
          ]}
          onRetry={retry}
        />
      ) : (
        <WebView
          key={attempt}
          ref={ref}
          source={{ uri: `${webUrl}/` }}
          originWhitelist={[`${webUrl}*`]}
          onShouldStartLoadWithRequest={onShouldStart}
          onNavigationStateChange={(s) => {
            canGoBack.current = !!s.canGoBack;
          }}
          injectedJavaScriptBeforeContentLoaded={script}
          injectedJavaScript={script}
          onMessage={(e) => {
            try {
              const m = JSON.parse(e.nativeEvent.data);
              if (m && m.t === 'bar' && (m.v === 'light' || m.v === 'dark')) setBar(m.v);
              else if (m && m.t === 'gps') sendGps(m.id, m.geo === true);
              else if (m && m.t === 'nav' && Number.isFinite(m.d)) webDepth.current = Math.max(0, Math.min(999, Math.round(m.d)));
            } catch (_) {
              /* yok say */
            }
          }}
          allowsLinkPreview={false}
          dataDetectorTypes="none"
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          onLoadEnd={() => setLoading(false)}
          onError={(e) => setError(e.nativeEvent.description || 'bağlantı hatası')}
          onHttpError={(e) => {
            if (e.nativeEvent.url === `${webUrl}/`) setError(`HTTP ${e.nativeEvent.statusCode}`);
          }}
          javaScriptEnabled
          domStorageEnabled
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          bounces={false}
          overScrollMode="never"
          textZoom={100}
          pullToRefreshEnabled={false}
          decelerationRate="normal"
          style={styles.web}
        />
      )}
      {loading && !error ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator size="large" color={GREEN} />
          <Text style={styles.loadingText}>NEYSEK yükleniyor…</Text>
        </View>
      ) : null}
    </Shell>
  );
}

// Tam ekran kabuk: WebView çentiğin ve alt çubuğun altına kadar uzanır; boşlukları sayfanın kendisi verir.
// Yalnız kabuğun kendi mesaj ekranları (hata vb.) güvenli alan kadar içeriden başlar.
function Shell({ children, bar, padded, insets }) {
  return (
    <View style={[styles.safe, padded ? { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: CREAM } : null]}>
      <StatusBar style={bar} translucent backgroundColor="transparent" />
      {children}
    </View>
  );
}

function Message({ title, lines, onRetry }) {
  return (
    <View style={styles.msg}>
      <Text style={styles.msgTitle}>{title}</Text>
      {lines.map((l) => (
        <Text key={l} style={styles.msgLine}>
          {l}
        </Text>
      ))}
      {onRetry ? (
        <Pressable style={styles.btn} onPress={onRetry} accessibilityRole="button">
          <Text style={styles.btnText}>Yeniden dene</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: STAGE },
  web: { flex: 1, backgroundColor: STAGE },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: CREAM },
  loadingText: { marginTop: 12, color: INK, fontSize: 15 },
  msg: { flex: 1, padding: 28, justifyContent: 'center' },
  msgTitle: { fontSize: 20, fontWeight: '700', color: INK, marginBottom: 14 },
  msgLine: { fontSize: 15, lineHeight: 22, color: INK, marginBottom: 8 },
  btn: { marginTop: 18, alignSelf: 'flex-start', backgroundColor: GREEN, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
