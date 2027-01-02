import { useEffect, useState } from 'react';
import { useFinance } from '../data/context';
import { download } from '../data/device';
import {
  appleDevice,
  calendarFile,
  canRemind,
  dueTitle,
  googleLink,
  remindersOn,
  setReminders,
} from '../data/remind';
import { dateLabel, iso, today } from '../domain/model';
import { dues } from '../domain/monthly';
import { Dialog, Icon } from './ui';

export function ReminderSheet({ onClose }: { onClose: () => void }) {
  const { data, demo, announce } = useFinance(),
    [can, setCan] = useState(false),
    [on, setOn] = useState(remindersOn),
    [note, setNote] = useState(''),
    now = today(),
    tomorrow = iso(new Date(Date.now() + 86400000)),
    // A day that has gone by cannot remind anyone, so what is late comes up tomorrow.
    list = dues(data)
      .slice(0, 12)
      .map((due) => ({ ...due, was: due.d, d: due.d < now ? tomorrow : due.d })),
    apple = appleDevice();
  useEffect(() => {
    void canRemind().then(setCan);
  }, []);
  const flip = async () => {
    if (demo) return setNote('Yeh demo hai. Apne Hisaab mein chalao.');
    const result = await setReminders(!on, data);
    setOn(result === 'on');
    setNote(
      result === 'refused'
        ? 'Phone ne ijazat nahi di. Browser ki settings mein Hisaab ki notification chalu karo.'
        : '',
    );
  };
  return (
    <Dialog title="Tareekh par yaad dilao" onClose={onClose}>
      <div className="bell" tabIndex={-1} data-autofocus="true">
        {list.length ? (
          <>
            <h3>Phone ke calendar mein lagao</h3>
            <ul>
              {list.map((due) => {
                const inside = (
                  <>
                    <span>
                      <b>{dueTitle(due)}</b>
                      <small>
                        {due.was < now
                          ? `${dateLabel(due.was)} ko tha, kal yaad aayega`
                          : dateLabel(due.d)}
                        {(due.kind === 'bill' || due.kind === 'circle') && ', phir har mahine'}
                      </small>
                    </span>
                    <Icon name="calendar" size={20} />
                  </>
                );
                return (
                  <li key={due.id}>
                    {apple ? (
                      <button
                        onClick={() => {
                          download('hisaab-yaad.ics', calendarFile([due]), 'text/calendar');
                          announce('Calendar khul raha hai');
                        }}
                      >
                        {inside}
                      </button>
                    ) : (
                      <a href={googleLink(due)} target="_blank" rel="noopener noreferrer">
                        {inside}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            <p>Calendar mein naam aur tareekh jati hai, raqam nahi.</p>
          </>
        ) : (
          <p>
            Abhi kisi cheez ki tareekh nahi. Udhaar likhte waqt “Wapas kab tak” chuno, ya Har mahine
            mein bill lagao.
          </p>
        )}
        {can && (
          <button className="settings-row" aria-pressed={on} onClick={flip}>
            <Icon name="bell" />
            <span>
              Hisaab khud bhi bataye
              <small>Din mein ek dafa, jis din kuch dena ya lena ho</small>
            </span>
            <small>{on ? 'Chalu' : 'Band'}</small>
          </button>
        )}
        {note && (
          <p className="review-form-error" role="alert">
            {note}
          </p>
        )}
      </div>
    </Dialog>
  );
}
