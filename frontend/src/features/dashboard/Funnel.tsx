import { Tooltip } from '@mantine/core';
import { money, plural } from '../../lib/format';
import { stage as stageInfo } from '../../lib/stages';
import { ChartTip } from '../../components/ChartTip';
import type { FunnelStage } from './api';

/** A whole-number share of New, such as "89%". */
export function shareOfNew(value: number, newValue: number): string {
  return newValue > 0 ? `${Math.round((value * 100) / newValue)}%` : '0%';
}

/** For New through Won, the value of the deals that reached each stage, as HTML bars. */
export function Funnel({ stages }: { stages: FunnelStage[] }) {
  const top = stages[0]?.value ?? 0;
  return (
    <ol className="hrows funnel" aria-label="Funnel">
      {stages.map((row) => {
        const info = stageInfo(row.stage);
        const share = shareOfNew(row.value, top);
        return (
          <Tooltip
            key={row.stage}
            color="midnight"
            radius={10}
            p={0}
            position="top-end"
            label={
              <ChartTip
                title={info.name}
                rows={[
                  ['Value', money(row.value)],
                  ['Deals', row.count],
                  ['Share of New', share],
                ]}
              />
            }
          >
            <li className="hrow" data-stage={row.stage}>
              <span className="hrow-label">
                <span className="dot" style={{ background: info.fill }} aria-hidden />
                {info.name}
              </span>
              <span className="hrow-val">
                <span className="num">{money(row.value)}</span>
                <small>
                  {plural(row.count, 'deal')}, {share}
                </small>
              </span>
              <span className="hrow-track" aria-hidden>
                <span
                  className="hrow-bar"
                  style={{
                    width: top > 0 ? `${(row.value / top) * 100}%` : 0,
                    background: info.fill,
                    minWidth: row.value > 0 ? 4 : 0,
                  }}
                />
              </span>
            </li>
          </Tooltip>
        );
      })}
    </ol>
  );
}
