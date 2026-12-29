import type { ReactNode } from 'react';
import { SweetArt, type SweetArtName } from './SweetArt';

interface EmptyStateProps {
  art: SweetArtName;
  title: string;
  text?: string;
  /** Button or link that moves the person forward */
  children?: ReactNode;
}

export function EmptyState({ art, title, text, children }: EmptyStateProps) {
  return (
    <section className="editorial-card px-6 py-10 text-center">
      <SweetArt name={art} className="empty-art mx-auto h-32 w-40" />
      <h2 className="font-display mt-5 text-xl font-semibold text-cocoa">{title}</h2>
      {text && <p className="mx-auto mt-2 max-w-sm text-sm text-cocoa-secondary">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </section>
  );
}
