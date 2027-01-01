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
type Side = 'left' | 'right';
const SEATS = 3;
// The characters drop in once per visit. Repeating it on every return would slow down a daily glance.
let arrived = false;

function daylight(hour = new Date().getHours() + new Date().getMinutes() / 60) {
  const day = hour >= 6 && hour < 18,
    progress = (((hour - (day ? 6 : 18) + 24) % 24) / 12) % 1;
  return { day, x: 8 + progress * 84, y: 62 - Math.sin(progress * Math.PI) * 48 };
}
const owes = (r: Rider) =>
  r.balance > 0
    ? `${r.name} owes you ${money(r.balance)}`
    : `You owe ${r.name} ${money(-r.balance)}`;

/** The seesaw holds the people themselves. Heavier balances make bigger riders and a steeper beam. */
export function Playground({
  riders,
  get,
  owe,
  note,
  onSeat,
  onRider,
}: {
  riders: Rider[];
  get: number;
  owe: number;
  note?: React.ReactNode;
  /** Fills an empty side. Without it, an empty side stays empty. */
  onSeat?: (side: Side) => void;
  /** Replaces the default reaction, which shows the rider’s balance and a link to them. */
  onRider?: (rider: Rider) => void;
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
  const heaviest = Math.max(...riders.map((r) => Math.abs(r.balance)), 1),
    tilt = ((owe - get) / Math.max(get, owe, 1)) * 9,
    picked = riders.find((r) => r.id === chosen);
  const tap = (rider: Rider, side: Side) => {
    setHop((old) => ({ id: rider.id, side, count: (old?.count || 0) + 1 }));
    playFeedback('hello', data.feedback || defaultFeedback, rider.seed);
    if (onRider) onRider(rider);
    else setChosen(rider.id);
  };
  const side = (name: Side) => {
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
            className="play-rider"
            style={
              {
                '--weight': 0.72 + 0.28 * Math.sqrt(Math.abs(r.balance) / heaviest),
                '--i': i,
              } as CSSProperties
            }
            aria-label={`${owes(r)}${r.late ? ', overdue' : ''}`}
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
          </button>
        ))}
        {waiting > 0 && (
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
  return (
    <section
      className="play"
      data-sky={sky.day ? 'day' : 'night'}
      data-arriving={arriving || undefined}
      aria-label="People balance"
    >
      <i
        className="play-light"
        style={{ left: `${sky.x}%`, top: `${sky.y}%` }}
        aria-hidden="true"
      />
      <div className="play-say" role="status">
        {picked && (
          <Link key={picked.id + hop?.count} to={`/app/people/${picked.id}`}>
            {owes(picked)}
            <Icon name="chevron" size={15} />
          </Link>
        )}
      </div>
      <div className="play-stage">
        <div className="play-beam" style={{ transform: `rotate(${tilt}deg)` }}>
          {/* Two identical keyframes take turns so a repeated tap restarts without remounting the riders. */}
          <div className="play-plank" data-bump={hop ? `${hop.side}-${hop.count % 2}` : undefined}>
            {side('left')}
            {side('right')}
          </div>
        </div>
        <i className="play-pivot" aria-hidden="true" />
      </div>
      <div className="play-hill">
        <div className="play-figures">
          {figure('Owed to you', get)}
          {figure('You owe', owe)}
        </div>
        {note && <div className="play-note">{note}</div>}
      </div>
    </section>
  );
}
