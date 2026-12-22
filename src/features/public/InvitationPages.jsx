import { useRef } from 'react';
import { formatEventDay, formatTimeRange, googleCalendarUrl, ICS_URL, isAppleDevice } from './eventFormat.js';
import InviteCoverFireworks from './InviteCoverFireworks.jsx';

// Invitation pages rebuilt from the Canva design ("we invite you.pdf") as real HTML.
// Only decoration (paper texture, gold frame, logo, ornaments) is imagery; all text is
// live text sized with container-query units, so it scales with the phone's width.

// Fallback shown until the saved event details load (or if they cannot be fetched).
export const DEFAULT_EVENT = Object.freeze({
  eventDate: '2027-01-18',
  startTime: '16:00',
  endTime: '21:00',
  venueName: 'Midaz',
  venueAddress: 'Jl. Jend. Sudirman Kav.52-53, Senayan Kebayoran Baru Jakarta Selatan DKI Jakarta',
  resolvedMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Midaz%20Jl.%20Jend.%20Sudirman%20Kav.52-53%20Jakarta',
  startsAt: '2027-01-18T09:00:00.000Z',
  endsAt: '2027-01-18T14:00:00.000Z',
  timeZone: 'Asia/Jakarta',
  title: 'Bandar Djakarta 25th Anniversary',
});

// Fallback dresscode (same as the design) until the saved event details load.
export const DEFAULT_DRESSCODE = Object.freeze([
  { label: 'Black', finish: 'SOLID', color: '#050505' },
  { label: 'White', finish: 'SOLID', color: '#fffdf6' },
  { label: 'Gold', finish: 'GOLD', color: '#d3ae58' },
  { label: 'Silver', finish: 'SILVER', color: '#c9ccd8' },
  { label: 'Navy', finish: 'SOLID', color: '#15106a' },
]);

// Swatch circle for one dresscode colour (also used by the dashboard preview).
export function DresscodeSwatch({ item }) {
  const finish = item.finish === 'GOLD' ? 'is-gold' : item.finish === 'SILVER' ? 'is-silver' : '';
  return <span className={`invite-swatch ${finish}`} style={finish ? undefined : { background: item.color }} aria-hidden="true" />;
}

function Divider() {
  return <img className="invite-divider" src="/invitation/divider.webp" alt="" aria-hidden="true" />;
}

// The Canva frame, rebuilt so it always fits the screen: the two gold outlines are vector
// (they stretch to any phone height without blurring or thickening) and the glitter
// clusters from the original artwork sit at the top-right and bottom-left corners.
export function GoldFrame() {
  return <>
    <img className="invite-glitter is-top-right" src="/invitation/glitter-tr.webp" alt="" aria-hidden="true" />
    <img className="invite-glitter is-bottom-left" src="/invitation/glitter-bl.webp" alt="" aria-hidden="true" />
    <svg className="invite-frame-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="invite-frame-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc8c" />
          <stop offset=".35" stopColor="#c8953a" />
          <stop offset=".65" stopColor="#f3d27a" />
          <stop offset="1" stopColor="#a8701f" />
        </linearGradient>
      </defs>
      <polygon points="0,6.6 88,0 100,92 11.3,100" />
      <polygon points="5.8,3.4 94.7,2.6 94.2,96.4 6.4,96.9" />
    </svg>
  </>;
}

// Shared page shell: paper texture, optional decorations, then the page content.
export function InvitePage({ className = '', label, decorations, children, ...rest }) {
  return <section className={`invite-art-page invite-paper invite-motion-item ${className}`} aria-label={label} {...rest}>
    {decorations}
    <div className="invite-page-content">{children}</div>
  </section>;
}

