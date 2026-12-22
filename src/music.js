// Partition générative : une mesure se déduit de son numéro et de la scène.
// Fonction pure ; src/audio.js la joue. Aucun fichier audio.
const MODES = {
  day: [0, 2, 4, 7, 9],      // pentatonique majeure
  night: [0, 3, 5, 7, 10],   // pentatonique mineure
  raid: [0, 1, 5, 7, 8],     // couleur phrygienne
};
const ROOTS = { day: [50, 47, 43, 45], night: [45, 41, 43, 40], raid: [38, 38, 41, 39] };

export const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function chance(bar, step, salt) {
  let n = Math.imul(bar + 1, 374761393) ^ Math.imul(step + 7, 668265263) ^ Math.imul(salt + 3, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Notes : { at, length } en secondes depuis le début de la mesure, { midi, voice, level }.
export function composeBar(bar, { tier = 0, night = false, raid = false } = {}) {
  const mood = raid ? 'raid' : night ? 'night' : 'day';
  const seconds = raid ? 2.4 : night ? 5.6 : 4.8;
  const root = ROOTS[mood][Math.floor(bar / 2) % 4];
  const notes = [];
  const add = (step, steps, length, midi, voice, level) => notes.push({ at: step * seconds / steps, length, midi, voice, level });

  if (raid) {
    for (const step of [0, 3, 4, 6]) add(step, 8, 0.32, root - 12, 'drum', step === 0 ? 1 : 0.62);
    for (let step = 0; step < 8; step += 1) add(step, 8, 0.2, root + (step % 4 === 3 ? 7 : 0), 'bass', 0.5);
    if (tier >= 1) for (const step of [0, 4]) add(step, 8, 1, root + 12 + MODES.raid[(bar + step / 4) % 5], 'pad', 0.5);
  } else {
    if (bar % 2 === 0) for (const interval of tier >= 2 ? [0, 7, 12, 16 - (night ? 1 : 0)] : [0, 7]) add(0, 8, seconds * 1.9, root + interval, 'pad', 0.4);
    // Les silences comptent : une mesure sur quatre laisse la mer parler.
    if (bar % 4 !== 3) {
      for (let step = 0; step < 8; step += 1) {
        const density = (step % 2 ? 0.16 : 0.42) + tier * 0.05;
        if (chance(bar % 16, step, tier) > density) continue;
        const degree = Math.floor(chance(bar % 16, step, 40) * 5);
        const octave = chance(bar % 16, step, 80) > 0.6 ? 36 : 24;
        add(step, 8, 1.8, root + octave + MODES[mood][degree] - 12 * (night ? 1 : 0), 'pluck', step % 4 ? 0.55 : 0.8);
      }
    }
  }
  return { seconds, notes };
}
