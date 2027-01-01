import { useState, type CSSProperties, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { applyDraft, deleteRecord, type Draft } from '../domain/records';
import {
  accountBalance,
  personBalance,
  money,
  kinds,
  dateLabel,
  iso,
  today,
  type Kind,
} from '../domain/model';
import { AccountPick, CategoryPick, PersonPick, TypePick } from './Picks';
import { Avatar, Button, Dialog, Icon } from './ui';

export function RecordForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const { data, save } = useFinance();
  const [draft, setDraft] = useState<Draft>({
    d: today(),
    ac: data.la || data.accts[0]?.id || '',
    k: 'lent',
    accountType: 'cash',
    seed: Math.floor(Math.random() * 1e8) + 1,
    pid: data.people.length ? '' : 'new',
    ...initial,
  });
  const [dirty, setDirty] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const update = (patch: Partial<Draft>) => {
    setDraft((old) => ({ ...old, ...patch }));
    setDirty(true);
    setError('');
  };
  const title =
    draft.type === 'entry' && !draft.id
      ? kinds[draft.k!].label
      : `${draft.id ? 'Edit' : 'Add'} ${{ entry: 'entry', spending: 'spending', income: 'income', transfer: 'transfer', account: 'account', person: 'person' }[draft.type]}`;
  const owed = draft.repayment && draft.pid ? Math.abs(personBalance(data, draft.pid)) : 0;
  const plus = (rupees: number) =>
    update({ amount: String(Math.round(((Number(draft.amount) || 0) + rupees) * 100) / 100) });
  const dueIn = (days: number) => {
    const date = new Date((draft.d || today()) + 'T00:00');
    date.setDate(date.getDate() + days);
    return iso(date);
  };
  const financial = !['person', 'account'].includes(draft.type);
  let effect: { label: string; value: number }[] = [];
  try {
    const next = applyDraft(data, draft, 'preview');
    if (draft.pid && draft.pid !== 'new')
      effect.push({ label: 'People balance', value: personBalance(next, draft.pid) });
    for (const id of new Set([draft.ac, draft.f, draft.t].filter(Boolean))) {
      const a = next.accts.find((a) => a.id === id);
      if (a) effect.push({ label: a.name, value: accountBalance(next, a.id) });
    }
  } catch {
    /* An incomplete draft has no valid balance preview yet. Submission shows its error. */
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (draft.type === 'entry' && !draft.pid) {
      setError('Choose who this is with.');
      return;
    }
    if (draft.type === 'transfer' && !(draft.f && draft.t)) {
      setError('Choose both accounts.');
      return;
    }
    if (financial && !draft.d) {
      setError('Choose a date.');
      return;
    }
    setBusy(true);
    try {
      save(applyDraft(data, draft), draft.id ? 'Updated' : 'Saved');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save. Try again.');
      setBusy(false);
    }
  };
  const remove = () => {
    if (!confirm('Delete this record? Its balance effect will be reversed. You can undo this.'))
      return;
    try {
      save(deleteRecord(data, draft.type, draft.id!), 'Deleted');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t delete.');
    }
  };
  const amount = draft.type !== 'person' && (
    <div className={`amount-stage ${draft.type === 'entry' ? `is-${draft.k}` : ''}`}>
      <label>
        <span className={draft.type === 'account' ? '' : 'sr-only'}>
          {draft.type === 'account' ? 'Opening balance' : 'Amount'}
        </span>
        <span className="amount-line">
          <span aria-hidden="true">Rs</span>
          <input
            aria-label={draft.type === 'account' ? 'Opening balance' : 'Amount'}
            inputMode="decimal"
            autoComplete="off"
            required
            value={draft.amount || ''}
            placeholder="0"
            style={{ '--length': (draft.amount || '0').length } as CSSProperties}
            onChange={(e) => update({ amount: e.target.value })}
            data-autofocus={draft.type !== 'account' || undefined}
          />
        </span>
      </label>
      {draft.type !== 'account' && (
        <div className="amount-quick">
          {owed ? (
            <>
              <button type="button" onClick={() => update({ amount: String(owed / 100) })}>
                All of it
              </button>
              <button
                type="button"
                onClick={() => update({ amount: String(Math.round(owed / 2) / 100) })}
              >
                Half
              </button>
            </>
          ) : (
            [100, 500, 1000, 5000].map((n) => (
              <button key={n} type="button" onClick={() => plus(n)}>
                +{n.toLocaleString('en-IN')}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
  return (
    <Dialog title={title} onClose={onClose} dirty={dirty}>
      <form className="record-form" onSubmit={submit}>
        {draft.type === 'entry' && (
          <>
            {draft.repayment ? (
              <div className="form-payee">
                <Avatar seed={data.people.find((p) => p.id === draft.pid)?.seed} size={48} />
                <b>{data.people.find((p) => p.id === draft.pid)?.name}</b>
              </div>
            ) : draft.id && !['lent', 'borrowed'].includes(draft.k!) ? (
              <div className="form-payee">
                <Icon name={kinds[draft.k!].icon} />
                <b>{kinds[draft.k!].label}</b>
              </div>
            ) : initial.k && !initial.id ? null : (
              <fieldset className="review-choices">
                <legend className="sr-only">Entry kind</legend>
                {(['lent', 'borrowed', 'received', 'paid'] as Kind[]).map((k) => (
                  <label className="review-choice" key={k}>
                    <input
                      type="radio"
                      name="kind"
                      checked={draft.k === k}
                      onChange={() => update({ k })}
                    />
                    <span>
                      <Icon name={kinds[k].icon} size={17} />
                      {kinds[k].label}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
          </>
        )}
        {draft.type !== 'account' && amount}
        {draft.type === 'entry' && !draft.repayment && (
          <PersonPick data={data} value={draft.pid} onChange={(pid) => update({ pid })} />
        )}
        {(draft.type === 'person' || (draft.type === 'entry' && draft.pid === 'new')) && (
          <>
            <div className="avatar-choice">
              <Avatar seed={draft.seed} size={72} />
              <Button
                type="button"
                tone="quiet"
                icon="dice"
                onClick={() => update({ seed: Math.floor(Math.random() * 1e8) + 1 })}
              >
                Shuffle
              </Button>
            </div>
            <label className="review-field">
              Name
              <input
                required
                autoComplete="off"
                value={draft.name || ''}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            {draft.type === 'person' && (
              <label className="review-field">
                Relationship <small>Optional</small>
                <input value={draft.rel || ''} onChange={(e) => update({ rel: e.target.value })} />
              </label>
            )}
          </>
        )}
        {draft.type === 'account' && (
          <>
            <label className="review-field">
              Name
              <input
                required
                value={draft.name || ''}
                onChange={(e) => update({ name: e.target.value })}
                autoFocus
              />
            </label>
            <TypePick
              value={draft.accountType}
              onChange={(accountType) => update({ accountType })}
            />
            {amount}
          </>
        )}
        {draft.type === 'spending' && (
          <CategoryPick value={draft.c} onChange={(c) => update({ c })} />
        )}
        {financial && (
          <>
            {draft.type === 'transfer' ? (
              <>
                <AccountPick
                  label="From"
                  data={data}
                  value={draft.f}
                  onChange={(f) => update({ f, ...(f === draft.t ? { t: '' } : {}) })}
                />
                <AccountPick
                  label="To"
                  data={data}
                  value={draft.t}
                  exclude={draft.f}
                  onChange={(t) => update({ t })}
                />
              </>
            ) : (
              <AccountPick
                label={
                  draft.type === 'income'
                    ? 'Went into'
                    : draft.type === 'spending' || kinds[draft.k!].sign > 0
                      ? 'Paid from'
                      : 'Went into'
                }
                data={data}
                value={draft.ac}
                optional
                onChange={(ac) => update({ ac })}
              />
            )}
            {draft.type === 'entry' && ['lent', 'borrowed'].includes(draft.k!) && (
              <fieldset className="pick">
                <legend>Due back</legend>
                <div className="due-row">
                  {(
                    [
                      ['No date', ''],
                      ['In a week', dueIn(7)],
                      ['In a month', dueIn(30)],
                    ] as const
                  ).map(([label, date]) => (
                    <button
                      key={label}
                      type="button"
                      className="pick-chip"
                      aria-pressed={(draft.due || '') === date}
                      onClick={() => update({ due: date })}
                    >
                      {label}
                    </button>
                  ))}
                  <input
                    type="date"
                    aria-label="Due date"
                    value={draft.due || ''}
                    onChange={(e) => update({ due: e.target.value })}
                  />
                </div>
              </fieldset>
            )}
            <details className="form-more" open={!!draft.id}>
              <summary>
                <Icon name="calendar" size={18} />
                <span>
                  {draft.d === today() ? 'Today' : draft.d ? dateLabel(draft.d) : 'No date'}
                  {draft.n ? `, ${draft.n}` : ''}
                </span>
                <small>Date and note</small>
              </summary>
              <div>
                <label className="review-field">
                  Date
                  <input
                    type="date"
                    value={draft.d || ''}
                    onChange={(e) => update({ d: e.target.value })}
                  />
                </label>
                <label className="review-field">
                  Note
                  <input value={draft.n || ''} onChange={(e) => update({ n: e.target.value })} />
                </label>
              </div>
            </details>
          </>
        )}
        {effect.length > 0 && (
          <div className="review-form-effect" aria-label="Balances after saving">
            {effect.map((e) => (
              <span key={e.label} className="review-effect-number">
                <small>{e.label} after</small>
                <b>{money(e.value)}</b>
              </span>
            ))}
          </div>
        )}
        {draft.type === 'transfer' && (
          <p className="review-soft-note">A record only. No bank payment is made.</p>
        )}
        {error && (
          <p className="review-form-error" role="alert">
            {error}
          </p>
        )}
        <div className="review-dialog-footer">
          {draft.id && (
            <Button type="button" tone="quiet danger" icon="trash" onClick={remove}>
              Delete
            </Button>
          )}
          <Button type="submit" disabled={busy} icon="check">
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
