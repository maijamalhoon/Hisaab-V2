import { useFinance } from '../data/context';
import {
  dateLabel,
  kinds,
  money,
  categories,
  type Entry,
  type Income,
  type Spending,
  type Transfer,
} from '../domain/model';
import type { Draft, OpenRecord } from '../domain/records';
import { Icon } from './ui';
type Activity = Entry | Spending | Transfer | Income;
function isEntry(row: Activity): row is Entry {
  return 'pid' in row;
}
function isSpending(row: Activity): row is Spending {
  return 'c' in row;
}
function isTransfer(row: Activity): row is Transfer {
  return 'f' in row;
}
export function ActivityRows({ rows, open }: { rows: Activity[]; open: OpenRecord }) {
  const { data } = useFinance();
  const accountName = (id: string) => data.accts.find((a) => a.id === id)?.name || 'Unlinked';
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
          const title = isEntry(row)
            ? kinds[row.k].label
            : isSpending(row)
              ? row.n || categories[row.c].label
              : isTransfer(row)
                ? `${accountName(row.f)} → ${accountName(row.t)}`
                : row.n || 'Kamai';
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
                <small>
                  {dateLabel(row.d)}
                  {'ac' in row && row.ac ? ` · ${accountName(row.ac)}` : ''}
                  {isEntry(row) && row.n ? ` · ${row.n}` : ''}
                </small>
              </span>
              <span className="review-money">{money(row.a)}</span>
            </button>
          );
        })}
    </div>
  );
}
