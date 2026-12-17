import { useState } from 'react';
import { useNavigate } from 'react-router';
import { CloseButton, Combobox, TextInput, useCombobox } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch } from '@tabler/icons-react';
import { stage } from '../../lib/stages';
import { useSearch, type Found, type Group } from './api';
import './search.css';

/** The search waits this long after typing stops, as the tables' search does. */
export const SEARCH_DELAY_MS = 250;
const PLACEHOLDER = 'Search organizations, contacts and deals';

type Section = 'organizations' | 'contacts' | 'deals';

type Match = { path: string; name: string; detail: string };

type GroupView = {
  section: Section;
  label: string;
  matches: Match[];
  /** The address of the section's table, searched for the same text, when there are more matches. */
  seeAllPath: string | null;
};

/** The values given, without the empty ones, with a dot between them. */
const joined = (...values: (string | null)[]) => values.filter(Boolean).join(' · ');

function groupView<T extends { id: number; name: string }>(
  section: Section,
  label: string,
  q: string,
  group: Group<T>,
  detail: (item: T) => string,
): GroupView {
  return {
    section,
    label,
    matches: group.items.map((item) => ({
      path: `/${section}/${item.id}`,
      name: item.name,
      detail: detail(item),
    })),
    seeAllPath:
      group.total > group.items.length ? `/${section}?${new URLSearchParams({ q })}` : null,
  };
}

/** The groups in order, leaving out any with no matches. */
function groupsOf(found: Found): GroupView[] {
  const { q } = found;
  return [
    groupView('organizations', 'Organizations', q, found.organizations, (org) =>
      joined(org.industry),
    ),
    groupView('contacts', 'Contacts', q, found.contacts, (contact) =>
      joined(contact.organization_name),
    ),
    groupView('deals', 'Deals', q, found.deals, (deal) =>
      joined(deal.organization_name, stage(deal.stage).name),
    ),
  ].filter((group) => group.matches.length > 0);
}

function Matches({ found }: { found: Found }) {
  const groups = groupsOf(found);
  if (groups.length === 0) {
    return <Combobox.Empty>{`No matches for "${found.q}"`}</Combobox.Empty>;
  }
  return groups.map((group) => (
    <Combobox.Group label={group.label} key={group.section}>
      {group.matches.map((match) => (
        <Combobox.Option value={match.path} key={match.path}>
          <span className="search-name">{match.name}</span>
          {match.detail ? <span className="search-detail">{match.detail}</span> : null}
        </Combobox.Option>
      ))}
      {group.seeAllPath ? (
        <Combobox.Option value={group.seeAllPath} className="search-see-all">
          {`See all ${group.section} matching "${found.q}"`}
        </Combobox.Option>
      ) : null}
    </Combobox.Group>
  ));
}

/** The search box in the top bar: finds any organization, contact or deal as you type. */
export function SearchBox() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  // Esc or a click outside closes the dropdown and keeps the text. Typing opens it again.
  const [dismissed, setDismissed] = useState(false);
  const [q] = useDebouncedValue(text.trim(), SEARCH_DELAY_MS);
  const results = useSearch(q);
  // While new matches load, the last ones stay. With the box empty, there's nothing to show.
  const found = text.trim() && q ? results.data : undefined;
  const combobox = useCombobox({
    opened: found !== undefined && !dismissed,
    onOpenedChange: (opened) => setDismissed(!opened),
  });

  const type = (value: string) => {
    setText(value);
    setDismissed(false);
    combobox.resetSelectedOption();
  };

  const open = (path: string) => {
    type('');
    navigate(path);
  };

  return (
    <Combobox
      store={combobox}
      onOptionSubmit={open}
      shadow="md"
      radius={12}
      classNames={{
        dropdown: 'search-dropdown',
        options: 'search-options',
        option: 'search-option',
        groupLabel: 'search-group-label',
        empty: 'search-empty',
      }}
    >
      <Combobox.Target withExpandedAttribute>
        <TextInput
          className="search-box"
          aria-label="Search"
          placeholder={PLACEHOLDER}
          value={text}
          onChange={(event) => type(event.currentTarget.value)}
          leftSection={<IconSearch size={16} stroke={1.75} aria-hidden />}
          rightSection={
            text ? (
              <CloseButton size="sm" aria-label="Clear search" onClick={() => type('')} />
            ) : null
          }
          rightSectionPointerEvents="all"
        />
      </Combobox.Target>
      <Combobox.Dropdown>
        <Combobox.Options>{found ? <Matches found={found} /> : null}</Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
