// Game targets drawn with the phone's own colour emoji, which look close to real seafood
// (glossy and shaded on iPhone). Each scoring type has one or more looks; `faces` says
// which way the emoji faces so the target can turn towards where it swims.
// Scoring (points per type) stays on the server; only the looks live here.
export const SEAFOOD_CHARACTERS = [
  { id: 'SHRIMP', name: 'Shrimp', variants: [{ emoji: '🦐', faces: 'left' }, { emoji: '🦑', faces: 'none' }] },
  { id: 'FISH', name: 'Fish', variants: [{ emoji: '🐟', faces: 'left' }, { emoji: '🐠', faces: 'left' }, { emoji: '🐡', faces: 'left' }] },
  { id: 'SHELL', name: 'Shell', variants: [{ emoji: '🦪', faces: 'none' }, { emoji: '🐚', faces: 'none' }, { emoji: '🐙', faces: 'none' }] },
  { id: 'CRAB', name: 'Crab', variants: [{ emoji: '🦀', faces: 'none' }] },
  { id: 'LOBSTER', name: 'Lobster', variants: [{ emoji: '🦞', faces: 'none' }] },
  { id: 'GOLDEN_CRAB', name: 'Golden Crab', variants: [{ emoji: '🦀', faces: 'none', gold: true }] },
  { id: 'TRASH', name: 'Plastic Trash', zonk: true, variants: [{ emoji: '🥤', faces: 'none' }, { emoji: '🛍️', faces: 'none' }, { emoji: '🧴', faces: 'none' }] },
];

const TEXTURE_SIZE = 160;

// Draws one emoji on a transparent canvas (the source for a Pixi texture).
export function drawSeafoodEmoji(variant) {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext('2d');
  const glyph = document.createElement('canvas');
  glyph.width = TEXTURE_SIZE;
  glyph.height = TEXTURE_SIZE;
  const glyphContext = glyph.getContext('2d', { willReadFrequently: Boolean(variant.gold) });
  glyphContext.font = `${Math.round(TEXTURE_SIZE * 0.78)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  glyphContext.textAlign = 'center';
  glyphContext.textBaseline = 'middle';
  glyphContext.fillText(variant.emoji, TEXTURE_SIZE / 2, TEXTURE_SIZE * 0.54);
  if (variant.gold) {
    // Gradient-map the crab to gold (dark bronze → bright gold) so its shading stays,
    // and put a soft golden glow behind it.
    const image = glyphContext.getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
    const data = image.data;
    for (let index = 0; index < data.length; index += 4) {
      if (!data[index + 3]) continue;
      const light = Math.min(1, ((0.3 * data[index] + 0.59 * data[index + 1] + 0.11 * data[index + 2]) / 255) * 1.1 + 0.02);
      const [from, to, t] = light < 0.5 ? [[122, 74, 8], [232, 170, 40], light * 2] : [[232, 170, 40], [255, 243, 176], (light - 0.5) * 2];
      data[index] = from[0] + (to[0] - from[0]) * t;
      data[index + 1] = from[1] + (to[1] - from[1]) * t;
      data[index + 2] = from[2] + (to[2] - from[2]) * t;
    }
    glyphContext.putImageData(image, 0, 0);
    const glow = context.createRadialGradient(TEXTURE_SIZE / 2, TEXTURE_SIZE / 2, 10, TEXTURE_SIZE / 2, TEXTURE_SIZE / 2, TEXTURE_SIZE / 2);
    glow.addColorStop(0, 'rgba(255, 214, 90, 0.5)');
    glow.addColorStop(1, 'rgba(255, 214, 90, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  }
  // Soft drop shadow so the seafood stands out from the camera image.
  context.shadowColor = 'rgba(0, 0, 0, 0.45)';
  context.shadowBlur = 10;
  context.shadowOffsetY = 4;
  context.drawImage(glyph, 0, 0);
  return canvas;
}

export const variantKey = (character, index) => `${character.id}:${index}`;
