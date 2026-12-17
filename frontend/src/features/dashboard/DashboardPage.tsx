import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { isUnreachable } from '../../api/client';
import { PageHeader } from '../../components/PageHeader';
import { Section } from '../../components/RecordLayout';
import { ServerUnreachable } from '../../components/ServerUnreachable';
import { money, plural } from '../../lib/format';
import { DealForm } from '../deals/DealForm';
import { PipelineStrip } from '../pipeline/PipelineStrip';
import { useDashboard } from './api';
import { monthPoints } from './charts';
import { DealsWonChart } from './DealsWonChart';
import { FollowUps } from './FollowUps';
import { Funnel } from './Funnel';
import { KpiTiles } from './KpiTiles';
import { RecentActivity } from './RecentActivity';
import { RevenueChart } from './RevenueChart';
import './dashboard.css';

export function DashboardPage() {
  const query = useDashboard();
  const [adding, setAdding] = useState(false);
  const data = query.data;
  const points = useMemo(() => (data ? monthPoints(data.monthly) : []), [data]);
  const yearTotal = points.reduce((sum, point) => sum + point.revenue_won, 0);
  const currentMonth = data ? dayjs(data.today).format('MMMM') : '';

  return (
    <>
      <PageHeader
        title="Dashboard"
        sub={data ? dayjs(data.today).format('dddd, MMM D, YYYY') : ' '}
        actions={
          <Button leftSection={<IconPlus size={16} stroke={2} />} onClick={() => setAdding(true)}>
            Add deal
          </Button>
        }
      />
      {isUnreachable(query.error) ? (
        <ServerUnreachable
          error={query.error}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      ) : !data ? (
        <p className="muted">Loading the dashboard…</p>
      ) : (
        <div className="dashboard">
          <KpiTiles kpis={data.kpis} today={data.today} />
          <Section
            title="Open pipeline by stage"
            sub={`Where the value of the ${plural(data.kpis.open_count, 'open deal')} sits today`}
          >
            <PipelineStrip parts={data.open_by_stage} />
          </Section>
          <Section
            title="Revenue won by month"
            sub={`Last 12 months, by close date. ${currentMonth} is month to date.`}
            action={
              <div className="year-total">
                <span className="cap">Last 12 months</span>
                <span className="num">{money(yearTotal)}</span>
              </div>
            }
          >
            <RevenueChart points={points} />
          </Section>
          <div className="row-b">
            <div className="col-stack">
              <Section
                title="Funnel"
                sub="Deals created in the last 12 months, by the furthest stage reached"
              >
                <Funnel stages={data.funnel} />
              </Section>
              <Section title="Deals won by month" sub="Last 12 months, by close date">
                <DealsWonChart points={points} />
              </Section>
            </div>
            <Section title="Follow-ups" sub="Overdue, and due in the next 7 days">
              <FollowUps
                overdue={data.follow_ups.overdue}
                dueSoon={data.follow_ups.due_soon}
                today={data.today}
              />
            </Section>
          </div>
          <Section title="Recent activity">
            <RecentActivity items={data.recent_activity} />
          </Section>
        </div>
      )}
      <DealForm opened={adding} onClose={() => setAdding(false)} />
    </>
  );
}
