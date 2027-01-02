import { useEffect, useState, type CSSProperties } from 'react';
import { useFinance } from '../data/context';
import { Kite } from './Kites';
import { Avatar } from './ui';

const colors = ['mango', 'get', 'owe', 'sky', 'pink', 'orchid'];
// Fixed positions instead of random ones keep a render repeatable and the burst evenly spread.
const pieces = Array.from({ length: 26 }, (_, i) => {
  const angle = i * 2.4,
    reach = 90 + ((i * 47) % 130);
  return {
    '--x': `${Math.round(Math.cos(angle) * reach)}px`,
    '--y': `${Math.round(Math.sin(angle) * reach * 0.8 - 70)}px`,
    '--turn': `${(i % 2 ? 1 : -1) * (260 + ((i * 61) % 300))}deg`,
    '--wait': `${(i % 5) * 28}ms`,
    background: `var(--${colors[i % colors.length]})`,
  } as CSSProperties;
});

/** The moment a balance reaches zero. It never takes input, and the toast below it carries the message and Undo. */
export function Party({ seed, line }: { seed?: number; line: string }) {
  return (
    <div className="party" aria-hidden="true">
      <div className="party-center">
        {pieces.map((style, i) => (
          <i key={i} className={`party-piece piece-${i % 3}`} style={style} />
        ))}
        <div className="party-hero">
          <Avatar seed={seed} size={148} happy />
        </div>
        <span className="party-kite">
          <Kite seed={seed} size={64} />
        </span>
        <div className="party-sign">
          <b>Hisaab barabar!</b>
          <span>{line}</span>
        </div>
      </div>
    </div>
  );
}
export function Celebration() {
  const { celebration } = useFinance(),
    [shown, setShown] = useState(celebration);
  useEffect(() => {
    setShown(celebration);
    if (!celebration) return;
    const timer = setTimeout(() => setShown(null), 2900);
    return () => clearTimeout(timer);
  }, [celebration]);
  return shown ? (
    <Party seed={shown.seed} line={`${shown.name.split(' ')[0]} ki patang ur gayi`} />
  ) : null;
}
