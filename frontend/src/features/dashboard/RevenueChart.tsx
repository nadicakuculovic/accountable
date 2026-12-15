import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type DotItemDotProps,
} from 'recharts';
import { money, moneyShort } from '../../lib/format';
import { ChartTip } from '../../components/ChartTip';
import {
  AXIS_NUM,
  AXIS_TICK,
  CROSSHAIR,
  FILL,
  GRID,
  LINE,
  MonthTable,
  type MonthPoint,
} from './charts';

/** Revenue won each month: one 2 px line over a flat fill, with a crosshair and tooltip on hover. */
export function RevenueChart({ points }: { points: MonthPoint[] }) {
  const last = points.length - 1;
  const lastDot = (props: DotItemDotProps) =>
    props.index === last && props.cx !== undefined && props.cy !== undefined ? (
      <circle
        key="last"
        cx={props.cx}
        cy={props.cy}
        r={5}
        fill={LINE}
        stroke="var(--panel)"
        strokeWidth={2}
      />
    ) : (
      <g key={props.index} />
    );
  return (
    <div className="chart" data-chart="revenue">
      <ResponsiveContainer width="100%" height={250}>
        <ComposedChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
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
            tickFormatter={(value: number) => moneyShort(value)}
            tickLine={false}
            axisLine={false}
            tick={AXIS_NUM}
            width={52}
            tickMargin={6}
            tickCount={4}
          />
          <Tooltip
            cursor={{ stroke: CROSSHAIR, strokeWidth: 1, strokeDasharray: '3 3' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as MonthPoint | undefined;
              if (!active || !point) return null;
              return (
                <ChartTip
                  title={point.title}
                  rows={[
                    ['Revenue won', money(point.revenue_won)],
                    ['Deals won', point.deals_won],
                  ]}
                />
              );
            }}
          />
          <Area
            dataKey="revenue_won"
            type="linear"
            fill={FILL}
            fillOpacity={0.16}
            stroke="none"
            isAnimationActive={false}
            activeDot={false}
          />
          <Line
            dataKey="revenue_won"
            type="linear"
            stroke={LINE}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            dot={lastDot}
            activeDot={{ r: 5, fill: LINE, stroke: 'var(--panel)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
      <MonthTable caption="Revenue won by month" points={points} />
    </div>
  );
}
