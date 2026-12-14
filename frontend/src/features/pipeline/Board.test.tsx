import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { STAGE_KEYS, type StageKey } from '../../lib/stages';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { MOVE_FAILED, usePipeline } from './api';
import { Board } from './Board';
import {
  CABIN_BOOKING,
  DOCK_SCHEDULING,
  FLEET_TELEMATICS,
  PIPELINE,
  SKI_RACKS,
  TRAIL_CAMERAS,
} from './fixtures';

// jsdom does no layout, so lay the board out by hand: columns side by side,
// cards one under another from the top of each column.
const COLUMN_STEP = 150;
const CARD_WIDTH = 140;
const CARD_HEIGHT = 80;
const CARD_STEP = 90;
const CARDS_TOP = 100;
const COLUMN_HEIGHT = 300;
/** Far enough for the pointer sensor, which waits for 5 px. */
const PICK_UP_DISTANCE = 10;

const DEAL_NAMES = [SKI_RACKS, TRAIL_CAMERAS, DOCK_SCHEDULING, FLEET_TELEMATICS, CABIN_BOOKING].map(
  (deal) => deal.name,
);

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    x: left,
    y: top,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  };
}

const columnLeft = (stage: string | undefined) =>
  STAGE_KEYS.indexOf(stage as StageKey) * COLUMN_STEP;

function layout(element: HTMLElement): DOMRect {
  const { dealId, stage } = element.dataset;
  if (dealId) {
    const cards = element.closest<HTMLElement>('[data-stage]');
    const index = [...(cards?.querySelectorAll('[data-deal-id]') ?? [])].indexOf(element);
    const top = CARDS_TOP + index * CARD_STEP;
    return rect(columnLeft(cards?.dataset.stage), top, CARD_WIDTH, CARD_HEIGHT);
  }
  if (stage) return rect(columnLeft(stage), CARDS_TOP, CARD_WIDTH, COLUMN_HEIGHT);
  // The drag overlay, and the card inside it, sit where dnd-kit puts the overlay.
  const overlay = element.closest<HTMLElement>('[style*="position: fixed"]');
  if (overlay) {
    const { left, top, width, height } = overlay.style;
    return rect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
  }
  return rect(0, 0, 0, 0);
}

let moves: { dealId: number; body: unknown }[] = [];
/** Lets the held answer to a move go. Until then, the board shows the move on its own. */
let answerMove = () => {};
const onAdd = vi.fn();

function BoardHarness() {
  const query = usePipeline();
  return query.data ? <Board board={query.data} onAdd={onAdd} /> : null;
}

beforeEach(() => {
  moves = [];
  onAdd.mockReset();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return layout(this);
  });
  server.use(
    http.get('/api/pipeline', () => HttpResponse.json(PIPELINE)),
    http.post('/api/deals/:id/move', async ({ params, request }) => {
      moves.push({ dealId: Number(params.id), body: await request.json() });
      await new Promise<void>((resolve) => {
        answerMove = resolve;
      });
      return HttpResponse.json({ id: Number(params.id), new_customer: null });
    }),
  );
});

afterEach(() => answerMove());

async function openBoard() {
  const rendered = renderWithProviders(<BoardHarness />, { route: '/pipeline' });
  await screen.findByText(SKI_RACKS.name);
  return rendered;
}

const column = (name: string) => screen.getByRole('region', { name });
const cardNamed = (name: string) => screen.getByRole('button', { name: new RegExp(name) });

/** The deal names in a column, top to bottom. */
function namesIn(columnName: string) {
  const text = column(columnName).textContent ?? '';
  return DEAL_NAMES.filter((name) => text.includes(name)).sort(
    (a, b) => text.indexOf(a) - text.indexOf(b),
  );
}

/** The figures under a column's header, as they read on screen. */
const figures = (count: string, value: string, expected: string) =>
  `${count}${value}Expected ${expected}`;

async function pickUp(user: Awaited<ReturnType<typeof openBoard>>['user'], name: string) {
  const card = cardNamed(name);
  card.focus();
  await user.keyboard(' ');
  await waitFor(() => expect(card).toHaveAttribute('aria-pressed', 'true'));
}

