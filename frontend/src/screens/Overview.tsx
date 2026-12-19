import { Link, useNavigate } from 'react-router-dom';
import { useFinance } from '../data/context';
import {
  accountBalance,
  categories,
  dueDate,
  money,
  monthSpending,
  personBalance,
  spendingTotal,
  today,
  totals,
} from '../domain/model';
import { Balance, Icon } from '../components/ui';

export function Overview() {
  const { data } = useFinance(),
    navigate = useNavigate(),
    { get, owe } = totals(data),
    month = today().slice(0, 7),
    spending = monthSpending(data, month),
    spent = spendingTotal(data, month);
  const late = data.people.filter((p) => {
    const due = dueDate(data, p.id);
    return due && due < today() && personBalance(data, p.id);
  }).length;
  const groups = Object.entries(categories)
    .map(([id, c]) => ({
      ...c,
      value: spending.filter((s) => s.c === id).reduce((sum, s) => sum + s.a, 0),
    }))
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  return (
    <>
      <h1 className="sr-only">Overview</h1>
      <div className="overview-layout">
        <section className="overview-balance review-simple-home">
          <Balance
            get={get}
            owe={owe}
            overdue={late}
            onLate={() => navigate('/app/people?filter=late')}
          />
        </section>
        <div className="overview-details">
          <section className="overview-accounts">
            <header className="overview-section-heading">
              <Link to="/app/accounts">
                <h2>Accounts</h2>
                <Icon name="chevron" size={17} />
              </Link>
              <strong>
                {money(data.accts.reduce((sum, a) => sum + accountBalance(data, a.id), 0))}
              </strong>
            </header>
            <div
              className="overview-pockets"
              style={{
                gridTemplateColumns: `repeat(${Math.min(3, Math.max(1, data.accts.length))}, minmax(0,1fr))`,
              }}
            >
              {data.accts.slice(0, 3).map((a) => (
                <Link
                  key={a.id}
                  to={`/app/accounts/${a.id}`}
                  className={`overview-pocket pocket-${a.type}`}
                >
                  <span className="pocket-icon">
                    <Icon name={a.type} size={22} />
                  </span>
                  <span>{a.name}</span>
                  <b>{money(accountBalance(data, a.id))}</b>
                </Link>
              ))}
              {!data.accts.length && (
                <Link className="overview-pocket" to="/app/accounts">
                  <span className="pocket-icon">
                    <Icon name="plus" />
                  </span>
                  <span>Add account</span>
                </Link>
              )}
            </div>
          </section>
          <section className="overview-spending">
            <header className="overview-section-heading">
              <Link to="/app/spending">
                <h2>Spending</h2>
                <Icon name="chevron" size={17} />
              </Link>
              <span>
                {new Date(month + '-01T00:00').toLocaleDateString('en-GB', { month: 'short' })}
              </span>
            </header>
            <strong className="overview-spent">{money(spent)}</strong>
            {groups.length ? (
              <figure
                className="overview-spend-picture"
                aria-label="This month’s spending by category"
                data-picture
              >
                <div className="overview-spend-track" aria-hidden="true">
                  {groups.map((g) => (
                    <i key={g.label} style={{ flex: g.value, background: `var(--${g.color})` }} />
                  ))}
                </div>
                <figcaption>
                  {groups.map((g) => (
                    <span key={g.label}>
                      <i style={{ background: `var(--${g.color})` }} aria-hidden="true" />
                      <span>{g.label}</span>
                      <b>{money(g.value)}</b>
                    </span>
                  ))}
                </figcaption>
              </figure>
            ) : (
              <p className="overview-quiet">No spending this month.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
