import { useState, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { applyDraft, deleteRecord, type Draft } from '../domain/records';
import {
  accountBalance,
  personBalance,
  money,
  kinds,
  categories,
  today,
  type Kind,
  type Category,
  type AccountType,
} from '../domain/model';
import { Avatar, Button, Dialog, Icon } from './ui';

export function RecordForm({ initial, onClose }: { initial: Draft; onClose: () => void }) {
  const { data, save } = useFinance();
  const [draft, setDraft] = useState<Draft>({
    d: today(),
    ac: data.la || data.accts[0]?.id || '',
    k: 'lent',
    c: 'food',
    accountType: 'cash',
    seed: Math.floor(Math.random() * 1e8) + 1,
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
  const title = draft.repayment
    ? kinds[draft.k!].label
    : `${draft.id ? 'Edit' : 'Add'} ${{ entry: 'entry', spending: 'spending', transfer: 'transfer', account: 'account', person: 'person' }[draft.type]}`;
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
  const accountOptions = (
    <>
      <option value="">Unlinked</option>
      {data.accts.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </>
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
            ) : (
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
            {!draft.repayment && (
              <label className="review-field">
                Person
                <select
                  value={draft.pid || 'new'}
                  onChange={(e) => update({ pid: e.target.value })}
                >
                  <option value="new">New person</option>
                  {data.people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        {(draft.type === 'person' ||
          (draft.type === 'entry' && (!draft.pid || draft.pid === 'new'))) && (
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
                autoFocus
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
            <label className="review-field">
              Type
              <select
                value={draft.accountType}
                onChange={(e) => update({ accountType: e.target.value as AccountType })}
              >
                {['cash', 'bank', 'wallet', 'other'].map((type) => (
                  <option key={type} value={type}>
                    {type[0].toUpperCase() + type.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {draft.type !== 'person' && (
          <label className="review-field">
            {draft.type === 'account' ? 'Opening balance' : 'Amount'}
            <span className="review-amount">
              <span>Rs</span>
              <input
                aria-label={draft.type === 'account' ? 'Opening balance' : 'Amount'}
                inputMode="decimal"
                required
                value={draft.amount || ''}
                placeholder="0"
                onChange={(e) => update({ amount: e.target.value })}
                autoFocus={draft.type !== 'account' && !!draft.pid}
              />
            </span>
          </label>
        )}
        {draft.type === 'spending' && (
          <label className="review-field">
            Category
            <select value={draft.c} onChange={(e) => update({ c: e.target.value as Category })}>
              {Object.entries(categories).map(([id, c]) => (
                <option key={id} value={id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {financial && (
          <>
            {draft.type === 'transfer' ? (
              <div className="review-form-columns">
                <label className="review-field">
                  From
                  <select
                    required
                    value={draft.f || ''}
                    onChange={(e) => update({ f: e.target.value })}
                  >
                    <option value="" disabled>
                      Choose account
                    </option>
                    {data.accts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="review-field">
                  To
                  <select
                    required
                    value={draft.t || ''}
                    onChange={(e) => update({ t: e.target.value })}
                  >
                    <option value="" disabled>
                      Choose account
                    </option>
                    {data.accts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <label className="review-field">
                Account
                <select value={draft.ac || ''} onChange={(e) => update({ ac: e.target.value })}>
                  {accountOptions}
                </select>
              </label>
            )}
            <div className="review-form-columns">
              <label className="review-field">
                Date
                <input
                  required
                  type="date"
                  value={draft.d || ''}
                  onChange={(e) => update({ d: e.target.value })}
                />
              </label>
              {draft.type === 'entry' && ['lent', 'borrowed'].includes(draft.k!) && (
                <label className="review-field">
                  Due <small>Optional</small>
                  <input
                    type="date"
                    value={draft.due || ''}
                    onChange={(e) => update({ due: e.target.value })}
                  />
                </label>
              )}
            </div>
            <label className="review-field">
              Note <small>Optional</small>
              <input value={draft.n || ''} onChange={(e) => update({ n: e.target.value })} />
            </label>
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
