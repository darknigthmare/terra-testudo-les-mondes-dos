import { composeBar, hertz } from './music.js';
import { REGION_BY_ID } from './voyage.js';

// Ambiance par âge (bible §15) : plus de cordes et de chœurs à mesure que la cité
// grandit ; les Fosses ajoutent un bourdon grave.
export const AMBIENCE_BY_AGE = {
  strings: [0, 0.1, 0.22, 0.36, 0.5],
  choir: [0, 0, 0.12, 0.24, 0.36],
};
export const FOSSES_DRONE = 0.6;
// Voix de la Chorale (baleines) : accord choral de trois notes montantes.
export const CHOIR_NOTES = [196, 246.94, 293.66];

export function ambienceForAge(tier, fosses = false) {
  const last = AMBIENCE_BY_AGE.strings.length - 1;
  const index = Math.max(0, Math.min(last, Math.floor(Number(tier) || 0)));
  return {
    strings: AMBIENCE_BY_AGE.strings[index],
    choir: AMBIENCE_BY_AGE.choir[index],
    drone: fosses ? FOSSES_DRONE : 0,
  };
}

// Bruits naturels par temps : la mer porte toujours, le vent et la pluie suivent le ciel.
export const WEATHER_SOUND = {
  'Clair': { sea: 0.5, wind: 0.1, rain: 0 },
  'Pluie nourricière': { sea: 0.5, wind: 0.16, rain: 0.5 },
  'Brume nacrée': { sea: 0.34, wind: 0.08, rain: 0 },
  'Vents hauts': { sea: 0.62, wind: 0.6, rain: 0 },
  'Mer d’huile': { sea: 0.24, wind: 0.03, rain: 0 },
  'Orage lointain': { sea: 0.7, wind: 0.42, rain: 0.34 },
};

// Voix rares de la mer et de la carapace, selon l'eau traversée et l'heure (bible §15).
export function murmursFor({ region, night, raid, tier }) {
  if (raid) return [];
  const heard = ['creak', 'creak'];
  if (tier > 0) heard.push('bell');
  if (region === 'ecume' || region === 'atolls') heard.push('whale');
  if (region === 'courants') heard.push('ray', 'ray');
  if (region === 'basalte') heard.push('knock', 'knock');
  if (region === 'varech') heard.push('chimes', 'chimes');
  if (region === 'fosses') heard.push('deep', 'deep', 'bell');
  if (night) heard.push('chimes');
  return heard;
}

export function natureLevels({ weather, region, falls }) {
  const base = WEATHER_SOUND[weather] || WEATHER_SOUND.Clair;
  const { sea = 0, wind = 0 } = REGION_BY_ID[region]?.sound || {};
  return { sea: Math.max(0.1, base.sea + sea), wind: Math.max(0, base.wind + wind), rain: base.rain, falls };
}

const MASTER = 0.4;

// Entend le raid : compare l'état du combat à l'appel précédent et rend les sons à jouer,
// placés à gauche ou à droite selon la position de l'assaillant à l'écran.
export class RaidEars {
  constructor() {
    this.id = null;
  }

  listen(combat, now) {
    if (!combat) { this.id = null; return []; }
    // Combat nouveau ou repris d'une sauvegarde : ce qui est déjà joué reste muet.
    const first = this.id !== combat.id;
    if (first) Object.assign(this, { id: combat.id, down: new Set(), shots: new Map(), last: {} });
    const heard = [];
    const say = (name, pan, gap) => {
      if (first || now - (this.last[name] ?? -Infinity) < gap) return;
      this.last[name] = now;
      heard.push({ name, pan });
    };
    const pans = new Map(combat.enemies.map((enemy) => [enemy.uid, Math.cos(enemy.angle) * 0.6]));
    for (const enemy of combat.enemies) {
      if (enemy.hp > 0 || this.down.has(enemy.uid)) continue;
      this.down.add(enemy.uid);
      if (enemy.breached) say('breach', pans.get(enemy.uid), 150);
      else say({ abyssSpawn: 'beast', stormRay: 'beast' }[enemy.id] || (enemy.type === 'air' ? 'crash' : 'sink'), pans.get(enemy.uid), 150);
    }
    const live = new Map(combat.projectiles.map((shot) => [shot.id, shot]));
    for (const [id, shot] of this.shots) if (!live.has(id) && shot.fromId && !combat.outcome) say(combat.shellTime > 0 ? 'ward' : 'thud', pans.get(shot.fromId), 180);
    for (const [id, shot] of live) {
      if (this.shots.has(id)) continue;
      if (shot.fromId) say({ venom: 'spit', spark: 'zap' }[shot.shot] || 'cannon', pans.get(shot.fromId), 220);
      else say('shot', (pans.get(shot.targetId) || 0) * 0.5, 340);
    }
    this.shots = live;
    return heard;
  }
}

