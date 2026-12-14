import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardCode,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { stage as stageInfo, type StageKey } from '../../lib/stages';
import { useMoveDeal } from './api';
import { BoardColumn, isColumnId, stageOfColumnId } from './BoardColumn';
import {
  arrangement,
  moveFor,
  place,
  stageOf,
  type Arrangement,
  type Card,
  type Pipeline,
} from './boardState';
import { DealCard } from './DealCard';
import './board.css';

type Drag = {
  items: Arrangement;
  /** The board on screen. Once the cache replaces it, the drag is over. */
  base: Pipeline;
  /** The card being dragged, or null after a drop while the board catches up. */
  activeId: number | null;
};

// dnd-kit picks a card up on Enter too, but here Enter opens the deal. Enter still drops it.
const KEYBOARD_CODES = {
  start: [KeyboardCode.Space],
  cancel: [KeyboardCode.Esc],
  end: [KeyboardCode.Space, KeyboardCode.Enter, KeyboardCode.Tab],
};

const INSTRUCTIONS =
  'To move a deal, press Space. Use the arrow keys to move it, then press Space again to drop it, or Escape to cancel. Press Enter to open the deal.';

export function Board({ board, onAdd }: { board: Pipeline; onAdd: (stage: StageKey) => void }) {
  const navigate = useNavigate();
  const move = useMoveDeal();
  const [drag, setDrag] = useState<Drag | null>(null);
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedToNewColumn = useRef(false);

  // After a drop, keep the dropped order until the moved board arrives from the cache.
  if (drag && drag.activeId === null && board !== drag.base) setDrag(null);

  const items = drag?.items ?? arrangement(board);
  const activeId = drag?.activeId ?? null;
  const cards = useMemo(
    () => new Map(board.columns.flatMap((column) => column.cards).map((card) => [card.id, card])),
    [board],
  );
  const activeCard = activeId ? cards.get(activeId) : undefined;

  const containerOf = (id: UniqueIdentifier, from: Arrangement): StageKey | null =>
    isColumnId(id) ? stageOfColumnId(id) : stageOf(from, Number(id));

  const sensors = useSensors(
    // A click still opens the card: a drag starts only after 5 px.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: KEYBOARD_CODES,
    }),
  );

  useEffect(() => {
    requestAnimationFrame(() => {
      movedToNewColumn.current = false;
    });
  }, [drag?.items]);

  // Over a column with cards, aim at the nearest card in it rather than the column itself.
  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      const pointer = pointerWithin(args);
      // With the pointer in a gap between columns, keep the last target. Comparing how much
      // the card overlaps each column there can swing it back and forth without end.
      // Keyboard drags have no pointer, so they use the overlap.
      const hits = pointer.length > 0 || args.pointerCoordinates ? pointer : rectIntersection(args);
      let overId = getFirstCollision(hits, 'id');
      if (overId != null) {
        if (isColumnId(overId)) {
          const inColumn = items[stageOfColumnId(overId)] ?? [];
          if (inColumn.length > 0) {
            overId =
              closestCenter({
                ...args,
                droppableContainers: args.droppableContainers.filter(
                  (container) => container.id !== overId && inColumn.includes(Number(container.id)),
                ),
              })[0]?.id ?? overId;
          }
        }
        lastOverId.current = overId;
        return [{ id: overId }];
      }
      // Moving to a new column shifts the layout; stay on the card until it settles.
      if (movedToNewColumn.current && activeId) lastOverId.current = activeId;
      return lastOverId.current ? [{ id: lastOverId.current }] : [];
    },
    [items, activeId],
  );

  const onDragStart = ({ active }: DragStartEvent) => {
    setDrag({ items: arrangement(board), base: board, activeId: Number(active.id) });
  };

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !drag) return;
    const id = Number(active.id);
    const from = stageOf(drag.items, id);
    const to = containerOf(over.id, drag.items);
    if (!from || !to || from === to) return;
    // At most one move between columns per frame, so a layout shift can't start a loop.
    if (movedToNewColumn.current) return;
    const target = drag.items[to] ?? [];
    let index = target.length;
    if (!isColumnId(over.id)) {
      const overIndex = target.indexOf(Number(over.id));
      const translated = active.rect.current.translated;
      const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2;
      index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
    }
    movedToNewColumn.current = true;
    setDrag({ ...drag, items: place(drag.items, id, to, index) });
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!drag || !over) {
      setDrag(null);
      return;
    }
    const id = Number(active.id);
    let final = drag.items;
    const to = containerOf(over.id, final);
    if (to && stageOf(final, id) === to) {
      const ids = final[to] ?? [];
      if (isColumnId(over.id)) {
        final = place(final, id, to, ids.length);
      } else {
        const from = ids.indexOf(id);
        const into = ids.indexOf(Number(over.id));
        if (into >= 0 && into !== from) final = { ...final, [to]: arrayMove(ids, from, into) };
      }
    }
    const change = moveFor(board, final, id);
    // Keep the dropped order on screen until the moved board replaces this one.
    if (change && move(change)) setDrag({ items: final, base: board, activeId: null });
    else setDrag(null);
  };

  const name = (id: UniqueIdentifier) => cards.get(Number(id))?.name ?? 'The deal';
  const where = (id: UniqueIdentifier) => {
    const stage = containerOf(id, items);
    if (!stage) return 'the board';
    return isColumnId(id)
      ? `the ${stageInfo(stage).name} column`
      : `${name(id)}, in ${stageInfo(stage).name}`;
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${name(active.id)} is over ${where(over.id)}.`
        : `${name(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) => {
      const stage = over ? containerOf(over.id, items) : null;
      return stage
        ? `${name(active.id)} was dropped in ${stageInfo(stage).name}.`
        : `${name(active.id)} was put back.`;
    },
    onDragCancel: ({ active }) => `Moving ${name(active.id)} was cancelled.`,
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDrag(null)}
      accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
    >
      <div className="board">
        {board.columns.map((column) => (
          <BoardColumn
            key={column.stage}
            column={column}
            cards={(items[column.stage] ?? [])
              .map((id) => cards.get(id))
              .filter((card): card is Card => card !== undefined)}
            onAdd={onAdd}
            onOpen={(id) => navigate(`/deals/${id}`)}
          />
        ))}
      </div>
      <DragOverlay>{activeCard ? <DealCard card={activeCard} overlay /> : null}</DragOverlay>
    </DndContext>
  );
}
