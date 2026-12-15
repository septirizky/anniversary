import { useEffect, useRef, useState } from 'react';

const MAX_BUBBLES = 28;
const MIN_SPEED = 45; // px per second
const MAX_SPEED = 110;
const SWAP_EVERY_MS = 1000;
// With more guests than bubbles, every guest appears at least once within about this time.
const FULL_ROTATION_MS = 75_000;

// Deterministic pseudo-random in [0, 1) per index, so sizes are stable between renders.
const rand = (index, salt) => {
  const value = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
};
const bubbleSize = (slot) => 104 + Math.round(rand(slot, 1) * 46);

// The guest's own photo when they added one, otherwise their character.
function BubbleFace({ guest, icon }) {
  const [failed, setFailed] = useState(false);
  if (guest.photoUrl && !failed) return <img className="draw-bubble-photo" src={guest.photoUrl} alt="" draggable="false" onError={() => setFailed(true)} />;
  return <span className="draw-bubble-icon">{icon(guest.character)}</span>;
}

// Eligible guests as golden bubbles drifting in random directions around the whole screen,
// bouncing off the edges and off each other.
export default function DrawBubbles({ pool, icon, suspense = false }) {
  const count = pool?.length || 0;
  const slots = Math.min(MAX_BUBBLES, count);
  const containerRef = useRef(null);
  const nodes = useRef([]);
  const speedFactor = useRef(1);
  // Which guest each bubble shows. With more guests than bubbles, one bubble at a time
  // switch to the next guests so everyone appears within FULL_ROTATION_MS.
  const [assigned, setAssigned] = useState([]);

  useEffect(() => { speedFactor.current = suspense ? 2.2 : 1; }, [suspense]);

  useEffect(() => {
    setAssigned(Array.from({ length: slots }, (_, slot) => slot));
    if (count <= slots) return undefined;
    // 157 guests -> 2 bubbles change per second; 700 guests -> 9 per second.
    const perTick = Math.max(1, Math.ceil(((count - slots) * SWAP_EVERY_MS) / FULL_ROTATION_MS));
    let nextGuest = slots;
    let nextSlot = 0;
    const timer = window.setInterval(() => {
      const swaps = new Map();
      for (let step = 0; step < perTick; step += 1) {
        swaps.set(nextSlot, nextGuest);
        nextSlot = (nextSlot + 1) % slots;
        nextGuest = (nextGuest + 1) % count;
      }
      setAssigned((value) => value.map((current, index) => (swaps.has(index) ? swaps.get(index) : current)));
    }, SWAP_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [count, slots]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !slots) return undefined;
    let width = container.clientWidth;
    let height = container.clientHeight;
    const bodies = Array.from({ length: slots }, (_, slot) => {
      const r = bubbleSize(slot) / 2;
      const angle = Math.random() * Math.PI * 2;
      const speed = MIN_SPEED + Math.random() * (MAX_SPEED - MIN_SPEED);
      return { r, x: r + Math.random() * Math.max(1, width - 2 * r), y: r + Math.random() * Math.max(1, height - 2 * r), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
    });
    const place = () => bodies.forEach((body, index) => {
      const node = nodes.current[index];
      if (node) node.style.transform = `translate3d(${body.x - body.r}px, ${body.y - body.r}px, 0)`;
    });
    place();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const onResize = () => { width = container.clientWidth; height = container.clientHeight; };
    window.addEventListener('resize', onResize);
    let frame = 0;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const factor = speedFactor.current;
      for (const body of bodies) {
        // Wander: nudge the heading a little every frame so paths are never straight lines.
        const turn = (Math.random() - 0.5) * 2.4 * dt;
        const cos = Math.cos(turn); const sin = Math.sin(turn);
        [body.vx, body.vy] = [body.vx * cos - body.vy * sin, body.vx * sin + body.vy * cos];
        const speed = Math.hypot(body.vx, body.vy) || 1;
        const clamped = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed));
        body.vx *= clamped / speed; body.vy *= clamped / speed;
        body.x += body.vx * factor * dt;
        body.y += body.vy * factor * dt;
        // Bounce off the screen edges.
        if (body.x < body.r) { body.x = body.r; body.vx = Math.abs(body.vx); }
        if (body.x > width - body.r) { body.x = width - body.r; body.vx = -Math.abs(body.vx); }
        if (body.y < body.r) { body.y = body.r; body.vy = Math.abs(body.vy); }
        if (body.y > height - body.r) { body.y = height - body.r; body.vy = -Math.abs(body.vy); }
      }
      // Bounce off each other (equal mass, elastic).
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          const a = bodies[i]; const b = bodies[j];
          const dx = b.x - a.x; const dy = b.y - a.y;
          const distance = Math.hypot(dx, dy) || 0.01;
          const overlap = a.r + b.r - distance;
          if (overlap <= 0) continue;
          const nx = dx / distance; const ny = dy / distance;
          a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
          b.x += nx * overlap / 2; b.y += ny * overlap / 2;
          const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (approach > 0) {
            a.vx -= approach * nx; a.vy -= approach * ny;
            b.vx += approach * nx; b.vy += approach * ny;
          }
        }
      }
      place();
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', onResize); };
  }, [slots]);

  if (!slots) return null;
  return <div ref={containerRef} className={`draw-bubbles ${suspense ? 'is-suspense' : ''}`} aria-hidden="true">
    {Array.from({ length: slots }, (_, slot) => {
      const guest = pool[(assigned[slot] ?? slot) % count];
      return <div key={slot} ref={(node) => { nodes.current[slot] = node; }} className="draw-bubble" style={{ '--bubble-size': `${bubbleSize(slot)}px`, '--bubble-breathe': `${3 + rand(slot, 5) * 3}s` }}>
        <div className="draw-bubble-body">
          <span key={`${guest.name}-${assigned[slot]}`} className="draw-bubble-content">
            <BubbleFace guest={guest} icon={icon} />
            <span className="draw-bubble-name">{guest.name}</span>
          </span>
        </div>
      </div>;
    })}
  </div>;
}
