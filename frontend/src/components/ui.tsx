import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { design } from '../design';

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <span
      className="icon"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: design.ic(name, size) }}
    />
  );
}
export type Mood = 'ok' | 'worried' | 'happy';
export function Avatar({
  seed = 7,
  size = 54,
  happy = false,
  mood = happy ? 'happy' : 'ok',
}: {
  seed?: number;
  size?: number;
  happy?: boolean;
  mood?: Mood;
}) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      dangerouslySetInnerHTML={{
        __html: window.HisaabAvatars.av(seed, size, mood),
      }}
    />
  );
}
export function Wordmark() {
  return (
    <Link className="review-wordmark" to="/">
      Hisaab
      <span className="review-brand-dot" aria-hidden="true" />
    </Link>
  );
}
export function Button({
  children,
  icon,
  tone = '',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string; tone?: string }) {
  return (
    <button className={`review-btn ${tone} ${className}`} {...props}>
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="review-empty">
      <Avatar seed={63} size={80} happy />
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
/** Gives an open sheet its own step in the history, so the phone’s Back closes it and the screen stays. */
function useBackCloses(close: () => void) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    const sheet = crypto.randomUUID(),
      step = { ...history.state, sheet };
    let open = true;
    // One sheet opening from another takes over its step instead of adding a second.
    if (history.state?.sheet) history.replaceState(step, '');
    else history.pushState(step, '');
    const back = () => {
      if (history.state?.sheet === sheet) return;
      latest.current();
      // Still here: they chose to keep what they were writing.
      setTimeout(() => open && history.pushState(step, ''));
    };
    addEventListener('popstate', back);
    return () => {
      open = false;
      removeEventListener('popstate', back);
      setTimeout(() => history.state?.sheet === sheet && history.back());
    };
  }, []);
}
export function Dialog({
  title,
  children,
  onClose,
  dirty = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  dirty?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    invoker = useRef<HTMLElement | null>(document.activeElement as HTMLElement);
  const close = () => {
    if (!dirty || confirm('Jo likha hai woh chhor dein?')) onClose();
  };
  useBackCloses(close);
  useEffect(() => {
    if (!dirty) return;
    const protectDraft = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    addEventListener('beforeunload', protectDraft);
    return () => removeEventListener('beforeunload', protectDraft);
  }, [dirty]);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog
      ?.querySelector<HTMLElement>(
        '[data-autofocus="true"],input:not([type="radio"]):not([type="hidden"]),textarea',
      )
      ?.focus();
    return () => {
      dialog?.close();
      const target = invoker.current?.isConnected
        ? invoker.current
        : document.querySelector<HTMLElement>('main');
      target?.focus();
    };
  }, []);
  return (
    <dialog
      className="review-dialog"
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <header className="review-dialog-header">
        <h2 id="dialog-title">{title}</h2>
        <button className="review-icon-button" aria-label="Band karo" onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      <div className="review-dialog-body">{children}</div>
    </dialog>
  );
}
