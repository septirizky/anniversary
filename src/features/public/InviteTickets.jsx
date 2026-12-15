import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { QRCodeCanvas } from 'qrcode.react';
import { CharacterArt } from './characterArt.jsx';
import PlayButtons from '../play/PlayButtons.jsx';
import { rememberInvitationPath, rememberParticipants, tokenFromProfileUrl } from '../play/participantDevice.js';

// QR tickets shown inside the invitation, right after RSVP and every time the guest reopens
// their invitation link, so they can simply show it at check-in.
function TicketCard({ ticket }) {
  const qrRef = useRef(null);
  const download = () => {
    const canvas = qrRef.current?.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${ticket.participantCode}-ticket.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };
  const profilePath = ticket.profileUrl ? new URL(ticket.profileUrl).pathname : null;

  return <article className="invite-ticket">
    <div className="invite-ticket-head">
      <div className="flex min-w-0 items-center gap-3">
        {ticket.character && <CharacterArt character={ticket.character} />}
        <div className="min-w-0"><p className="invite-ticket-name">{ticket.fullName}</p>{ticket.character && <p className="invite-ticket-character">Plays as {ticket.character.name}</p>}</div>
      </div>
      {ticket.checkedIn && <span className="invite-ticket-checked">Checked in ✓</span>}
    </div>
    <div ref={qrRef} className="invite-ticket-qr">
      <QRCodeCanvas value={ticket.ticketUrl} size={220} level="H" includeMargin imageSettings={{ src: '/invitation/logo-25th.webp', height: 34, width: 60, excavate: true }} />
      <p className="invite-ticket-code">{ticket.participantCode}</p>
    </div>
    <PlayButtons token={ticket.profileUrl ? tokenFromProfileUrl(ticket.profileUrl) : null} />
    <div className="invite-ticket-actions">
      <button type="button" onClick={download} className="invite-calendar-save">Download QR</button>
      {profilePath && <Link to={profilePath} className="invite-calendar-save">Character &amp; profile</Link>}
    </div>
  </article>;
}

export default function InviteTickets({ tickets }) {
  // Remember these guests on this phone for the venue "Scan to play" QR (/play).
  useEffect(() => {
    (tickets || []).forEach((ticket) => rememberInvitationPath(ticket.profileUrl ? tokenFromProfileUrl(ticket.profileUrl) : null));
    rememberParticipants((tickets || []).map((ticket) => ({ token: ticket.profileUrl ? tokenFromProfileUrl(ticket.profileUrl) : null, fullName: ticket.fullName, participantCode: ticket.participantCode, character: ticket.character || null })));
  }, [tickets]);
  if (!tickets?.length) return null;
  return <div className="invite-tickets">
    <p className="invite-tickets-hint">Show this QR code at the check-in desk. You can reopen this invitation link anytime to see it again.</p>
    {tickets.map((ticket) => <TicketCard key={ticket.participantCode} ticket={ticket} />)}
  </div>;
}
