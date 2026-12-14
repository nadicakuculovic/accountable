import { Tooltip } from '@mantine/core';
import { ChartTip } from '../../components/ChartTip';
import { money, plural } from '../../lib/format';
import { stage as stageInfo, type StageKey } from '../../lib/stages';
import './PipelineStrip.css';

export type StripPart = { stage: StageKey; value: number; count: number; expected_revenue: number };

/**
 * One bar, split in proportion to the value in each open stage. The dashboard shows it
 * full size; the board shows a slim one with only the stage names and values.
 */
export function PipelineStrip({ parts, slim = false }: { parts: StripPart[]; slim?: boolean }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total === 0) return <p className="serif empty-line">No open deals</p>;
  const shown = parts.filter((part) => part.value > 0);
  return (
    <div className={`pstrip${slim ? ' is-slim' : ''}`}>
      <div className="pstrip-bar" aria-hidden>
        {shown.map((part) => {
          const info = stageInfo(part.stage);
          return (
            <Tooltip
              key={part.stage}
              color="midnight"
              radius={10}
              p={0}
              withinPortal
              label={
                <ChartTip
                  title={info.name}
                  rows={[
                    ['Open deals', part.count],
                    ['Value', money(part.value)],
                    ['Expected revenue', money(part.expected_revenue)],
                  ]}
                />
              }
            >
              <div
                className="pstrip-seg"
                data-stage={part.stage}
                style={{ flexGrow: part.value, background: info.fill }}
              />
            </Tooltip>
          );
        })}
      </div>
      <div className="pstrip-labels">
        {shown.map((part) => {
          const info = stageInfo(part.stage);
          return (
            <div key={part.stage} className="pstrip-label" style={{ flexGrow: part.value }}>
              <span className="pstrip-name">
                <span className="dot" style={{ background: info.fill }} aria-hidden />
                {info.name}
              </span>
              <span className="pstrip-value num">{money(part.value)}</span>
              {slim ? null : (
                <>
                  <span className="pstrip-sub">{plural(part.count, 'deal')}</span>
                  <span className="pstrip-sub">
                    Expected <span className="num">{money(part.expected_revenue)}</span>
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
