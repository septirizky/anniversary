import { useEffect, useRef, useState } from 'react';

const PER_SET = 3;
const INTERVAL_MS = 5200;

// One invitation page showing the memory photos as three scattered polaroids (as in the
// design). With more than three photos, the next three drop in automatically or on tap.
export default function InviteMemoryCarousel({ id, photos, children }) {
  const [set, setSet] = useState(0);
  const pageRef = useRef(null);
  const count = photos.length;
  const sets = Math.ceil(count / PER_SET);

  useEffect(() => {
    if (sets < 2) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let visible = true;
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.35 })
      : null;
    if (observer && pageRef.current) observer.observe(pageRef.current);
    const timer = window.setInterval(() => {
      if (visible && !document.hidden) setSet((value) => (value + 1) % sets);
    }, INTERVAL_MS);
    return () => { window.clearInterval(timer); observer?.disconnect(); };
  }, [sets, set]);

  if (!count) return null;

  // Always three cards: a short last set is topped up from the first photos.
  const current = set % sets;
  const shown = Array.from({ length: Math.min(PER_SET, count) }, (_, slot) => photos[(current * PER_SET + slot) % count]);
  const next = () => { if (sets > 1) setSet((value) => (value + 1) % sets); };

  return <section
    id={id}
    ref={pageRef}
    className="invite-art-page invite-paper invite-memory-photo-page invite-motion-item"
    aria-label="Bandar Djakarta memories"
  >
    <img className="invite-memory-swirl is-top" src="/invitation/gold-wave.webp" alt="" aria-hidden="true" />
    <img className="invite-memory-swirl is-middle" src="/invitation/gold-wave.webp" alt="" aria-hidden="true" />
    <img className="invite-memory-swirl is-bottom" src="/invitation/gold-wave.webp" alt="" aria-hidden="true" />
    {children}
    <div className={`invite-memory-collage is-count-${shown.length}`} onClick={next} role={sets > 1 ? 'button' : undefined} aria-label={sets > 1 ? 'Show more photos' : undefined}>
      {shown.map((photo, slot) => <figure key={`${current}-${slot}-${photo.id}`} className="invite-memory-card" data-slot={slot}>
        <img src={photo.url} alt={`Bandar Djakarta memory ${current * PER_SET + slot + 1}`} draggable="false" />
      </figure>)}
    </div>
  </section>;
}
