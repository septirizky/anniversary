import { Link } from 'react-router';
import { activateParticipant, GAMES } from './participantDevice.js';

// "Play" shortcuts for one guest (used on invitation tickets and the ticket page).
export default function PlayButtons({ token, compact = false }) {
  if (!token) return null;
  return <div className={`play-buttons ${compact ? 'is-compact' : ''}`}>
    {GAMES.map((game) => <Link key={game.path} to={game.path} onClick={() => activateParticipant(token)} className="play-button">
      <span aria-hidden="true">{game.icon}</span>{game.label}
    </Link>)}
  </div>;
}
