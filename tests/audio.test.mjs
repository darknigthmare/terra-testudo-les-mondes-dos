import assert from 'node:assert/strict';
import { AMBIENCE_BY_AGE, AudioManager, CHOIR_NOTES, ambienceForAge } from '../src/audio.js';

// L’ambiance croît avec l’âge : plus de cordes, puis de chœurs (bible §15).
let previous = ambienceForAge(0);
assert.equal(previous.strings, 0, 'aucune corde au premier âge');
assert.equal(previous.choir, 0, 'aucun chœur au premier âge');
for (let tier = 1; tier <= 4; tier += 1) {
  const current = ambienceForAge(tier);
  assert.ok(current.strings >= previous.strings, `les cordes ne diminuent pas à l’âge ${tier}`);
  assert.ok(current.choir >= previous.choir, `les chœurs ne diminuent pas à l’âge ${tier}`);
  previous = current;
}
assert.ok(ambienceForAge(1).strings > 0, 'cordes dès le deuxième âge');
assert.equal(ambienceForAge(1).choir, 0, 'pas encore de chœurs au deuxième âge');
assert.ok(ambienceForAge(2).choir > 0, 'chœurs au troisième âge');
assert.equal(ambienceForAge(4).strings, AMBIENCE_BY_AGE.strings.at(-1));

// Le bourdon des Fosses ne sonne que lorsqu’elles sont actives.
assert.equal(ambienceForAge(2, false).drone, 0);
assert.ok(ambienceForAge(2, true).drone > 0);
assert.equal(ambienceForAge(0, true).drone, ambienceForAge(4, true).drone);

// Voix de la Chorale : un accord choral montant de trois notes.
assert.equal(CHOIR_NOTES.length, 3, 'la Chorale parle sur trois notes');
assert.ok(
  CHOIR_NOTES.every((note, index) => note > 100 && note < 400 && (index === 0 || note > CHOIR_NOTES[index - 1])),
  'les notes de la Chorale doivent monter dans un registre médium-grave',
);

// Bornes de l’âge.
assert.equal(ambienceForAge(99).strings, AMBIENCE_BY_AGE.strings.at(-1));
assert.equal(ambienceForAge(-4).strings, AMBIENCE_BY_AGE.strings[0]);
assert.equal(ambienceForAge(2.7).strings, ambienceForAge(2).strings);

// setScene mémorise la scène sans contexte audio et ne change rien pour une valeur égale.
const audio = new AudioManager();
audio.setScene({ tier: 3, fosses: true });
assert.deepEqual(audio.scene, { tier: 3, fosses: true });
audio.setScene({ tier: 3.9, fosses: 1 });
assert.deepEqual(audio.scene, { tier: 3, fosses: true });
audio.setScene({ tier: 0, fosses: false });
assert.deepEqual(audio.scene, { tier: 0, fosses: false });

console.log('✓ audio : ambiance par âge, chœurs progressifs, bourdon des Fosses isolé, accord de la Chorale.');
