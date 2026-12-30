/** M49 · Sepet düğmesi: mevcut ikon ailesinden çanta + turuncu adet göstergesi (boşken görünmez). */
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { useApp } from '../../state/store';
import { cartItems } from './cart';
import { openCart } from './cartUi';

export function CartButton({ variant = 'plain' }: { variant?: 'plain' | 'float' | 'home' }) {
  const { state, today } = useApp();
  const count = cartItems(state.mealItems, today).length;
  const prev = useRef(count);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    // Yalnız ürün EKLENDİĞİNDE kısa bir sıçrama (hareketi azalt tercihi CSS'te gözetilir)
    if (count > prev.current) setBump((n) => n + 1);
    prev.current = count;
  }, [count]);
  return (
    <button
      type="button"
      className={'cart-btn cart-btn--' + variant + (bump ? ' is-bump' : '')}
      key={bump}
      onClick={openCart}
      aria-label={count ? `Sepetim, ${count} ürün` : 'Sepetim, boş'}
      data-testid="sepet-dugme"
      data-count={count}
    >
      <Icon name="bag" size={22} />
      {count > 0 ? (
        <span className="cart-btn__badge tnum" data-testid="sepet-adet" aria-hidden>
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </button>
  );
}
