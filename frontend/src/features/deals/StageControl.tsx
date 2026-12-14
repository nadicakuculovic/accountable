import { useState } from 'react';
import { notifyFailure, notifySaved } from '../../lib/notify';
import { STAGES, stage as stageInfo, type StageKey } from '../../lib/stages';
import { useSaveDeal, type Deal } from './api';

/** The six stages in order. Clicking one moves the deal there. */
export function StageControl({ deal }: { deal: Deal }) {
  const save = useSaveDeal();
  const [pending, setPending] = useState<StageKey | null>(null);

  const move = async (stage: StageKey) => {
    if (stage === deal.stage || save.isPending) return;
    setPending(stage);
    try {
      const saved = await save.mutateAsync({ id: deal.id, body: { stage } });
      notifySaved(`Moved to ${stageInfo(stage).name}`);
      if (saved.new_customer) notifySaved(`${saved.new_customer.name} is now a customer.`);
    } catch (error) {
      notifyFailure(error, 'Couldn’t move the deal. Try again.');
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="stage-control" role="group" aria-label="Stage">
      {STAGES.map((stage) => {
        const current = stage.key === deal.stage;
        return (
          <button
            key={stage.key}
            type="button"
            className={`stage-step${current ? ' is-current' : ''}`}
            aria-pressed={current}
            disabled={pending !== null}
            onClick={() => move(stage.key)}
            style={current ? { background: stage.fill, color: stage.onFill } : undefined}
          >
            {current ? null : (
              <span className="dot" style={{ background: stage.fill }} aria-hidden />
            )}
            {stage.name}
          </button>
        );
      })}
    </div>
  );
}
