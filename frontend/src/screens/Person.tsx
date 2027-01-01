import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useFinance } from '../data/context';
import { personBalance, dueDate, dueLabel, money, today } from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { Button, Empty, Icon } from '../components/ui';
import { PaybackPath } from '../components/PaybackPath';
import { ScreenHeader } from '../components/ScreenHeader';
import { ActivityRows } from '../components/Activity';

export function PersonPage({ open }: { open: OpenRecord }) {
  const { id } = useParams(),
    { data, announce } = useFinance(),
    p = data.people.find((p) => p.id === id);
  if (!p) return <Empty title="Person not found" action={<Link to="/app">All people</Link>} />;
  const balance = personBalance(data, p.id),
    history = data.tx.filter((t) => t.pid === p.id),
    due = dueDate(data, p.id);
  const reminder = async () => {
    const text = `Hi ${p.name}, a reminder about the ${money(balance)} remaining in our Hisaab. Thank you!`;
    try {
      await navigator.clipboard.writeText(text);
      announce('Reminder copied. You choose where to send it.');
    } catch {
      announce('Couldn’t copy. Check your browser’s clipboard permission.');
    }
  };
  return (
    <>
      <ScreenHeader title={p.name}>
        <Button tone="quiet" icon="edit" onClick={() => open({ type: 'person', ...p })}>
          Edit
        </Button>
      </ScreenHeader>
      <Link className="review-back" to="/app/people">
        <Icon name="back" size={16} />
        People
      </Link>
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
            {balance ? money(Math.abs(balance)) : 'All settled'}
          </div>
          <small>{balance > 0 ? 'owes you' : balance < 0 ? 'you owe' : ''}</small>
          {due && (
            <span className={`due-chip ${due < today() ? 'is-late' : ''}`}>{dueLabel(due)}</span>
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
                {balance > 0 ? 'Got paid' : 'I paid back'}
              </Button>
            )}
            <Button tone="secondary" icon="plus" onClick={() => open({ type: 'entry', pid: p.id })}>
              Add entry
            </Button>
            {balance > 0 && (
              <Button tone="quiet" icon="bell" onClick={reminder}>
                Remind
              </Button>
            )}
            <Button
              tone="quiet mobile-edit"
              icon="edit"
              onClick={() => open({ type: 'person', ...p })}
            >
              Edit person
            </Button>
          </div>
        </section>
        <section className="review-section">
          <div className="review-section-header">
            <h2>History</h2>
            <small>
              {history.length} {history.length === 1 ? 'record' : 'records'}
            </small>
          </div>
          {history.length ? (
            <ActivityRows rows={history} open={open} />
          ) : (
            <Empty title="A clean slate" />
          )}
        </section>
      </div>
    </>
  );
}
