import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { IconPlus } from '@tabler/icons-react';
import { money, plural } from '../../lib/format';
import { stage as stageInfo, type StageKey } from '../../lib/stages';
import type { Card, Column } from './boardState';
import { SortableDealCard } from './DealCard';

export const columnId = (stage: StageKey) => `column:${stage}`;

export function isColumnId(id: unknown): id is string {
  return typeof id === 'string' && id.startsWith('column:');
}

export function stageOfColumnId(id: string): StageKey {
  return id.slice('column:'.length) as StageKey;
}

type Props = {
  column: Column;
  cards: Card[];
  onAdd: (stage: StageKey) => void;
  onOpen: (id: number) => void;
};

export function BoardColumn({ column, cards, onAdd, onOpen }: Props) {
  const info = stageInfo(column.stage);
  const { setNodeRef } = useDroppable({ id: columnId(column.stage) });
  return (
    <section className="board-col" aria-label={info.name}>
      <div className="col-block" style={{ background: info.fill, color: info.onFill }}>
        <h2 className="col-name">{info.name}</h2>
        <button
          type="button"
          className="col-add"
          aria-label={`Add deal to ${info.name}`}
          title="Add deal"
          onClick={() => onAdd(column.stage)}
        >
          <IconPlus size={18} stroke={2.25} />
        </button>
      </div>
      <div className="col-sum">
        <div className="col-sum-top">
          <span>{plural(column.count, 'deal')}</span>
          <span className="num">{money(column.value)}</span>
        </div>
        <div>
          Expected <span className="num">{money(column.expected_revenue)}</span>
        </div>
        <div>
          {info.open ? `Usual probability ${info.probability}%` : 'Closed in the last 30 days'}
        </div>
      </div>
      <SortableContext
        id={column.stage}
        items={cards.map((card) => card.id)}
        strategy={verticalListSortingStrategy}
      >
        <div ref={setNodeRef} className="cards" data-stage={column.stage}>
          {cards.map((card) => (
            <SortableDealCard key={card.id} card={card} onOpen={onOpen} />
          ))}
          {cards.length === 0 ? <p className="col-empty">No deals</p> : null}
        </div>
      </SortableContext>
    </section>
  );
}
