import { useMemo, useState } from 'react';
import { Select, type ComboboxData } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

export type Option = { value: string; label: string };
export type OptionGroup = { group: string; items: Option[] };

type Props = {
  label: string;
  placeholder?: string;
  value: number | null;
  /** The label of the chosen record, so it shows before any search. */
  valueLabel?: string | null;
  onChange: (id: number | null, label: string | null) => void;
  /** Finds matching records on the server. Groups are shown in order. */
  search: (q: string) => Promise<OptionGroup[]>;
  searchKey: readonly unknown[];
  clearable?: boolean;
  required?: boolean;
  error?: string;
  disabled?: boolean;
};

/** A searchable select whose matches come from the server. */
export function RecordSelect({
  label,
  placeholder,
  value,
  valueLabel,
  onChange,
  search,
  searchKey,
  clearable = true,
  required = false,
  error,
  disabled,
}: Props) {
  const [searchValue, setSearchValue] = useState(valueLabel ?? '');
  const [focused, setFocused] = useState(false);
  const [shownLabel, setShownLabel] = useState(valueLabel);
  // When the form sets the value itself, show the new record's name.
  if (valueLabel !== shownLabel) {
    setShownLabel(valueLabel);
    if (!focused) setSearchValue(valueLabel ?? '');
  }
  // While the field shows the chosen record's name, search for everything.
  const typed = focused && searchValue !== (valueLabel ?? '') ? searchValue : '';
  const [q] = useDebouncedValue(typed, 250);
  const results = useQuery({
    queryKey: [...searchKey, q],
    queryFn: () => search(q),
    placeholderData: keepPreviousData,
    enabled: focused,
    staleTime: 5_000,
  });

  const data: ComboboxData = useMemo(() => {
    const groups = (results.data ?? []).filter((group) => group.items.length > 0);
    const seen = new Set(groups.flatMap((group) => group.items.map((item) => item.value)));
    const chosen =
      value != null && valueLabel && !seen.has(String(value))
        ? [{ value: String(value), label: valueLabel }]
        : [];
    if (groups.length === 1 && !groups[0].group) return [...chosen, ...groups[0].items];
    return chosen.length ? [{ group: 'Chosen', items: chosen }, ...groups] : groups;
  }, [results.data, value, valueLabel]);

  return (
    <Select
      label={label}
      placeholder={placeholder}
      data={data}
      value={value != null ? String(value) : null}
      onChange={(next, option) => {
        const label = next ? (option?.label ?? null) : null;
        onChange(next ? Number(next) : null, label);
        setSearchValue(label ?? '');
      }}
      searchable
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setSearchValue(valueLabel ?? '');
      }}
      filter={({ options }) => options}
      nothingFoundMessage={results.isFetching ? 'Searching…' : 'No matches'}
      clearable={clearable}
      allowDeselect={clearable}
      withAsterisk={required}
      error={error}
      disabled={disabled}
      maxDropdownHeight={280}
      comboboxProps={{ shadow: 'md', radius: 12 }}
    />
  );
}
