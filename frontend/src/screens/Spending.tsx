import { useState } from 'react';
import { useFinance } from '../data/context';
import {
  categories,
  incomeTotal,
  money,
  monthSpending,
  previousSpending,
  shiftMonth,
  spendingTotal,
  today,
} from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { Button, Empty, Icon } from '../components/ui';
import { ScreenHeader } from '../components/ScreenHeader';
import { ActivityRows } from '../components/Activity';
import { SpendingBars } from '../components/SpendingBars';

export function SpendingPage({ open }: { open: OpenRecord }) {
  const { data } = useFinance(),
    [month, setMonth] = useState(today().slice(0, 7)),
    rows = monthSpending(data, month),
    total = spendingTotal(data, month);
  // The biggest first, the same order as on the home screen.
  const groups = Object.entries(categories)
    .map(([key, c]) => ({
      ...c,
      key,
      value: rows.filter((r) => r.c === key).reduce((sum, r) => sum + r.a, 0),
    }))
    .filter((g) => g.value > 0)
    .sort((a, b) => b.value - a.value);
  const income = (data.inc || []).filter((i) => i.d.slice(0, 7) === month);
  const before = previousSpending(data, month, today()),
    difference = total - before,
    current = month === today().slice(0, 7),
    lastMonth = new Date(shiftMonth(month, -1) + '-01T00:00').toLocaleDateString('en-GB', {
      month: 'long',
    });
  return (
    <>
      <ScreenHeader title="Kharcha">
        <Button icon="plus" onClick={() => open({ type: 'spending' })}>
          Kharcha likho
        </Button>
      </ScreenHeader>
      <div className="review-month-switch">
        <button aria-label="Pichla mahina" onClick={() => setMonth(shiftMonth(month, -1))}>
          <Icon name="back" size={16} />
        </button>
        <b>
          {new Date(month + '-01T00:00').toLocaleDateString('en-GB', {
            month: 'long',
            year: 'numeric',
          })}
        </b>
        <button
          aria-label="Agla mahina"
          disabled={month >= today().slice(0, 7)}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <Icon name="chevron" size={16} />
        </button>
      </div>
      <div className="review-spending-layout">
        <section>
          <div className="review-total">{money(total)}</div>
          {before > 0 && total > 0 && (
            <p className="spend-pace">
              {lastMonth} {current ? 'mein is din tak ' : ''}
              {difference
                ? `se ${money(Math.abs(difference))} ${difference < 0 ? 'kam' : 'zyada'}`
                : 'jitna hi'}
            </p>
          )}
          <SpendingBars
            data={data}
            month={month}
            mood={total > 0 && before > 0 && difference < 0 ? 'happy' : 'ok'}
            onMonth={setMonth}
          />
          {groups.map(({ key, value, ...c }, i) => (
            <div className="review-category" key={key} style={{ '--i': i } as React.CSSProperties}>
              <span className="review-category-label">
                <span className="category-tile">
                  <Icon name={c.icon} size={18} />
                </span>
                {c.label}
              </span>
              <b>{money(value)}</b>
              <div className="bar" aria-hidden="true">
                <i style={{ width: `${(value / groups[0].value) * 100}%` }} />
              </div>
            </div>
          ))}
        </section>
        <section>
          <div className="review-section-header">
            <h2>Entries</h2>
            <small>{rows.length}</small>
          </div>
          {rows.length ? (
            <ActivityRows rows={rows} open={open} />
          ) : (
            <Empty
              title="Is mahine koi kharcha nahi"
              action={
                <Button icon="plus" onClick={() => open({ type: 'spending' })}>
                  Kharcha likho
                </Button>
              }
            />
          )}
          {income.length > 0 && (
            <>
              <div className="review-section-header spending-income">
                <h2>Kamai</h2>
                <small>{money(incomeTotal(data, month))}</small>
              </div>
              <ActivityRows rows={income} open={open} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
