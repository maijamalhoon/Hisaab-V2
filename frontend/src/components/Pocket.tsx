import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { accountBalance, money, type Account } from '../domain/model';
import { Thing } from './Things';
import { Icon } from './ui';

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
