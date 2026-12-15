import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { gsap } from 'gsap';
import { drawSeafoodEmoji, SEAFOOD_CHARACTERS, variantKey } from './seafoodCharacters.js';

// "Look around" AR: each target sits at a fixed direction around the player (azimuth 0-360°,
// elevation in degrees) over the live camera. The player turns the phone to bring targets
// into view and into the fixed centre reticle, then throws the net. Targets only bob gently;
// they do not wander across the screen.
const randomBetween = (min, max) => min + Math.random() * (max - min);
const wrap180 = (degrees) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const HORIZONTAL_FOV = 62; // degrees visible across the screen width
const RETICLE_RADIUS = 46;
const ELEVATION_TOP = 32;
const ELEVATION_BOTTOM = -24;

// Swim speed in degrees per second (the screen is HORIZONTAL_FOV wide), rising with the points
// a catch is worth (server scoring: shrimp 10, fish 15, shell 20, crab 25, lobster 30,
// golden crab 100): cheap targets are easy, valuable ones are hard to keep in the reticle.
// Trash (-20) drifts slowly on purpose: it is the trap. Targets wander like live animals:
// they pick a new heading every second or so, sometimes pause, sometimes dart.
const SWIM_SPEED = { SHRIMP: 9, FISH: 15, SHELL: 21, CRAB: 27, LOBSTER: 33, GOLDEN_CRAB: 50, TRASH: 6 };
// When a target notices it is close to the reticle it bolts away (not trash: it is the trap).
const FLEE_RADIUS = 9; // degrees from the view centre
const FLEE_BOOST = 2.2;

// Server targets carry x 8-92 and y 12-88 (percent). They are mapped to a full circle and
// a band of heights, so the server protocol and its catch validation stay unchanged.
function worldPosition(serverTarget) {
  if (!serverTarget) return { azimuth: randomBetween(0, 360), elevation: randomBetween(ELEVATION_BOTTOM, ELEVATION_TOP) };
  const azimuth = ((serverTarget.x - 8) / 84) * 360;
  const elevation = ELEVATION_TOP - ((serverTarget.y - 12) / 76) * (ELEVATION_TOP - ELEVATION_BOTTOM);
  return { azimuth, elevation };
}

export class SeafoodHunterEngine {
  static async create(host, onReady) {
    const engine = new SeafoodHunterEngine(host, onReady);
    try {
      await engine.initialize();
      return engine;
    } catch (error) {
      engine.destroy();
      throw error;
    }
  }

  constructor(host, onReady) {
    this.host = host;
    this.onReady = onReady;
    this.destroyed = false;
    this.appInitialized = false;
    this.running = false;
    this.view = { yaw: 0, pitch: 0 };
    this.smoothView = { yaw: 0, pitch: 0 };
    this.targets = [];
    this.animations = new Set();
    this.textures = new Map();
    this.time = 0;
  }

  async initialize() {
    this.app = new Application();
    await this.app.init({
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      resizeTo: this.host,
      preference: 'webgl',
    });
    this.appInitialized = true;
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }

    this.host.appendChild(this.app.canvas);
    this.app.canvas.setAttribute('aria-hidden', 'true');
    this.targetLayer = new Container();
    this.effectLayer = new Container();
    this.hudLayer = new Container();
    this.app.stage.addChild(this.targetLayer, this.effectLayer, this.hudLayer);
    this.createReticle();
    this.createRadar();

