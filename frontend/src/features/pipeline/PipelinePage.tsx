import { useState } from 'react';
import { Button } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { isUnreachable } from '../../api/client';
import { PageHeader } from '../../components/PageHeader';
import { ServerUnreachable } from '../../components/ServerUnreachable';
import { money } from '../../lib/format';
import { isOpen, type StageKey } from '../../lib/stages';
import { DealForm } from '../deals/DealForm';
import { usePipeline } from './api';
import { Board } from './Board';
import { PipelineStrip } from './PipelineStrip';

export function PipelinePage() {
  const query = usePipeline();
  const [adding, setAdding] = useState<StageKey | null>(null);
  const [stage, setStage] = useState<StageKey>('new');
  const board = query.data;

  const add = (at: StageKey) => {
    setStage(at);
    setAdding(at);
  };

  return (
    <>
      <PageHeader
        title="Pipeline"
        sub="Drag a card to change its stage or its place."
        actions={
          <div className="bfigs">
            {board ? (
              <>
                <div className="bfig">
                  <small>Open deals</small>
                  <span className="num" data-figure="count">
                    {board.open.count}
                  </span>
                </div>
                <div className="bfig">
                  <small>Total value</small>
                  <span className="num" data-figure="value">
                    {money(board.open.value)}
                  </span>
                </div>
                <div className="bfig">
                  <small>Expected revenue</small>
                  <span className="num" data-figure="expected">
                    {money(board.open.expected_revenue)}
                  </span>
                </div>
              </>
            ) : null}
            <Button leftSection={<IconPlus size={16} stroke={2} />} onClick={() => add('new')}>
              Add deal
            </Button>
          </div>
        }
      />
      {isUnreachable(query.error) ? (
        <ServerUnreachable
          error={query.error}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      ) : board ? (
        <>
          <section className="panel strip-panel" aria-label="Open pipeline by stage">
            <PipelineStrip
              slim
              parts={board.columns
                .filter((column) => isOpen(column.stage))
                .map((column) => ({
                  stage: column.stage,
                  value: column.value,
                  count: column.count,
                  expected_revenue: column.expected_revenue,
                }))}
            />
          </section>
          <Board board={board} onAdd={add} />
        </>
      ) : (
        <p className="muted">Loading the pipeline…</p>
      )}
      <DealForm opened={adding !== null} onClose={() => setAdding(null)} defaults={{ stage }} />
    </>
  );
}