describe('Board columns', () => {
  it('shows the six stages in order, with their figures and usual probability', async () => {
    await openBoard();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'New',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Won',
      'Lost',
    ]);
    expect(column('Qualified')).toHaveTextContent(figures('2 deals', '$60,000', '$12,000'));
    expect(column('Qualified')).toHaveTextContent('Usual probability 20%');
    expect(column('New')).toHaveTextContent(figures('1 deal', '$10,000', '$500'));
    expect(column('Won')).toHaveTextContent('Closed in the last 30 days');
    expect(column('Lost')).toHaveTextContent('Closed in the last 30 days');
  });

  it('says "No deals" in an empty column', async () => {
    await openBoard();
    expect(within(column('Proposal')).getByText('No deals')).toBeInTheDocument();
    expect(within(column('Qualified')).queryByText('No deals')).not.toBeInTheDocument();
  });

  it('asks to add a deal at the column’s stage', async () => {
    const { user } = await openBoard();
    await user.click(screen.getByRole('button', { name: 'Add deal to Negotiation' }));
    expect(onAdd).toHaveBeenCalledWith('negotiation');
  });
});

describe('Board cards', () => {
  it('show the deal’s name, organization, value and close date, and Late when late', async () => {
    await openBoard();
    const late = within(cardNamed(TRAIL_CAMERAS.name));
    expect(late.getByText('Late')).toBeInTheDocument();
    expect(late.getByText('Halden Outdoor')).toBeInTheDocument();
    expect(late.getByText('$40,000')).toBeInTheDocument();
    expect(late.getByText('Dec 1, 2026')).toBeInTheDocument();
    expect(within(cardNamed(SKI_RACKS.name)).queryByText('Late')).not.toBeInTheDocument();
  });

  it('leave out an organization or close date the deal doesn’t have', async () => {
    await openBoard();
    expect(cardNamed(DOCK_SCHEDULING.name)).toHaveTextContent(
      /^Dock scheduling\$20,000Feb 1, 2027$/,
    );
    expect(cardNamed(FLEET_TELEMATICS.name)).toHaveTextContent(
      /^Fleet telematicsHarrow & Pike Logistics\$50,000$/,
    );
  });

  it('open the deal on a click', async () => {
    const { user, location } = await openBoard();
    await user.click(cardNamed(SKI_RACKS.name));
    expect(location().pathname).toBe(`/deals/${SKI_RACKS.id}`);
  });

  it('opens the deal on Enter, as the instructions say, without picking the card up', async () => {
    const { user, location } = await openBoard();
    cardNamed(SKI_RACKS.name).focus();
    await user.keyboard('{Enter}');
    expect(location().pathname).toBe(`/deals/${SKI_RACKS.id}`);
    expect(screen.queryByText(/^Picked up/)).not.toBeInTheDocument();
  });
});

