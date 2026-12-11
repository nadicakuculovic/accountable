import { stage, type StageKey } from '../lib/stages';

export function StageBadge({ value }: { value: StageKey }) {
  const info = stage(value);
  return (
    <span className="tag" style={{ background: info.tint, color: info.shade }}>
      <span className="dot" style={{ width: 7, height: 7, background: info.fill }} aria-hidden />
      {info.name}
    </span>
  );
}
