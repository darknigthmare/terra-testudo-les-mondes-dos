import { TIERS } from './data.js';

// Mode photo : une image PNG de la carapace, encadrée d'une plaque gravée.
// La composition reste sans dépendance : un canvas source, un canvas cible.
export const PHOTO_WIDTH = 1400;
export const PHOTO_HEIGHT = 900;

const FONT_DISPLAY = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, "Times New Roman", serif';
const FONT_UI = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';

function slug(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'monde';
}

export function photoCaption(state) {
  const tierName = TIERS[state?.tier]?.name || TIERS[0].name;
  const city = String(state?.cityName || 'La Maison').trim() || 'La Maison';
  const turtle = String(state?.turtleName || 'la tortue').trim() || 'la tortue';
  const difficulty = state?.difficultyData?.label || 'Voyage';
  const day = Math.max(1, Math.floor(Number(state?.day) || 1));
  const seed = Math.max(0, Math.floor(Number(state?.seed) || 0));
  return {
    eyebrow: 'TERRA TESTUDO · LES MONDES-DOS',
    title: city,
    subtitle: `sur le dos de ${turtle}, ${tierName}`,
    meta: `Jour ${day} · ${difficulty} · graine ${seed}`,
    filename: `terra-testudo-${slug(city)}-jour-${day}.png`,
  };
}

function fitText(ctx, text, maxWidth, startSize, family) {
  let size = startSize;
  for (; size > 18; size -= 2) {
    ctx.font = `400 ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
  }
  ctx.font = `400 ${size}px ${family}`;
  return size;
}

export function drawPhoto(canvas, source, caption) {
  canvas.width = PHOTO_WIDTH;
  canvas.height = PHOTO_HEIGHT;
  const ctx = canvas.getContext('2d');

  const sea = ctx.createLinearGradient(0, 0, 0, PHOTO_HEIGHT);
  sea.addColorStop(0, '#0d2c33');
  sea.addColorStop(0.62, '#071a20');
  sea.addColorStop(1, '#04121a');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);

  ctx.strokeStyle = 'rgba(214, 199, 148, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, PHOTO_WIDTH - 44, PHOTO_HEIGHT - 44);
  ctx.strokeStyle = 'rgba(214, 199, 148, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, PHOTO_WIDTH - 60, PHOTO_HEIGHT - 60);

  const frame = { x: 64, y: 58, w: PHOTO_WIDTH - 128, h: 640 };
  if (source) {
    const sourceWidth = source.width || frame.w;
    const sourceHeight = source.height || frame.h;
    const scale = Math.min(frame.w / sourceWidth, frame.h / sourceHeight);
    const width = sourceWidth * scale;
    const height = sourceHeight * scale;
    const x = frame.x + (frame.w - width) / 2;
    const y = frame.y + (frame.h - height) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(frame.x, frame.y, frame.w, frame.h);
    ctx.clip();
    ctx.drawImage(source, x, y, width, height);
    ctx.restore();
    ctx.strokeStyle = 'rgba(214, 199, 148, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
  }

  const plaque = { x: 150, y: 714, w: PHOTO_WIDTH - 300, h: 142 };
  ctx.fillStyle = 'rgba(5, 20, 25, 0.92)';
  ctx.fillRect(plaque.x, plaque.y, plaque.w, plaque.h);
  ctx.strokeStyle = 'rgba(235, 210, 126, 0.62)';
  ctx.lineWidth = 2;
  ctx.strokeRect(plaque.x, plaque.y, plaque.w, plaque.h);
  ctx.strokeStyle = 'rgba(235, 210, 126, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(plaque.x + 7, plaque.y + 7, plaque.w - 14, plaque.h - 14);

  const centerX = PHOTO_WIDTH / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#cbbd8f';
  ctx.font = `600 15px ${FONT_UI}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillText(caption.eyebrow, centerX, plaque.y + 28);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  ctx.fillStyle = '#f2ecd4';
  fitText(ctx, caption.title, plaque.w - 44, 50, FONT_DISPLAY);
  ctx.fillText(caption.title, centerX, plaque.y + 66);

  ctx.fillStyle = '#e2d6ae';
  fitText(ctx, caption.subtitle, plaque.w - 44, 22, FONT_DISPLAY);
  ctx.fillText(caption.subtitle, centerX, plaque.y + 98);

  ctx.fillStyle = '#9fb4ad';
  ctx.font = `500 15px ${FONT_UI}`;
  ctx.fillText(caption.meta, centerX, plaque.y + 122);
  return canvas;
}