    // Wait for the page fonts so the emoji glyphs are ready, then draw each look once.
    await document.fonts?.ready?.catch?.(() => {});
    SEAFOOD_CHARACTERS.forEach((character) => character.variants.forEach((variant, index) => {
      this.textures.set(variantKey(character, index), Texture.from(drawSeafoodEmoji(variant)));
    }));
    if (this.destroyed) return;
    this.resetTargets();
    this.app.ticker.add(this.update, this);
    this.onReady?.();
  }

  createReticle() {
    const reticle = new Graphics();
    reticle.circle(0, 0, RETICLE_RADIUS).stroke({ color: 0xf0d68e, width: 2.5, alpha: 0.95 });
    reticle.circle(0, 0, 5).fill({ color: 0xffd789, alpha: 0.95 });
    for (const [x1, y1, x2, y2] of [[-64, 0, -26, 0], [26, 0, 64, 0], [0, -64, 0, -26], [0, 26, 0, 64]]) {
      reticle.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xf0d68e, width: 2, alpha: 0.85 });
    }
    this.hudLayer.addChild(reticle);
    this.reticle = reticle;
  }

  // Mini radar: the player is in the centre, "ahead" is up; blips show every target's
  // direction so the player knows which way to turn.
  createRadar() {
    this.radar = new Container();
    const base = new Graphics();
    base.circle(0, 0, 38).fill({ color: 0x051923, alpha: 0.55 }).stroke({ color: 0xf0d68e, width: 1.5, alpha: 0.6 });
    base.circle(0, 0, 22).stroke({ color: 0xf0d68e, width: 1, alpha: 0.25 });
    // field-of-view wedge
    const half = (HORIZONTAL_FOV / 2) * (Math.PI / 180);
    base.moveTo(0, 0).arc(0, 0, 38, -Math.PI / 2 - half, -Math.PI / 2 + half).lineTo(0, 0).fill({ color: 0xf0d68e, alpha: 0.16 });
    this.radar.addChild(base);
    this.radarBlips = new Graphics();
    this.radar.addChild(this.radarBlips);
    this.hudLayer.addChild(this.radar);
  }

  resetTargets() {
    this.clearAnimations();
    this.targetLayer.removeChildren().forEach((child) => child.destroy());
    this.effectLayer.removeChildren().forEach((child) => child.destroy());
    this.targets = [];
    for (let index = 0; index < 6; index += 1) this.spawnTarget(index);
  }

  spawnTarget(index = 0, serverTarget = null) {
    if (!this.app || this.destroyed) return;
    const character = serverTarget
      ? SEAFOOD_CHARACTERS.find((item) => item.id === serverTarget.characterId)
      : SEAFOOD_CHARACTERS[Math.floor(Math.random() * SEAFOOD_CHARACTERS.length)];
    if (!character) return;
    const variantIndex = Math.floor(Math.random() * character.variants.length);
    const variant = character.variants[variantIndex];
    const sprite = new Sprite(this.textures.get(variantKey(character, variantIndex)));
    sprite.anchor.set(0.5);
    const baseScale = character.zonk ? 0.62 : randomBetween(0.58, 0.74);
    sprite.scale.set(baseScale);
    sprite.alpha = 0;
    sprite.visible = false;
    const target = {
      sprite,
      character,
      faces: variant.faces,
      ...worldPosition(serverTarget),
      baseScale,
      phase: randomBetween(0, Math.PI * 2),
      speed: SWIM_SPEED[character.id] ?? 12,
      vAz: 0,
      vEl: 0,
      wantAz: 0,
      wantEl: 0,
      turnIn: 0,
      caught: false,
      index,
      serverTarget,
    };
    this.targets.push(target);
    this.targetLayer.addChild(sprite);
    // Fade-in is driven by update() rather than a tween: tweens are cleared whenever the
    // session reloads its targets, which left sprites stuck half-transparent.
  }

  setServerTargets(serverTargets = []) {
    this.clearAnimations();
    this.targetLayer?.removeChildren().forEach((child) => child.destroy());
    this.targets = [];
    serverTargets.forEach((target, index) => this.spawnTarget(index, target));
  }

  // Screen position of a world direction for the current view, or null when off-screen.
  project(azimuth, elevation, width, height) {
    const pixelsPerDegree = width / HORIZONTAL_FOV;
    const dx = wrap180(azimuth - this.smoothView.yaw);
    const dy = elevation - this.smoothView.pitch;
    return { x: width / 2 + dx * pixelsPerDegree, y: height / 2 - dy * pixelsPerDegree, dx, dy };
  }

  update(ticker) {
    if (this.destroyed) return;
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const dt = Math.min(ticker.deltaMS / 1000, 0.05);
    this.time += dt;

    // Smooth sensor jitter; take the short way round when crossing ±180°.
    const ease = Math.min(1, dt * 12);
    this.smoothView.yaw = wrap180(this.smoothView.yaw + wrap180(this.view.yaw - this.smoothView.yaw) * ease);
    this.smoothView.pitch += (this.view.pitch - this.smoothView.pitch) * ease;

    this.reticle.position.set(width / 2, height / 2);
    this.radar.position.set(width / 2, 58);
    this.radarBlips.clear();

    for (const target of this.targets) {
      if (target.caught) continue;
      const sprite = target.sprite;
      target.phase += dt;
      if (this.running) this.swim(target, dt);
      const bob = Math.sin(target.phase * 1.6) * 0.8; // gentle float, in degrees
      const point = this.project(target.azimuth, target.elevation + bob, width, height);
      const margin = Math.max(sprite.width, sprite.height);
      sprite.visible = this.running && point.x > -margin && point.x < width + margin && point.y > -margin && point.y < height + margin;
      if (sprite.alpha < 1) sprite.alpha = Math.min(1, sprite.alpha + dt * 2.2);
      if (sprite.visible) {
        sprite.position.set(point.x, point.y);
        sprite.rotation = Math.sin(target.phase) * 0.07 + Math.max(-0.3, Math.min(0.3, -target.vEl * 0.012));
        // Turn to face the way it swims (emoji fish/shrimp face left by default).
        if (target.faces === 'left' && Math.abs(target.vAz) > 2) sprite.scale.x = Math.abs(sprite.scale.x) * (target.vAz > 0 ? -1 : 1);
      }
      // Radar blip by relative direction (distance from centre ~ how far off-screen).
      const angle = point.dx * (Math.PI / 180);
      const radius = 30;
      const color = target.character.zonk ? 0x9aa5ad : target.character.id === 'GOLDEN_CRAB' ? 0xffd34d : 0x8ce6d8;
      this.radarBlips.circle(Math.sin(angle) * radius, -Math.cos(angle) * radius, 3.2).fill({ color, alpha: 0.95 });
    }
    this.radar.visible = this.running;
  }

  swim(target, dt) {
    target.turnIn -= dt;
    target.fleeCooldown = Math.max(0, (target.fleeCooldown || 0) - dt);
    const dx = wrap180(target.azimuth - this.smoothView.yaw);
    const dy = target.elevation - this.smoothView.pitch;
    const nearReticle = Math.hypot(dx, dy) < FLEE_RADIUS;
    if (nearReticle && !target.character.zonk && target.fleeCooldown <= 0 && Math.random() < dt * 2.5) {
      // Startled: dart away from the centre of the view, roughly.
      const away = Math.atan2(dy, dx) + randomBetween(-0.7, 0.7);
      target.wantAz = Math.cos(away) * target.speed * FLEE_BOOST;
      target.wantEl = Math.sin(away) * target.speed * FLEE_BOOST * 0.6;
      target.turnIn = randomBetween(0.35, 0.6);
      target.fleeCooldown = randomBetween(0.9, 1.6);
    } else if (target.turnIn <= 0) {
      const roll = Math.random();
      // 10% short pause, 35% dart, otherwise cruise in a new direction.
      const pace = roll < 0.1 ? 0.2 : roll < 0.45 ? 1.9 : randomBetween(0.7, 1.2);
      const heading = randomBetween(0, Math.PI * 2);
      target.wantAz = Math.cos(heading) * target.speed * pace;
      target.wantEl = Math.sin(heading) * target.speed * pace * 0.6;
      target.turnIn = roll < 0.1 ? randomBetween(0.25, 0.5) : randomBetween(0.4, 1.1);
    }
    const steer = Math.min(1, dt * 6);
    target.vAz += (target.wantAz - target.vAz) * steer;
    target.vEl += (target.wantEl - target.vEl) * steer;
    target.azimuth = (target.azimuth + target.vAz * dt + 360) % 360;
    target.elevation += target.vEl * dt;
    // Bounce off the top and bottom of the play band.
    if (target.elevation > ELEVATION_TOP) { target.elevation = ELEVATION_TOP; target.wantEl = -Math.abs(target.wantEl); target.vEl = -Math.abs(target.vEl); }
    if (target.elevation < ELEVATION_BOTTOM) { target.elevation = ELEVATION_BOTTOM; target.wantEl = Math.abs(target.wantEl); target.vEl = Math.abs(target.vEl); }
  }

  setAim(view) {
    this.view = { yaw: view.yaw ?? 0, pitch: view.pitch ?? 0 };
  }

  setRunning(running) {
    this.running = running;
  }

  throwNet() {
    if (!this.app || !this.running) return null;
    const point = this.reticle.position;
    const net = new Graphics();
    net.circle(0, 0, 22).stroke({ color: 0xf2fff5, width: 2, alpha: 0.96 });
    net.circle(0, 0, 11).stroke({ color: 0xf2fff5, width: 1, alpha: 0.65 });
    for (let segment = 0; segment < 8; segment += 1) {
      const angle = (Math.PI * 2 * segment) / 8;
      net.moveTo(0, 0).lineTo(Math.cos(angle) * 22, Math.sin(angle) * 22).stroke({ color: 0xf2fff5, width: 1, alpha: 0.6 });
    }
    net.position.copyFrom(point);
    net.scale.set(0.2);
    this.effectLayer.addChild(net);
    const netTimeline = gsap.timeline({ onComplete: () => net.destroy() });
    netTimeline.to(net.scale, { x: 2.1, y: 2.1, duration: 0.24, ease: 'back.out(1.8)' })
      .to(net, { alpha: 0, duration: 0.3, ease: 'sine.out' });
    this.animate(netTimeline);

    const caught = this.targets
      .filter((target) => !target.caught && target.sprite.visible)
      .map((target) => ({ target, distance: Math.hypot(target.sprite.x - point.x, target.sprite.y - point.y) }))
      .filter(({ target, distance }) => distance <= RETICLE_RADIUS * 0.8 + Math.max(target.sprite.width, target.sprite.height) * 0.12)
      .sort((left, right) => left.distance - right.distance)[0]?.target;

    if (!caught || caught.pending) return { caught: false };
    caught.pending = true;
    return { caught: true, character: caught.character, targetId: caught.serverTarget?.targetId, nonce: caught.serverTarget?.nonce };
  }

  confirmCatch(targetId, nextTarget, points = null) {
    const caught = this.targets.find((target) => target.serverTarget?.targetId === targetId);
    if (!caught) return;
    caught.caught = true;
    if (Number.isFinite(points)) this.showPoints(caught.sprite.x, caught.sprite.y, points);
    const catchTimeline = gsap.timeline({
      onComplete: () => {
        this.targets = this.targets.filter((target) => target !== caught);
        caught.sprite.destroy();
        if (nextTarget) this.spawnTarget(this.targets.length, nextTarget);
      },
    });
    catchTimeline.to(caught.sprite.scale, { x: 0.12, y: 0.12, duration: 0.26, ease: 'back.in(1.7)' })
      .to(caught.sprite, { alpha: 0, duration: 0.14 }, '<');
    this.animate(catchTimeline);
  }

  // "+50" (gold) or "-20" (red) popping up where the target was caught, then floating away.
  showPoints(x, y, points) {
    const negative = points < 0;
    const label = new Text({
      text: `${negative ? '' : '+'}${points}`,
      style: {
        fontFamily: 'Poppins, system-ui, sans-serif',
        fontWeight: '800',
        fontSize: 44,
        fill: negative ? 0xff6b6b : 0xffe08a,
        stroke: { color: negative ? 0x3a0a0a : 0x3b2a06, width: 6, join: 'round' },
        dropShadow: { color: 0x000000, alpha: 0.55, blur: 6, distance: 2, angle: Math.PI / 2 },
      },
    });
    label.anchor.set(0.5);
    label.position.set(x, y);
    label.scale.set(0.3);
    this.effectLayer.addChild(label);
    const timeline = gsap.timeline({ onComplete: () => label.destroy() });
    timeline.to(label.scale, { x: 1.15, y: 1.15, duration: 0.22, ease: 'back.out(2.4)' })
      .to(label.scale, { x: 1, y: 1, duration: 0.12 })
      .to(label, { y: y - 90, duration: 0.9, ease: 'power1.out' }, 0.1)
      .to(label, { alpha: 0, duration: 0.35, ease: 'sine.in' }, 0.7);
    this.animate(timeline);
  }

  rejectCatch(targetId) {
    const target = this.targets.find((item) => item.serverTarget?.targetId === targetId);
    if (target) target.pending = false;
  }

  animate(animation) {
    this.animations.add(animation);
    const complete = animation.eventCallback('onComplete');
    animation.eventCallback('onComplete', (...args) => {
      this.animations.delete(animation);
      complete?.(...args);
    });
  }

  clearAnimations() {
    for (const animation of this.animations) animation.kill();
    this.animations.clear();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.running = false;
    this.clearAnimations();
    if (this.appInitialized) {
      this.app.ticker.remove(this.update, this);
      this.app.destroy({ removeView: true }, { children: true, texture: false, textureSource: false });
    }
    this.textures.forEach((texture) => texture.destroy(true));
    this.textures.clear();
    this.host.replaceChildren();
  }
}
