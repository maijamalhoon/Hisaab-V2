import { useId, useState, type CSSProperties } from 'react';
import {
  accountBalance,
  categories,
  money,
  type AccountType,
  type Category,
  type Snapshot,
} from '../domain/model';
import { Avatar, Icon } from './ui';

/** Tap-first pickers for the record form. Each is a native radio group, so arrow keys and screen readers work. */
export function PersonPick({
  data,
  value,
  onChange,
}: {
  data: Snapshot;
  value?: string;
  onChange: (id: string) => void;
}) {
  const group = useId(),
    [query, setQuery] = useState(''),
    [first] = useState(value);
  const latest = (id: string) =>
    data.tx.reduce((date, t) => (t.pid === id && t.d > date ? t.d : date), '');
  const people = data.people
    .map((p) => ({ ...p, latest: latest(p.id) }))
    .filter(
      (p) =>
        p.id === value || p.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    )
    .sort(
      (a, b) => Number(b.id === first) - Number(a.id === first) || b.latest.localeCompare(a.latest),
    );
  return (
    <fieldset className="pick">
      <legend>Kaun</legend>
      {data.people.length > 8 && (
        <input
          type="search"
          className="pick-find"
          aria-label="Naam dhoondo"
          placeholder="Naam dhoondo"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
        />
      )}
      <div className="pick-faces">
        <label className="pick-face">
          <input
            type="radio"
            name={group}
            checked={value === 'new'}
            onChange={() => onChange('new')}
          />
          <span className="pick-new">
            <Icon name="plus" size={24} />
          </span>
          <span>Naya</span>
        </label>
        {people.map((p) => (
          <label className="pick-face" key={p.id}>
            <input
              type="radio"
              name={group}
              checked={value === p.id}
              onChange={() => onChange(p.id)}
            />
            <Avatar seed={p.seed} size={54} happy={value === p.id} />
            <span>{p.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function CategoryPick({
  value,
  onChange,
}: {
  value?: Category;
  onChange: (category: Category) => void;
}) {
  const group = useId();
  return (
    <fieldset className="pick">
      <legend>Kis cheez ka</legend>
      <div className="pick-categories">
        {Object.entries(categories).map(([id, c]) => (
          <label
            className="pick-category"
            key={id}
            style={{ '--category-color': `var(--${c.color})` } as CSSProperties}
          >
            <input
              type="radio"
              name={group}
              checked={value === id}
              onChange={() => onChange(id as Category)}
            />
            <span className="category-tile">
              <Icon name={c.icon} size={24} />
            </span>
            <span>{c.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function AccountPick({
  label,
  data,
  value = '',
  exclude,
  optional = false,
  onChange,
}: {
  label: string;
  data: Snapshot;
  value?: string;
  exclude?: string;
  optional?: boolean;
  onChange: (id: string) => void;
}) {
  const group = useId();
  return (
    <fieldset className="pick">
      <legend>{label}</legend>
      <div className="pick-chips">
        {data.accts
          .filter((a) => a.id !== exclude)
          .map((a) => (
            <label className={`pick-chip pocket-${a.type}`} key={a.id}>
              <input
                type="radio"
                name={group}
                checked={value === a.id}
                onChange={() => onChange(a.id)}
              />
              <Icon name={a.type} size={18} />
              <span>
                {a.name}
                <small>{money(accountBalance(data, a.id))}</small>
              </span>
            </label>
          ))}
        {optional && (
          <label className="pick-chip">
            <input type="radio" name={group} checked={!value} onChange={() => onChange('')} />
            <span>Koi jeb nahi</span>
          </label>
        )}
      </div>
    </fieldset>
  );
}
export function TypePick({
  value,
  onChange,
}: {
  value?: AccountType;
  onChange: (type: AccountType) => void;
}) {
  const group = useId();
  return (
    <fieldset className="pick">
      <legend>Qism</legend>
      <div className="pick-chips">
        {(['cash', 'bank', 'wallet', 'other'] as AccountType[]).map((type) => (
          <label className={`pick-chip pocket-${type}`} key={type}>
            <input
              type="radio"
              name={group}
              checked={value === type}
              onChange={() => onChange(type)}
            />
            <Icon name={type} size={18} />
            <span>{type[0].toUpperCase() + type.slice(1)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
