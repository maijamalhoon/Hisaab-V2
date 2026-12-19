import { Link, useParams } from 'react-router-dom';
import { useFinance } from '../data/context';
import { accountBalance, money } from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { Button, Empty, Icon } from '../components/ui';
import { ScreenHeader } from '../components/ScreenHeader';
import { ActivityRows } from '../components/Activity';

export function Accounts({ open }: { open: OpenRecord }) {
  const { data } = useFinance(),
    { id } = useParams(),
    a = data.accts.find((a) => a.id === id);
  if (id && !a)
    return <Empty title="Account not found" action={<Link to="/app/accounts">Accounts</Link>} />;
  if (a) {
    const rows = [
      ...data.tx.filter((t) => t.ac === a.id),
      ...data.sp.filter((s) => s.ac === a.id),
      ...data.xf.filter((t) => t.f === a.id || t.t === a.id),
    ];
    return (
      <>
        <ScreenHeader title={a.name}>
          <Button
            tone="secondary"
            icon="edit"
            onClick={() =>
              open({ ...a, type: 'account', accountType: a.type, amount: String(a.open / 100) })
            }
          >
            Edit
          </Button>
        </ScreenHeader>
        <Link className="review-back" to="/app/accounts">
          <Icon name="back" size={16} />
          Accounts
        </Link>
        <span className="review-total-label">Current balance</span>
        <div className="review-total">{money(accountBalance(data, a.id))}</div>
        <div className="account-actions">
          <Button tone="secondary" icon="swap" onClick={() => open({ type: 'transfer', f: a.id })}>
            Move money
          </Button>
          <Button
            tone="quiet"
            icon="edit"
            onClick={() =>
              open({ ...a, type: 'account', accountType: a.type, amount: String(a.open / 100) })
            }
          >
            Edit account
          </Button>
        </div>
        <div className="review-section-header">
          <h2>Activity</h2>
          <small>Opening {money(a.open)}</small>
        </div>
        {rows.length ? (
          <ActivityRows rows={rows} open={open} />
        ) : (
          <Empty title="Ready when you are" />
        )}
      </>
    );
  }
  return (
    <>
      <ScreenHeader title="Accounts">
        <Button tone="secondary" icon="swap" onClick={() => open({ type: 'transfer' })}>
          Move money
        </Button>
      </ScreenHeader>
      <span className="review-total-label">In accounts</span>
      <div className="review-total">
        {money(data.accts.reduce((sum, a) => sum + accountBalance(data, a.id), 0))}
      </div>
      <div className="review-account-grid">
        {data.accts.map((a) => (
          <Link
            key={a.id}
            className="review-account-card"
            aria-label={`${a.name}, ${money(accountBalance(data, a.id))}`}
            to={`/app/accounts/${a.id}`}
          >
            <header>
              <span className="review-icon-tile">
                <Icon name={a.type} />
              </span>
              <b>{a.name}</b>
              <Icon name="chevron" size={17} />
            </header>
            <div className="review-total">{money(accountBalance(data, a.id))}</div>
          </Link>
        ))}
        <button className="review-account-card" onClick={() => open({ type: 'account' })}>
          <header>
            <span className="review-icon-tile">
              <Icon name="plus" />
            </span>
            <b>Add account</b>
          </header>
        </button>
      </div>
      <Button tone="quiet mobile-transfer" icon="swap" onClick={() => open({ type: 'transfer' })}>
        Move money
      </Button>
    </>
  );
}
