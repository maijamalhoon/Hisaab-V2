import { useState, type CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFinance } from '../data/context';
import { personBalance, dateLabel, dueDate, dueLabel, money, today } from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { Button, Empty, Icon } from '../components/ui';
import { PaybackPath } from '../components/PaybackPath';
import { RemindSheet } from '../components/RemindSheet';
import { ScreenHeader } from '../components/ScreenHeader';
import { ActivityRows } from '../components/Activity';

export function PersonPage({ open }: { open: OpenRecord }) {
  const { id } = useParams(),
    { data } = useFinance(),
    [asking, setAsking] = useState(false),
    p = data.people.find((p) => p.id === id);
  if (!p) return <Empty title="Yeh banda nahi mila" action={<Link to="/app">Sab log</Link>} />;
  const balance = personBalance(data, p.id),
    history = data.tx.filter((t) => t.pid === p.id),
    due = dueDate(data, p.id);
  return (
    <>
      <ScreenHeader
        title={p.name}
        back={['/app/people', 'Log']}
        side={
          <button
            className="review-icon-button"
            aria-label="Naam badlo"
            onClick={() => open({ type: 'person', ...p })}
          >
            <Icon name="edit" size={18} />
          </button>
        }
      />
      <div className="review-person-layout">
        <section className="review-person-card">
          <PaybackPath
            data={data}
            person={p}
            balance={balance}
            late={!!balance && !!due && due < today()}
          />
          <div
            className={`balance ${balance > 0 ? 'review-get' : balance < 0 ? 'review-owe' : ''}`}
            style={{ '--length': money(Math.abs(balance)).length + 1 } as CSSProperties}
          >
            {balance ? money(Math.abs(balance)) : 'Hisaab barabar'}
          </div>
          <small>{balance > 0 ? 'lena hai' : balance < 0 ? 'dena hai' : ''}</small>
          {due && (
            <span className={`due-chip ${due < today() ? 'is-late' : ''}`}>{dueLabel(due)}</span>
          )}
          {balance !== 0 && p.ok?.a === balance && (
            <span className="ok-chip">
              <Icon name="check" size={15} />
              {p.name.trim().split(/\s+/)[0]} ne {dateLabel(p.ok.d)} ko haan ki
            </span>
          )}
          <div className="review-person-actions">
            {balance !== 0 && (
              <Button
                tone="mint"
                icon="check"
                onClick={() =>
                  open({
                    type: 'entry',
                    repayment: true,
                    pid: p.id,
                    k: balance > 0 ? 'received' : 'paid',
                    amount: String(Math.abs(balance) / 100),
                  })
                }
              >
                {balance > 0 ? 'Wapas mila' : 'Wapas diya'}
              </Button>
            )}
            <Button tone="secondary" icon="plus" onClick={() => open({ type: 'entry', pid: p.id })}>
              Naya likho
            </Button>
            {balance > 0 && (
              <Button tone="quiet" icon="bell" onClick={() => setAsking(true)}>
                Yaad dilao
              </Button>
            )}
          </div>
        </section>
        <section className="review-section">
          <div className="review-section-header">
            <h2>Kab kya hua</h2>
            <small>
              {history.length} {history.length === 1 ? 'record' : 'records'}
            </small>
          </div>
          {history.length ? (
            <ActivityRows rows={history} open={open} />
          ) : (
            <Empty title="Hisaab saaf" />
          )}
        </section>
      </div>
      {asking && (
        <RemindSheet person={p} balance={balance} due={due} onClose={() => setAsking(false)} />
      )}
    </>
  );
}