// Guest lists are often typed in capitals ("SYAHM UDRIJAN LUBIS"); capitals in a script font
// are hard to read, so an all-caps name is shown as "Syahm Udrijan Lubis". Names that already
// mix upper and lower case are left exactly as entered.
export function displayName(name = '') {
  const text = String(name).trim();
  if (/\p{Ll}/u.test(text)) return text;
  return text.toLocaleLowerCase('id-ID').replace(/(^|[\s(.'-])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase('id-ID'));
}

export function CoverPage({ id, recipientName, onOpen, onOpenTicket, playPanel, movingGold }) {
  const logoRef = useRef(null);
  return <InvitePage
    id={id}
    className={`invite-cover ${playPanel ? 'has-play' : ''}`}
    label="Bandar Djakarta invitation cover"
    decorations={<>
      <img className="invite-cover-wave is-left" src="/invitation/gold-wave.webp" alt="" aria-hidden="true" />
      <img className="invite-cover-wave is-right" src="/invitation/gold-wave.webp" alt="" aria-hidden="true" />
      {movingGold}
      <InviteCoverFireworks anchorRef={logoRef} />
    </>}
  >
    <p className="invite-cover-greeting">Warm greetings,</p>
    <h1 className="invite-cover-name invite-gold-text" aria-label={recipientName}>{displayName(recipientName)}</h1>
    <Divider />
    <p className="invite-cover-greeting">We invite you to our</p>
    <img ref={logoRef} className="invite-cover-logo" src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" width="1004" height="565" />
    <a className="invite-cover-link" href="#rsvp" onClick={onOpen}>Invitation here</a>
    {onOpenTicket && <a className="invite-cover-ticket" href="#rsvp" onClick={onOpenTicket}>▦ Show my QR ticket</a>}
    {playPanel}
  </InvitePage>;
}

// Gold glitter band from the design, sweeping across the page behind the content.
function GoldWave({ className = '' }) {
  return <img className={`invite-wave-band ${className}`} src="/invitation/gold-wave.webp" alt="" aria-hidden="true" />;
}

// "Add to calendar": Google Calendar on Android/desktop, the .ics file (Apple Calendar) on iPhone/iPad;
// the other option stays available as a small link underneath.
function SaveToCalendar({ event }) {
  const apple = isAppleDevice();
  const google = { href: googleCalendarUrl(event), target: '_blank', rel: 'noreferrer' };
  const ics = { href: ICS_URL, download: 'bandar-djakarta-25th.ics' };
  return <div className="invite-calendar-actions">
    <a className="invite-calendar-save" {...(apple ? ics : google)}>Add to Calendar</a>
    <a className="invite-calendar-alt" {...(apple ? google : ics)}>{apple ? 'Use Google Calendar' : 'Apple / Outlook (.ics)'}</a>
  </div>;
}

// Date, time, venue and dresscode on one page, as in the design.
export function CalendarPage({ id, movingGold, event = DEFAULT_EVENT }) {
  const date = formatEventDay(event.eventDate) || formatEventDay(DEFAULT_EVENT.eventDate);
  const items = event?.dresscode?.length ? event.dresscode : DEFAULT_DRESSCODE;
  const note = event?.dresscodeNote ?? 'Please Dress Accordingly';
  const theme = (event?.dresscodeTheme ?? '').trim();
  return <InvitePage id={id} className="invite-calendar" label="Event date, venue and dress code" decorations={movingGold}>
    <h2 className="invite-title invite-gold-text">Book Your Calendar</h2>
    <p className="invite-date-line invite-gold-text">{date.day}<sup>{date.suffix.toLowerCase()}</sup> {date.month} {date.year}</p>
    <p className="invite-date-time invite-gold-text">{formatTimeRange(event.startTime, event.endTime)}</p>
    {event.startsAt && <SaveToCalendar event={event} />}
    <GoldWave className="is-calendar" />
    <a className="invite-venue" href={event.resolvedMapsUrl} target="_blank" rel="noreferrer">
      <span className="invite-venue-name invite-gold-text"><img src="/invitation/pin.webp" alt="" aria-hidden="true" />{event.venueName}</span>
      <span className="invite-venue-address">{event.venueAddress}</span>
      <span className="invite-venue-hint">Open in Google Maps ↗</span>
    </a>
    <div className="invite-dresscode-block">
      <h3 className="invite-title invite-gold-text">Dresscode</h3>
      {theme && <p className="invite-dresscode-theme"><span className="invite-dresscode-theme-label">Theme:</span> <span className="invite-dresscode-theme-name invite-gold-text">{theme}</span></p>}
      {note && <p className="invite-subtitle invite-gold-text">{note}</p>}
      <ul className="invite-swatches" aria-label="Dresscode colours">
        {items.map((item, index) => <li key={`${item.label}-${index}`} title={item.label}><DresscodeSwatch item={item} /><span className="sr-only">{item.label}</span></li>)}
      </ul>
    </div>
  </InvitePage>;
}

export function ThankYouPage({ id, movingGold }) {
  return <InvitePage id={id} className="invite-thanks" label="Thank you for being part of Bandar Djakarta" decorations={<>
    <img className="invite-glitter is-top-left" src="/invitation/glitter-tr.webp" alt="" aria-hidden="true" />
    {movingGold}
  </>}>
    <img className="invite-thanks-logo" src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" width="1004" height="565" />
    <div className="invite-thanks-body">
      <p>For 25 years, you have been part of our story, Through every moment, every step, and every memory. Your trust and support have made this journey meaningful, And turned every milestone into something beautiful.</p>
      <p>As we celebrate this silver milestone, We are grateful to have had you by our side. Thank you for being part of our journey, And for making the past 25 years truly unforgettable.</p>
    </div>
    <GoldWave className="is-thanks" />
    <p className="invite-thanks-closing">Thank You for become part of our journey!</p>
  </InvitePage>;
}
