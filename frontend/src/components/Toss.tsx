import { useEffect, useRef, useState, type PointerEvent as Press, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFinance } from '../data/context';
import { defaultFeedback, playFeedback } from '../data/feedback';
import {
  accountBalance,
  hasRecords,
  incomeTotal,
  money,
  spendingTotal,
  today,
  type Snapshot,
} from '../domain/model';
import {
  gullaks,
  isPlace,
  pocketAccount,
  toss,
  tossLine,
  type Landed,
  type Toss,
} from '../domain/toss';
import { nickname, Playground, SEATS, short, type Rider } from './Playground';
import { Newcomer, PocketSheet, WhySheet } from './TossSheets';
import { Paper, Thing } from './Things';
import { FirstMinute, type First } from './FirstMinute';
import { Kites } from './Kites';
import { SplitSheet, type SplitStart } from './SplitSheet';
import { Avatar, Icon } from './ui';

const notes = [100, 500, 1000, 5000];
/** Two notes on the same person within this time are one record, the way you count out money. */
const SAME_HAND = 4000;
export interface Last {
  base: Snapshot;
  args: Toss;
  id: string;
  landed: Landed;
  name: string;
  at: number;
}
/** Lets the written line, which can be opened from any screen, hand its note to the scene when that is showing. */
export type Catcher = RefObject<((t: Toss | { hold: number }) => void) | null>;

type Spot = { x: number; y: number };
const middle = (node: Element): Spot => {
  const r = node.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function looseNote(paper: Element) {
  const loose = document.createElement('div');
  loose.className = 'note-loose';
  loose.append(paper.cloneNode(true));
  document.body.append(loose);
  return loose;
}
/** The note travels first and the record is written when it lands, so the seesaw answers the landing. */
function fly(paper: Element | null, from: Spot, to: Spot, done: () => void) {
  if (!paper || typeof paper.animate !== 'function' || calm()) return done();
  const loose = looseNote(paper),
    lift = 46 + Math.abs(to.x - from.x) * 0.12,
    at = (x: number, y: number, turn: number, scale: number) =>
      `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale})`;
  let over = false;
  const land = () => {
    if (over) return;
    over = true;
    loose.remove();
    done();
  };
  const steps = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return {
      transform: at(
        from.x + (to.x - from.x) * t,
        from.y + (to.y - from.y) * t - 4 * lift * t * (1 - t),
        (to.x > from.x ? 1 : -1) * 200 * t,
        1 - 0.58 * t,
      ),
    };
  });
  loose.animate(steps, { duration: 380, easing: 'cubic-bezier(.3,.1,.5,1)' }).onfinish = land;
  setTimeout(land, 600); // A hidden tab may never finish the animation. The record must still be written.
}
/** Who a released note was meant for: under the finger first, then along the throw, then close by. */
export function aim(at: Spot, speed: Spot, targets: { id: string; x: number; y: number }[]) {
  const far = (t: Spot) => Math.hypot(t.x - at.x, t.y - at.y),
    nearest = (reach: number) =>
      targets.filter((t) => far(t) < reach).sort((a, b) => far(a) - far(b))[0]?.id,
    fast = Math.hypot(speed.x, speed.y);
  const under = nearest(44);
  if (under) return under;
  if (fast > 0.42 && speed.y < -0.2) {
    const along = targets
      .map((t) => {
        const dx = t.x - at.x,
          dy = t.y - at.y,
          ahead = (dx * speed.x + dy * speed.y) / fast;
        return {
          id: t.id,
          ahead,
          off: Math.abs(dx * speed.y - dy * speed.x) / fast + ahead * 0.05,
        };
      })
      .filter((t) => t.ahead > 0 && t.off < 120)
      .sort((a, b) => a.off - b.off)[0];
    if (along) return along.id;
  }
  return nearest(84);
}

