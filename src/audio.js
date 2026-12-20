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
    this.volumes = { sound: 0.8, ambient: 0.6 };
  }

  async ensure() {
    if (!this.enabled) return false;
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return false;
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.context.destination);
      // Separate buses so effects and ambience keep their own saved volume.
      this.sfx = this.context.createGain();
      this.sfx.gain.value = this.volumes.sound;
      this.sfx.connect(this.master);
      this.ambience = this.context.createGain();
      this.ambience.gain.value = this.volumes.ambient;
      this.ambience.connect(this.master);
    }
    if (this.context.state === 'suspended') await this.context.resume();
    if (!this.started) this.startAmbient();
    return true;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.master) this.master.gain.setTargetAtTime(enabled ? 0.16 : 0, this.context.currentTime, 0.05);
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.ensure();
    return this.enabled;
  }

  setVolumes(next = {}) {
    const sound = Number.isFinite(Number(next.sound)) ? Math.max(0, Math.min(1, Number(next.sound))) : this.volumes.sound;
    const ambient = Number.isFinite(Number(next.ambient)) ? Math.max(0, Math.min(1, Number(next.ambient))) : this.volumes.ambient;
    this.volumes = { sound, ambient };
    if (this.context) {
      this.sfx?.gain.setTargetAtTime(sound, this.context.currentTime, 0.05);
      this.ambience?.gain.setTargetAtTime(ambient, this.context.currentTime, 0.05);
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
          this.tone(95 + Math.random() * 45, 0.06, 'square', 0.035);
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
