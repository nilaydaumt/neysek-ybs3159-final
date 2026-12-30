/**
 * Hesap köprüsü: açılışta sunucudan günceller, değişiklikleri (gecikmeli) gönderir, çevrimdışıyken bekletir,
 * oturum süresi dolarsa güvenli çıkış yapıp giriş ekranına yönlendirir. Görsel öğe çizmez.
 */
import { useEffect, useRef } from 'react';
import { useApp } from '../../state/store';
import { navigate } from '../../state/router';
import { useUI } from '../../components/ui';
import { flush, leaveAccount, refreshAccount, resumeFromStored } from './actions';
import { onSessionExpired, storedAccount } from './session';

export function AccountBridge() {
  const { state, dispatch } = useApp();
  const { toast } = useUI();
  const ref = useRef(state);
  ref.current = state;
  const isAccount = state.session?.mode === 'account';

  // Oturum süresi doldu → bu cihazdaki hesap önbelleği temizlenir, giriş ekranı
  useEffect(
    () =>
      onSessionExpired(() => {
        void leaveAccount(ref.current, dispatch, { skipServer: true, keepIfPending: true }).then((r) => {
          toast(
            r.kept ? `Oturumun sona erdi. Gönderilmemiş ${r.kept} değişiklik bu cihazda saklandı; aynı hesapla giriş yapınca gönderilecek.` : 'Oturumun sona erdi. Lütfen yeniden giriş yap.',
            'info',
          );
          navigate('/auth?mode=login', { replace: true });
        });
      }),
    [dispatch, toast],
  );

  // Açılış: sunucudan güncelle (yalnız bir kez)
  useEffect(() => {
    const acct = storedAccount();
    if (!acct) return;
    const run = ref.current.session?.userId === acct.userId ? refreshAccount(ref.current, dispatch) : resumeFromStored(dispatch);
    void run.then((r) => {
      if (r === 'offline') toast('Sunucuya ulaşılamadı; bu cihazdaki son verilerle devam ediliyor.', 'info');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Değişiklikleri gönder (700 ms gecikmeli, art arda değişiklikler tek seferde)
  useEffect(() => {
    if (!isAccount) return;
    const t = window.setTimeout(() => void flush(state), 700);
    return () => window.clearTimeout(t);
  }, [state, isAccount]);

  // Bağlantı geri gelince ve 30 sn'de bir bekleyenleri yeniden dene
  useEffect(() => {
    if (!isAccount) return;
    const retry = () => void flush(ref.current);
    window.addEventListener('online', retry);
    const iv = window.setInterval(retry, 30_000);
    return () => {
      window.removeEventListener('online', retry);
      window.clearInterval(iv);
    };
  }, [isAccount]);

  return null;
}
