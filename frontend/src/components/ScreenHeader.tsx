import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from './ui';

export function ScreenHeader({
  title,
  back,
  side,
  children,
}: {
  title: string;
  /** The screen this one was opened from, and its name. */
  back?: [to: string, name: string];
  /** One small action that stays in reach on every screen size. */
  side?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="review-header">
      {back && (
        <Link className="review-icon-button header-back" to={back[0]} aria-label={back[1]}>
          <Icon name="back" size={20} />
        </Link>
      )}
      <h1>{title}</h1>
      {children && <div className="review-header-tools">{children}</div>}
      {side}
    </header>
  );
}
