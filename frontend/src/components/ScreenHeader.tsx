import type { ReactNode } from 'react';
export function ScreenHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="review-header">
      <h1>{title}</h1>
      <div className="review-header-tools">{children}</div>
    </header>
  );
}
