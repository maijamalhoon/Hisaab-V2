import { useState, type FormEvent } from 'react';
import { useFinance } from '../data/context';
import { Avatar, Button, Dialog } from './ui';

async function hash(pin: string, salt: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin));
  return [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, '0')).join('');
}
export function Pin({ setup = false, onClose }: { setup?: boolean; onClose?: () => void }) {
  const { data, save, unlock } = useFinance(),
    [value, setValue] = useState(''),
    [first, setFirst] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const title = setup
    ? data.pin
      ? 'PIN hatao'
      : first
        ? 'Ek dafa phir'
        : 'Naya PIN chuno'
    : 'Apna PIN likho';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (data.pin) {
        if ((await hash(value, data.ps)) !== data.pin)
          throw new Error('PIN ghalat hai. Dobara likho.');
        if (setup) {
          save({ ...data, pin: '', ps: '' }, 'PIN hata diya');
          onClose?.();
        } else unlock();
      } else if (!first) {
        setFirst(value);
        setValue('');
      } else {
        if (value !== first) {
          setFirst('');
          throw new Error('Dono PIN alag hain. Dobara chuno.');
        }
        const salt = crypto.randomUUID();
        save({ ...data, ps: salt, pin: await hash(value, salt) }, 'PIN lag gaya');
        onClose?.();
      }
    } catch (e) {
      setError((e as Error).message);
      setValue('');
    } finally {
      setBusy(false);
    }
  };
  const content = (
    <form className="pin-form record-form" onSubmit={submit}>
      <Avatar seed={63} size={110} />
      <h1>{title}</h1>
      <label className="review-field">
        <span className="sr-only">4 number ka PIN</span>
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          pattern="[0-9]{4}"
          maxLength={4}
          required
          value={value}
          aria-label="4-digit PIN"
          autoFocus
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
        />
      </label>
      {error && (
        <p role="alert" className="review-form-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? 'Dekh rahe hain…' : 'Aage'}
      </Button>
      <small>
        {setup
          ? 'Yeh sirf nazar se bachata hai. Phone mein rakha data lock nahi hota.'
          : 'PIN bhool gaye? Is phone ka data aur backup sambhal kar rakho. PIN wapas lane ka tareeqa abhi nahi hai.'}
      </small>
    </form>
  );
  return setup ? (
    <Dialog title="PIN lock" onClose={onClose!}>
      {content}
    </Dialog>
  ) : (
    <main className="pin-screen">{content}</main>
  );
}
