/**
 * Mazos de la galería: las muestras que se reparten entre las cartas y sus imágenes ya listas.
 * El siguiente mazo se prepara poco a poco mientras se mira el actual, para que mezclar no
 * haga esperar ni trabe la animación.
 */
import { TOUCH } from '../dom.js';
import { createSample, firstSamples, renderSample, rng, SAMPLE_COUNT, SAMPLE_SIZE } from './samples.js';
import { buildSprite, closeSprite, SPRITE_LEVELS } from './sprites.js';

const FORMATS = ['card', 'stamp', 'bubble', 'ticket', 'polaroid'];
const STEP = 7;

/** Muestra que lleva la carta `i`. */
export const sampleIndexOf = (i) => (i * STEP) % SAMPLE_COUNT;

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Plan de un mazo: qué obra y qué figura va en cada muestra. No quedan dos figuras iguales en
 * cartas seguidas, tampoco entre la última y la primera.
 */
export function planDeck(seed) {
  const random = rng(seed);
  const arts = shuffled([...Array(SAMPLE_COUNT).keys()], random);
  const formats = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const banned = [formats[sampleIndexOf(i - 1 + SAMPLE_COUNT)], formats[sampleIndexOf((i + 1) % SAMPLE_COUNT)]];
    const options = FORMATS.filter((f) => !banned.includes(f));
    formats[sampleIndexOf(i)] = options[Math.floor(random() * options.length)];
  }
  return arts.map((art, i) => ({ art, format: formats[i], seed: seed * 97 + i * 13 + 5 }));
}

let first = null;

/** El mazo inicial, siempre igual. */
export function firstDeck() {
  if (!first) {
    const samples = firstSamples();
    first = { samples, sprites: TOUCH ? samples.map((s) => buildSprite(s)) : null };
  }
  return first;
}

/** Se cumple cuando las imágenes del mazo inicial están listas para dibujarse. */
export const firstDeckReady = () => Promise.all((first?.sprites ?? []).map((s) => s.ready));

/** Espera un hueco en el que el navegador no tenga nada que hacer. */
const idle = () =>
  new Promise((resolve) => {
    if (window.requestIdleCallback) requestIdleCallback(resolve, { timeout: 500 });
    else setTimeout(resolve, 48);
  });

async function prepareUrl(sample) {
  const canvas = renderSample(sample, SAMPLE_SIZE * 2);
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve);
  });
  canvas.width = canvas.height = 0;
  sample.url = URL.createObjectURL(blob);
  // se conserva para que el navegador no descarte la imagen decodificada antes de usarla
  sample.image = new Image();
  sample.image.src = sample.url;
  await sample.image.decode().catch(() => {});
}

/** Crea los sprites que le falten a un mazo, uno a uno. Da false si se abandona a medias. */
async function prepareSprites(deck, stopped) {
  const sprites = [];
  for (const sample of deck.samples) {
    const sprite = buildSprite(sample, []);
    sprites.push(sprite);
    for (const side of SPRITE_LEVELS) {
      await idle();
      if (stopped()) {
        sprites.forEach(closeSprite);
        return false;
      }
      sprite.add(side);
    }
    await sprite.ready;
  }
  deck.sprites = sprites;
  return true;
}

/**
 * Prepara por partes el mazo que sigue a `current`. `stopped()` permite abandonarlo a medias (da
 * null). Los sprites hacen falta también con mouse: la mezcla se dibuja en el canvas.
 */
export async function prepareDeck(seed, current, stopped) {
  if (!current.sprites && !(await prepareSprites(current, stopped))) return null;
  const deck = { samples: [], sprites: null };
  for (const plan of planDeck(seed)) {
    await idle();
    if (stopped()) return dropDeck(deck);
    const sample = createSample(plan);
    deck.samples.push(sample);
    if (!TOUCH) {
      await idle();
      await prepareUrl(sample);
    }
  }
  if (!(await prepareSprites(deck, stopped))) return dropDeck(deck);
  return deck;
}

/** Libera la memoria de un mazo que ya no se usa. Devuelve null. */
export function dropDeck(deck) {
  deck.sprites?.forEach(closeSprite);
  deck.samples.forEach((s) => {
    if (s.url?.startsWith('blob:')) URL.revokeObjectURL(s.url);
  });
  return null;
}
