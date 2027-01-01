import { useFinance } from '../data/context';
import { dateLabel, kinds, money, categories } from '../domain/model';
import type { Draft, OpenRecord } from '../domain/records';
import { isEntry, isSpending, isTransfer, moveTitle, wayOf, type Move } from '../domain/where';
import { Icon } from './ui';

/** `named` puts the person in the title; `signed` shows which way the money went. */
export function ActivityRows({
  rows,
  open,
  named,
  signed,
  dated = true,
}: {
  rows: Move[];
  open: OpenRecord;
  named?: boolean;
  signed?: boolean;
  dated?: boolean;
}) {
  const { data } = useFinance();
  const accountName = (id: string) =>
    data.accts.find((a) => a.id === id)?.name || 'Hata hua account';
  return (
    <div className="review-panel">
      {[...rows]
        .sort((a, b) => b.d.localeCompare(a.d))
        .map((row) => {
          const type = isEntry(row)
            ? 'entry'
            : isSpending(row)
              ? 'spending'
              : isTransfer(row)
                ? 'transfer'
                : 'income';
          const title =
            moveTitle(data, row, named) || (isSpending(row) ? categories[row.c].label : '');
          const way = signed ? wayOf(row) : 'between',
            small = [
              dated && dateLabel(row.d),
              'ac' in row && row.ac && accountName(row.ac),
              isEntry(row) && row.n,
            ].filter(Boolean);
          const draft: Draft = isEntry(row)
            ? { ...row, type, amount: String(row.a / 100) }
            : isSpending(row)
              ? { ...row, type, amount: String(row.a / 100) }
              : { ...row, type, amount: String(row.a / 100) };
          return (
            <button key={`${type}-${row.id}`} className="review-row" onClick={() => open(draft)}>
              <span
                className="category-tile"
                style={
                  {
                    '--category-color': `var(--${
                      isEntry(row)
                        ? ['lent', 'received'].includes(row.k)
                          ? 'get'
                          : 'pink'
                        : isSpending(row)
                          ? categories[row.c].color
                          : isTransfer(row)
                            ? 'sky'
                            : 'get'
                    })`,
                  } as React.CSSProperties
                }
              >
                <Icon
                  name={
                    isEntry(row)
                      ? kinds[row.k].icon
                      : isSpending(row)
                        ? categories[row.c].icon
                        : isTransfer(row)
                          ? 'swap'
                          : 'down'
                  }
                  size={20}
                />
              </span>
              <span className="review-row-main">
                <b>{title}</b>
                <small>{small.join(' · ')}</small>
              </span>
              <span className={`review-money ${way === 'in' ? 'review-get' : ''}`}>
                {way === 'in' ? '+' : way === 'out' ? '−' : ''}
                {money(row.a)}
              </span>
            </button>
          );
        })}
    </div>
  );
}