export function TossScene({
  riders,
  get,
  owe,
  catcher,
}: {
  riders: Rider[];
  get: number;
  owe: number;
  catcher?: Catcher;
}) {
  const { data, save, demo } = useFinance(),
    navigate = useNavigate();
  const [way, setWay] = useState<'out' | 'in'>('out'),
    [held, setHeld] = useState(0),
    [custom, setCustom] = useState(0),
    [away, setAway] = useState(0),
    [last, setLast] = useState<Last | null>(null),
    [hit, setHit] = useState<{ id: string; count: number } | null>(null),
    [line, setLine] = useState(''),
    [sheet, setSheet] = useState<'why' | 'pocket' | null>(null),
    [guest, setGuest] = useState<Toss | null>(null),
    [split, setSplit] = useState<SplitStart | null>(null),
    [thrown, setThrown] = useState(false),
    [asked, setAsked] = useState<First | null>({ name: '', rupees: '', way: 'out' });
  const root = useRef<HTMLDivElement>(null),
    now = useRef({ data, save, last }),
    mine = useRef(false);
  now.current = { ...now.current, data, save };
  useEffect(() => {
    // A change made anywhere else ends the chance to add to, or take back, the last note.
    if (mine.current) mine.current = false;
    else {
      now.current.last = null;
      setLast(null);
    }
  }, [data]);
  const month = today().slice(0, 7),
    account = pocketAccount(data),
    balance = account ? accountBalance(data, account.id) : 0,
    told = !!account && balance >= 0 && (balance > 0 || account.open > 0),
    saved = gullaks(data).reduce((sum, g) => sum + accountBalance(data, g.id), 0);
  const latest = (id: string) =>
    data.tx.reduce((date, t) => (t.pid === id && t.d > date ? t.d : date), '');
  const heavy = (side: number) =>
    riders
      .filter((r) => r.balance * side > 0)
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
      .slice(0, SEATS);
  const seated = new Set([...heavy(1), ...heavy(-1)].map((r) => r.id)),
    bench = data.people
      .filter((p) => !seated.has(p.id))
      .map((p) => ({ ...p, rider: riders.find((r) => r.id === p.id), latest: latest(p.id) }))
      .sort((a, b) => b.latest.localeCompare(a.latest))
      .slice(0, 12),
    names = data.people.map((p) => p.name);
  const late = riders.filter((r) => r.late && r.balance > 0),
    fresh = !thrown && (demo || data.tx.length + data.sp.length < 3),
    // The first note calls for attention only while there is nothing written yet.
    calling = !thrown && !held && (demo || !hasRecords(data));

  const write = (base: Snapshot, args: Toss, id: string) => {
    try {
      const landed = toss(base, args, id),
        name = landed.next.people.find((p) => p.id === landed.to)?.name.split(' ')[0] || '';
      mine.current = true;
      now.current.save(landed.next, '');
      const next = { base, args, id, landed, name, at: performance.now() };
      now.current = { ...now.current, data: landed.next, last: next };
      setLast(next);
      setLine('');
      setThrown(true);
      setHit((old) => ({ id: landed.to, count: (old?.count || 0) + 1 }));
      playFeedback(
        landed.whole ? 'settled' : 'saved',
        data.feedback || defaultFeedback,
        landed.next.people.find((p) => p.id === landed.to)?.seed,
      );
    } catch (e) {
      mine.current = false;
      setLine(e instanceof Error ? e.message : 'Save nahi hua. Dobara koshish karein.');
    }
  };
  const land = (args: Toss) => {
    const before = now.current.last;
    if (
      before &&
      args.to &&
      before.args.to === args.to &&
      before.args.way === args.way &&
      !args.why &&
      performance.now() - before.at < SAME_HAND
    )
      write(before.base, { ...before.args, a: before.args.a + args.a }, before.id);
    else write(now.current.data, args, crypto.randomUUID());
  };
  const undo = () => {
    if (!last) return;
    mine.current = true;
    save(last.base, '');
    now.current = { ...now.current, data: last.base, last: null };
    setLast(null);
    setLine('Wapas ho gaya, jaisa pehle tha');
    playFeedback('undo', data.feedback || defaultFeedback);
  };
  const find = (selector: string) => root.current?.querySelector(selector) || null;
  /** Sends a note to someone. Going out it flies from the hand; coming in it flies from them to the pocket. */
  const send = (to: string, rupees: number, from?: Spot, more: Partial<Toss> = {}) => {
    const args: Toss = { way: more.way || way, a: Math.round(rupees * 100), ...more },
      target = find(`[data-drop="${to}"]`),
      paper = find(`[data-note="${rupees}"] .paper`) || find('[data-note] .paper'),
      pocket = find('.toss-pocket');
    setHeld(0);
    setCustom(0);
    setSheet(null);
    if (args.way === 'out' && !from) setAway(rupees);
    const start =
        from || (find(`[data-note="${rupees}"]`) && middle(find(`[data-note="${rupees}"]`)!)),
      there = target && middle(target),
      home = pocket && middle(pocket);
    const done = () => {
      setAway(0);
      if (to === 'baanto') setSplit({ a: args.a });
      else if (to === 'naya' && !args.name) setGuest(args);
      else land(to === 'naya' ? args : { ...args, to });
    };
    if (!there || !home) return done();
    if (args.way === 'out') fly(paper, start || home, there, done);
    else fly(paper, there, home, done);
  };
  const arrive = useRef(send);
  arrive.current = send;
  useEffect(() => {
    if (!catcher) return;
    catcher.current = (t) => {
      if ('hold' in t) {
        setCustom(t.hold);
        setHeld(t.hold);
        return;
      }
      setWay(t.way);
      arrive.current(t.to || 'naya', t.a / 100, undefined, t);
    };
    return () => {
      catcher.current = null;
    };
  }, [catcher]);

  /* ---------- Pick up, aim, throw ---------- */
  const drag = useRef<{
    id: number;
    rupees: number;
    from: Spot;
    at: Spot;
    speed: Spot;
    time: number;
    loose?: HTMLElement;
    aimed?: string;
  } | null>(null);
  const targets = () =>
    [...(root.current?.querySelectorAll<HTMLElement>('[data-drop]') || [])].map((node) => ({
      id: node.dataset.drop!,
      ...middle(node),
    }));
  const light = (id?: string) =>
    root.current
      ?.querySelectorAll<HTMLElement>('[data-drop]')
      .forEach((node) => node.toggleAttribute('data-aim', node.dataset.drop === id));
  const down = (e: Press<HTMLButtonElement>, rupees: number) => {
    if (e.button || drag.current) return;
    const at = { x: e.clientX, y: e.clientY };
    drag.current = {
      id: e.pointerId,
      rupees,
      from: at,
      at,
      speed: { x: 0, y: 0 },
      time: e.timeStamp,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* A pointer that is already gone has nothing to capture; its release never comes. */
    }
  };
  const move = (e: Press<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const at = { x: e.clientX, y: e.clientY },
      time = Math.max(1, e.timeStamp - d.time);
    d.speed = {
      x: d.speed.x * 0.6 + ((at.x - d.at.x) / time) * 0.4,
      y: d.speed.y * 0.6 + ((at.y - d.at.y) / time) * 0.4,
    };
    d.at = at;
    d.time = e.timeStamp;
    if (!d.loose) {
      if (Math.hypot(at.x - d.from.x, at.y - d.from.y) < 8) return;
      const paper = e.currentTarget.querySelector('.paper');
      if (!paper) return;
      d.loose = looseNote(paper);
      setAway(d.rupees);
      setHeld(0);
    }
    const lean = Math.max(-26, Math.min(26, d.speed.x * 30));
    d.loose.style.transform = `translate(${at.x}px, ${at.y - 30}px) rotate(${lean}deg) scale(1.06)`;
    const moved = Math.hypot(at.x - d.from.x, at.y - d.from.y);
    d.aimed = moved > 60 ? aim({ x: at.x, y: at.y - 14 }, { x: 0, y: 0 }, targets()) : undefined;
    light(d.aimed);
  };
  const up = (e: Press<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    light();
    if (!d.loose) return; // A tap: the click that follows picks the note up.
    d.loose.remove();
    const still = e.timeStamp - d.time > 90,
      speed = still ? { x: 0, y: 0 } : d.speed,
      moved = Math.hypot(d.at.x - d.from.x, d.at.y - d.from.y),
      to =
        e.type === 'pointerup' && (moved > 60 || speed.y < -0.42)
          ? aim({ x: d.at.x, y: d.at.y - 14 }, speed, targets())
          : undefined;
    suppress.current = true;
    setTimeout(() => (suppress.current = false), 60);
    if (to) send(to, d.rupees, { x: d.at.x, y: d.at.y - 30 });
    else {
      setAway(0);
      if (moved > 60) setLine('Kisi ke paas le ja kar chhoro');
    }
  };
  const suppress = useRef(false);
  const pick = (rupees: number) => {
    if (suppress.current) return;
    setLine('');
    setHeld((old) => (old === rupees ? 0 : rupees));
  };
  const touch = (id: string) => {
    if (held) return send(id, held);
    if (id === 'baanto') return setSplit({});
    if (id === 'naya') return setLine('Is par koi note phenko, naya dost aa jayega');
    if (isPlace(id)) return navigate(id === 'kharcha' ? '/app/spending' : '/app/accounts');
    navigate(`/app/people/${id}`);
  };
  /* ---------- The first minute: one question, answered on the seesaw while it is being typed ---------- */
  const first = demo || hasRecords(data) ? null : asked,
    firstSeed = [...(first?.name || '')].reduce((n, c) => (n * 7 + c.charCodeAt(0)) % 997, 3),
    firstPaisa = Math.round(Number(first?.rupees || 0) * 100),
    lent = first?.way !== 'in';
  const begin = () => {
    if (!first) return;
    const snap = now.current.data,
      cash = account || { id: crypto.randomUUID(), name: 'Cash', type: 'cash' as const, open: 0 };
    setAsked(null);
    // An old loan left the pocket long ago, so today’s cash does not pay for it.
    write(
      {
        ...snap,
        accts: [
          { ...cash, open: cash.open + (lent ? firstPaisa : 0) },
          ...snap.accts.filter((a) => a.id !== cash.id),
        ],
        la: cash.id,
      },
      { way: first.way, a: firstPaisa, name: first.name.trim(), seed: firstSeed },
      crypto.randomUUID(),
    );
  };
  const place = (id: string, label: string, amount: number | null, art: React.ReactNode) => (
    <button
      key={id}
      className="toss-who"
      data-drop={id}
      aria-label={
        held
          ? `${label}: ${money(held * 100)} yahan`
          : amount === null
            ? label
            : `${label}, ${money(Math.abs(amount))}`
      }
      onClick={() => touch(id)}
    >
      <span key={hit?.id === id ? hit.count : 0} className={hit?.id === id ? 'is-hit' : ''}>
        {art}
      </span>
      <b>{label}</b>
      <small>{amount === null ? '' : short(amount)}</small>
    </button>
  );
  const said = last && !line;
  return (
    <div
      className={`toss ${held ? 'is-holding' : ''}`}
      data-way={way}
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && held) setHeld(0);
      }}
    >
      <Playground
        scene
        riders={
          first?.name.trim()
            ? [
                {
                  id: 'pehla',
                  name: first.name,
                  seed: firstSeed,
                  balance: (lent ? 1 : -1) * Math.max(firstPaisa, 1),
                },
              ]
            : riders
        }
        get={first && lent ? firstPaisa : get}
        owe={first && !lent ? firstPaisa : owe}
        hit={hit}
        onRider={held ? (r) => send(r.id, held) : undefined}
        above={!first && <Kites data={data} />}
      >
        {first ? (
          <FirstMinute
            first={first}
            onChange={setAsked}
            onDone={begin}
            onSkip={() => setAsked(null)}
          />
        ) : (
          <>
            <div className="toss-bench">
              {place(
                'kharcha',
                way === 'out' ? 'Kharcha' : 'Kamai',
                way === 'out' ? spendingTotal(data, month) : incomeTotal(data, month),
                <Thing name={way === 'out' ? 'kharcha' : 'kamai'} />,
              )}
              {place('gullak', 'Gullak', saved, <Thing name="gullak" />)}
              {way === 'out' && place('baanto', 'Baanto', null, <Thing name="baanto" />)}
              {place(
                'naya',
                'Naya',
                null,
                <i className="toss-new">
                  <Icon name="plus" size={24} />
                </i>,
              )}
              {bench.map((p) =>
                place(
                  p.id,
                  nickname(p.name, names),
                  p.rider ? p.rider.balance : null,
                  <Avatar seed={p.seed} size={48} mood={hit?.id === p.id ? 'happy' : 'ok'} />,
                ),
              )}
            </div>
            <div className="toss-line" role="status">
              {said ? (
                <p key={`${last.id}-${last.landed.a}-${last.landed.why}`}>
                  {tossLine(last.landed, last.name)}
                </p>
              ) : line ? (
                <p key={line}>{line}</p>
              ) : held ? (
                <p>
                  {way === 'out'
                    ? 'Ab jahan gaya, us par tap karo'
                    : 'Ab jahan se aaya, us par tap karo'}
                </p>
              ) : late.length && !fresh ? (
                <Link
                  to={late.length === 1 ? `/app/people/${late[0].id}` : '/app/people?filter=late'}
                >
                  {late.length === 1
                    ? `${late[0].name.split(' ')[0]} late hai`
                    : `${late.length} log late hain`}
                  <Icon name="chevron" size={16} />
                </Link>
              ) : (
                <p>
                  {way === 'out'
                    ? 'Paisa jahan gaya, note wahan phenko'
                    : 'Paisa jahan se aaya, note us par rakho'}
                </p>
              )}
              {said && (
                <>
                  <button onClick={() => setSheet('why')}>
                    {last.landed.why || last.args.d
                      ? 'Badlo'
                      : isPlace(last.landed.to) && last.landed.to === 'gullak'
                        ? 'Kahan?'
                        : last.landed.draft.type === 'income'
                          ? 'Kahan se?'
                          : 'Kis liye?'}
                  </button>
                  <button onClick={undo}>Undo</button>
                </>
              )}
            </div>
            <div className={`toss-notes ${calling ? 'is-calling' : ''}`}>
              {notes.map((rupees) => (
                <button
                  key={rupees}
                  className={`toss-note ${away === rupees ? 'is-away' : ''}`}
                  data-note={rupees}
                  aria-pressed={held === rupees}
                  aria-label={`${rupees.toLocaleString('en-IN')} ka note`}
                  onPointerDown={(e) => down(e, rupees)}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                  onClick={() => pick(rupees)}
                >
                  <Paper rupees={rupees} />
                </button>
              ))}
              {custom ? (
                <button
                  className={`toss-note ${away === custom ? 'is-away' : ''}`}
                  data-note={custom}
                  aria-pressed={held === custom}
                  aria-label={`${custom.toLocaleString('en-IN')} ka note`}
                  onPointerDown={(e) => down(e, custom)}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={up}
                  onClick={() => (held === custom ? (setHeld(0), setCustom(0)) : pick(custom))}
                >
                  <Paper rupees={custom} />
                </button>
              ) : null}
            </div>
            <div className="toss-pocket">
              <div className="toss-way" role="group" aria-label="Paisa kis taraf gaya">
                {(
                  [
                    ['out', 'Maine diye', 'up'],
                    ['in', 'Mujhe mile', 'down'],
                  ] as const
                ).map(([id, label, icon]) => (
                  <button
                    key={id}
                    aria-pressed={way === id}
                    onClick={() => {
                      setWay(id);
                      setLine('');
                    }}
                  >
                    <Icon name={icon} size={18} />
                    {label}
                  </button>
                ))}
              </div>
              <button className="toss-cash" onClick={() => setSheet('pocket')}>
                <small>{account?.name || 'Cash'}</small>
                <b>{told ? money(balance) : 'Kitna hai?'}</b>
              </button>
            </div>
          </>
        )}
      </Playground>
      {sheet === 'why' && last && (
        <WhySheet
          last={last}
          onChange={(patch) => write(last.base, { ...last.args, ...patch }, last.id)}
          onClose={() => setSheet(null)}
        />
      )}
      {split && <SplitSheet start={split} onClose={() => setSplit(null)} />}
      {sheet === 'pocket' && <PocketSheet onClose={() => setSheet(null)} />}
      {guest && (
        <Newcomer
          amount={guest.a}
          way={guest.way}
          onClose={() => setGuest(null)}
          onDone={(who) => {
            setGuest(null);
            land({ ...guest, ...who });
          }}
        />
      )}
    </div>
  );
}
