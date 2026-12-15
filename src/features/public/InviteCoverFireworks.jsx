import { useEffect, useRef } from 'react';

// Burst points relative to the logo's box (0..1 = logo edges; outside = beyond them).
// They sit on the logo's sides and top edge, away from the greeting text and button.
const BURST_POINTS = [
  [1.02, 0.2], [-0.02, 0.36], [0.62, 0.14], [1.06, 0.8], [-0.06, 0.84], [0.3, 0.16], [0.86, 0.14],
];
const GOLD = ['#fff3c4', '#f0d68e', '#e3bd5c', '#ffe08a'];
const SILVER = ['#ffffff', '#e4e6ee', '#c9ccd8'];
const ACCENTS = ['#c25cff', '#35d07f', '#ff5148']; // the logo's purple, green and red sails
const MAX_RATIO = 2;
const GRAVITY = 0.035;
const DRAG = 0.982;

function paletteFor(index) {
  if (index % 5 === 3) return [...ACCENTS, ...GOLD];
  if (index % 3 === 1) return [...SILVER, ...GOLD];
  return GOLD;
}

// mode "cover": a calm show around the logo (invitation).
// mode "stage": a busier show for the venue screen - quicker launches, occasional
// salvos of three, and bursts spread across the whole screen as well as the logo.
export default function InviteCoverFireworks({ anchorRef, mode = 'cover' }) {
  const stage = mode === 'stage';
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
    let visible = false;
    let nextLaunchAt = 0;
    let launchCount = 0;
    let anchor = { x: 0, y: 0, width: 0, height: 0 };
    const rockets = [];
    const sparks = [];

    function resize() {
      const rect = host.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      // Full-screen stage canvases are large already; extra pixel density only costs frame rate.
      const ratio = Math.min(window.devicePixelRatio || 1, stage ? 1 : MAX_RATIO);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      measureAnchor();
    }

    // Re-measured on every launch: the page animates into place and fonts may reflow it.
    function measureAnchor() {
      const rect = host.getBoundingClientRect();
      const logo = anchorRef?.current?.getBoundingClientRect();
      anchor = logo && logo.width
        ? { x: logo.left - rect.left, y: logo.top - rect.top, width: logo.width, height: logo.height }
        : { x: width * 0.15, y: height * 0.57, width: width * 0.7, height: height * 0.2 };
    }

    function launch(big = false) {
      measureAnchor();
      const [px, py] = BURST_POINTS[launchCount % BURST_POINTS.length];
      const anywhere = stage && Math.random() < 0.55;
      const targetX = anywhere ? width * (0.08 + Math.random() * 0.84) : anchor.x + anchor.width * (px + (Math.random() - 0.5) * 0.06);
      const targetY = anywhere ? height * (0.1 + Math.random() * 0.45) : anchor.y + anchor.height * (py + (Math.random() - 0.5) * 0.08);
      const startY = anywhere ? height - 8 : Math.min(height - 8, anchor.y + anchor.height * 1.45);
      rockets.push({
        x: targetX + (Math.random() - 0.5) * width * 0.08,
        y: startY,
        startY,
        targetX,
        targetY,
        progress: 0,
        speed: 0.028 + Math.random() * 0.012,
        palette: paletteFor(launchCount),
        big,
      });
      launchCount += 1;
    }

    function explode(rocket) {
      // Scale bursts with the logo (~425px wide on the invitation cover; larger on the stage screen).
      const scale = Math.max(0.6, Math.min(anchor.width / 425, 2));
      const count = (rocket.big ? 110 : 64 + Math.floor(Math.random() * 24)) * (stage ? 1.4 : 1) | 0;
      const power = (rocket.big ? 5.2 : 3.8) * scale + 0.6;
      for (let index = 0; index < count; index += 1) {
        const angle = (index / count) * Math.PI * 2 + Math.random() * 0.2;
        const velocity = power * (0.55 + Math.random() * 0.5);
        sparks.push({
          x: rocket.targetX,
          y: rocket.targetY,
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          life: 1,
          decay: 0.011 + Math.random() * 0.012,
          size: (rocket.big ? 2.2 : 1.8) * Math.sqrt(scale) * (0.7 + Math.random() * 0.6),
          color: rocket.palette[index % rocket.palette.length],
          twinkle: Math.random() < 0.35,
        });
      }
      // A soft flash at the burst centre.
      sparks.push({ x: rocket.targetX, y: rocket.targetY, vx: 0, vy: 0, life: 1, decay: 0.06, size: rocket.big ? 26 : 16, color: '#fff3c4', flash: true });
    }

    function draw(time) {
      frame = window.requestAnimationFrame(draw);
      if (time >= nextLaunchAt) {
        launch(launchCount === 0);
        if (stage && launchCount % 6 === 0) { launch(true); launch(false); }
        nextLaunchAt = time + (stage ? 280 + Math.random() * 520 : 900 + Math.random() * 900);
      }

      // Fade the previous frame for trails, then add light on top.
      context.globalCompositeOperation = 'destination-out';
      context.fillStyle = 'rgba(0, 0, 0, 0.22)';
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';

      for (let index = rockets.length - 1; index >= 0; index -= 1) {
        const rocket = rockets[index];
        rocket.progress = Math.min(1, rocket.progress + rocket.speed);
        const ease = 1 - (1 - rocket.progress) ** 3;
        const x = rocket.x + (rocket.targetX - rocket.x) * ease;
        const y = rocket.startY + (rocket.targetY - rocket.startY) * ease;
        context.fillStyle = 'rgba(255, 232, 160, 0.9)';
        context.beginPath();
        context.arc(x, y, 1.4, 0, Math.PI * 2);
        context.fill();
        if (rocket.progress >= 1) { explode(rocket); rockets.splice(index, 1); }
      }

      for (let index = sparks.length - 1; index >= 0; index -= 1) {
        const spark = sparks[index];
        spark.life -= spark.decay;
        if (spark.life <= 0) { sparks.splice(index, 1); continue; }
        if (spark.flash) {
          const gradient = context.createRadialGradient(spark.x, spark.y, 0, spark.x, spark.y, spark.size);
          gradient.addColorStop(0, `rgba(255, 243, 196, ${0.55 * spark.life})`);
          gradient.addColorStop(1, 'rgba(255, 243, 196, 0)');
          context.fillStyle = gradient;
          context.fillRect(spark.x - spark.size, spark.y - spark.size, spark.size * 2, spark.size * 2);
          continue;
        }
        spark.vx *= DRAG;
        spark.vy = spark.vy * DRAG + GRAVITY;
        spark.x += spark.vx;
        spark.y += spark.vy;
        const flicker = spark.twinkle && spark.life < 0.6 ? (Math.sin(time / 40 + index) + 1) / 2 : 1;
        context.globalAlpha = Math.min(1, spark.life * 1.4) * flicker;
        context.fillStyle = spark.color;
        context.beginPath();
        context.arc(spark.x, spark.y, spark.size * (0.5 + spark.life * 0.5), 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }

    function start() {
      if (frame || !visible || document.hidden) return;
      nextLaunchAt = 0;
      frame = window.requestAnimationFrame(draw);
    }
    function stop() {
      window.cancelAnimationFrame(frame);
      frame = 0;
    }
    function onVisibility() { if (document.hidden) stop(); else start(); }

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const viewObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); else stop(); }, { threshold: 0.2 })
      : null;
    if (viewObserver) viewObserver.observe(host);
    else { visible = true; start(); }
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      resizeObserver.disconnect();
      viewObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="invite-cover-fireworks" aria-hidden="true" />;
}
