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
  const income = (data.inc || []).filter((i) => i.d.slice(0, 7) === month);
  const before = previousSpending(data, month, today()),
    difference = total - before,
    current = month === today().slice(0, 7),
    lastMonth = new Date(shiftMonth(month, -1) + '-01T00:00').toLocaleDateString('en-GB', {
      month: 'long',
    });
  return (
    <>
      <ScreenHeader title="Spending">
        <Button icon="plus" onClick={() => open({ type: 'spending' })}>
          Add spending
        </Button>
      </ScreenHeader>
      <div className="review-month-switch">
        <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>
          <Icon name="back" size={16} />
        </button>
        <b>
          {new Date(month + '-01T00:00').toLocaleDateString('en-GB', {
            month: 'long',
            year: 'numeric',
          })}
        </b>
        <button
          aria-label="Next month"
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
              {difference
                ? `${money(Math.abs(difference))} ${difference < 0 ? 'less' : 'more'} than `
                : 'Same as '}
              {current ? `this point in ${lastMonth}` : lastMonth}
            </p>
          )}
          <SpendingBars
            data={data}
            month={month}
            mood={total > 0 && before > 0 && difference < 0 ? 'happy' : 'ok'}
            onMonth={setMonth}
          />
          {Object.entries(categories).map(([key, c]) => {
            const value = rows.filter((r) => r.c === key).reduce((s, r) => s + r.a, 0);
            return (
              value > 0 && (
                <div
                  className="review-category"
                  key={key}
                  style={{ '--category-color': `var(--${c.color})` } as React.CSSProperties}
                >
                  <span className="review-category-label">
                    <span className="category-tile">
                      <Icon name={c.icon} size={18} />
                    </span>
                    {c.label}
                  </span>
                  <b>{money(value)}</b>
                  <div className="bar" aria-hidden="true">
                    <i style={{ width: `${(value / total) * 100}%` }} />
                  </div>
                </div>
              )
            );
          })}
        </section>
        <section>
          <div className="review-section-header">
            <h2>Records</h2>
            <small>{rows.length}</small>
          </div>
          {rows.length ? (
            <ActivityRows rows={rows} open={open} />
          ) : (
            <Empty
              title="No spending yet"
              action={
                <Button icon="plus" onClick={() => open({ type: 'spending' })}>
                  Add spending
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
