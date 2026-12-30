import { proposeReplan } from '../lib/budget';
import { formatTL } from '../lib/money';
import { navigate } from '../state/router';
import { useApp } from '../state/store';
import { MealIcon, Money } from './common';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

export function ReplanSheet({ afterExpense, onClose, onDone }: { afterExpense?: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const { plan, dayExpenses, summary, overview, dispatch } = useApp();
  const p = proposeReplan(plan, dayExpenses);
  const over = p.remaining < 0;

  const apply = () => {
    dispatch({ type: 'APPLY_MEALS', meals: p.meals });
    onClose();
    onDone('Planın güncellendi');
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={afterExpense ? 'Harcaman kaydedildi' : 'Kalan bütçemi planla'}
      footer={
        p.needed ? (
          <div className="btn-col">
            <button className="btn btn-primary" onClick={apply}>
              <Icon name="refresh" size={20} />
              {over ? 'Kalan öğünleri buna göre güncelle' : 'Öneriyi uygula'}
            </button>
            {over ? (
              <button
                className="btn btn-secondary"
                onClick={() => {
                  onClose();
                  navigate('/settings/budget');
                }}
              >
                Günlük bütçeyi güncelle
              </button>
            ) : null}
            <button className="btn btn-ghost" onClick={onClose}>
              Mevcut planımı koru
            </button>
          </div>
        ) : (
          <button className="btn btn-primary" onClick={onClose}>
            Tamam
          </button>
        )
      }
    >
      <div className={'replan-hero' + (over ? ' is-over' : '')}>
        <span className="eyebrow">{over ? 'Bütçe aşımı' : 'Kalan bütçe'}</span>
        <strong className="tnum">{formatTL(p.remaining)}</strong>
        <span className="muted tnum">
          {formatTL(summary.budget)} − {formatTL(summary.spent)} harcama
        </span>
      </div>

      {over ? (
        <p className="replan-text">
          Bugünkü harcamaların günlük bütçeni <b className="tnum">{formatTL(p.overBy)}</b> aştı. Açık öğünlere ek tutar ayıramıyoruz; istersen
          günlük bütçeni güncelleyebilir ya da kalan öğünleri buna göre işaretleyebilirsin.
        </p>
      ) : p.needed ? (
        <p className="replan-text">
          <b>Bu yalnızca bir öneri.</b> {p.explanation.join(' ')} Planın, sen "Öneriyi uygula" demeden değişmez.
        </p>
      ) : (
        <p className="replan-text">Planın kalan bütçeyle uyumlu, değişiklik gerekmiyor.</p>
      )}

      <div className="replan-table" role="table" aria-label="Plan karşılaştırması">
        <div className="replan-table__head" role="row">
          <span role="columnheader">Öğün</span>
          <span role="columnheader">Şu an</span>
          <span role="columnheader">Öneri</span>
        </div>
        {p.changes.map((c) => {
          const changed = Math.abs(c.after - c.before) >= 100;
          return (
            <div className={'replan-table__row' + (changed && !c.closed ? ' is-changed' : '')} role="row" key={c.mealId}>
              <span role="cell" className="replan-table__meal">
                <MealIcon kind={c.kind} size={16} />
                <span>
                  {c.name}
                  {c.closed ? <small className="muted">Gerçekleşen</small> : null}
                </span>
              </span>
              <span role="cell" className="tnum muted">
                {formatTL(c.before)}
              </span>
              <span role="cell" className="tnum">
                {c.closed ? <Money value={c.spent} /> : <b>{formatTL(c.after)}</b>}
                {!c.closed && changed ? (
                  <small className={c.after < c.before ? 'delta delta--down' : 'delta delta--up'}>{formatTL(c.after - c.before, { sign: true })}</small>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
      {overview.plannedOpen > 0 ? (
        <p className={'help' + (overview.afterPlan < 0 ? ' help--warm' : '')}>
          Planladığın yemekler ({formatTL(overview.plannedOpen)}) değişmez; yalnız öğünlere ayrılan tutarlar güncellenir.
          {overview.afterPlan < 0 ? ` Bu yemekler kalan bütçeni ${formatTL(-overview.afterPlan)} aşıyor; istersen planını değiştirebilir ya da bütçeni artırabilirsin.` : ''}
        </p>
      ) : null}
      <p className="help">Geçmiş harcamaların değişmez. Öneri yalnız onaylarsan uygulanır.</p>
    </Sheet>
  );
}
