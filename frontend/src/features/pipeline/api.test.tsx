import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { useMoveDeal } from './api';
import { SKI_RACKS } from './fixtures';

function MoveButton({ onMove }: { onMove: (started: boolean) => void }) {
  const move = useMoveDeal();
  return (
    <button
      type="button"
      onClick={() => onMove(move({ dealId: SKI_RACKS.id, stage: 'won', beforeDealId: null }))}
    >
      Move
    </button>
  );
}

describe('useMoveDeal', () => {
  it('starts no move, and saves nothing, before the board has loaded', async () => {
    const posts: string[] = [];
    server.use(
      http.post('/api/deals/:id/move', ({ params }) => {
        posts.push(String(params.id));
        return HttpResponse.json({ id: SKI_RACKS.id, new_customer: null });
      }),
    );
    const onMove = vi.fn();
    const { user } = renderWithProviders(<MoveButton onMove={onMove} />);
    await user.click(screen.getByRole('button', { name: 'Move' }));
    expect(onMove).toHaveBeenCalledWith(false);
    expect(posts).toEqual([]);
  });
});
