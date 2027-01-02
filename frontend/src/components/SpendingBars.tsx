import type { CSSProperties } from 'react';
import { money, shiftMonth, spendingTotal, today, type Snapshot } from '../domain/model';
import { Avatar, type Mood } from './ui';

const compact = (value: number) =>
  value >= 100000
    ? `${(value / 100000).toLocaleString('en-IN', { maximumFractionDigits: 1 })}k`
    : (value / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
const name = (month: string, style: 'short' | 'long') =>
  new Date(month + '-01T00:00').toLocaleDateString('en-GB', { month: style });

/** Six months from zero. Tap a bar to open that month; the rider stands on the open one. */
export function SpendingBars({
  data,
  month,
  mood,
  onMonth,
}: {
  data: Snapshot;
  month: string;
  mood: Mood;
  onMonth: (month: string) => void;
}) {
  const now = today().slice(0, 7),
    // Stay on the latest six months while the open month is among them, so bars don’t move under a tap.
    end = month >= shiftMonth(now, -5) ? now : month,
    // Someone who started this month has no use for five empty ones.
    first = data.sp.reduce((min, s) => (s.d < min ? s.d : min), now + '-31').slice(0, 7),
    points = Array.from({ length: 6 }, (_, i) => {
      const period = shiftMonth(end, i - 5);
      return { period, value: spendingTotal(data, period) };
    }).filter((p) => p.period >= first || p.period === month),
    highest = Math.max(...points.map((p) => p.value), 1);
  // One bar compares with nothing.
  if (points.length < 2) return null;
  return (
    <div className="bars" role="group" aria-label="Har mahine ka kharcha">
      {points.map((p, i) => (
        <button
          key={p.period}
          className="bar-month"
          aria-pressed={p.period === month}
          aria-label={`${name(p.period, 'long')}, ${money(p.value)}`}
          onClick={() => onMonth(p.period)}
          style={{ '--height': p.value / highest, '--i': i } as CSSProperties}
        >
          <span className="bar-space">
            <span className="bar-top">
              {p.period === month ? (
                <span className="bar-rider">
                  <Avatar seed={63} size={44} mood={mood} />
                </span>
              ) : (
                <small>{p.value ? compact(p.value) : ''}</small>
              )}
            </span>
            <i />
          </span>
          <span className="bar-label">{name(p.period, 'short')}</span>
        </button>
      ))}
    </div>
  );
}
