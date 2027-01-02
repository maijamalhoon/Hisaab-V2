import { useState, type CSSProperties, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { dateLabel, money, parseAmount, shiftMonth, today, type Category } from '../domain/model';
import {
  dropBill,
  dropCircle,
  payBill,
  payCircle,
  saveBill,
  saveCircle,
  takeCircle,
  type BillState,
  type CircleState,
} from '../domain/monthly';
import { Button, Dialog, Icon } from './ui';

const looks: [RegExp, string][] = [
  [/bijli|electric|light/i, 'bolt'],
  [/gas|sui/i, 'flame'],
  [/net|wifi|ptcl|fiber|cable/i, 'wifi'],
  [/mobile|package|sim|phone/i, 'phone'],
  [/school|fees|tuition|university|college/i, 'book'],
  [/bike|motor|car|gari|qist/i, 'bike'],
  [/kiraya|rent|ghar|maintenance/i, 'home'],
];
export const billIcon = (name: string) => looks.find(([word]) => word.test(name))?.[1] || 'ticket';
export const monthName = (month: string) =>
  new Date(month + '-01T00:00').toLocaleDateString('en-GB', { month: 'long' });
const when = (due: string, late: boolean) =>
  late ? `${dateLabel(due)} ko tha` : due === today() ? 'Aaj' : `${dateLabel(due)} tak`;

/** Writes a payment with one tap, and keeps the amount question for a bill that changes every month. */
export function usePay() {
  const { data, save, announce } = useFinance(),
    [asking, setAsking] = useState<BillState | null>(null);
  const attempt = (run: () => void) => {
    try {
      run();
    } catch (e) {
      announce((e as Error).message);
    }
  };
  return {
    asking,
    setAsking,
    bill: (s: BillState) =>
      s.bill.a
        ? attempt(() => {
            const last = s.bill.of && s.given + 1 >= s.bill.of;
            save(
              payBill(data, s.bill.id),
              last
                ? `${s.bill.name} ki sari qistein khatam!`
                : `${s.bill.name}: ${money(s.a)} diye`,
            );
          })
        : setAsking(s),
    circle: (s: CircleState) =>
      attempt(() =>
        save(payCircle(data, s.circle.id), `${s.circle.name}: ${money(s.circle.a)} daale`),
      ),
    take: (s: CircleState) =>
      attempt(() => save(takeCircle(data, s.circle.id), `${s.circle.name} mili: ${money(s.pot)}`)),
  };
}
export type Pay = ReturnType<typeof usePay>;

/** A ticket from the fair. Paying tears the stub off, and it stays torn until next month. */
function Ticket({
  icon,
  name,
  small,
  a,
  paid,
  late,
  stub,
  onOpen,
  onPay,
  share,
}: {
  icon: string;
  name: string;
  small: string;
  a: number;
  paid: boolean;
  late: boolean;
  stub: string;
  onOpen: () => void;
  onPay: () => void;
  /** How far an instalment has come, from 0 to 1. */
  share?: number;
}) {
  const [torn, setTorn] = useState(false);
  return (
    <li className="ticket" data-paid={paid || undefined} data-late={late || undefined}>
      <button className="ticket-main" onClick={onOpen}>
        <i className="ticket-icon">
          <Icon name={paid ? 'check' : icon} size={20} />
        </i>
        <span>
          <b>{name}</b>
          <small>{small}</small>
        </span>
        <b className="ticket-sum">{a ? money(a) : ''}</b>
        {share !== undefined && (
          <i className="ticket-share" aria-hidden="true">
            <i style={{ width: `${share * 100}%` }} />
          </i>
        )}
      </button>
      {!paid ? (
        <button
          className="ticket-stub"
          aria-label={`${name}: ${stub}`}
          onClick={() => {
            setTorn(true);
            onPay();
          }}
        >
          {stub}
        </button>
      ) : (
        torn && (
          <span className="ticket-stub is-torn" aria-hidden="true">
            {stub}
          </span>
        )
      )}
    </li>
  );
}
export function BillTicket({
  state: s,
  pay,
  onOpen,
}: {
  state: BillState;
  pay: Pay;
  onOpen: () => void;
}) {
  const { bill } = s,
    steps = bill.of ? `${s.given} / ${bill.of} qist` : '';
  return (
    <Ticket
      icon={billIcon(bill.name)}
      name={bill.name}
      small={[
        steps,
        s.over ? 'Khatam' : s.paid ? `${s.on ? dateLabel(s.on) : ''} ko diye` : when(s.due, s.late),
      ]
        .filter(Boolean)
        .join(' · ')}
      a={s.a}
      paid={s.paid}
      late={s.late}
      stub="Diya"
      share={bill.of ? s.given / bill.of : undefined}
      onOpen={onOpen}
      onPay={() => pay.bill(s)}
    />
  );
}
export function CircleTicket({
  state: s,
  pay,
  onOpen,
}: {
  state: CircleState;
  pay: Pay;
  onOpen: () => void;
}) {
  return (
    <Ticket
      icon="wheel"
      name={s.circle.name}
      small={`${s.paid} / ${s.circle.n} · ${s.clear ? 'Is mahine ki ho gayi' : when(s.due, s.late)}`}
      a={s.circle.a}
      paid={s.clear}
      late={s.late}
      stub="Daali"
      onOpen={onOpen}
      onPay={() => pay.circle(s)}
    />
  );
}

/** The committee as the big wheel of the fair: one cabin a month, and it moves on when I pay. */
export function Wheel({ state: s }: { state: CircleState }) {
  const { n, turn } = s.circle,
    r = 78,
    // The month to pay stands at the bottom, where people get on.
    spin = 180 - (Math.min(s.paid, n - 1) * 360) / n,
    size = Math.min(15, (Math.PI * r) / n - 2);
  return (
    <svg className="wheel" viewBox="0 0 200 212" role="img" aria-label={`${s.paid} / ${n} mahine`}>
      <path className="wheel-legs" d="M62 206 100 100l38 106M50 206h100" />
      <g className="wheel-turn" style={{ '--spin': `${spin}deg` } as CSSProperties}>
        <circle className="wheel-rim" cx="100" cy="100" r={r} />
        {Array.from({ length: n }, (_, i) => {
          const angle = (i * 360) / n,
            x = 100 + Math.sin((angle * Math.PI) / 180) * r,
            y = 100 - Math.cos((angle * Math.PI) / 180) * r,
            mine = turn === i + 1;
          return (
            <g key={i}>
              <path className="wheel-spoke" d={`M100 100 ${x} ${y}`} />
              <g
                className="wheel-cabin"
                data-paid={i < s.paid || undefined}
                data-mine={mine || undefined}
                data-next={i === s.paid || undefined}
                style={
                  {
                    '--spin': `${spin}deg`,
                    transformOrigin: `${x}px ${y}px`,
                  } as CSSProperties
                }
              >
                <circle cx={x} cy={y} r={mine ? size + 2 : size} />
                {mine ? (
                  <path
                    className="wheel-star"
                    transform={`translate(${x} ${y}) scale(${size / 15})`}
                    d="M0-10 3-3.500 10-3 4.500 1.500 6.500 9 0 5-6.500 9-4.500 1.500-10-3-3-3.500Z"
                  />
                ) : (
                  i < s.paid &&
                  size > 6 && (
                    <path
                      className="wheel-tick"
                      transform={`translate(${x} ${y}) scale(${size / 15})`}
                      d="M-6 0-1.500 4.500 6.500-4"
                    />
                  )
                )}
              </g>
            </g>
          );
        })}
      </g>
      <circle className="wheel-hub" cx="100" cy="100" r="31" />
      <text x="100" y="107">
        {s.paid}/{n}
      </text>
    </svg>
  );
}
export function CircleCard({
  state: s,
  pay,
  onOpen,
}: {
  state: CircleState;
  pay: Pay;
  onOpen: () => void;
}) {
  const { circle } = s,
    turnMonth = circle.turn ? monthName(shiftMonth(circle.from, circle.turn - 1)) : '';
  return (
    <article className="circle" data-over={s.over || undefined}>
      <header>
        <h3>{circle.name}</h3>
        <button className="review-icon-button" aria-label={`${circle.name} badlo`} onClick={onOpen}>
          <Icon name="edit" size={18} />
        </button>
      </header>
      <Wheel state={s} />
      <dl>
        <div>
          <dt>Har mahine</dt>
          <dd>{money(circle.a)}</dd>
        </div>
        <div>
          <dt>{s.inside < 0 ? 'Abhi aur dena hai' : 'Mere andar hain'}</dt>
          <dd>{money(Math.abs(s.inside))}</dd>
        </div>
        <div>
          <dt>{s.taken ? 'Mil gayi' : circle.turn ? `Meri bari, ${turnMonth}` : 'Kul milegi'}</dt>
          <dd>{money(s.pot)}</dd>
        </div>
      </dl>
      {s.over ? (
        <p className="circle-over">Committee poori hui</p>
      ) : (
        <div className="circle-acts">
          {s.mine && (
            <Button tone="mint" icon="check" onClick={() => pay.take(s)}>
              Meri bari, {money(s.pot)} mil gaye
            </Button>
          )}
          {s.paid < circle.n && (
            <Button tone={s.mine || s.clear ? 'quiet' : 'mint'} onClick={() => pay.circle(s)}>
              {s.clear
                ? `${monthName(shiftMonth(circle.from, s.paid))} ki abhi daal do`
                : `${monthName(shiftMonth(circle.from, s.paid))} ki daal di`}
            </Button>
          )}
          {!circle.turn && !s.taken && (
            <Button tone="quiet" onClick={() => pay.take(s)}>
              Committee mil gayi
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

/** A bill that is different each time asks one thing: how much this time. */
export function AmountSheet({ state: s, onClose }: { state: BillState; onClose: () => void }) {
  const { data, save } = useFinance(),
    [amount, setAmount] = useState(''),
    [error, setError] = useState('');
  const before = [...data.sp].reverse().find((x) => x.h === s.bill.id);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    try {
      const a = parseAmount(amount);
      save(payBill(data, s.bill.id, a), `${s.bill.name}: ${money(a)} diye`);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Dialog title={`${s.bill.name} kitna aaya?`} onClose={onClose}>
      <form className="record-form" onSubmit={submit}>
        <label className="split-sum">
          <span>{before ? `Pichli dafa ${money(before.a)}` : 'Raqam'}</span>
          <span>
            Rs
            <input
              inputMode="decimal"
              autoComplete="off"
              aria-label="Raqam"
              maxLength={12}
              value={amount}
              data-autofocus="true"
              onChange={(e) => {
                setAmount(e.target.value.replace(/[^\d.]/g, ''));
                setError('');
              }}
            />
          </span>
        </label>
        {error && (
          <p className="review-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="review-dialog-footer">
          <Button type="submit" icon="check" disabled={!amount}>
            Diya
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

const ready: [name: string, c: Category][] = [
  ['Bijli', 'bills'],
  ['Gas', 'bills'],
  ['Internet', 'bills'],
  ['Kiraya', 'home'],
  ['School fees', 'other'],
  ['Mobile', 'bills'],
  ['Qist', 'other'],
  ['Committee', 'other'],
];
export type Editing = { bill?: BillState; circle?: CircleState; kind?: string };
export function MonthlySheet({ editing, onClose }: { editing: Editing; onClose: () => void }) {
  const { data, save } = useFinance(),
    { bill, circle } = editing,
    old = !!bill || !!circle;
  const [kind, setKind] = useState(
      circle ? 'Committee' : bill ? (bill.bill.of ? 'Qist' : bill.bill.name) : editing.kind || '',
    ),
    [f, setF] = useState({
      name: bill?.bill.name || circle?.circle.name || editing.kind || '',
      amount: String((bill?.bill.a || circle?.circle.a || 0) / 100 || ''),
      day: bill?.bill.day || circle?.circle.day || Number(today().slice(8)),
      of: bill?.bill.of ? String(bill.bill.of) : '',
      done: bill?.bill.of ? String(bill.bill.done || 0) : '',
      people: circle ? String(circle.circle.n) : '',
      turn: circle?.circle.turn ? String(circle.circle.turn) : '',
      from: circle?.circle.from || today().slice(0, 7),
      paid: circle ? String(circle.paid) : '',
    }),
    [error, setError] = useState('');
  const set = (patch: Partial<typeof f>) => {
    setF((now) => ({ ...now, ...patch }));
    setError('');
  };
  const isCircle = kind === 'Committee',
    isQist = kind === 'Qist',
    digits = (text: string) => text.replace(/\D/g, '').slice(0, 3);
  const finish = (run: () => void) => {
    try {
      run();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    finish(() => {
      if (isCircle) {
        // An untouched count stays as it is, so renaming never moves money.
        const paid = circle && f.paid === String(circle.paid) ? undefined : f.paid || '0';
        save(
          saveCircle(data, {
            id: circle?.circle.id,
            name: f.name,
            amount: f.amount,
            people: f.people,
            day: f.day,
            from: f.from,
            turn: f.turn,
            paid,
          }),
          old ? 'Badal diya' : `${f.name.trim()} lag gayi`,
        );
      } else
        save(
          saveBill(data, {
            id: bill?.bill.id,
            name: f.name,
            amount: f.amount,
            day: f.day,
            c: bill?.bill.c || ready.find(([name]) => name === kind)?.[1] || 'other',
            of: isQist ? f.of || '0' : '',
            done: isQist ? f.done || '0' : '',
          }),
          old ? 'Badal diya' : `${f.name.trim()} lag gaya`,
        );
    });
  };
  const day = (label: string) => (
    <label className="review-field">
      {label}
      <select value={f.day} onChange={(e) => set({ day: Number(e.target.value) })}>
        {Array.from({ length: 31 }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1} tareekh
          </option>
        ))}
      </select>
    </label>
  );
  const number = (
    label: string,
    key: 'of' | 'done' | 'people' | 'turn' | 'paid',
    hint: string,
    required = false,
  ) => (
    <label className="review-field">
      {label}
      <input
        inputMode="numeric"
        autoComplete="off"
        placeholder={hint}
        required={required}
        value={f[key]}
        onChange={(e) => set({ [key]: digits(e.target.value) })}
      />
    </label>
  );
  return (
    <Dialog
      title={old ? `${f.name || 'Yeh'} badlo` : 'Har mahine kya dena hota hai?'}
      dirty={!old && !!f.amount}
      onClose={onClose}
    >
      <form className="record-form" tabIndex={-1} data-autofocus onSubmit={submit}>
        {!old && (
          <div className="ready-row" role="group" aria-label="Qism">
            {ready.map(([name]) => (
              <button
                key={name}
                type="button"
                aria-pressed={kind === name}
                onClick={() => {
                  setKind(name);
                  set({ name: name === 'Qist' ? '' : name });
                }}
              >
                <Icon name={name === 'Committee' ? 'wheel' : billIcon(name)} size={24} />
                {name}
              </button>
            ))}
          </div>
        )}
        {(kind || old) && (
          <>
            <label className="review-field">
              {isQist ? 'Kis cheez ki qist' : 'Naam'}
              <input
                required
                autoComplete="off"
                maxLength={40}
                placeholder={isQist ? 'Bike' : ''}
                value={f.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </label>
            <div className="field-pair">
              <label className="review-field">
                {isCircle || isQist ? 'Har mahine kitna' : 'Kitna, agar fix hai'}
                <input
                  inputMode="decimal"
                  autoComplete="off"
                  required={isCircle || isQist}
                  placeholder={isCircle ? '10000' : isQist ? '8500' : 'Har dafa alag'}
                  maxLength={12}
                  value={f.amount}
                  onChange={(e) => set({ amount: e.target.value.replace(/[^\d.]/g, '') })}
                />
              </label>
              {day('Kab tak')}
            </div>
            {isQist && (
              <div className="field-pair">
                {number('Kul kitni qistein', 'of', '12', true)}
                {number('Kitni de chuke', 'done', '0')}
              </div>
            )}
            {isCircle && (
              <>
                <div className="field-pair">
                  {number('Kitne log hain', 'people', '10', true)}
                  {number('Meri bari, agar pata hai', 'turn', '4')}
                </div>
                <div className="field-pair">
                  <label className="review-field">
                    Pehla mahina
                    <input
                      type="month"
                      required
                      value={f.from}
                      onChange={(e) => set({ from: e.target.value })}
                    />
                  </label>
                  {number('Kitni de chuke', 'paid', '0')}
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p className="review-form-error" role="alert">
            {error}
          </p>
        )}
        {(kind || old) && (
          <div className="review-dialog-footer">
            {old && (
              <Button
                type="button"
                tone="quiet danger"
                icon="trash"
                onClick={() =>
                  finish(() =>
                    save(
                      bill ? dropBill(data, bill.bill.id) : dropCircle(data, circle!.circle.id),
                      `${f.name} hata diya`,
                    ),
                  )
                }
              >
                Hatao
              </Button>
            )}
            <Button type="submit" icon="check">
              {old ? 'Save' : 'Laga do'}
            </Button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