describe('Moving a card with the keyboard', () => {
  it('moves it to another column, with the figures updated before the server answers', async () => {
    const { user, location } = await openBoard();
    await pickUp(user, TRAIL_CAMERAS.name);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(namesIn('Proposal')).toEqual([TRAIL_CAMERAS.name]));
    await user.keyboard(' ');

    await waitFor(() =>
      expect(moves).toEqual([
        { dealId: TRAIL_CAMERAS.id, body: { stage: 'proposal', before_deal_id: null } },
      ]),
    );
    expect(await screen.findByText('Trail cameras was dropped in Proposal.')).toBeInTheDocument();
    // Proposal's usual 40% of $40,000.
    expect(column('Proposal')).toHaveTextContent(figures('1 deal', '$40,000', '$16,000'));
    expect(column('Qualified')).toHaveTextContent(figures('1 deal', '$20,000', '$4,000'));
    expect(namesIn('Qualified')).toEqual([DOCK_SCHEDULING.name]);
    expect(location().pathname).toBe('/pipeline');
  });

  it('moves it within its column', async () => {
    const { user } = await openBoard();
    await pickUp(user, TRAIL_CAMERAS.name);
    await user.keyboard('{ArrowDown}');
    await user.keyboard(' ');

    await waitFor(() =>
      expect(moves).toEqual([
        { dealId: TRAIL_CAMERAS.id, body: { stage: 'qualified', before_deal_id: null } },
      ]),
    );
    expect(namesIn('Qualified')).toEqual([DOCK_SCHEDULING.name, TRAIL_CAMERAS.name]);
    expect(column('Qualified')).toHaveTextContent(figures('2 deals', '$60,000', '$12,000'));
  });

  it('puts it above the card it lands on, and says when the contact became a customer', async () => {
    server.use(
      http.post('/api/deals/:id/move', async ({ params, request }) => {
        moves.push({ dealId: Number(params.id), body: await request.json() });
        return HttpResponse.json({
          id: Number(params.id),
          new_customer: { id: 11, name: 'Maya Chen' },
        });
      }),
    );
    const { user } = await openBoard();
    await pickUp(user, FLEET_TELEMATICS.name);
    await user.keyboard('{ArrowRight}');
    await waitFor(() =>
      expect(namesIn('Won')).toEqual([FLEET_TELEMATICS.name, CABIN_BOOKING.name]),
    );
    await user.keyboard(' ');

    expect(await screen.findByText('Maya Chen is now a customer.')).toBeInTheDocument();
    expect(moves).toEqual([
      { dealId: FLEET_TELEMATICS.id, body: { stage: 'won', before_deal_id: CABIN_BOOKING.id } },
    ]);
  });

  it('saves nothing when it is dropped where it was', async () => {
    const { user } = await openBoard();
    await pickUp(user, TRAIL_CAMERAS.name);
    await user.keyboard(' ');

    expect(await screen.findByText('Trail cameras was dropped in Qualified.')).toBeInTheDocument();
    expect(cardNamed(TRAIL_CAMERAS.name)).not.toHaveAttribute('aria-pressed', 'true');
    expect(namesIn('Qualified')).toEqual([TRAIL_CAMERAS.name, DOCK_SCHEDULING.name]);
    expect(moves).toEqual([]);
  });

  it('drops it on Enter too, without opening the deal', async () => {
    const { user, location } = await openBoard();
    await pickUp(user, TRAIL_CAMERAS.name);
    await user.keyboard('{Enter}');

    expect(await screen.findByText('Trail cameras was dropped in Qualified.')).toBeInTheDocument();
    expect(location().pathname).toBe('/pipeline');
  });

  it('puts it back on Escape, without saving', async () => {
    const { user } = await openBoard();
    await pickUp(user, TRAIL_CAMERAS.name);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(namesIn('Proposal')).toEqual([TRAIL_CAMERAS.name]));
    await user.keyboard('{Escape}');

    expect(await screen.findByText('Moving Trail cameras was cancelled.')).toBeInTheDocument();
    expect(namesIn('Qualified')).toEqual([TRAIL_CAMERAS.name, DOCK_SCHEDULING.name]);
    expect(namesIn('Proposal')).toEqual([]);
    expect(moves).toEqual([]);
  });

  it('puts it back and says so when saving fails', async () => {
    server.use(
      http.post('/api/deals/:id/move', () =>
        HttpResponse.json({ detail: 'Database is locked' }, { status: 500 }),
      ),
    );
    const { user } = await openBoard();
    await pickUp(user, TRAIL_CAMERAS.name);
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(namesIn('Proposal')).toEqual([TRAIL_CAMERAS.name]));
    await user.keyboard(' ');

    expect(await screen.findByText(MOVE_FAILED)).toBeInTheDocument();
    expect(namesIn('Qualified')).toEqual([TRAIL_CAMERAS.name, DOCK_SCHEDULING.name]);
    expect(namesIn('Proposal')).toEqual([]);
    expect(column('Qualified')).toHaveTextContent(figures('2 deals', '$60,000', '$12,000'));
  });
});

type Point = { x: number; y: number };

