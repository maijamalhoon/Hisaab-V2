import { useEffect, useRef, useState } from 'react';
import { useFinance } from '../data/context';
import { defaultFeedback, playFeedback } from '../data/feedback';
import { Avatar, Icon, type Mood } from './ui';

export function Character({
  seed = 7,
  size = 116,
  name = 'Hisaab',
  happy = false,
  mood = happy ? 'happy' : 'ok',
}: {
  seed?: number;
  size?: number;
  name?: string;
  happy?: boolean;
  mood?: Mood;
}) {
  const { data } = useFinance(),
    [reaction, setReaction] = useState(0),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const hello = () => {
    if (timer.current) clearTimeout(timer.current);
    setReaction((r) => r + 1);
    playFeedback('hello', data.feedback || defaultFeedback, seed);
    timer.current = setTimeout(() => setReaction(0), 1000);
  };
  return (
    <button
      className={`character-button ${reaction ? 'character-reacting' : ''}`}
      onClick={hello}
      aria-label={`${name} ko salaam karo`}
    >
      <span key={reaction} className="character-pose">
        <Avatar seed={seed} size={size} mood={reaction ? 'happy' : mood} />
      </span>
      {reaction > 0 && (
        <span className="character-bubble" aria-hidden="true">
          {seed % 2 ? 'he-he!' : 'hey!'}
        </span>
      )}
    </button>
  );
}
export function SoundToggle({ compact = false }: { compact?: boolean }) {
  const { data, save, announce } = useFinance(),
    feedback = data.feedback || defaultFeedback;
  return (
    <button
      className={compact ? 'sound-toggle' : 'settings-row'}
      aria-label={feedback.sound ? 'Awaaz band karo' : 'Awaaz kholo'}
      aria-pressed={feedback.sound}
      onClick={() => {
        const next = { ...feedback, sound: !feedback.sound };
        try {
          save({ ...data, feedback: next }, '');
          if (next.sound && !playFeedback('hello', next, 63))
            announce('Is browser mein awaaz nahi chalti.');
        } catch (e) {
          announce((e as Error).message);
        }
      }}
    >
      <Icon name={feedback.sound ? 'sound' : 'muted'} size={compact ? 19 : 20} />
      {!compact && (
        <>
          <span>Awaaz</span>
          <small>{feedback.sound ? 'Chalu' : 'Band'}</small>
        </>
      )}
    </button>
  );
}
