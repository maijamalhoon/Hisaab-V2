import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { defaultFeedback, playFeedback } from '../data/feedback';
import { money } from '../domain/model';
import { Avatar, Icon } from './ui';

export interface Rider {
  id: string;
  name: string;
  seed?: number;
  /** Paisa. Positive owes you and sits on the left; negative is owed by you and sits on the right. */
  balance: number;
  late?: boolean;
}
export type Side = 'left' | 'right';
export const SEATS = 3;
// The characters drop in once per visit. Repeating it on every return would slow down a daily glance.
let arrived = false;

function daylight(hour = new Date().getHours() + new Date().getMinutes() / 60) {
  const day = hour >= 6 && hour < 18,
    progress = (((hour - (day ? 6 : 18) + 24) % 24) / 12) % 1;
  // Keeps clear of the beam at dawn and dusk, when it stands lowest.
  return { day, x: 8 + progress * 84, y: 42 - Math.sin(progress * Math.PI) * 28 };
}
const owes = (r: Rider) =>
  r.balance > 0
    ? `${r.name} owes you ${money(r.balance)}`
    : `You owe ${r.name} ${money(-r.balance)}`;
const lena = (r: Rider) =>
  r.balance > 0
    ? `${r.name} se ${money(r.balance)} lena hai`
    : `${r.name} ko ${money(-r.balance)} dena hai`;
/** First names, with an initial where two people share one. */
export function nickname(name: string, all: string[]) {
  const [first, second] = name.trim().split(/\s+/);
  return second && all.filter((n) => n.trim().split(/\s+/)[0] === first).length > 1
    ? `${first} ${second[0]}`
    : first;
}
/** Fits under a rider: full up to five digits, then in lakh or crore. */
export function short(paisa: number) {
  const n = Math.abs(paisa) / 100,
    text = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 1 });
  return n >= 1e7
    ? `${text(n / 1e7)} cr`
    : n >= 1e5
      ? `${text(n / 1e5)} lakh`
      : text(Math.round(n));
}

