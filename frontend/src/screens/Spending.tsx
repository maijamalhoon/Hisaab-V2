import { useState } from 'react';
import { useFinance } from '../data/context';
import {
  categories,
  money,
  monthSpending,
  shiftMonth,
  spendingTotal,
  today,
} from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { Button, Empty, Icon } from '../components/ui';
import { ScreenHeader } from '../components/ScreenHeader';
import { ActivityRows } from '../components/Activity';

export function SpendingPage({ open }: { open: OpenRecord }) {
  const { data } = useFinance(),
    [month, setMonth] = useState(today().slice(0, 7)),
    rows = monthSpending(data, month),
    total = spendingTotal(data, month);
  const points = Array.from({ length: 6 }, (_, i) => {
    const period = shiftMonth(month, i - 5);
    return {
      label: new Date(period + '-01T00:00').toLocaleDateString('en-GB', { month: 'short' }),
      value: spendingTotal(data, period),
      selected: period === month,
    };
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
          <div dangerouslySetInnerHTML={{ __html: window.HisaabCharts.monthly(points) }} />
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
                    <i className="review-dot" aria-hidden="true" />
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
        </section>
      </div>
    </>
  );
}
