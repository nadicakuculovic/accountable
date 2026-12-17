import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test/render';
import { RecordSelect, type Option, type OptionGroup } from './RecordSelect';

const NORTHWIND = { value: '4', label: 'Northwind Logistics' };
const BRIGHTFOLD = { value: '9', label: 'Brightfold Studio' };
const HARROW = { id: 7, label: 'Harrow & Pike' };
const ORGANIZATIONS: Option[] = [NORTHWIND, BRIGHTFOLD];

type Choice = { id: number | null; label: string | null };
const NO_CHOICE: Choice = { id: null, label: null };

/** A server search over the organizations, in one unnamed group. */
function searchOrganizations(q: string): Promise<OptionGroup[]> {
  const items = ORGANIZATIONS.filter((option) =>
    option.label.toLowerCase().includes(q.toLowerCase()),
  );
  return Promise.resolve([{ group: '', items }]);
}

function renderSelect({
  initial = NO_CHOICE,
  search = searchOrganizations,
}: {
  initial?: Choice;
  search?: (q: string) => Promise<OptionGroup[]>;
} = {}) {
  const searches = vi.fn(search);
  const onChange = vi.fn();
  function Harness() {
    const [choice, setChoice] = useState(initial);
    return (
      <>
        <RecordSelect
          label="Organization"
          value={choice.id}
          valueLabel={choice.label}
          onChange={(id, label) => {
            onChange(id, label);
            setChoice({ id, label });
          }}
          search={searches}
          searchKey={['test-organizations']}
        />
        <button type="button" onClick={() => setChoice(HARROW)}>
          Fill in Harrow & Pike
        </button>
        <button type="button" onClick={() => setChoice(NO_CHOICE)}>
          Clear the organization
        </button>
      </>
    );
  }
  const view = renderWithProviders(<Harness />);
  const field = () => screen.getByRole('combobox', { name: 'Organization' });
  const optionNames = () =>
    within(screen.getByRole('listbox'))
      .queryAllByRole('option')
      .map((option) => option.textContent);
  return { ...view, field, optionNames, searches, onChange };
}

describe('RecordSelect', () => {
  // The first test in a file also pays for React's and Mantine's first render, so it's a
  // quick one. The search test waits out the search delay on top of its own work.
  it('picks a match and shows its name', async () => {
    const { user, field, onChange } = renderSelect();
    await user.click(field());
    await user.click(await screen.findByRole('option', { name: BRIGHTFOLD.label }));
    expect(onChange).toHaveBeenCalledWith(Number(BRIGHTFOLD.value), BRIGHTFOLD.label);
    expect(field()).toHaveValue(BRIGHTFOLD.label);
  });

  it('lists every record on focus, then searches the server once typing stops', async () => {
    const { user, field, optionNames, searches } = renderSelect();
    await user.click(field());
    await waitFor(() => expect(optionNames()).toEqual([NORTHWIND.label, BRIGHTFOLD.label]));

    await user.type(field(), 'north');
    await waitFor(() => expect(optionNames()).toEqual([NORTHWIND.label]));
    expect(searches.mock.calls.map(([q]) => q)).toEqual(['', 'north']);
  });

  it('clears the choice when the chosen record is picked again', async () => {
    const { user, field, onChange } = renderSelect({
      initial: { id: Number(NORTHWIND.value), label: NORTHWIND.label },
    });
    await user.click(field());
    await user.click(await screen.findByRole('option', { name: NORTHWIND.label }));
    expect(onChange).toHaveBeenCalledWith(null, null);
    expect(field()).toHaveValue('');
  });

  it("shows the chosen record before any search, and first when the matches don't include it", async () => {
    const { user, field, optionNames, searches } = renderSelect({ initial: HARROW });
    expect(field()).toHaveValue(HARROW.label);
    expect(searches).not.toHaveBeenCalled();

    await user.click(field());
    await waitFor(() =>
      expect(optionNames()).toEqual([HARROW.label, NORTHWIND.label, BRIGHTFOLD.label]),
    );
  });

  it('keeps named groups in order, after the chosen record', async () => {
    const { user, field, optionNames } = renderSelect({
      initial: HARROW,
      search: () =>
        Promise.resolve([
          { group: 'At Northwind', items: [NORTHWIND] },
          { group: 'Empty', items: [] },
          { group: 'Others', items: [BRIGHTFOLD] },
        ]),
    });
    await user.click(field());
    await waitFor(() =>
      expect(optionNames()).toEqual([HARROW.label, NORTHWIND.label, BRIGHTFOLD.label]),
    );
    const listbox = within(screen.getByRole('listbox'));
    expect(listbox.getByText('Chosen')).toBeInTheDocument();
    expect(listbox.getByText('At Northwind')).toBeInTheDocument();
    expect(listbox.queryByText('Empty')).not.toBeInTheDocument();
  });

  it('says it is searching, then that nothing matches', async () => {
    let answer: (groups: OptionGroup[]) => void = () => {};
    const pending = new Promise<OptionGroup[]>((resolve) => (answer = resolve));
    const { user, field } = renderSelect({ search: () => pending });
    await user.click(field());
    expect(await screen.findByText('Searching…')).toBeInTheDocument();
    answer([]);
    expect(await screen.findByText('No matches')).toBeInTheDocument();
  });

  it('puts the chosen name back when leaving the field without picking', async () => {
    const { user, field, onChange } = renderSelect({ initial: HARROW });
    await user.clear(field());
    await user.type(field(), 'zzz');
    await user.tab();
    expect(field()).toHaveValue(HARROW.label);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('empties the field when leaving it without picking, if nothing was chosen', async () => {
    const { user, field, onChange } = renderSelect();
    await user.type(field(), 'zzz');
    await user.tab();
    expect(field()).toHaveValue('');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the new name when the form fills in or clears the record itself', async () => {
    const { user, field } = renderSelect();
    expect(field()).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Fill in Harrow & Pike' }));
    expect(field()).toHaveValue(HARROW.label);
    await user.click(screen.getByRole('button', { name: 'Clear the organization' }));
    expect(field()).toHaveValue('');
  });
});
