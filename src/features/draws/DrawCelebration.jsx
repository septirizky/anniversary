import { useEffect, useRef } from 'react';
import InviteCoverFireworks from '../public/InviteCoverFireworks.jsx';

const COLORS = ['#f0d68e', '#d3ae58', '#fff3c4', '#ffffff', '#c25cff', '#35d07f', '#ff5148', '#4fc3ff'];

// Confetti: one big burst from both lower corners when the winner appears, then a gentle
// rain from the top for as long as the winner stays on screen.
function Confetti() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = performance.now();
    let rainBudget = 0;
    const pieces = [];

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width;
      canvas.height = height;
    };
    const piece = (x, y, vx, vy) => ({
      x, y, vx, vy,
      size: 7 + Math.random() * 9,
      ratio: 0.35 + Math.random() * 0.4,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 12,
      flip: Math.random() * Math.PI,
      flipSpeed: 4 + Math.random() * 8,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    });
    const burst = (fromLeft) => {
      for (let index = 0; index < 140; index += 1) {
        const angle = (fromLeft ? -Math.PI / 3 : -2 * Math.PI / 3) + (Math.random() - 0.5) * 0.9;
        const speed = 700 + Math.random() * 900;
        pieces.push(piece(fromLeft ? 0 : width, height, Math.cos(angle) * speed, Math.sin(angle) * speed));
      }
    };

    resize();
    burst(true);
    burst(false);
    window.addEventListener('resize', resize);

    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      rainBudget += dt * 26;
      while (rainBudget >= 1) {
        rainBudget -= 1;
        pieces.push(piece(Math.random() * width, -20, (Math.random() - 0.5) * 60, 80 + Math.random() * 120));
      }
      context.clearRect(0, 0, width, height);
      for (let index = pieces.length - 1; index >= 0; index -= 1) {
        const p = pieces[index];
        p.vx *= 1 - 1.6 * dt;
        p.vy = p.vy * (1 - 1.6 * dt) + 520 * dt;
        p.vy = Math.min(p.vy, 260);
        p.x += (p.vx + Math.sin(now / 400 + index) * 30) * dt;
        p.y += p.vy * dt;
        p.rotation += p.spin * dt;
        p.flip += p.flipSpeed * dt;
        if (p.y > height + 30) { pieces.splice(index, 1); continue; }
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.rotation);
        context.scale(1, Math.cos(p.flip));
        context.fillStyle = p.color;
        context.fillRect(-p.size / 2, -p.size * p.ratio / 2, p.size, p.size * p.ratio);
        context.restore();
      }
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('resize', resize); };
  }, []);

  return <canvas ref={canvasRef} className="draw-confetti" aria-hidden="true" />;
}

// Shown while the winner is on screen: fireworks around the winner card plus confetti.
export default function DrawCelebration({ anchorRef }) {
  // Fireworks go behind the winner card (so the name stays readable), confetti in front.
  return <>
    <div className="draw-celebration is-back" aria-hidden="true"><InviteCoverFireworks anchorRef={anchorRef} mode="stage" /></div>
    <div className="draw-celebration is-front" aria-hidden="true"><Confetti /></div>
  </>;
}
