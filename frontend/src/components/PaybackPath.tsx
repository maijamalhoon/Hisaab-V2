import type { CSSProperties } from 'react';
import { money, paybackPath, type Person, type Snapshot } from '../domain/model';
import { Character } from './Character';
import { Icon, type Mood } from './ui';

/** The person walks toward the flag as the balance is paid back. Their position is the share already returned. */
export function PaybackPath({
  data,
  person,
  balance,
  late,
}: {
  data: Snapshot;
  person: Person;
  balance: number;
  late: boolean;
}) {
  const { total, back } = paybackPath(data, person.id),
    share = balance && total ? back / total : 1,
    mood: Mood = !balance ? 'happy' : late ? 'worried' : 'ok';
  return (
    <div className="path" style={{ '--share': share } as CSSProperties}>
      <div className="path-lane">
        <div className="path-walker">
          <Character seed={person.seed} size={104} mood={mood} name={person.name} />
        </div>
        <span className="path-flag" aria-hidden="true">
          <Icon name="flag" size={30} />
        </span>
      </div>
      <div className="path-track" aria-hidden="true">
        <i />
      </div>
      {balance !== 0 && (
        <p>
          {back
            ? `${money(total)} mein se ${money(back)} ${balance > 0 ? 'wapas mila' : 'wapas diya'}`
            : balance > 0
              ? 'Abhi kuch wapas nahi mila'
              : 'Abhi kuch wapas nahi diya'}
        </p>
      )}
    </div>
  );
}
