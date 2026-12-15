import { forwardRef, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';

// Background music chosen in the dashboard (Detail acara → Musik undangan). It starts when
// the guest opens the invitation. With no song uploaded (or one that cannot play) there is
// no <audio> element and the toggle stays hidden.
export const InvitationMusic = forwardRef(function InvitationMusic({ opened }, audioRef) {
  const [src, setSrc] = useState(null);
  const [available, setAvailable] = useState(true);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient.get('/public/event-media/music')
      .then(({ data }) => { if (active) setSrc(data.data.music?.url || null); })
      .catch(() => { if (active) setSrc(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !src) return undefined;
    setAvailable(true);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onError = () => setAvailable(false);
    // Pause while the tab is hidden; resume only if it was playing.
    let resumeOnShow = false;
    const onVisibility = () => {
      if (document.hidden) { resumeOnShow = !audio.paused; audio.pause(); }
      else if (resumeOnShow) audio.play().catch(() => {});
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [audioRef, src]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setAvailable(false));
    else audio.pause();
  };

  return <>
    {src && <audio ref={audioRef} src={src} loop preload="none" />}
    {src && opened && available && <button
      type="button"
      className={`invite-music-toggle ${playing ? 'is-playing' : ''}`}
      onClick={toggle}
      aria-label={playing ? 'Mute music' : 'Play music'}
      aria-pressed={playing}
    >
      <span aria-hidden="true">{playing ? '♫' : '♪'}</span>
    </button>}
  </>;
});

// Bottom navigation for jumping between invitation sections; highlights the one in view.
export function InvitationNav({ items }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActive(visible.target.id);
    }, { threshold: [0.35, 0.6] });
    items.forEach(({ id }) => { const element = document.getElementById(id); if (element) observer.observe(element); });
    return () => observer.disconnect();
  }, [items]);

  const go = (event, id) => {
    event.preventDefault();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return <nav className="invite-nav" aria-label="Invitation sections">
    {items.map((item) => <a
      key={item.id}
      href={`#${item.id}`}
      onClick={(event) => go(event, item.id)}
      aria-current={active === item.id ? 'true' : undefined}
      className={active === item.id ? 'is-active' : ''}
    >
      <span className="invite-nav-icon" aria-hidden="true">{item.icon}</span>
      <span className="invite-nav-label">{item.label}</span>
    </a>)}
  </nav>;
}
