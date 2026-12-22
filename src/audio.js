import { composeBar, hertz } from './music.js';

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

const MASTER = 0.4;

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
    this.mood = { weather: 'Clair', night: false, raid: false };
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
    const changed = mood.weather !== this.mood.weather;
    const raidStarted = mood.raid && !this.mood.raid;
    this.mood = mood;
    if (!this.enabled || !this.started || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (changed) this.applyNature();
    if (raidStarted) this.nextBarAt = now + 0.1;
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
    const targets = WEATHER_SOUND[this.mood.weather] || WEATHER_SOUND.Clair;
    for (const [key, gain] of Object.entries(this.nature)) gain.gain.setTargetAtTime(targets[key], this.context.currentTime, 2);
  }

  // Un seul bruit bouclé, trois filtres : ressac lent, vent, pluie.
  startNature(now) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise(4);
    source.loop = true;
    this.nature = {};
    for (const [key, type, frequency, sway] of [['sea', 'lowpass', 420, 0.09], ['wind', 'bandpass', 620, 0.13], ['rain', 'highpass', 2600, 0]]) {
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

  setHidden(hidden) {
    if (!this.context) return;
    if (hidden) this.context.suspend();
    else if (this.enabled) this.context.resume();
  }

  // Bouffée de bruit filtré : impacts, vagues, explosions.
  burst(from, to, duration, volume, delay = 0) {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime + delay;
    this.hiss ||= this.noise(1.5);
    const source = this.context.createBufferSource();
    source.buffer = this.hiss;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + duration);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(this.sfx);
    source.start(now);
    source.stop(now + duration + 0.05);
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
    oscillator.connect(gain).connect(this.sfx || this.master);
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
    oscillator.connect(gain).connect(this.sfx || this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.05);
  }

  play(name) {
    if (!this.enabled) return;
    this.ensure().then((ready) => {
      if (!ready) return;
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
          this.burst(1500, 90, 0.5, 0.5);
          this.swoop(150, 46, 0.4, 'sine', 0.16);
          break;
        case 'breach':
          this.burst(700, 60, 0.8, 0.9);
          this.swoop(96, 30, 0.7, 'sine', 0.34);
          break;
        case 'surge':
          this.burst(260, 2600, 0.9, 0.5);
          this.swoop(60, 150, 0.8, 'sine', 0.16);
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
    });
  }
}
