import type { KeyboardEvent } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { LateBadge } from '../../components/LateBadge';
import { date, money } from '../../lib/format';
import type { Card } from './boardState';

export function DealCard({ card, overlay = false }: { card: Card; overlay?: boolean }) {
  return (
    <div className={`deal-card${card.is_late ? ' is-late' : ''}${overlay ? ' is-overlay' : ''}`}>
      {card.is_late ? <LateBadge /> : null}
      <p className="card-name">{card.name}</p>
      {card.organization_name ? <p className="card-org">{card.organization_name}</p> : null}
      <div className="card-foot">
        <span className="card-val num">{money(card.value)}</span>
        {card.close_date ? <span className="card-date">{date(card.close_date)}</span> : null}
      </div>
    </div>
  );
}

/** A card that can be dragged, or opened with a click or Enter. */
export function SortableDealCard({ card, onOpen }: { card: Card; onOpen: (id: number) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    listeners?.onKeyDown?.(event);
    // While the card is held, Enter drops it. dnd-kit hears the key after this handler does.
    if (event.key === 'Enter' && !isDragging) onOpen(card.id);
  };
  return (
    // A <button> can't hold the card's paragraphs, so this div acts as one, reachable with Tab.
    // dnd-kit's attributes add the pressed state and the drag instructions.
    <div
      ref={setNodeRef}
      className={`card-slot${isDragging ? ' is-dragging' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={card.id}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onClick={() => onOpen(card.id)}
    >
      <DealCard card={card} />
    </div>
  );
}