/** A point on a card in the laid-out board, `fromTop` px below the card's top edge. */
function onCard(stage: StageKey, index: number, fromTop = CARD_HEIGHT / 2): Point {
  return { x: columnLeft(stage) + CARD_WIDTH / 2, y: CARDS_TOP + index * CARD_STEP + fromTop };
}

const at = ({ x, y }: Point) => ({ clientX: x, clientY: y, isPrimary: true, button: 0 });

/**
 * Presses on a card, moves far enough to pick it up, then moves along the path and lets go
 * at its end. These are plain pointer events: user-event's text selection breaks when the
 * dragged card's node moves to another column.
 */
function dragWithMouse(name: string, from: Point, ...path: Point[]) {
  fireEvent.pointerDown(cardNamed(name), at(from));
  const pickedUp = { x: from.x + PICK_UP_DISTANCE, y: from.y + PICK_UP_DISTANCE };
  for (const point of [pickedUp, ...path]) fireEvent.pointerMove(document, at(point));
  fireEvent.pointerUp(document, at(path[path.length - 1]));
}

describe('Moving a card with the mouse', () => {
  it('puts it above the card it is dropped on in another column', async () => {
    await openBoard();
    dragWithMouse(SKI_RACKS.name, onCard('new', 0), onCard('qualified', 0, 10));

    await waitFor(() =>
      expect(moves).toEqual([
        { dealId: SKI_RACKS.id, body: { stage: 'qualified', before_deal_id: TRAIL_CAMERAS.id } },
      ]),
    );
    expect(namesIn('Qualified')).toEqual([
      SKI_RACKS.name,
      TRAIL_CAMERAS.name,
      DOCK_SCHEDULING.name,
    ]);
    // Qualified's usual 20% of $10,000 joins the column's $12,000.
    expect(column('Qualified')).toHaveTextContent(figures('3 deals', '$70,000', '$14,000'));
    expect(within(column('New')).getByText('No deals')).toBeInTheDocument();
  });

  it('puts it at the bottom when it is dropped in the space under the last card', async () => {
    await openBoard();
    const underLastCard = { x: onCard('qualified', 0).x, y: CARDS_TOP + COLUMN_HEIGHT - 20 };
    dragWithMouse(TRAIL_CAMERAS.name, onCard('qualified', 0), underLastCard);

    await waitFor(() =>
      expect(moves).toEqual([
        { dealId: TRAIL_CAMERAS.id, body: { stage: 'qualified', before_deal_id: null } },
      ]),
    );
    expect(namesIn('Qualified')).toEqual([DOCK_SCHEDULING.name, TRAIL_CAMERAS.name]);
  });

  it('puts a card from another column at the bottom, past the cards it is dragged over', async () => {
    await openBoard();
    const grabNearTop = onCard('new', 0, 5);
    const lowerHalfOfFirstCard = onCard('qualified', 0, CARD_HEIGHT - 5);
    const underLastCard = { x: onCard('qualified', 0).x, y: CARDS_TOP + COLUMN_HEIGHT - 20 };
    dragWithMouse(SKI_RACKS.name, grabNearTop, lowerHalfOfFirstCard, underLastCard);

    await waitFor(() =>
      expect(moves).toEqual([
        { dealId: SKI_RACKS.id, body: { stage: 'qualified', before_deal_id: null } },
      ]),
    );
    expect(namesIn('Qualified')).toEqual([
      TRAIL_CAMERAS.name,
      DOCK_SCHEDULING.name,
      SKI_RACKS.name,
    ]);
  });

  it('leaves it where it was when it is let go in the gap between two columns', async () => {
    await openBoard();
    const gap = { x: CARD_WIDTH + (COLUMN_STEP - CARD_WIDTH) / 2, y: onCard('new', 0).y };
    dragWithMouse(SKI_RACKS.name, onCard('new', 0), gap);

    expect(await screen.findByText('Ski racks was dropped in New.')).toBeInTheDocument();
    expect(namesIn('New')).toEqual([SKI_RACKS.name]);
    expect(moves).toEqual([]);
  });
});
