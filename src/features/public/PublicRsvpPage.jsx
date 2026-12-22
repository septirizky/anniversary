import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/dm-serif-display/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/great-vibes/400.css';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/600.css';
import { apiClient } from '../../services/apiClient.js';
import InviteMemoryCarousel from './InviteMemoryCarousel.jsx';
import InviteTickets from './InviteTickets.jsx';
import CoverPlay from '../play/CoverPlay.jsx';
import { CharacterPickerModal } from './CharacterPicker.jsx';
import { CharacterArt } from './characterArt.jsx';
import { InvitationMusic, InvitationNav } from './InvitationControls.jsx';
import { CalendarPage, CoverPage, ThankYouPage } from './InvitationPages.jsx';

// Gold dust drifting down each invitation page. Positions/timings are deterministic
// (no Math.random) so renders are stable; ~1 in 6 flecks is a larger sparkle.
const GOLD_FLECKS = Array.from({ length: 28 }, (_, index) => {
  const sparkle = index % 6 === 0;
  return {
    left: `${(index * 37 + 7) % 100}%`,
    '--fleck-delay': `${-((index * 2.3) % 14)}s`,
    '--fleck-duration': `${9 + ((index * 7) % 8)}s`,
    '--fleck-sway': `${(index % 2 ? 1 : -1) * (12 + (index % 4) * 6)}px`,
    '--fleck-size': `${sparkle ? 4 : 1.5 + (index % 3) * 0.75}px`,
    '--fleck-alpha': sparkle ? 0.95 : 0.55 + (index % 4) * 0.1,
  };
});

function InviteMovingGold() {
  return <span className="invite-moving-gold" aria-hidden="true">
    {GOLD_FLECKS.map((style, index) => <i key={index} style={style} />)}
  </span>;
}

function InvitationAtmosphere() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!canvas || !context || reduceMotion.matches) return undefined;

    let width = 0;
    let height = 0;
    let frame = 0;
    let particles = [];
    const colors = ['#f3d98a', '#d4b05a', '#c9a24a', '#fff1b8'];

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = width < 640 ? 8 : 12;
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.6 + 0.7,
        speed: Math.random() * 0.34 + 0.12,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)],
      }));
    }

    function draw() {
      context.clearRect(0, 0, width, height);
      particles.forEach((particle) => {
        particle.phase += 0.018;
        particle.y += particle.speed;
        particle.x += Math.sin(particle.phase) * 0.16;
        if (particle.y > height + 4) {
          particle.y = -4;
          particle.x = Math.random() * width;
        }
        context.globalAlpha = 0.22 + (Math.sin(particle.phase) + 1) * 0.16;
        context.fillStyle = particle.color;
        context.shadowColor = particle.color;
        context.shadowBlur = 7;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      context.shadowBlur = 0;
      frame = window.requestAnimationFrame(draw);
    }

    function setMotionState() {
      if (document.hidden) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      else if (!frame) frame = window.requestAnimationFrame(draw);
    }

    resize();
    frame = window.requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', setMotionState);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', setMotionState);
    };
  }, []);

  return <canvas ref={canvasRef} className="invite-gold-dust" aria-hidden="true" />;
}