/** The seesaw holds the people themselves. Heavier balances make bigger riders and a steeper beam. */
export function Playground({
  riders,
  get,
  owe,
  note,
  onSeat,
  onRider,
  scene = false,
  hit,
  children,
}: {
  riders: Rider[];
  get: number;
  owe: number;
  note?: React.ReactNode;
  /** Fills an empty side. Without it, an empty side stays empty. */
  onSeat?: (side: Side) => void;
  /** Replaces the default reaction, which shows the rider’s balance and a link to them. */
  onRider?: (rider: Rider) => void;
  /** The home version: names and amounts under each rider, totals in the sky, and the rest of the cast below. */
  scene?: boolean;
  /** The rider something just landed on. A new count repeats the hop. */
  hit?: { id: string; count: number } | null;
  children?: React.ReactNode;
}) {
  const { data } = useFinance(),
    [sky] = useState(() => daylight()),
    [arriving, setArriving] = useState(() => !arrived),
    [hop, setHop] = useState<{ id: string; side: Side; count: number } | null>(null),
    [chosen, setChosen] = useState('');
  useEffect(() => {
    arrived = true;
    const timer = setTimeout(() => setArriving(false), 1600);
    return () => clearTimeout(timer);
  }, []);
  const landed = riders.find((r) => r.id === hit?.id),
    side = landed && (landed.balance > 0 ? 'left' : 'right');
  useEffect(() => {
    if (!hit || !side) return;
    setChosen('');
    setHop((old) => ({ id: hit.id, side, count: (old?.count || 0) + 1 }));
    // Only a new landing hops; a balance that changes side later does not.
  }, [hit]);
  const say = scene ? lena : owes;
  const heaviest = Math.max(...riders.map((r) => Math.abs(r.balance)), 1),
    tilt = ((owe - get) / Math.max(get, owe, 1)) * 9,
    picked = riders.find((r) => r.id === chosen);
  const tap = (rider: Rider, side: Side) => {
    setHop((old) => ({ id: rider.id, side, count: (old?.count || 0) + 1 }));
    playFeedback('hello', data.feedback || defaultFeedback, rider.seed);
    if (onRider) onRider(rider);
    else setChosen(rider.id);
  };
  const seats = (name: Side) => {
    const all = riders
        .filter((r) => (name === 'left' ? r.balance > 0 : r.balance < 0))
        .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance)),
      seated = all.slice(0, SEATS),
      waiting = all.length - seated.length;
    return (
      <div className={`play-side ${name}`}>
        {seated.map((r, i) => (
          <button
            key={r.id}
            className={`play-rider ${r.late ? 'is-late' : ''}`}
            data-drop={r.id}
            style={
              {
                '--weight': 0.72 + 0.28 * Math.sqrt(Math.abs(r.balance) / heaviest),
                '--i': i,
              } as CSSProperties
            }
            aria-label={`${say(r)}${r.late ? (scene ? ', late' : ', overdue') : ''}`}
            onClick={() => tap(r, name)}
          >
            <span
              key={hop?.id === r.id ? hop.count : 0}
              className={`play-body ${hop?.id === r.id ? 'is-hopping' : ''}`}
            >
              <Avatar
                seed={r.seed}
                size={60}
                mood={hop?.id === r.id ? 'happy' : r.late ? 'worried' : 'ok'}
              />
            </span>
            {scene && (
              <span className="play-tag">
                <b>
                  {nickname(
                    r.name,
                    data.people.map((p) => p.name),
                  )}
                </b>
                <span>{short(r.balance)}</span>
              </span>
            )}
          </button>
        ))}
        {waiting > 0 && !scene && (
          <Link
            className="play-more"
            to={`/app/people?filter=${name === 'left' ? 'get' : 'owe'}`}
            aria-label={`${waiting} more ${name === 'left' ? 'owe you' : 'you owe'}`}
          >
            +{waiting}
          </Link>
        )}
        {!all.length && onSeat && (
          <button
            className="play-seat"
            onClick={() => onSeat(name)}
            aria-label={name === 'left' ? 'Add someone who owes you' : 'Add someone you owe'}
          >
            <Icon name="plus" size={22} />
          </button>
        )}
      </div>
    );
  };
  // Both figures take the size that fits the longer one, so they stay comparable at a glance.
  const longest = Math.max(money(get).length, money(owe).length) - 1;
  const figure = (label: string, value: number) => {
    const text = money(value).slice(3);
    return (
      <div className="play-figure">
        <span>{label}</span>
        <strong style={{ '--length': longest } as CSSProperties}>
          <small>Rs</small>
          {text}
        </strong>
      </div>
    );
  };
  const figures = (
    <div className="play-figures">
      {figure(scene ? 'Lena hai' : 'Owed to you', get)}
      {figure(scene ? 'Dena hai' : 'You owe', owe)}
    </div>
  );
  return (
    <section
      className={`play ${scene ? 'is-scene' : ''}`}
      data-sky={sky.day ? 'day' : 'night'}
      data-arriving={arriving || undefined}
      aria-label="People balance"
    >
      <i
        className="play-light"
        style={scene ? undefined : { left: `${sky.x}%`, top: `${sky.y}%` }}
        aria-hidden="true"
      />
      {scene && figures}
      <div className="play-say" role="status">
        {picked && (
          <Link key={picked.id + hop?.count} to={`/app/people/${picked.id}`}>
            {say(picked)}
            <Icon name="chevron" size={15} />
          </Link>
        )}
      </div>
      <div className="play-stage">
        <div className="play-beam" style={{ transform: `rotate(${tilt}deg)` }}>
          {/* Two identical keyframes take turns so a repeated tap restarts without remounting the riders. */}
          <div className="play-plank" data-bump={hop ? `${hop.side}-${hop.count % 2}` : undefined}>
            {seats('left')}
            {seats('right')}
          </div>
        </div>
        <i className="play-pivot" aria-hidden="true" />
      </div>
      <div className="play-hill">
        {!scene && figures}
        {note && <div className="play-note">{note}</div>}
        {children}
      </div>
    </section>
  );
}
