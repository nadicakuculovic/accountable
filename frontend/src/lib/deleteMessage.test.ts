import { describe, expect, it } from 'vitest';
import {
  activityDeleteMessage,
  contactDeleteMessage,
  dealDeleteMessage,
  organizationDeleteMessage,
} from './deleteMessage';

describe('delete messages', () => {
  it('match the four messages in the spec', () => {
    expect(organizationDeleteMessage('Northwind Logistics', 4, 3)).toBe(
      'Delete Northwind Logistics? Its 4 contacts and 3 deals will stay, without an organization.',
    );
    expect(contactDeleteMessage('Maya Chen', 2, 9)).toBe(
      "Delete Maya Chen? This contact's 2 deals will stay, without a main contact. The 9 activities logged on this contact will be deleted.",
    );
    expect(dealDeleteMessage('Website redesign', 6)).toBe(
      'Delete Website redesign? The 6 activities logged on this deal will be deleted.',
    );
    expect(activityDeleteMessage('call')).toBe('Delete this call?');
  });

  it('leave out counts of zero', () => {
    expect(organizationDeleteMessage('Acme', 0, 0)).toBe('Delete Acme?');
    expect(organizationDeleteMessage('Acme', 0, 3)).toBe(
      'Delete Acme? Its 3 deals will stay, without an organization.',
    );
    expect(contactDeleteMessage('Maya', 0, 2)).toBe(
      'Delete Maya? The 2 activities logged on this contact will be deleted.',
    );
    expect(contactDeleteMessage('Maya', 0, 0)).toBe('Delete Maya?');
    expect(dealDeleteMessage('Kiosks', 0)).toBe('Delete Kiosks?');
  });

  it('use the singular for one', () => {
    expect(organizationDeleteMessage('Acme', 2, 1)).toBe(
      'Delete Acme? Its 2 contacts and 1 deal will stay, without an organization.',
    );
    expect(organizationDeleteMessage('Acme', 1, 0)).toBe(
      'Delete Acme? Its 1 contact will stay, without an organization.',
    );
    expect(contactDeleteMessage('Maya', 1, 1)).toBe(
      "Delete Maya? This contact's 1 deal will stay, without a main contact. The 1 activity logged on this contact will be deleted.",
    );
    expect(dealDeleteMessage('Kiosks', 1)).toBe(
      'Delete Kiosks? The 1 activity logged on this deal will be deleted.',
    );
  });
});
