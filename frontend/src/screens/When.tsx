import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { categories, iso, money, today } from '../domain/model';
import type { OpenRecord } from '../domain/records';
import { byDay, isEntry, isSpending, moves, moveTitle, wayOf, type Move } from '../domain/where';
import { ActivityRows } from '../components/Activity';
import { ScreenHeader } from '../components/ScreenHeader';
import { Empty, Icon } from '../components/ui';

const filters = [
  ['all', 'Sab'],
  ['out', 'Gaya'],
  ['in', 'Aaya'],
];
const step = 60;
export function dayName(date: string) {
  const day = new Date(today() + 'T00:00');
  if (date === iso(day)) return 'Aaj';
  day.setDate(day.getDate() - 1);
  if (date === iso(day)) return 'Kal';
  return new Date(date + 'T00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    ...(date.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }),
  });
}
/** Every rupee that moved, by day: the answer to “kab gaya”. */
export function When({ open }: { open: OpenRecord }) {
  const { data } = useFinance(),
    [way, setWay] = useState('all'),
    [query, setQuery] = useState(''),
    [shown, setShown] = useState(step);
  const all = moves(data),
    month = today().slice(0, 7),
    sum = (side: string) =>
      all
        .filter((row) => row.d.slice(0, 7) === month && wayOf(row) === side)
        .reduce((total, row) => total + row.a, 0),
    words = query.trim().toLocaleLowerCase();
  const text = (row: Move) =>
    [
      moveTitle(data, row, true),
      row.n,
      isEntry(row) && data.people.find((p) => p.id === row.pid)?.name,
      isSpending(row) && categories[row.c].label,
      'ac' in row && data.accts.find((a) => a.id === row.ac)?.name,
      String(row.a / 100),
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase();
  const rows = all.filter(
    (row) => (way === 'all' || wayOf(row) === way) && (!words || text(row).includes(words)),
  );
  return (
    <div className="when-screen">
      <ScreenHeader title="Kab gaya" />
      <Link className="review-back" to="/app">
        <Icon name="back" size={16} />
        Home
      </Link>
      {all.length > 0 && (
        <>
          <p className="where-sum">
            Is mahine {sum('in') > 0 && `${money(sum('in'))} aaya, `}
            {money(sum('out'))} gaya
          </p>
          <label className="review-search">
            <Icon name="search" size={18} />
            <span className="sr-only">Naam, wajah ya raqam dhoondo</span>
            <input
              type="search"
              placeholder="Naam, wajah ya raqam"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="review-filters" role="group" aria-label="Kis taraf gaya">
            {filters.map(([id, label]) => (
              <button
                className="review-filter"
                key={id}
                aria-pressed={way === id}
                onClick={() => setWay(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      {byDay(rows.slice(0, shown)).map((day) => (
        <section key={day.d} className="when-day">
          <h2>{dayName(day.d)}</h2>
          <ActivityRows rows={day.rows} open={open} named signed dated={false} />
        </section>
      ))}
      {rows.length > shown && (
        <button className="review-filter when-more" onClick={() => setShown(shown + step)}>
          Aur dikhao
        </button>
      )}
      {!rows.length && (
        <Empty title={all.length ? 'Aisa kuch nahi mila' : 'Abhi kuch nahi likha'}>
          {all.length
            ? 'Koi aur naam ya raqam likho.'
            : 'Pehla note phenko, woh yahan nazar aayega.'}
        </Empty>
      )}
    </div>
  );
}
