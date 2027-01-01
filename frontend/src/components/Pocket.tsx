import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { accountBalance, money, personBalance, totals, type Account } from '../domain/model';
import { Thing } from './Things';
import { Avatar, Icon } from './ui';

/** An account drawn as a pocket. A note peeks out while there is money in it. */
export function Pocket({ account }: { account: Account }) {
  const { data } = useFinance(),
    balance = accountBalance(data, account.id);
  return (
    <Link
      className={`pocket pocket-${account.gullak ? 'gullak' : account.type}`}
      to={`/app/accounts/${account.id}`}
      aria-label={`${account.name}, ${money(balance)}`}
    >
      {balance > 0 && <i className="pocket-note" aria-hidden="true" />}
      <span className="pocket-front">
        {account.gullak ? (
          <Thing name="gullak" size={26} />
        ) : (
          <Icon name={account.type} size={22} />
        )}
        <span>{account.name}</span>
        <b style={{ '--length': money(balance).length } as CSSProperties}>{money(balance)}</b>
      </span>
    </Link>
  );
}
export function EmptyPocket({ onClick }: { onClick: () => void }) {
  return (
    <button className="pocket pocket-empty" onClick={onClick}>
      <span className="pocket-front">
        <Icon name="plus" size={22} />
        <span>Add account</span>
      </span>
    </button>
  );
}
/** Money that is with people, or theirs that is with me. The faces look out of the pocket. */
export function PeoplePocket({ side }: { side: 'get' | 'owe' }) {
  const { data } = useFinance(),
    sign = side === 'get' ? 1 : -1,
    amount = money(sign * totals(data)[side]),
    label = side === 'get' ? 'Logon ke paas' : 'Wapas dena hai',
    faces = data.people
      .map((p) => ({ seed: p.seed, left: sign * personBalance(data, p.id) }))
      .filter((p) => p.left > 0)
      .sort((a, b) => b.left - a.left)
      .slice(0, 3);
  if (!faces.length) return null;
  return (
    <Link
      className={`pocket pocket-${side}`}
      to={`/app/people?filter=${side}`}
      aria-label={`${label}, ${amount}`}
    >
      <span className="pocket-faces" aria-hidden="true">
        {faces.map((face, i) => (
          <Avatar key={i} seed={face.seed} size={46} mood="happy" />
        ))}
      </span>
      <span className="pocket-front">
        <Icon name={side === 'get' ? 'people' : 'up'} size={22} />
        <span>{label}</span>
        <b style={{ '--length': amount.length } as CSSProperties}>{amount}</b>
      </span>
    </Link>
  );
}
