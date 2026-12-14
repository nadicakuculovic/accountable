import type { ReactNode } from 'react';

/** A labeled fact on a record's page. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>{children ?? <span className="muted">Not set</span>}</dd>
    </div>
  );
}

/** A white panel with a heading and an optional action, such as "Add deal". */
export function Section({
  title,
  sub,
  action,
  children,
}: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel section" aria-label={title}>
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {sub ? <p className="cap">{sub}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
