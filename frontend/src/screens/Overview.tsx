import { Link } from 'react-router-dom';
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
import type { OpenRecord } from '../domain/records';
import type { Rider } from '../components/Playground';
import { TossScene, type Catcher } from '../components/Toss';
import { savingsLast } from './Accounts';
import { EmptyPocket, Pocket } from '../components/Pocket';
import { Icon } from '../components/ui';

export function Overview({
  open,
  onWrite,
  catcher,
}: {
  open: OpenRecord;
  onWrite: () => void;
  catcher?: Catcher;
}) {
  const { data } = useFinance(),
    { get, owe } = totals(data),
    month = today().slice(0, 7),
    spending = monthSpending(data, month),
    spent = spendingTotal(data, month);
  const riders: Rider[] = data.people
    .map((p) => {
      const balance = personBalance(data, p.id),
        due = balance ? dueDate(data, p.id) : '';
      return { id: p.id, name: p.name, seed: p.seed, balance, late: !!due && due < today() };
    })
    .filter((r) => r.balance);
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
        <div className="overview-balance">
          <TossScene riders={riders} get={get} owe={owe} onWrite={onWrite} catcher={catcher} />
        </div>
        <div className="overview-details">
          <section>
            <header className="overview-section-heading">
              <Link to="/app/accounts">
                <h2>Accounts</h2>
                <Icon name="chevron" size={17} />
              </Link>
              <strong>
                {money(data.accts.reduce((sum, a) => sum + accountBalance(data, a.id), 0))}
              </strong>
            </header>
            <div className={`pockets ${data.accts.length > 2 ? 'pockets-row' : 'pockets-2'}`}>
              {[...data.accts].sort(savingsLast).map((a) => (
                <Pocket key={a.id} account={a} />
              ))}
              {data.accts.length < 2 && <EmptyPocket onClick={() => open({ type: 'account' })} />}
            </div>
          </section>
          <section>
            <header className="overview-section-heading">
              <Link to="/app/spending">
                <h2>Spending</h2>
                <Icon name="chevron" size={17} />
              </Link>
              <strong className="overview-spent">{money(spent)}</strong>
            </header>
            {groups.length ? (
              <figure aria-label="This month’s spending by category" data-picture>
                <div className="spend-blocks" aria-hidden="true">
                  {groups.map((g, i) => (
                    <i
                      key={g.label}
                      style={
                        {
                          flexGrow: g.value,
                          background: `var(--${g.color})`,
                          '--i': i,
                        } as React.CSSProperties
                      }
                    >
                      {g.value / spent > 0.1 && <Icon name={g.icon} size={22} />}
                    </i>
                  ))}
                </div>
                <figcaption className="spend-key">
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
              <button className="spend-start" onClick={() => open({ type: 'spending' })}>
                <Icon name="plus" size={20} />
                Add this month’s first spend
              </button>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
