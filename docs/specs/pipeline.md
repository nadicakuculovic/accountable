# Pipeline

Part of the spec. Read `docs/spec.md` first: it has the summary and the index of area files. The pipeline shows the deals as cards on a board, one column per stage, moved by dragging. The deal rules it follows are in `deals.md`.

## Rules

**Order on the board**

- Each deal has a place in its stage's column. A dropped card stays where it was dropped, including after a refresh.
- The order is shared: everyone sees the cards in the same order. Moving a card within its column changes only the order, not who last changed the deal. Moving it to another column is a stage change, made by the person who moved it (`deals.md`).
- A new deal goes to the top of its column. A deal whose stage changes through the form or its page also goes to the top of its new column.
- The Won and Lost columns show only deals whose close date is no more than 30 days before today.

## Screen

- **Header:** the number of open deals, their total value and their expected revenue. Under it, a slim pipeline strip shows how the open value splits across the stages (`look.md`).
- **Columns:** six, one per stage, in order.
  - Each column's header is filled with the stage's color and shows the stage name and an "Add deal" button.
  - Under the header: the number of cards, their total value, their expected revenue and the stage's usual probability.
  - The Won and Lost columns say "Closed in the last 30 days" in place of the probability.
- **Cards:** each card shows the deal name, organization, value and close date, plus a Late badge if it applies. Clicking a card, or pressing Enter on it, opens the deal.
- **Moving a card:** drag it to another column or within its column, and drop it anywhere.
  - The keyboard works too: Space picks the card up, the arrow keys move it and Space or Enter drops it.
  - All the figures update as soon as the card is dropped.
  - If saving fails, the card goes back to where it was and a message says "Couldn't move the deal. Try again."
- **Adding:** each column has an "Add deal" button that opens the deal form at that stage. The new card goes at the top of the column.
- **Scrolling:** each column scrolls on its own. On a narrow screen the board scrolls sideways.
- **Large boards:** the board shows every open deal, and its columns draw every card, not just the visible ones. It's meant to stay smooth with up to 1,000 cards. Beyond that, the Deals table is the better tool.

## API

| Method | Path | Notes |
|---|---|---|
| POST | `/api/deals/{id}/move` | Body: `{stage, before_deal_id}`. Places the deal just before that deal in the column; `null` means at the bottom. Follows the stage-change rules if the stage changes. Returns the deal, and the contact if it became a customer |
| GET | `/api/pipeline` | Each stage's cards and totals, and the open-deal totals |

## Frontend

**The board:**
- One sortable list per column, inside one dnd-kit `DndContext`. A column can take a drop even when it's empty.
- The pointer sensor waits for a 5 px move, so a click still opens the card. The keyboard sensor uses `sortableKeyboardCoordinates`, and only Space picks a card up: dnd-kit would also use Enter, which opens the card here. While a card is held, its own Enter handler does nothing, since it runs before dnd-kit drops the card.
- On a drop, the board updates its cache before the server answers. It works out the column and board totals again from that cache, and sets the new stage's usual probability, with the pure functions in `boardState.ts`. If the server returns an error, it puts back the saved snapshot. When the call settles, it refreshes the affected queries.
