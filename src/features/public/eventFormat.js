// Formatting for the event details shown on the invitation (design is in English).
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function ordinalSuffix(day) {
  if (day % 100 >= 11 && day % 100 <= 13) return 'Th';
  return { 1: 'St', 2: 'Nd', 3: 'Rd' }[day % 10] || 'Th';
}

// "2027-01-18" -> { day: '18', suffix: 'Th', month: 'January', year: '2027' }
export function formatEventDay(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return null;
  return { day: String(day), suffix: ordinalSuffix(day), month: MONTHS[month - 1], year: String(year) };
}

export const formatTimeRange = (start, end) => `${start.replace(':', '.')} - ${end.replace(':', '.')}`;

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
export const ICS_URL = `${API_BASE}/public/event-settings/calendar.ics`;

export function googleCalendarUrl(event) {
  const stamp = (iso) => iso.replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(event.startsAt)}/${stamp(event.endsAt)}`,
    location: `${event.venueName}, ${event.venueAddress}`,
    details: `Lokasi: ${event.resolvedMapsUrl}`,
    ctz: event.timeZone,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export const isAppleDevice = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document;
