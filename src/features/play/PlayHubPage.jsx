import '@fontsource/dm-serif-display/400.css';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CharacterArt } from '../public/characterArt.jsx';
import { activateParticipant, GAMES, rememberedParticipants } from './participantDevice.js';

// Landing page of the venue "Scan to play" QR. Uses the guests remembered on this phone
// (from opening their invitation or ticket link) to enter the games without logging in.
export default function PlayHubPage() {
  const guests = useMemo(() => rememberedParticipants(), []);
  const [chosenCode, setChosenCode] = useState(guests.length === 1 ? guests[0].participantCode : null);
  const player = guests.find((guest) => guest.participantCode === chosenCode) || null;

  return <main className="participant-gold play-hub min-h-screen px-4 py-8 text-[#f5f0e5]">
    <div className="mx-auto max-w-md">
      <header className="text-center">
        <img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="mx-auto block h-16 w-auto drop-shadow-[0_4px_12px_rgba(0,0,0,.45)]" />
        <p className="mt-4 text-xs font-semibold uppercase tracking-[.22em] text-[#d3ae58]">Anniversary Experience</p>
        <h1 className="mt-2 text-3xl">Let&apos;s play!</h1>
      </header>

      {!guests.length && <section className="play-hub-card mt-8 text-center">
        <p className="text-lg text-[#f0d68e]">Open your invitation first</p>
        <ol className="mt-4 space-y-2 text-left text-sm leading-6 text-[#d8cfb9]">
          <li>1. Open the invitation link you received on WhatsApp <strong>on this phone</strong>.</li>
          <li>2. Make sure you have checked in at the registration desk.</li>
          <li>3. Scan this QR code again, or tap <strong>Quiz Battle</strong> / <strong>Seafood Hunter</strong> on your ticket.</li>
        </ol>
        <p className="mt-4 text-xs text-[#a89b7f]">Companions can use the ticket link shared by the invitee.</p>
      </section>}

      {guests.length > 0 && !player && <section className="mt-8">
        <p className="text-center text-sm text-[#d8cfb9]">Who is playing?</p>
        <div className="mt-4 grid gap-3">
          {guests.map((guest) => <button key={guest.participantCode} type="button" onClick={() => setChosenCode(guest.participantCode)} className="play-hub-guest">
            {guest.character ? <CharacterArt character={guest.character} /> : <span className="character-art" aria-hidden="true">🌊</span>}
            <span className="min-w-0 text-left"><span className="block truncate text-base text-[#f0d68e]">{guest.fullName}</span>{guest.character && <span className="block text-xs text-[#b7ad98]">Plays as {guest.character.name}</span>}</span>
          </button>)}
        </div>
      </section>}

      {player && <section className="mt-8">
        <div className="play-hub-card flex items-center gap-4">
          {player.character ? <CharacterArt character={player.character} className="is-large" /> : <span className="character-art is-large" aria-hidden="true">🌊</span>}
          <div className="min-w-0"><p className="text-xs text-[#b7ad98]">Playing as</p><p className="truncate font-serif text-xl text-[#f0d68e]">{player.fullName}</p>{guests.length > 1 && <button type="button" onClick={() => setChosenCode(null)} className="mt-1 text-xs text-[#d3ae58] underline underline-offset-2">Not you? Switch</button>}</div>
        </div>
        <div className="mt-5 grid gap-3">
          {GAMES.map((game) => <Link key={game.path} to={game.path} onClick={() => activateParticipant(player.token)} className="play-hub-game">
            <span className="play-hub-game-icon" aria-hidden="true">{game.icon}</span>
            <span><span className="block font-serif text-xl text-[#f0d68e]">{game.label}</span><span className="block text-xs text-[#b7ad98]">{game.note}</span></span>
            <span className="ml-auto text-[#d3ae58]" aria-hidden="true">→</span>
          </Link>)}
        </div>
        <p className="mt-4 text-center text-xs text-[#a89b7f]">Games open once you have checked in and the host starts the session.</p>
      </section>}
    </div>
  </main>;
}
