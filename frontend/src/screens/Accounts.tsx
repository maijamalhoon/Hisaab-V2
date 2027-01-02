import { Link, useParams } from 'react-router-dom';
import { useFinance } from '../data/context';
import { accountBalance, money, type Account } from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { whereIsIt } from '../domain/where';
import { Button, Empty, Icon } from '../components/ui';
import { ScreenHeader } from '../components/ScreenHeader';
import { ActivityRows } from '../components/Activity';
import { EmptyPocket, PeoplePocket, Pocket } from '../components/Pocket';

/** What can be spent comes first; savings follow. */
export const savingsLast = (a: Account, b: Account) => Number(!!a.gullak) - Number(!!b.gullak);

export function Accounts({ open }: { open: OpenRecord }) {
  const { data } = useFinance(),
    { id } = useParams(),
    a = data.accts.find((a) => a.id === id);
  if (id && !a)
    return <Empty title="Yeh jeb nahi mili" action={<Link to="/app/accounts">Sari jebein</Link>} />;
  if (a) {
    const rows = [
      ...data.tx.filter((t) => t.ac === a.id),
      ...data.sp.filter((s) => s.ac === a.id),
      ...data.xf.filter((t) => t.f === a.id || t.t === a.id),
      ...(data.inc || []).filter((i) => i.ac === a.id),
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
            Badlo
          </Button>
        </ScreenHeader>
        <Link className="review-back" to="/app/accounts">
          <Icon name="back" size={16} />
          Sari jebein
        </Link>
        <span className="review-total-label">Abhi kitne hain</span>
        <div className="review-total">{money(accountBalance(data, a.id))}</div>
        <div className="account-actions">
          <Button tone="secondary" icon="swap" onClick={() => open({ type: 'transfer', f: a.id })}>
            Jeb badlo
          </Button>
          <Button
            tone="quiet"
            icon="edit"
            onClick={() =>
              open({ ...a, type: 'account', accountType: a.type, amount: String(a.open / 100) })
            }
          >
            Jeb ka naam badlo
          </Button>
        </div>
        <div className="review-section-header">
          <h2>Kab kya hua</h2>
          <small>Shuru mein {money(a.open)}</small>
        </div>
        {rows.length ? (
          <ActivityRows rows={rows} open={open} />
        ) : (
          <Empty title="Abhi kuch nahi hua" />
        )}
      </>
    );
  }
  const where = whereIsIt(data);
  return (
    <>
      <ScreenHeader title="Paisa kahan hai">
        <Button tone="secondary" icon="swap" onClick={() => open({ type: 'transfer' })}>
          Jeb badlo
        </Button>
      </ScreenHeader>
      <span className="review-total-label">Kul mera paisa</span>
      <div className="review-total">{money(where.mine)}</div>
      {(where.get > 0 || where.owe > 0) && (
        <p className="where-sum">
          Jeb mein {money(where.pockets + where.saved)}
          {where.get > 0 && `, logon ke paas ${money(where.get)}`}
          {where.owe > 0 && `, is mein se ${money(where.owe)} wapas dena hai`}
        </p>
      )}
      <div className="pockets pockets-wide">
        {[...data.accts].sort(savingsLast).map((a) => (
          <Pocket key={a.id} account={a} />
        ))}
        <PeoplePocket side="get" />
        <PeoplePocket side="owe" />
        <EmptyPocket onClick={() => open({ type: 'account' })} />
      </div>
      <Button tone="quiet mobile-transfer" icon="swap" onClick={() => open({ type: 'transfer' })}>
        Jeb badlo
      </Button>
    </>
  );
}
