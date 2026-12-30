import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackClose } from '../state/router';
import { Icon } from './Icon';

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  labelledBy,
  keepOnBackdrop,
  page,
  headExtra,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  labelledBy?: string;
  /** Aşama 7.2.6: true ise dışarıya (arka plana) dokunmak pencereyi kapatmaz — kaydedilmemiş form yanlışlıkla kaybolmasın.
   *  Kapat düğmesi ve Escape (bilinçli kapatma) çalışmaya devam eder. */
  keepOnBackdrop?: boolean;
  /** M14: tam ekran okuma penceresi (yasal metinler). Sol üstte Geri tuşu bulunur; güvenli alan (çentik) gözetilir. */
  page?: boolean;
  /** M49: başlığın yanında küçük ek bilgi (ör. ürün sayısı) */
  headExtra?: ReactNode;
  /** M49: pencereye ek sınıf (içerik düzeni için; davranış değişmez) */
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // M14: sistem geri hareketi (Android geri tuşu, iOS kenardan kaydırma) önce pencereyi kapatır
  useBackClose(open, onClose);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    const scroller = document.getElementById('app-scroll');
    scroller?.classList.add('no-scroll');
    const t = window.setTimeout(() => ref.current?.focus(), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
      scroller?.classList.remove('no-scroll');
      window.clearTimeout(t);
      prev?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  // M14 (temel neden düzeltmesi): pencere, açıldığı ekranın içine değil .app köküne çizilir. Kayıt ekranında (.auth--v2 > *
  // kuralı konumu "relative" yaptığı için) pencere sayfa akışına düşüyor, Kapat düğmesi durum çubuğunun altında kalıyor ve
  // sayfa kaydırması kilitli olduğundan ekrandan çıkılamıyordu. Kökte çizilince hiçbir ekranın stili pencereyi etkilemez.
  const host = document.querySelector('.app') ?? document.body;
  return createPortal(
    <div className={'sheet-layer' + (page ? ' sheet-layer--page' : '')} role="presentation">
      <div className="sheet-backdrop" onClick={keepOnBackdrop || page ? undefined : onClose} />
      <div className={'sheet' + (page ? ' sheet--page' : '') + (className ? ' ' + className : '')} role="dialog" aria-modal="true" aria-label={title} aria-labelledby={labelledBy} tabIndex={-1} ref={ref}>
        {page ? null : <div className="sheet__grab" />}
        {title ? (
          <div className="sheet__head">
            {page ? (
              <button className="icon-btn" onClick={onClose} aria-label="Geri" data-testid="sheet-back">
                <Icon name="back" />
              </button>
            ) : null}
            <h2>
              {title}
              {headExtra ? <span className="sheet__head-extra">{headExtra}</span> : null}
            </h2>
            {page ? (
              <span className="topbar__spacer" />
            ) : (
              <button className="icon-btn icon-btn--soft" onClick={onClose} aria-label="Kapat">
                <Icon name="close" size={20} />
              </button>
            )}
          </div>
        ) : null}
        <div className="sheet__body">{children}</div>
        {footer ? <div className="sheet__foot">{footer}</div> : null}
      </div>
    </div>,
    host,
  );
}
