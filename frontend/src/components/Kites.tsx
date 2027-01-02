import { useEffect, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { defaultFeedback, playFeedback } from '../data/feedback';
import type { Snapshot } from '../domain/model';
import { kiteLine, kites } from '../domain/share';
import { Icon } from './ui';

/** A paper kite in the person’s own two colours, with their smile on it. */
export function Kite({ seed = 7, size = 40 }: { seed?: number; size?: number }) {
  const { parts, PAL } = window.HisaabAvatars,
    [paper, light] = PAL[parts(seed).c];
  return (
    <svg viewBox="0 0 40 74" width={size} height={size * 1.85} aria-hidden="true">
      <path d="M20 1 38 24 20 50 2 24z" fill={paper} />
      <path d="M20 1 38 24H2z" fill={light} />
      <path
        className="kite-edge"
        d="M20 1 38 24 20 50 2 24zM20 1v49M2 24h36"
        fill="none"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <g fill="#17130b">
        <circle cx="14" cy="20" r="2.2" />
        <circle cx="26" cy="20" r="2.2" />
      </g>
      <path
        d="M14 28q6 6 12 0"
        fill="none"
        stroke="#17130b"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        className="kite-tail"
        d="M20 50q-7 6 0 11t0 12"
        fill="none"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="m14 57 6 3-6 3zM26 57l-6 3 6 3z" fill={light} />
    </svg>
  );
}
/** Everyone whose hisaab is even flies above the seesaw, the newest one in the middle. */
export function Kites({ data }: { data: Snapshot }) {
  const flying = kites(data),
    { data: own } = useFinance(),
    [picked, setPicked] = useState<{ id: string; count: number } | null>(null);
  useEffect(() => {
    if (!picked) return;
    const timer = setTimeout(() => setPicked(null), 3200);
    return () => clearTimeout(timer);
  }, [picked]);
  const shown = flying.find((k) => k.id === picked?.id);
  return (
    <div className="kites">
      {flying.map((k, i) => (
        <button
          key={k.id}
          className={`kite kite-${i}`}
          style={{ '--i': i } as CSSProperties}
          aria-label={kiteLine(k)}
          onClick={() => {
            playFeedback('hello', own.feedback || defaultFeedback, k.seed);
            setPicked({ id: k.id, count: (picked?.count || 0) + 1 });
          }}
        >
          <span key={shown?.id === k.id ? picked!.count : 0} data-spin={shown?.id === k.id}>
            <Kite seed={k.seed} size={34} />
          </span>
        </button>
      ))}
      {shown && (
        <Link className="kite-say" key={picked!.count} to={`/app/people/${shown.id}`}>
          {kiteLine(shown)}
          <Icon name="chevron" size={15} />
        </Link>
      )}
    </div>
  );
}
