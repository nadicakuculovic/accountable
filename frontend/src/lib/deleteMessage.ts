/** The delete messages in 2.3 of the spec. Counts of zero are left out. */
import { plural } from './format';

function joinCounts(parts: string[]): string {
  return parts.join(' and ');
}

export function organizationDeleteMessage(
  name: string,
  contactCount: number,
  dealCount: number,
): string {
  const parts = [
    contactCount > 0 ? plural(contactCount, 'contact') : '',
    dealCount > 0 ? plural(dealCount, 'deal') : '',
  ].filter(Boolean);
  const question = `Delete ${name}?`;
  if (parts.length === 0) return question;
  return `${question} Its ${joinCounts(parts)} will stay, without an organization.`;
}

export function contactDeleteMessage(
  name: string,
  dealCount: number,
  activityCount: number,
): string {
  const sentences = [`Delete ${name}?`];
  if (dealCount > 0) {
    sentences.push(
      `This contact's ${plural(dealCount, 'deal')} will stay, without a main contact.`,
    );
  }
  if (activityCount > 0) {
    sentences.push(
      `The ${plural(activityCount, 'activity', 'activities')} logged on this contact will be deleted.`,
    );
  }
  return sentences.join(' ');
}

export function dealDeleteMessage(name: string, activityCount: number): string {
  const sentences = [`Delete ${name}?`];
  if (activityCount > 0) {
    sentences.push(
      `The ${plural(activityCount, 'activity', 'activities')} logged on this deal will be deleted.`,
    );
  }
  return sentences.join(' ');
}

export function activityDeleteMessage(type: 'note' | 'call' | 'email'): string {
  return `Delete this ${type}?`;
}
