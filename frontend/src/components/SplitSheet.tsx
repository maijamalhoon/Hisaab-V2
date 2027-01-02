import { useState, type CSSProperties, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { money, parseAmount, personBalance } from '../domain/model';
import { whatsapp } from '../domain/share';
import { ME, shares, splitBill, type Split } from '../domain/split';
import { spendReasons } from '../domain/toss';
import { Thing } from './Things';
import { Avatar, Button, Dialog, Icon } from './ui';

export interface SplitStart {
  /** Paisa. */
  a?: number;
  heads?: string[];
  why?: string;
}
const reasons = ['Khana', 'Petrol', 'Safar', 'Ghar', 'Bill', 'Shopping'];
const first = (name: string) => name.trim().split(/\s+/)[0];

/** The bill is a pizza. Everyone who was there takes a slice as big as what they owe. */
function Pizza({
  parts,
  face,
  done,
}: {
  parts: [id: string, part: number][];
  face: (id: string, size: number) => React.ReactNode;
  done: boolean;
}) {
  const whole = parts.reduce((sum, [, part]) => sum + part, 0) || 1,
    size = Math.max(26, 62 - parts.length * 4);
  let turn = -Math.PI / 2 - (parts.length > 1 ? (Math.PI * parts[0][1]) / whole : 0);
  const at = (angle: number, r: number) =>
    `${(100 + Math.cos(angle) * r).toFixed(2)} ${(100 + Math.sin(angle) * r).toFixed(2)}`;
  const slices = parts.map(([id, part]) => {
    const from = turn,
      wide = (part / whole) * Math.PI * 2;
    turn += wide;
    return { id, part, from, to: turn, mid: from + wide / 2, wide };
  });
  return (
    <div className="pizza" key={parts.length} data-done={done || undefined} aria-hidden="true">
      <svg viewBox="0 0 200 200">
        {slices.map((s, i) => {
          const shape = (r: number) =>
            s.wide > 6.28
              ? `M${at(0, r)}A${r} ${r} 0 1 1 ${at(Math.PI, r)}A${r} ${r} 0 1 1 ${at(0, r)}Z`
              : `M100 100L${at(s.from, r)}A${r} ${r} 0 ${s.wide > Math.PI ? 1 : 0} 1 ${at(s.to, r)}Z`;
          return (
            <g
              key={s.id}
              style={
                {
                  '--x': `${Math.cos(s.mid) * 1}`,
                  '--y': `${Math.sin(s.mid) * 1}`,
                  '--i': i,
                } as CSSProperties
              }
            >
              <path d={shape(94)} fill="#D9813A" />
              <path d={shape(84)} fill="#FFD04A" />
              {[-0.3, 0.3].map((by) => (
                <circle
                  key={by}
                  cx={100 + Math.cos(s.mid + s.wide * by) * 74}
                  cy={100 + Math.sin(s.mid + s.wide * by) * 74}
                  r={Math.min(6, 2 + s.wide * 3)}
                  fill="#E5483B"
                />
              ))}
            </g>
          );
        })}
      </svg>
      {slices.map((s, i) => (
        <span
          key={s.id}
          style={
            {
              left: `${50 + (s.wide > 6.28 ? 0 : Math.cos(s.mid) * 27)}%`,
              top: `${50 + (s.wide > 6.28 ? 0 : Math.sin(s.mid) * 27)}%`,
              '--x': `${Math.cos(s.mid)}`,
              '--y': `${Math.sin(s.mid)}`,
              '--i': i,
            } as CSSProperties
          }
        >
          {face(s.id, size)}
        </span>
      ))}
    </div>
  );
}

export function SplitSheet({ start = {}, onClose }: { start?: SplitStart; onClose: () => void }) {
  const { data, save, undo } = useFinance();
  const [amount, setAmount] = useState(start.a ? String(start.a / 100) : ''),
    [heads, setHeads] = useState<string[]>([ME, ...(start.heads || [])]),
    [fresh, setFresh] = useState<NonNullable<Split['fresh']>>([]),
    [naming, setNaming] = useState<string | null>(null),
    [payer, setPayer] = useState(ME),
    [why, setWhy] = useState(start.why && start.why in spendReasons ? start.why : 'Khana'),
    [own, setOwn] = useState<Record<string, string> | null>(null),
    [error, setError] = useState(''),
    [done, setDone] = useState<{ text: string; told: string; owed: boolean } | null>(null);
  const latest = (id: string) =>
      data.tx.reduce((date, t) => (t.pid === id && t.d > date ? t.d : date), ''),
    [order] = useState(() =>
      [...data.people].sort(
        (a, b) =>
          Number(heads.includes(b.id)) - Number(heads.includes(a.id)) ||
          latest(b.id).localeCompare(latest(a.id)),
      ),
    ),
    everyone = [...fresh, ...order],
    nameOf = (id: string) =>
      id === ME ? 'Main' : first(everyone.find((p) => p.id === id)?.name || ''),
    face = (id: string, size: number, happy = false) =>
      id === ME ? (
        <Thing name="main" size={size} />
      ) : (
        <Avatar seed={everyone.find((p) => p.id === id)?.seed} size={size} happy={happy} />
      );
  let total = 0;
  try {
    total = parseAmount(amount);
  } catch {
    // Still being typed.
  }
  const friends = heads.filter((id) => id !== ME),
    split: Split = {
      total,
      payer,
      heads,
      fresh,
      why,
      own: own
        ? Object.fromEntries(friends.map((id) => [id, Math.round(Number(own[id] || 0) * 100) || 0]))
        : undefined,
    };
  let part: Record<string, number> = {},
    wrong = '';
  if (total)
    try {
      part = shares(split);
    } catch (e) {
      wrong = (e as Error).message;
    }
  const mine = part[ME] || 0,
    theirs = friends.reduce((sum, id) => sum + (part[id] || 0), 0),
    equal = !own && friends.every((id) => part[id] === part[friends[0]]);
  const says = !friends.length
    ? 'Saath kaun tha? Chehre par tap karo'
    : !total
      ? `${heads.length} logon mein baantna hai`
      : wrong ||
        (payer !== ME
          ? `${nameOf(payer)} ko ${money(mine)} dena hai`
          : equal || friends.length === 1
            ? `${friends.length > 1 ? 'Har dost' : nameOf(friends[0])} se ${money(part[friends[0]])} lena hai`
            : `Doston se kul ${money(theirs)} lena hai`);
  const toggle = (id: string) => {
    setError('');
    setHeads((old) => (old.includes(id) ? old.filter((h) => h !== id) : [...old, id]));
    if (payer === id) setPayer(ME);
  };
  const join = () => {
    const name = naming?.trim();
    setNaming(null);
    if (!name) return;
    const known = everyone.find((p) => p.name.trim().toLowerCase() === name.toLowerCase());
    if (known) {
      if (!heads.includes(known.id)) toggle(known.id);
      return;
    }
    const id = crypto.randomUUID();
    setFresh((old) => [
      { id, name: name.slice(0, 40), seed: Math.floor(Math.random() * 1e8) + 1 },
      ...old,
    ]);
    setHeads((old) => [...old, id]);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (naming?.trim()) return join();
    try {
      parseAmount(amount);
      const result = splitBill(data, split),
        owed = payer === ME,
        // Someone I owed already: their share comes off that, so there is nothing to ask them for.
        less = owed ? friends.filter((id) => personBalance(data, id) < 0) : [],
        ask = theirs - less.reduce((sum, id) => sum + (part[id] || 0), 0),
        tight = (text: string) => text.replace(/Rs /g, 'Rs\u00a0');
      save(
        result.next,
        owed
          ? `${why} baant diya. ${money(theirs)} lena hai`
          : `${why} baant diya. ${nameOf(payer)} ko ${money(mine)} dena hai`,
      );
      setDone({
        owed,
        text: tight(
          owed
            ? [
                ask && `Doston se ${money(ask)} lena hai.`,
                ...less.map(
                  (id) => `${nameOf(id)} ke ${money(part[id] || 0)} purane udhaar se kat gaye.`,
                ),
                mine && `Aap ka hissa ${money(mine)}.`,
              ]
                .filter(Boolean)
                .join(' ')
            : `${nameOf(payer)} ko ${money(mine)} dena hai.`,
        ),
        told: [
          `${why}: ${money(total)}, ${heads.length} logon mein baanta.`,
          ...(equal && !less.length
            ? [`${friends.map(nameOf).join(', ')}: ${money(part[friends[0]])} har ek`]
            : friends.map(
                (id) =>
                  `${nameOf(id)}: ${money(part[id] || 0)}${less.includes(id) ? ', purane hisaab se kat gaye' : ''}`,
              )),
          ask ? 'Mujhe bhej dena, shukriya!' : '',
        ]
          .join('\n')
          .trim(),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const parts = heads
    .map((id): [string, number] => [id, total && !wrong ? part[id] || 0 : 1])
    .filter(([, p]) => p > 0);
  const pizza = <Pizza parts={parts} face={(id, size) => face(id, size, !!done)} done={!!done} />;
  if (done)
    return (
      <Dialog title="Baant diya" onClose={onClose}>
        <div className="split-done">
          {pizza}
          <p>{done.text}</p>
          {done.owed && (
            <a
              className="review-btn mint"
              data-autofocus="true"
              href={whatsapp(done.told)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
            >
              WhatsApp par doston ko batao
            </a>
          )}
          <div className="split-pair">
            <Button
              tone="quiet"
              onClick={() => {
                undo?.();
                onClose();
              }}
            >
              Undo
            </Button>
            <Button tone="secondary" icon="check" onClick={onClose}>
              Ho gaya
            </Button>
          </div>
        </div>
      </Dialog>
    );
  return (
    <Dialog title="Kharcha baanto" dirty={friends.length > 0 && !!amount} onClose={onClose}>
      <form className="record-form split" onSubmit={submit}>
        <div className="split-top">
          {pizza}
          <label className="split-sum">
            <span>Kul kitna tha?</span>
            <span>
              Rs
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder="3000"
                maxLength={12}
                value={amount}
                data-autofocus={start.a ? undefined : 'true'}
                onChange={(e) => {
                  setAmount(e.target.value.replace(/[^\d.]/g, ''));
                  setError('');
                }}
              />
            </span>
          </label>
          <p className="split-says" data-wrong={!!wrong || undefined} aria-live="polite">
            {says}
          </p>
        </div>
        <fieldset className="pick">
          <legend>Kaun kaun tha</legend>
          <div className="pick-faces">
            <label className="pick-face">
              <input type="checkbox" checked={heads.includes(ME)} onChange={() => toggle(ME)} />
              <span className="avatar">{face(ME, 54)}</span>
              <span>Main</span>
            </label>
            <button
              type="button"
              className="pick-face"
              onClick={() => setNaming((old) => (old === null ? '' : null))}
              aria-expanded={naming !== null}
            >
              <span className="pick-new">
                <Icon name="plus" size={24} />
              </span>
              <span>Naya</span>
            </button>
            {everyone.map((p) => (
              <label className="pick-face" key={p.id}>
                <input
                  type="checkbox"
                  checked={heads.includes(p.id)}
                  onChange={() => toggle(p.id)}
                />
                <Avatar seed={p.seed} size={54} happy={heads.includes(p.id)} />
                <span>{first(p.name)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {naming !== null && (
          <div className="split-new">
            <input
              aria-label="Naye dost ka naam"
              placeholder="Naam"
              maxLength={40}
              autoComplete="off"
              autoFocus
              value={naming}
              onChange={(e) => setNaming(e.target.value)}
            />
            <Button type="button" tone="secondary" disabled={!naming.trim()} onClick={join}>
              Jorho
            </Button>
          </div>
        )}
        {friends.length > 0 && (
          <>
            <fieldset className="pick">
              <legend>Paise kis ne diye</legend>
              <div className="due-row">
                {[ME, ...friends].map((id) => (
                  <button
                    key={id}
                    type="button"
                    className="pick-chip"
                    aria-pressed={payer === id}
                    onClick={() => setPayer(id)}
                  >
                    {id === ME ? 'Main ne' : `${nameOf(id)} ne`}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="pick">
              <legend>Kis liye</legend>
              <div className="due-row">
                {reasons.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="pick-chip"
                    aria-pressed={why === r}
                    onClick={() => setWhy(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </fieldset>
            {own ? (
              <fieldset className="split-own">
                <legend>Kis ka kitna</legend>
                {friends.map((id, i) => (
                  <label key={id}>
                    {face(id, 36)}
                    <span>{nameOf(id)}</span>
                    <input
                      autoFocus={i === 0}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      aria-label={`${nameOf(id)} ka hissa`}
                      value={own[id] ?? ''}
                      onChange={(e) =>
                        setOwn({ ...own, [id]: e.target.value.replace(/[^\d.]/g, '') })
                      }
                    />
                  </label>
                ))}
                {heads.includes(ME) && (
                  <p>
                    {face(ME, 36)}
                    <span>Main</span>
                    <b>{wrong ? '' : money(mine)}</b>
                  </p>
                )}
              </fieldset>
            ) : null}
            <button
              type="button"
              className="split-uneven"
              onClick={() =>
                setOwn(
                  own
                    ? null
                    : Object.fromEntries(
                        friends.map((id) => [id, part[id] ? String(part[id] / 100) : '']),
                      ),
                )
              }
            >
              {own ? 'Sab ka barabar karo' : 'Sab ka barabar nahi tha?'}
            </button>
          </>
        )}
        {error && (
          <p className="review-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="review-dialog-footer">
          <Button type="submit" icon="slice" disabled={!total || !friends.length || !!wrong}>
            Baant do
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