export default function PublicRsvpPage() {
  const { token } = useParams();
  const [invitation, setInvitation] = useState(null);
  const [memoryPhotos, setMemoryPhotos] = useState([]);
  const [eventDetails, setEventDetails] = useState(undefined);
  const [names, setNames] = useState(['']);
  // Party size chosen by the guest (1 = just the invitee), up to the invitation's "Jumlah".
  const [partySize, setPartySize] = useState(1);
  const [companionNames, setCompanionNames] = useState([]);
  const [characters, setCharacters] = useState([]);
  const [characterId, setCharacterId] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [response, setResponse] = useState('ATTENDING');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const invitationRef = useRef(null);
  const audioRef = useRef(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    apiClient.get(`/invitations/${token}`)
      .then(({ data }) => {
        setInvitation(data.data.invitation);
        setNames([data.data.invitation.recipientName || '']);
      })
      .catch((e) => setError(e.response?.data?.error?.message || 'This invitation link is not valid.'))
      .finally(() => setLoading(false));
    apiClient.get('/public/event-settings')
      .then(({ data }) => setEventDetails(data.data))
      .catch(() => setEventDetails(undefined));
    apiClient.get('/public/event-media/invitation-photos')
      .then(({ data }) => setMemoryPhotos(data.data.photos || []))
      .catch(() => setMemoryPhotos([]));
  }, [token]);

  // Reveal animations: the motion class lives in state (not classList) so React's className
  // updates (e.g. adding is-open) never wipe it.
  const [motion, setMotion] = useState('');
  useEffect(() => {
    const root = invitationRef.current;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!root) return undefined;
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      setMotion('invite-motion-static');
      return undefined;
    }

    setMotion('invite-motion-ready');
    const targets = root.querySelectorAll('.invite-motion-item');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        target.toggleAttribute('data-in-view', isIntersecting);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [invitation, memoryPhotos.length]);

  // Opening gate: the cover is shown alone (scroll locked) until the guest opens it.
  // Once open, sections snap one screen at a time, except while typing in the RSVP form.
  useEffect(() => {
    if (!invitation) return undefined;
    const html = document.documentElement;
    // Guests who already RSVP'd (returning for their QR ticket or the games) are never locked
    // on the cover, so everything on it stays reachable.
    html.classList.toggle('invite-locked', !opened && !invitation.tickets?.length);
    html.classList.toggle('invite-snap', opened);
    const rsvp = document.getElementById('rsvp');
    const pauseSnap = () => html.classList.remove('invite-snap');
    const resumeSnap = (event) => { if (!rsvp?.contains(event.relatedTarget)) html.classList.toggle('invite-snap', opened); };
    rsvp?.addEventListener('focusin', pauseSnap);
    rsvp?.addEventListener('focusout', resumeSnap);
    return () => {
      html.classList.remove('invite-locked', 'invite-snap');
      rsvp?.removeEventListener('focusin', pauseSnap);
      rsvp?.removeEventListener('focusout', resumeSnap);
    };
  }, [invitation, opened]);

  const loadCharacters = () => apiClient.get('/characters').then(({ data }) => setCharacters(data.data.characters || [])).catch(() => {});
  useEffect(() => { if (invitation?.status === 'PENDING') void loadCharacters(); }, [invitation?.status]);
  const selectedCharacter = characters.find((item) => item.id === characterId) || null;
  const inviteeName = names[0] || '';
  const companionLabel = (number) => `${inviteeName.trim() || 'Your name'} +${number}`;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = response === 'ATTENDING'
        ? {
          response,
          ...(characterId ? { characterId } : {}),
          // The companion's name as typed; left empty, they are registered as "<invitee> +1".
          attendees: [{ fullName: inviteeName.trim() }, ...Array.from({ length: Math.min(partySize, limit) - 1 }, (_, index) => ({ fullName: (companionNames[index] || '').trim() || companionLabel(index + 1) }))],
        }
        : { response };
      const { data } = await apiClient.post(`/invitations/${token}/rsvp`, payload);
      setResult(data.data);
    } catch (e) {
      setError(e.response?.data?.error?.message || 'Your confirmation could not be saved. Please try again.');
      if (e.response?.data?.error?.code === 'CHARACTER_UNAVAILABLE') { setCharacterId(null); void loadCharacters(); }
    } finally { setBusy(false); }
  }

  const limit = Math.max(1, Math.min(invitation?.attendeeLimit || 1, 10));
  const openInvitation = (event) => {
    event.preventDefault();
    setOpened(true);
    audioRef.current?.play().catch(() => {});
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Wait a frame so the scroll lock is released, then go straight to the RSVP section.
    window.requestAnimationFrame(() => {
      document.getElementById('rsvp')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  };
  // At the venue: open the invitation straight to the QR ticket.
  const tickets = result?.tickets?.length ? result.tickets : invitation?.tickets || [];
  const hasTickets = tickets.length > 0;
  const allCheckedIn = hasTickets && tickets.every((ticket) => ticket.checkedIn);
  const anyCheckedIn = tickets.some((ticket) => ticket.checkedIn);
  // While a confirmed guest has not checked in yet, refresh quietly so the cover's play
  // buttons appear right after they are scanned at the registration desk.
  const waitingForCheckIn = (invitation?.status === 'ATTENDING' || result?.response === 'ATTENDING') && tickets.some((ticket) => !ticket.checkedIn);
  useEffect(() => {
    if (!waitingForCheckIn) return undefined;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      apiClient.get(`/invitations/${token}`).then(({ data }) => { setInvitation(data.data.invitation); setResult(null); }).catch(() => {});
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [waitingForCheckIn, token]);

  const openTicket = (event) => {
    event.preventDefault();
    setOpened(true);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.requestAnimationFrame(() => document.getElementById('rsvp')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }));
  };
  const navItems = [
    { id: 'cover', label: 'Cover', icon: '⌂' },
    ...(memoryPhotos.length ? [{ id: 'kenangan', label: 'Memories', icon: '▣' }] : []),
    { id: 'tanggal', label: 'Date', icon: '◷' },
    { id: 'rsvp', label: hasTickets ? 'Ticket' : 'RSVP', icon: hasTickets ? '▦' : '✉' },
    { id: 'terima-kasih', label: 'Thank You', icon: '♡' },
  ];

  return <main ref={invitationRef} className={`invite-root bdg-luxe-page min-h-screen text-[#f5f0e5] ${motion} ${opened ? 'is-open' : ''}`}>
    <InvitationAtmosphere />
    <div className="invite-column">
      {loading && <div className="invite-interactive w-full text-center text-sm text-[#d8cba9]">Opening your invitation…</div>}
      {!loading && !invitation && <section role="alert" className="invite-interactive w-full text-center"><p className="text-xs uppercase tracking-[.2em] text-[#d3ae58]">Bandar Djakarta</p><h1 className="mt-4 font-serif text-2xl">Invitation unavailable</h1><p className="mt-3 text-sm text-[#c6bda8]">{error}</p></section>}
      {invitation && <>
        <CoverPage id="cover" recipientName={invitation.recipientName} onOpen={openInvitation} onOpenTicket={hasTickets && !allCheckedIn ? openTicket : null} playPanel={anyCheckedIn ? <CoverPlay tickets={tickets} /> : null} movingGold={<InviteMovingGold />} />
        {memoryPhotos.length > 0 && <InviteMemoryCarousel id="kenangan" photos={memoryPhotos}><InviteMovingGold /></InviteMemoryCarousel>}
        <CalendarPage id="tanggal" event={eventDetails} movingGold={<InviteMovingGold />} />

        <section id="rsvp" tabIndex="-1" className="invite-interactive invite-motion-item w-full">
          <InviteMovingGold />
          <header className="invite-content-reveal mb-7 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[.3em] text-[#d3ae58]">Bandar Djakarta · 25th Anniversary</p>
            <h1 className="mt-3 font-serif text-3xl text-[#f0d68e]">RSVP</h1>
            <p className="mt-3 text-sm leading-6 text-[#d8cfb9]">{hasTickets ? <>Thank you for confirming, <strong className="text-white">{invitation.recipientName}</strong>.</> : <>We cordially invite <strong className="text-white">{invitation.recipientName}</strong> to join us. Kindly confirm your attendance.</>}</p>
          </header>

          {result ? <div role="status" className="invite-content-reveal py-5 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full border border-[#d3ae58]/60 bg-[#d3ae58]/10 text-2xl text-[#f0d68e]">{result.response === 'ATTENDING' ? '✓' : '♡'}</span>
            <h2 className="mt-5 font-serif text-2xl text-[#f0d68e]">{result.response === 'ATTENDING' ? 'See you at the celebration' : 'Thank you for letting us know'}</h2>
            <p className="mt-2 text-sm leading-6 text-[#d8cfb9]">{result.response === 'ATTENDING' ? 'Your attendance has been confirmed.' : 'We have noted that you are unable to attend.'}</p>
            <InviteTickets tickets={result.tickets} />
          </div> : invitation.status === 'ATTENDING' && invitation.tickets?.length ? <div className="invite-content-reveal pt-2 text-center"><h2 className="font-serif text-2xl text-[#f0d68e]">Your QR ticket</h2><p className="mt-2 text-sm leading-6 text-[#d8cfb9]">Your attendance is confirmed. We look forward to seeing you.</p><InviteTickets tickets={invitation.tickets} /></div> : invitation.status !== 'PENDING' ? <div className="invite-content-reveal py-8 text-center"><h2 className="font-serif text-2xl text-[#f0d68e]">{invitation.status === 'DECLINED' ? 'Thank you for letting us know' : 'RSVP already received'}</h2><p className="mt-3 text-sm text-[#c6bda8]">{invitation.status === 'DECLINED' ? 'We have noted that you are unable to attend. To change your answer, please contact the organiser.' : 'Thank you. To update your details, please contact the organiser.'}</p></div> : <form className="invite-content-reveal" onSubmit={submit}>
            <fieldset>
              <legend className="mb-3 text-sm font-medium text-[#f0d68e]">Will you attend?</legend>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" aria-pressed={response === 'ATTENDING'} onClick={() => setResponse('ATTENDING')} className="invite-gold-choice rounded-lg px-3 py-3 text-sm font-medium">Attending</button>
                <button type="button" aria-pressed={response === 'DECLINED'} onClick={() => setResponse('DECLINED')} className="invite-gold-choice rounded-lg px-3 py-3 text-sm font-medium">Not attending</button>
              </div>
            </fieldset>
            {response === 'ATTENDING' && <div className="mt-6 space-y-4">
              <div><h2 className="text-sm font-medium text-[#f0d68e]">Guest names</h2><p className="mt-1 text-xs leading-5 text-[#c6bda8]">Confirm your name and choose your seafood character.{limit > 1 ? ` You may bring up to ${limit - 1} ${limit === 2 ? 'companion' : 'companions'}.` : ''}</p></div>
              <div className="rsvp-guest-row">
                <button type="button" className="rsvp-character-button" onClick={() => setPickerOpen(true)} aria-label={selectedCharacter ? `Character: ${selectedCharacter.name}. Change character` : 'Choose a character'}>
                  {selectedCharacter ? <CharacterArt character={selectedCharacter} /> : <span className="character-art is-empty" aria-hidden="true">?</span>}
                  <span className="rsvp-character-caption">{selectedCharacter ? 'Change' : 'Character'}</span>
                </button>
                <label className="block min-w-0 flex-1 text-sm text-[#e8dfca]">Your name<input required minLength={2} maxLength={116} autoComplete="name" value={inviteeName} onChange={(event) => setNames([event.target.value])} className="invite-gold-input mt-2" placeholder={invitation.recipientName} /></label>
              </div>
              <p className="text-xs leading-5 text-[#c6bda8]">{selectedCharacter ? <>Your character: <strong className="text-[#f0d68e]">{selectedCharacter.name}</strong>.</> : 'No character chosen yet — tap the circle to choose, or we will pick one for you.'}</p>
              {limit > 1 && <fieldset>
                <legend className="mb-2 text-sm font-medium text-[#f0d68e]">How many guests?</legend>
                <div className={`grid gap-2 ${limit === 2 ? 'grid-cols-2' : limit === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>
                  {Array.from({ length: limit }, (_, index) => index + 1).map((count) => <button key={count} type="button" aria-pressed={partySize === count} onClick={() => setPartySize(count)} className="invite-gold-choice rounded-lg px-2 py-3 text-sm font-medium">{count} pax<span className="block text-[11px] font-normal opacity-75">{count === 1 ? 'Just me' : `Me + ${count - 1}`}</span></button>)}
                </div>
              </fieldset>}
              {Array.from({ length: Math.min(partySize, limit) - 1 }, (_, index) => <label key={index} className="block text-sm text-[#e8dfca]">{limit > 2 ? `Companion ${index + 1} name` : "Companion's name"}<input minLength={2} maxLength={120} autoComplete="off" value={companionNames[index] || ''} onChange={(event) => setCompanionNames((names) => { const next = [...names]; next[index] = event.target.value; return next; })} placeholder={companionLabel(index + 1)} className="invite-gold-input mt-2" /></label>)}
              {partySize > 1 && <p className="text-xs leading-5 text-[#a89b7f]">Optional — a name left empty is listed as “{companionLabel(1)}”{partySize > 2 ? ', “+2”, …' : ''}. Companions share your character and each gets their own QR ticket.</p>}
            </div>}
            {error && <p role="alert" className="mt-5 rounded-lg border border-red-300/30 bg-red-950/30 p-3 text-sm text-red-100">{error}</p>}
            <button disabled={busy} className="invite-shimmer-button mt-6 w-full rounded-lg border border-[#f0d68e] bg-gradient-to-b from-[#edcf7f] to-[#c49a3f] px-4 py-3.5 font-semibold text-[#2b2110] shadow-[0_5px_22px_rgba(211,174,88,.14)] transition hover:brightness-110 disabled:opacity-60"><span className="relative z-10">{busy ? 'Sending…' : response === 'ATTENDING' ? 'Confirm attendance' : 'Send my regrets'}</span></button>
            <p className="mt-4 text-center text-[11px] leading-5 text-[#aa9f87]">{limit === 1 ? 'This invitation admits 1 person.' : `This invitation admits up to ${limit} people.`} Your details are used for this event only.</p>
          </form>}
        </section>

        <ThankYouPage id="terima-kasih" movingGold={<InviteMovingGold />} />
      </>}
      <p className="py-2 text-center text-[10px] uppercase tracking-[.24em] text-[#8f805e]">Bandar Djakarta · The way to enjoy seafood</p>
    </div>
    {pickerOpen && <CharacterPickerModal characters={characters} value={characterId} onSelect={(id) => { setCharacterId(id); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} />}
    {invitation && <InvitationMusic ref={audioRef} opened={opened} />}
    {invitation && opened && <InvitationNav items={navItems} />}
  </main>;
}
