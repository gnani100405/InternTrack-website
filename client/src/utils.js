export const STATUSES = ['Wishlist', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

const MS_DAY = 24 * 60 * 60 * 1000;

export function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// "2026-12-19T00:00:00.000Z" -> "2026-12-19" for <input type="date">
export function toInputDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

// Turns a deadline into short text plus a tone the UI can colour.
export function deadlineInfo(deadline, status) {
  if (!deadline) return null;
  const closed = status === 'Offer' || status === 'Rejected';
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const days = Math.ceil((new Date(deadline) - startOfToday) / MS_DAY);

  if (closed) return { text: formatDate(deadline), tone: 'quiet' };
  if (days < 0) return { text: `Deadline passed (${formatDate(deadline)})`, tone: 'late' };
  if (days === 0) return { text: 'Deadline today', tone: 'urgent' };
  if (days <= 7) return { text: `Due in ${days} day${days === 1 ? '' : 's'}`, tone: 'urgent' };
  return { text: `Due ${formatDate(deadline)}`, tone: 'quiet' };
}
