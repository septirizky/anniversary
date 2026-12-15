import { useState } from 'react';
import { Link } from 'react-router';
import { CharacterArt } from '../public/characterArt.jsx';
import { activateParticipant, GAMES, rememberInvitationPath, tokenFromProfileUrl } from './participantDevice.js';

// Shown on the invitation cover once a guest has checked in: go straight to the games.
// The character was settled at RSVP (chosen or auto-assigned), so there is no extra step;
// adding a photo is optional via the profile page.
export default function CoverPlay({ tickets }) {
  const players = tickets.filter((ticket) => ticket.checkedIn && ticket.profileUrl);
  const [code, setCode] = useState(players[0]?.participantCode);
  if (!players.length) return null;
  const player = players.find((item) => item.participantCode === code) || players[0];
  const token = tokenFromProfileUrl(player.profileUrl);
  const profilePath = new URL(player.profileUrl).pathname;

  return <div className="cover-play">
    <p className="cover-play-title">Checked in — ready to play!</p>
    {players.length > 1 && <div className="cover-play-switch" role="radiogroup" aria-label="Who is playing?">
      {players.map((item) => <button key={item.participantCode} type="button" role="radio" aria-checked={item.participantCode === player.participantCode} className={item.participantCode === player.participantCode ? 'is-active' : ''} onClick={() => setCode(item.participantCode)}>{item.fullName}</button>)}
    </div>}
    <p className="cover-play-character">{player.character && <CharacterArt character={player.character} />}<span><strong>{player.fullName}</strong>{player.character && <> plays as <strong>{player.character.name}</strong></>}</span></p>
    <div className="cover-play-games">
      {GAMES.map((game) => <Link key={game.path} to={game.path} onClick={() => { activateParticipant(token); rememberInvitationPath(token); }} className="play-button"><span aria-hidden="true">{game.icon}</span>{game.label}</Link>)}
    </div>
    <Link to={profilePath} onClick={() => rememberInvitationPath(token)} className="cover-play-photo">Add your photo (optional)</Link>
  </div>;
}
