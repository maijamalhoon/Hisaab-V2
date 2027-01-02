import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../data/context';
import { money } from '../domain/model';
import { billStates, circleStates, monthLeft } from '../domain/monthly';
import {
  AmountSheet,
  BillTicket,
  CircleCard,
  CircleTicket,
  MonthlySheet,
  usePay,
  type Editing,
} from '../components/Tickets';
import { ScreenHeader } from '../components/ScreenHeader';
import { ReminderSheet } from '../components/Reminders';
import { Button, Icon } from '../components/ui';

export function MonthlyPage() {
  const { data } = useFinance(),
    pay = usePay(),
    [editing, setEditing] = useState<Editing | null>(null),
    [bell, setBell] = useState(false),
    // Paying changes a ticket and never its place. The order is made afresh on the next visit.
    [order] = useState(() => [
      ...billStates(data).map((b) => b.bill.id),
      ...circleStates(data).map((c) => c.circle.id),
    ]),
    place = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length),
    bills = billStates(data).sort((a, b) => place(a.bill.id) - place(b.bill.id)),
    circles = circleStates(data).sort((a, b) => place(a.circle.id) - place(b.circle.id)),
    { left, waiting, done } = monthLeft(data),
    empty = !bills.length && !circles.length;
  return (
    <>
      <ScreenHeader
        title="Har mahine"
        back={['/app', 'Home']}
        side={
          !empty && (
            <>
              <button
                className="review-icon-button"
                aria-label="Tareekh par yaad dilao"
                onClick={() => setBell(true)}
              >
                <Icon name="bell" size={20} />
              </button>
              <button
                className="review-icon-button"
                aria-label="Naya lagao"
                onClick={() => setEditing({})}
              >
                <Icon name="plus" size={22} />
              </button>
            </>
          )
        }
      />
      {empty ? (
        <div className="month-empty">
          <div className="ready-row" role="group" aria-label="Kya lagana hai">
            {(
              [
                ['Bijli', 'bolt'],
                ['Internet', 'wifi'],
                ['Qist', 'bike'],
                ['Committee', 'wheel'],
              ] as const
            ).map(([kind, icon]) => (
              <button key={kind} onClick={() => setEditing({ kind })}>
                <Icon name={icon} size={28} />
                {kind}
              </button>
            ))}
          </div>
          <h2>Ek dafa lagao, har mahine yaad rahega</h2>
          <Button icon="plus" onClick={() => setEditing({})}>
            Pehla lagao
          </Button>
        </div>
      ) : (
        <div className="month-layout">
          <section>
            <span className="review-total-label">
              {waiting ? 'Is mahine abhi dena hai' : 'Is mahine ka sab ho gaya'}
            </span>
            <div className="review-total">{money(left)}</div>
            {waiting + done > 0 && (
              <div
                className="month-dots"
                role="img"
                aria-label={`${waiting + done} mein se ${done} ho gaye`}
              >
                {Array.from({ length: waiting + done }, (_, i) => (
                  <i key={i} data-on={i < done || undefined} />
                ))}
              </div>
            )}
            {bills.length > 0 && (
              <ul className="tickets">
                {bills.map((s) => (
                  <BillTicket
                    key={s.bill.id}
                    state={s}
                    pay={pay}
                    onOpen={() => setEditing({ bill: s })}
                  />
                ))}
              </ul>
            )}
          </section>
          {circles.length > 0 && (
            <section className="circles">
              {circles.map((s) => (
                <CircleCard
                  key={s.circle.id}
                  state={s}
                  pay={pay}
                  onOpen={() => setEditing({ circle: s })}
                />
              ))}
            </section>
          )}
        </div>
      )}
      {editing && <MonthlySheet editing={editing} onClose={() => setEditing(null)} />}
      {pay.asking && <AmountSheet state={pay.asking} onClose={() => pay.setAsking(null)} />}
      {bell && <ReminderSheet onClose={() => setBell(false)} />}
    </>
  );
}
/** The home screen’s share of it: what waits, or one quiet place to begin. */
export function MonthlyStrip() {
  const { data } = useFinance(),
    pay = usePay(),
    [editing, setEditing] = useState<Editing | null>(null),
    bills = billStates(data).filter((b) => !b.over),
    circles = circleStates(data).filter((c) => !c.over),
    { left, waiting } = monthLeft(data),
    [kept] = useState(() => new Map<string, string>());
  // What was open when the screen was opened keeps its place after it is paid, so the torn ticket is seen.
  const open = [
    ...bills.map((b) => ({ id: b.bill.id, d: b.due, wait: !b.paid, bill: b, circle: undefined })),
    ...circles.map((c) => ({
      id: c.circle.id,
      d: c.due,
      wait: !c.clear,
      bill: undefined,
      circle: c,
    })),
  ].filter((row) => row.wait || kept.has(row.id));
  const place = (row: { id: string; d: string }) => kept.get(row.id) || row.d;
  open.sort((a, b) => place(a).localeCompare(place(b)));
  const shown = open.slice(0, 3);
  shown.forEach((row) => kept.has(row.id) || kept.set(row.id, row.d));
  return (
    <section>
      <header className="overview-section-heading">
        <Link to="/app/mahina">
          <h2>Har mahine</h2>
          <Icon name="chevron" size={17} />
        </Link>
        {waiting > 0 && <strong>{money(left)}</strong>}
      </header>
      {shown.length > 0 ? (
        <ul className="tickets">
          {shown.map((row) =>
            row.bill ? (
              <BillTicket
                key={row.id}
                state={row.bill}
                pay={pay}
                onOpen={() => setEditing({ bill: row.bill })}
              />
            ) : (
              <CircleTicket
                key={row.id}
                state={row.circle!}
                pay={pay}
                onOpen={() => setEditing({ circle: row.circle })}
              />
            ),
          )}
        </ul>
      ) : bills.length + circles.length > 0 ? (
        <p className="month-clear">
          <Icon name="check" size={20} />
          Is mahine ka sab ho gaya
        </p>
      ) : (
        <button className="spend-start" onClick={() => setEditing({})}>
          <Icon name="ticket" size={20} />
          Bijli, internet, qist ya committee lagao
        </button>
      )}
      {editing && <MonthlySheet editing={editing} onClose={() => setEditing(null)} />}
      {pay.asking && <AmountSheet state={pay.asking} onClose={() => pay.setAsking(null)} />}
    </section>
  );
}
