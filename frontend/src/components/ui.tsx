import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { design } from '../design';
import { money } from '../domain/model';

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <span
      className="icon"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: design.ic(name, size) }}
    />
  );
}
export function Avatar({
  seed = 7,
  size = 54,
  happy = false,
}: {
  seed?: number;
  size?: number;
  happy?: boolean;
}) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      dangerouslySetInnerHTML={{
        __html: window.HisaabAvatars.av(seed, size, happy ? 'happy' : 'ok'),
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
export function Balance({
  get,
  owe,
  onLate,
  overdue = 0,
  interactive = false,
}: {
  get: number;
  owe: number;
  overdue?: number;
  onLate?: () => void;
  interactive?: boolean;
}) {
  const tilt = Math.max(-8, Math.min(8, ((owe - get) / Math.max(get, owe, 1)) * 8));
  return (
    <section className="review-balance" aria-label="People balance">
      <div
        className={`review-seesaw ${interactive ? 'interactive-seesaw' : ''}`}
        aria-hidden="true"
      >
        <div className="beam" style={{ transform: `rotate(${tilt}deg)` }}>
          <span className="beam-left">
            <Avatar seed={63} size={46} />
            <Avatar seed={11} size={54} />
            <Avatar seed={47} size={44} />
          </span>
          <span className="beam-right">
            <Avatar seed={29} size={48} />
            <Avatar seed={85} size={49} />
          </span>
        </div>
        <i className="pivot" />
      </div>
      <div className="review-balance-figures">
        <div>
          <span>Owed to you</span>
          <strong>
            <small>Rs</small>
            {money(get).slice(3)}
          </strong>
        </div>
        <div>
          <span>You owe</span>
          <strong>
            <small>Rs</small>
            {money(owe).slice(3)}
          </strong>
        </div>
      </div>
      <div className="review-balance-foot">
        <span>Net {money(get - owe)}</span>
        {overdue > 0 && (
          <button className="review-late" onClick={onLate}>
            {overdue} overdue
            <Icon name="chevron" size={13} />
          </button>
        )}
      </div>
    </section>
  );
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
    if (!dirty || confirm('Discard this draft?')) onClose();
  };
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
        <button className="review-icon-button" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      <div className="review-dialog-body">{children}</div>
    </dialog>
  );
}
