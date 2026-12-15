import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from '../../lib/format';
import { ChartTip } from '../../components/ChartTip';
import { AXIS_NUM, AXIS_TICK, GRID, LINE, MonthTable, type MonthPoint } from './charts';

/** Deals won each month: bars with 4 px rounded tops on a square baseline. */
export function DealsWonChart({ points }: { points: MonthPoint[] }) {
  return (
    <div className="chart" data-chart="deals">
      <ResponsiveContainer width="100%" height={190}>
        <BarChart data={points} margin={{ top: 12, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={AXIS_TICK}
            interval={0}
            tickMargin={8}
            height={28}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={AXIS_NUM}
            width={28}
            tickMargin={4}
            tickCount={3}
          />
          <Tooltip
            cursor={{ fill: 'var(--chart-cursor)', stroke: 'var(--chart-cursor-edge)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as MonthPoint | undefined;
              if (!active || !point) return null;
              return (
                <ChartTip
                  title={point.title}
                  rows={[
                    ['Deals won', point.deals_won],
                    ['Revenue won', money(point.revenue_won)],
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey="deals_won"
            fill={LINE}
            radius={[4, 4, 0, 0]}
            maxBarSize={22}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
      <MonthTable caption="Deals won by month" points={points} />
    </div>
  );
}
