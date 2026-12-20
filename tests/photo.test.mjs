import assert from 'node:assert/strict';
import { drawPhoto, PHOTO_HEIGHT, PHOTO_WIDTH, photoCaption } from '../src/photo.js';
import { TIERS } from '../src/data.js';
import { createGame } from '../src/state.js';

const state = createGame({ seed: 4242, cityName: 'Havre-d’Écaille', turtleName: 'Oroméa', difficulty: 'tempete' });
state.tier = 2;
state.day = 42;

const caption = photoCaption(state);
assert.equal(caption.eyebrow, 'TERRA TESTUDO · LES MONDES-DOS');
assert.equal(caption.title, 'Havre-d’Écaille');
assert.equal(caption.subtitle, `sur le dos de Oroméa, ${TIERS[2].name}`);
assert.equal(caption.meta, 'Jour 42 · Tempête · graine 4242');
assert.equal(caption.filename, 'terra-testudo-havre-d-ecaille-jour-42.png');

// Un canvas factice enregistre les appels pour vérifier la composition.
function stubContext() {
  const texts = [];
  const images = [];
  const gradient = { addColorStop() {} };
  return {
    texts,
    images,
    createLinearGradient: () => gradient,
    fillRect() {},
    strokeRect() {},
    beginPath() {},
    rect() {},
    clip() {},
    save() {},
    restore() {},
    drawImage(source, x, y, width, height) { images.push({ source, x, y, width, height }); },
    measureText(text) {
      const size = Number(/(\d+)px/.exec(this.font || '20px')?.[1] || 20);
      return { width: String(text).length * size * 0.55 };
    },
    fillText(text) { texts.push(text); },
  };
}

const ctx = stubContext();
const canvas = { width: 0, height: 0, getContext: () => ctx };
const source = { width: 1600, height: 1000 };
const result = drawPhoto(canvas, source, caption);

assert.equal(result, canvas);
assert.equal(canvas.width, PHOTO_WIDTH);
assert.equal(canvas.height, PHOTO_HEIGHT);
assert.equal(ctx.images.length, 1, 'la carapace doit être dessinée une fois');
assert.ok(ctx.images[0].width <= PHOTO_WIDTH - 128 + 0.01 && ctx.images[0].height <= 640 + 0.01, 'l’image reste dans son cadre');
assert.ok(ctx.images[0].x >= 64 && ctx.images[0].y >= 58, 'l’image est centrée dans le cadre');
for (const text of [caption.eyebrow, caption.title, caption.subtitle, caption.meta]) {
  assert.ok(ctx.texts.includes(text), `la plaque doit porter : ${text}`);
}

// Sans source, la plaque reste dessinée sans lever.
const emptyCtx = stubContext();
drawPhoto({ width: 0, height: 0, getContext: () => emptyCtx }, null, caption);
assert.equal(emptyCtx.images.length, 0);
assert.ok(emptyCtx.texts.includes(caption.title));

console.log('✓ mode photo : légende, nom de fichier et plaque gravée composés sur 1400×900.');