export class AudioManager {
  constructor() {
    this.context = null;
    this.master = null;
    this.sfx = null;
    this.ambience = null;
    this.ambient = null;
    this.layers = null;
    this.scene = { tier: 0, fosses: false };
    this.enabled = true;
    this.started = false;
    this.volumes = { sound: 0.8, ambient: 0.6, music: 0.7 };
    this.mood = { weather: 'Clair', night: false, raid: false, falls: 0, region: 'ecume', tier: 0 };
    this.nextMurmurAt = 0;
    this.nature = null;
    this.bar = 0;
    this.nextBarAt = 0;
  }

  async ensure() {
    if (!this.enabled) return false;
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = MASTER;
      // Le compresseur tient les raids chargés sous la saturation.
      const limiter = this.context.createDynamicsCompressor();
      limiter.threshold.value = -16;
      limiter.ratio.value = 6;
      this.master.connect(limiter).connect(this.context.destination);
      // Separate buses so effects and ambience keep their own saved volume.
      this.sfx = this.context.createGain();
      this.sfx.gain.value = this.volumes.sound;
      this.sfx.connect(this.master);
      this.ambience = this.context.createGain();
      this.ambience.gain.value = this.volumes.ambient;
      this.ambience.connect(this.master);
      this.music = this.context.createGain();
      this.music.gain.value = this.volumes.music;
      this.music.connect(this.master);
      this.reverb = this.context.createConvolver();
      this.reverb.buffer = this.noise(2.6, (t) => (1 - t) ** 3);
      const wet = this.context.createGain();
      wet.gain.value = 0.5;
      this.reverb.connect(wet).connect(this.music);
    }
    if (this.context.state === 'suspended') await this.context.resume();
    if (!this.started) this.startAmbient();
    return true;
  }

  noise(seconds, envelope = () => 1) {
    const { sampleRate } = this.context;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * envelope(i / length);
    return buffer;
  }

  // Appelé à chaque image : suit la scène et écrit la mesure suivante juste à temps.
  setMood(next = {}) {
    const mood = { ...this.mood, ...next };
    const changed = mood.weather !== this.mood.weather || mood.falls !== this.mood.falls || mood.region !== this.mood.region;
    const raidStarted = mood.raid && !this.mood.raid;
    this.mood = mood;
    if (!this.enabled || !this.started || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (changed) this.applyNature();
    if (raidStarted) this.nextBarAt = now + 0.1;
    if (now >= this.nextMurmurAt) {
      const voices = murmursFor(mood);
      if (this.nextMurmurAt && voices.length && this.volumes.ambient > 0) this.murmur(voices[Math.floor(Math.random() * voices.length)]);
      this.nextMurmurAt = now + 9 + Math.random() * 13;
    }
    if (now + 0.3 < this.nextBarAt) return;
    const start = Math.max(now + 0.05, this.nextBarAt);
    const { seconds, notes } = composeBar(this.bar, { tier: this.scene.tier, night: mood.night, raid: mood.raid });
    this.bar += 1;
    this.nextBarAt = start + seconds;
    if (this.volumes.music > 0) for (const note of notes) this.note(note, start + note.at);
  }

  note({ midi, length, voice, level }, at) {
    const { context } = this;
    const osc = context.createOscillator();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    const [type, volume, attack, cutoff] = {
      pad: ['triangle', 0.22, 1.1, 900], pluck: ['triangle', 0.5, 0.012, 2600],
      bass: ['sawtooth', 0.12, 0.012, 420], drum: ['sine', 0.62, 0.006, 900],
    }[voice];
    osc.type = type;
    osc.frequency.setValueAtTime(hertz(midi) * (voice === 'drum' ? 2.4 : 1), at);
    if (voice === 'drum') osc.frequency.exponentialRampToValueAtTime(hertz(midi), at + 0.1);
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume * level, at + Math.min(attack, length * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(filter).connect(gain).connect(this.music);
    if (voice !== 'bass') gain.connect(this.reverb);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  applyNature() {
    if (!this.nature) return;
    const targets = natureLevels(this.mood);
    for (const [key, gain] of Object.entries(this.nature)) gain.gain.setTargetAtTime(targets[key], this.context.currentTime, 2);
  }

  // Un seul bruit bouclé, quatre filtres : ressac lent, vent, pluie, cascades.
  startNature(now) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise(4);
    source.loop = true;
    this.nature = {};
    for (const [key, type, frequency, sway] of [['sea', 'lowpass', 420, 0.09], ['wind', 'bandpass', 620, 0.13], ['rain', 'highpass', 2600, 0], ['falls', 'bandpass', 900, 0.31]]) {
      const filter = this.context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      const swell = this.context.createGain();
      swell.gain.value = 0.5;
      if (sway) {
        const lfo = this.context.createOscillator();
        lfo.frequency.value = sway;
        const depth = this.context.createGain();
        depth.gain.value = 0.3;
        lfo.connect(depth).connect(swell.gain);
        lfo.start(now);
      }
      const gain = this.context.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(swell).connect(gain).connect(this.ambience);
      this.nature[key] = gain;
    }
    source.start(now);
    this.applyNature();
  }

  murmur(name) {
    this.output = this.ambience;
    const k = 0.92 + Math.random() * 0.16;
    if (name === 'creak') { this.swoop(74 * k, 52 * k, 1.1, 'sawtooth', 0.022); for (let i = 0; i < 4; i += 1) this.burst(420 * k, 190, 0.09, 0.12, i * 0.21 + Math.random() * 0.1, 'bandpass'); }
    if (name === 'bell') [523, 1046, 1410].forEach((f, i) => this.tone(f * k, 2.6 - i * 0.7, 'sine', 0.03 / (i + 1)));
    if (name === 'whale') { this.swoop(150 * k, 262 * k, 1.7, 'sine', 0.06); this.swoop(262 * k, 118 * k, 2.4, 'sine', 0.06, 1.6); this.swoop(300 * k, 236 * k, 2.2, 'triangle', 0.014, 1.7); }
    if (name === 'ray') { this.swoop(690 * k, 1180 * k, 1.3, 'sine', 0.022); this.swoop(1180 * k, 820 * k, 1.6, 'sine', 0.018, 1.2); this.burst(500, 1400, 1.4, 0.08, 0.2, 'bandpass'); }
    if (name === 'knock') [0, 0.34, 0.5].forEach((delay) => this.burst(900 * k, 160, 0.16, 0.24, delay));
    if (name === 'chimes') [784, 988, 1175, 1568].forEach((f, i) => this.tone(f * k, 1.4, 'sine', 0.014, i * 0.17 + Math.random() * 0.1));
    if (name === 'deep') { this.swoop(58 * k, 31, 3.6, 'sine', 0.2); this.swoop(88 * k, 44, 3.2, 'triangle', 0.05, 0.4); }
    this.output = this.sfx;
  }

  setHidden(hidden) {
    if (!this.context) return;
    if (hidden) this.context.suspend();
    else if (this.enabled) this.context.resume();
  }

  // Bouffée de bruit filtré : impacts, vagues, explosions.
  burst(from, to, duration, volume, delay = 0, type = 'lowpass') {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime + delay;
    this.hiss ||= this.noise(1.5);
    const source = this.context.createBufferSource();
    source.buffer = this.hiss;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.output || this.sfx);
    source.start(now, Math.random() * 0.4);
    source.stop(now + duration + 0.05);
  }

  // Explosion : claquement, corps grave, puis roulement au loin.
  blast(power, delay = 0) {
    this.burst(5200, 700, 0.09, 0.5 * power, delay);
    this.burst(1400, 70, 0.75, 1.1 * power, delay);
    this.swoop(125, 30, 0.6, 'sine', 0.55 * power, delay);
    this.burst(260, 50, 1.45, 0.55 * power, delay + 0.12);
  }

  // Bois qui cède : craquements secs et irréguliers sur un long gémissement.
  crack(delay = 0) {
    for (let i = 0; i < 6; i += 1) this.burst(1500 + Math.random() * 1500, 500, 0.05 + Math.random() * 0.05, 0.55, delay + i * 0.11 + Math.random() * 0.08, 'bandpass');
    this.swoop(210, 74, 0.8, 'sawtooth', 0.035, delay + 0.1);
  }

  splash(power, delay = 0) {
    this.burst(900, 3200, 0.35, 0.3 * power, delay, 'bandpass');
    this.burst(2600, 500, 0.9, 0.3 * power, delay + 0.18, 'bandpass');
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.master) this.master.gain.setTargetAtTime(enabled ? MASTER : 0, this.context.currentTime, 0.05);
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.ensure();
    return this.enabled;
  }

  setVolumes(next = {}) {
    const sound = Number.isFinite(Number(next.sound)) ? Math.max(0, Math.min(1, Number(next.sound))) : this.volumes.sound;
    const ambient = Number.isFinite(Number(next.ambient)) ? Math.max(0, Math.min(1, Number(next.ambient))) : this.volumes.ambient;
    const music = Number.isFinite(Number(next.music)) ? Math.max(0, Math.min(1, Number(next.music))) : this.volumes.music;
    this.volumes = { sound, ambient, music };
    if (this.context) {
      this.sfx?.gain.setTargetAtTime(sound, this.context.currentTime, 0.05);
      this.ambience?.gain.setTargetAtTime(ambient, this.context.currentTime, 0.05);
      this.music?.gain.setTargetAtTime(music, this.context.currentTime, 0.05);
    }
  }

  // Called every UI frame; only touches the audio graph when the scene changes.
  setScene({ tier = this.scene.tier, fosses = this.scene.fosses } = {}) {
    const last = AMBIENCE_BY_AGE.strings.length - 1;
    const nextTier = Math.max(0, Math.min(last, Math.floor(Number(tier) || 0)));
    const nextFosses = Boolean(fosses);
    if (nextTier === this.scene.tier && nextFosses === this.scene.fosses) return;
    this.scene = { tier: nextTier, fosses: nextFosses };
    this.applyScene();
  }

  applyScene(ramp = 0.9) {
    if (!this.context || !this.layers) return;
    const targets = ambienceForAge(this.scene.tier, this.scene.fosses);
    const now = this.context.currentTime;
    for (const key of ['strings', 'choir', 'drone']) {
      const gain = this.layers[key];
      if (!gain) continue;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(targets[key], now, ramp);
    }
  }

  startAmbient() {
    if (!this.context || this.started) return;
    this.started = true;
    const now = this.context.currentTime;
    const ambientGain = this.context.createGain();
    ambientGain.gain.value = 0.055;
    ambientGain.connect(this.ambience || this.master);

    const low = this.context.createOscillator();
    low.type = 'sine';
    low.frequency.value = 55;
    const lowGain = this.context.createGain();
    lowGain.gain.value = 0.34;
    low.connect(lowGain).connect(ambientGain);
    low.start(now);

    const high = this.context.createOscillator();
    high.type = 'triangle';
    high.frequency.value = 82.5;
    const highGain = this.context.createGain();
    highGain.gain.value = 0.10;
    high.connect(highGain).connect(ambientGain);
    high.start(now);

    const lfo = this.context.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.065;
    const lfoGain = this.context.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(ambientGain.gain);
    lfo.start(now);

    // Strings: warm low-passed saws, audible from the second age.
    const stringsGain = this.context.createGain();
    stringsGain.gain.value = 0;
    const stringsFilter = this.context.createBiquadFilter();
    stringsFilter.type = 'lowpass';
    stringsFilter.frequency.value = 480;
    stringsFilter.Q.value = 0.7;
    stringsFilter.connect(stringsGain).connect(ambientGain);
    for (const [frequency, level] of [[110, 0.5], [164.8, 0.34], [220, 0.18]]) {
      const osc = this.context.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = frequency;
      const gain = this.context.createGain();
      gain.gain.value = level;
      osc.connect(gain).connect(stringsFilter);
      osc.start(now);
    }

    // Choir: slow vibrato sines that enter with the third age.
    const choirGain = this.context.createGain();
    choirGain.gain.value = 0;
    choirGain.connect(ambientGain);
    for (const [frequency, level] of [[329.6, 0.42], [493.9, 0.3]]) {
      const osc = this.context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const gain = this.context.createGain();
      gain.gain.value = level;
      const vibrato = this.context.createOscillator();
      vibrato.type = 'sine';
      vibrato.frequency.value = 0.18;
      const vibratoGain = this.context.createGain();
      vibratoGain.gain.value = 1.6;
      vibrato.connect(vibratoGain).connect(osc.frequency);
      vibrato.start(now);
      osc.connect(gain).connect(choirGain);
      osc.start(now);
    }

    // Deep drone of the Fosses: only heard during a leviathan raid or the Long Silence.
    const droneGain = this.context.createGain();
    droneGain.gain.value = 0;
    const droneFilter = this.context.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 110;
    droneFilter.connect(droneGain).connect(ambientGain);
    for (const [frequency, level, type] of [[36.7, 0.7, 'sine'], [73.4, 0.28, 'triangle']]) {
      const osc = this.context.createOscillator();
      osc.type = type;
      osc.frequency.value = frequency;
      const gain = this.context.createGain();
      gain.gain.value = level;
      osc.connect(gain).connect(droneFilter);
      osc.start(now);
    }

    this.ambient = { low, high, lfo, gain: ambientGain };
    this.layers = { strings: stringsGain, choir: choirGain, drone: droneGain };
    this.applyScene(0.2);
    this.startNature(now);
  }

  tone(frequency, duration = 0.12, type = 'sine', volume = 0.16, delay = 0) {
    if (!this.enabled || !this.context || !this.master) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(this.output || this.sfx || this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  // Falling sweep used by the dive breath.
  swoop(from, to, duration = 0.8, type = 'sine', volume = 0.14, delay = 0) {
    if (!this.enabled || !this.context || !this.master) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(this.output || this.sfx || this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.05);
  }

  play(name, pan = 0) {
    if (!this.enabled) return;
    this.ensure().then((ready) => {
      if (!ready) return;
      this.output = this.sfx;
      if (pan && this.context.createStereoPanner) {
        this.output = this.context.createStereoPanner();
        this.output.pan.value = pan;
        this.output.connect(this.sfx);
      }
      switch (name) {
        case 'click':
          this.tone(260, 0.07, 'triangle', 0.09);
          break;
        case 'build':
          this.tone(220, 0.10, 'triangle', 0.11);
          this.tone(330, 0.16, 'sine', 0.10, 0.06);
          this.burst(900, 180, 0.22, 0.3);
          break;
        case 'error':
          this.tone(115, 0.15, 'sawtooth', 0.08);
          break;
        case 'alert':
          // Tambour de raid : trois frappes graves.
          this.tone(82, 0.24, 'sine', 0.2);
          this.tone(64, 0.34, 'triangle', 0.14, 0.26);
          this.tone(82, 0.24, 'sine', 0.13, 0.52);
          break;
        case 'dive':
          // Souffle grave de la plongée de la tortue.
          this.swoop(170, 48, 0.9, 'sine', 0.16);
          this.swoop(120, 36, 1.1, 'triangle', 0.10, 0.08);
          break;
        case 'choir':
          // Voix de la Chorale : trois voix tenues et une note basse.
          CHOIR_NOTES.forEach((freq, index) => this.tone(freq, 1.4, 'sine', 0.075, index * 0.14));
          this.tone(CHOIR_NOTES[0] / 2, 1.8, 'triangle', 0.05, 0.05);
          break;
        case 'shot':
          this.swoop(420 + Math.random() * 120, 120, 0.13, 'triangle', 0.06);
          this.burst(2600, 500, 0.09, 0.12);
          break;
        case 'sink':
          // Un navire explose, sa coque craque puis s'enfonce.
          this.blast(0.75);
          this.crack(0.3);
          this.splash(0.8, 0.5);
          break;
        case 'crash':
          // Un volant explose, siffle en tombant et touche l'eau.
          this.blast(0.6);
          this.swoop(760, 150, 0.95, 'triangle', 0.05, 0.15);
          this.splash(0.9, 1);
          break;
        case 'beast':
          this.swoop(190, 52, 1, 'sawtooth', 0.09);
          this.swoop(284, 70, 0.9, 'triangle', 0.09, 0.05);
          this.splash(1, 0.45);
          break;
        case 'cannon':
          this.burst(3000, 300, 0.1, 0.55);
          this.burst(600, 60, 0.45, 1.1);
          this.swoop(110, 40, 0.3, 'sine', 0.42);
          break;
        case 'spit':
          this.swoop(130, 420, 0.22, 'sawtooth', 0.05);
          this.burst(700, 2200, 0.3, 0.3, 0.05, 'bandpass');
          break;
        case 'zap':
          [0, 0.05, 0.12].forEach((delay) => this.burst(6500, 2500, 0.05, 0.3, delay, 'bandpass'));
          this.swoop(1300, 160, 0.22, 'sawtooth', 0.04);
          break;
        case 'thud':
          // Tir encaissé par la carapace : coup mat et éclats de corne.
          this.burst(420, 60, 0.4, 1.4);
          this.swoop(92, 38, 0.32, 'sine', 0.5);
          this.burst(2400, 900, 0.12, 0.14, 0.05, 'bandpass');
          break;
        case 'ward':
          // Tir arrêté par le dôme : note de verre.
          this.tone(784, 0.7, 'sine', 0.07);
          this.tone(1176, 0.45, 'sine', 0.04, 0.02);
          this.burst(3200, 900, 0.16, 0.14, 0, 'bandpass');
          break;
        case 'breach':
          this.blast(1);
          this.crack(0.12);
          break;
        case 'surge':
          // Les nageoires frappent l'eau, puis la vague part.
          this.burst(500, 60, 0.4, 0.8, 0.2);
          this.swoop(60, 150, 0.8, 'sine', 0.16);
          this.burst(260, 2600, 0.9, 0.5, 0.2);
          this.splash(1, 0.35);
          break;
        case 'shell':
          this.swoop(240, 90, 0.5, 'triangle', 0.16);
          this.tone(392, 0.9, 'sine', 0.06, 0.2);
          break;
        case 'volley':
          [0, 0.09, 0.18].forEach((delay) => this.burst(2200, 300, 0.14, 0.32, delay));
          this.tone(330, 0.3, 'sawtooth', 0.05);
          break;
        case 'upgrade':
          [294, 370, 440, 587].forEach((freq, index) => this.tone(freq, 0.3, 'triangle', 0.09, index * 0.07));
          this.burst(900, 180, 0.25, 0.3);
          break;
        case 'charge':
          this.swoop(70, 520, 3.4, 'sawtooth', 0.05);
          this.swoop(140, 1040, 3.4, 'triangle', 0.05);
          this.burst(300, 3400, 3.2, 0.16, 0, 'bandpass');
          break;
        case 'salvo':
          [0, 0.07, 0.15].forEach((delay) => this.burst(3000, 260, 0.14, 0.5, delay));
          this.blast(0.9, 0.12);
          break;
        case 'greet':
          // Elle répond : un souffle grave, puis une note chantée.
          this.swoop(96, 172, 0.9, 'sine', 0.2);
          this.swoop(172, 128, 1.2, 'sine', 0.16, 0.8);
          this.burst(900, 300, 0.8, 0.12, 0.1, 'bandpass');
          break;
        case 'depart':
          this.tone(196, 1.3, 'triangle', 0.11);
          this.tone(147, 1.7, 'triangle', 0.1, 0.45);
          this.splash(0.7, 0.3);
          break;
        case 'dream':
          [330, 415, 494, 622].forEach((freq, index) => this.tone(freq, 2.4, 'sine', 0.045, index * 0.3));
          this.swoop(82, 110, 2.6, 'sine', 0.08);
          break;
        case 'victory':
          [220, 277, 330, 440].forEach((freq, index) => this.tone(freq, 0.26, 'triangle', 0.10, index * 0.08));
          break;
        case 'evolve':
          [110, 165, 220, 330, 440].forEach((freq, index) => this.tone(freq, 0.55, 'sine', 0.10, index * 0.11));
          this.tone(659.3, 0.9, 'sine', 0.05, 0.3);
          break;
        case 'quest':
          this.tone(392, 0.15, 'triangle', 0.10);
          this.tone(523, 0.25, 'sine', 0.08, 0.10);
          break;
        default:
          this.tone(220, 0.08, 'sine', 0.06);
      }
      this.output = this.sfx;
    });
  }
}
