import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useFinance } from '../data/context';
import { personBalance, dueDate, dueLabel, money, today, type Person } from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { Button, Empty, Icon } from '../components/ui';
import { Character } from '../components/Character';
import { ScreenHeader } from '../components/ScreenHeader';

function PersonRow({ person }: { person: Person }) {
  const { data } = useFinance(),
    b = personBalance(data, person.id),
    due = b ? dueDate(data, person.id) : '',
    late = !!due && due < today();
  return (
    <div className="review-row people-person-row">
      <Character
        seed={person.seed}
        size={62}
        name={person.name}
        mood={!b ? 'happy' : late ? 'worried' : 'ok'}
      />
      <Link className="people-person-link" to={`/app/people/${person.id}`}>
        <span className="review-row-main">
          <b>{person.name}</b>
          <small>
            {person.rel}
            {due && <span className={`due-chip ${late ? 'is-late' : ''}`}>{dueLabel(due)}</span>}
          </small>
        </span>
        <span className={`review-money ${b > 0 ? 'review-get' : b < 0 ? 'review-owe' : ''}`}>
          {b ? money(Math.abs(b)) : 'Settled'}
          <small>{b > 0 ? 'owes you' : b < 0 ? 'you owe' : ''}</small>
        </span>
      </Link>
    </div>
  );
}
export function People({ open }: { open: OpenRecord }) {
  const { data } = useFinance(),
    [query, setQuery] = useState(''),
    [search] = useSearchParams(),
    [filter, setFilter] = useState(search.get('filter') || 'all');
  const late = (p: Person) => {
    const due = dueDate(data, p.id);
    return due && due < today() && personBalance(data, p.id) !== 0;
  };
  const people = data.people
    .filter((p) => p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    .filter(
      (p) =>
        filter === 'all' ||
        (filter === 'get' && personBalance(data, p.id) > 0) ||
        (filter === 'owe' && personBalance(data, p.id) < 0) ||
        (filter === 'settled' && !personBalance(data, p.id)) ||
        (filter === 'late' && late(p)),
    );
  return (
    <div className="people-screen review-home-people">
      <ScreenHeader title="People">
        <Button icon="plus" onClick={() => open({ type: 'person' })}>
          Add person
        </Button>
      </ScreenHeader>
      <label className="review-search">
        <Icon name="search" size={18} />
        <span className="sr-only">Search people</span>
        <input
          type="search"
          placeholder="Search people"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="review-filters" aria-label="Filter people">
        {[
          ['all', 'All'],
          ['get', 'Owe me'],
          ['owe', 'I owe'],
          ['settled', 'Settled'],
          ...(filter === 'late' ? [['late', 'Overdue']] : []),
        ].map(([id, label]) => (
          <button
            className="review-filter"
            key={id}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="review-home-list">
        {people.map((p) => (
          <PersonRow key={p.id} person={p} />
        ))}
        {!people.length && (
          <Empty
            title={query ? 'No matches' : data.people.length ? 'All clear' : 'Who’s first?'}
            action={
              !data.people.length ? (
                <Button icon="plus" onClick={() => open({ type: 'person' })}>
                  Add person
                </Button>
              ) : undefined
            }
          >
            {query ? 'Try another name.' : undefined}
          </Empty>
        )}
      </div>
      {data.people.length > 0 && (
        <Button tone="quiet mobile-transfer" icon="plus" onClick={() => open({ type: 'person' })}>
          Add person
        </Button>
      )}
    </div>
  );
}
