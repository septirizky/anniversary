import { useEffect, useRef } from 'react';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/poppins/400.css';

const DUST_COLORS = ['#fff3c4', '#f3d98a', '#d4b05a', '#c9a24a', '#ffe08a'];

// Full-area gold dust drifting down, used behind every stage screen.
export function GoldDustCanvas({ count = 60 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const host = canvas?.parentElement;
    if (!canvas || !context || !host) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let width = 0;
    let height = 0;
    let frame = 0;
    let particles = [];
    // Pre-rendered glow sprites: drawing an image is far cheaper than canvas shadowBlur,
    // which made full-HD stage screens drop to a few frames per second.
    const sprites = Object.fromEntries(DUST_COLORS.map((color) => {
      const sprite = document.createElement('canvas');
      sprite.width = sprite.height = 32;
      const g = sprite.getContext('2d');
      const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.18, color);
      gradient.addColorStop(0.45, `${color}55`);
      gradient.addColorStop(1, `${color}00`);
      g.fillStyle = gradient;
      g.fillRect(0, 0, 32, 32);
      return [color, sprite];
    }));
    const spawn = (anywhere) => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : -6,
      radius: Math.random() * 1.9 + 0.6,
      speed: Math.random() * 0.55 + 0.18,
      drift: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2,
      twinkle: Math.random() * 0.05 + 0.02,
      color: DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)],
    });

    function resize() {
      const rect = host.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles = Array.from({ length: count }, () => spawn(true));
    }

    function draw() {
      frame = window.requestAnimationFrame(draw);
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';
      for (const particle of particles) {
        particle.phase += particle.twinkle;
        particle.y += particle.speed;
        particle.x += particle.drift + Math.sin(particle.phase) * 0.2;
        if (particle.y > height + 6) Object.assign(particle, spawn(false));
        context.globalAlpha = 0.25 + (Math.sin(particle.phase) + 1) * 0.3;
        const size = particle.radius * 7;
        context.drawImage(sprites[particle.color], particle.x - size / 2, particle.y - size / 2, size, size);
      }
      context.globalAlpha = 1;
    }

    const onVisibility = () => {
      if (document.hidden) { window.cancelAnimationFrame(frame); frame = 0; }
      else if (!frame) frame = window.requestAnimationFrame(draw);
    };

    resize();
    frame = window.requestAnimationFrame(draw);
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [count]);

  return <canvas ref={canvasRef} className="stage-gold-dust" aria-hidden="true" />;
}

// Background layer shared by the live stage screens: paper texture is on the <main>,
// this adds the glitter corners and the drifting gold dust.
export function StageBackdrop({ dust = 45 }) {
  return <div className="stage-gold-layer" aria-hidden="true">
    <img className="stage-glitter is-top-right" src="/invitation/glitter-tr.webp" alt="" />
    <img className="stage-glitter is-bottom-left" src="/invitation/glitter-bl.webp" alt="" />
    <GoldDustCanvas count={dust} />
  </div>;
}

export function StageHeader({ subtitle, connected, fullscreen, onToggleFullscreen }) {
  return <header className="stage-header">
    <div className="flex items-center gap-4">
      <img className="stage-header-logo" src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" />
      <div>
        <p className="stage-header-title invite-gold-text">Anniversary Experience</p>
        <p className="stage-header-subtitle">{subtitle}</p>
      </div>
    </div>
    <div className="flex items-center gap-4">
      <span className={`stage-live ${connected ? 'is-live' : ''}`}><i aria-hidden="true" />{connected ? 'LIVE' : 'RECONNECTING'}</span>
      <button type="button" onClick={onToggleFullscreen} className="stage-header-button">{fullscreen ? 'Keluar fullscreen' : 'Fullscreen'}</button>
    </div>
  </header>;
}
