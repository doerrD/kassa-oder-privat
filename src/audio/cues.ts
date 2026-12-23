/** Geräusche, vollständig aus Schwingungen und Rauschen erzeugt. Jede Funktion plant ihren Klang ab Zeitpunkt t ein. */

export const CUES = [
  'gong', 'cash', 'cashBig', 'handshake', 'fax', 'stamp', 'reject', 'angry', 'oops',
  'build', 'demolish', 'hire', 'slam', 'inspect', 'paper', 'won', 'bankrupt', 'hum', 'pop', 'pump', 'plop',
  'slip', 'sweep', 'grumble', 'toss', 'ghost', 'drill', 'sneeze', 'chatter', 'fanfare', 'camera',
] as const;
export type Cue = (typeof CUES)[number];

interface Tone { t: number; dur: number; freq: number; to?: number; gain: number; type?: OscillatorType; attack?: number }
interface Hiss { t: number; dur: number; gain: number; freq: number; to?: number; q?: number; filter?: BiquadFilterType; attack?: number }

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseBuffers.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, b);
  }
  return b;
}

/** Lautstärkeverlauf: kurzer Anstieg, dann Ausklingen */
function envelope(ctx: BaseAudioContext, out: AudioNode, t: number, dur: number, gain: number, attack = 0.005): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}

export function tone(ctx: BaseAudioContext, out: AudioNode, n: Tone) {
  const o = ctx.createOscillator();
  o.type = n.type ?? 'sine';
  o.frequency.setValueAtTime(n.freq, n.t);
  if (n.to) o.frequency.exponentialRampToValueAtTime(n.to, n.t + n.dur);
  o.connect(envelope(ctx, out, n.t, n.dur, n.gain, n.attack));
  o.start(n.t);
  o.stop(n.t + n.dur + 0.02);
}

export function hiss(ctx: BaseAudioContext, out: AudioNode, n: Hiss) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx);
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = n.filter ?? 'bandpass';
  f.frequency.setValueAtTime(n.freq, n.t);
  if (n.to) f.frequency.exponentialRampToValueAtTime(n.to, n.t + n.dur);
  f.Q.value = n.q ?? 1;
  s.connect(f).connect(envelope(ctx, out, n.t, n.dur, n.gain, n.attack));
  s.start(n.t, Math.random());
  s.stop(n.t + n.dur + 0.02);
}

type Player = (ctx: BaseAudioContext, out: AudioNode, t: number) => void;

const coins = (notes: number[], gain: number): Player => (c, o, t) => {
  hiss(c, o, { t, dur: 0.05, gain: gain * 1.2, freq: 5200, q: 0.8 });
  notes.forEach((freq, i) => {
    tone(c, o, { t: t + 0.04 + i * 0.07, dur: 0.35, freq, gain, type: 'triangle' });
    tone(c, o, { t: t + 0.04 + i * 0.07, dur: 0.18, freq: freq * 2.76, gain: gain * 0.3 });
  });
};

/** Der Ohrwurm dieser Sitzung: einmal zufällig erfunden, dann gnadenlos wiederholt */
const EARWORM = Array.from({ length: 9 }, (_, i) => ({
  step: [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)] + (Math.random() < 0.25 ? 12 : 0),
  length: i % 3 === 2 ? 0.42 : Math.random() < 0.5 ? 0.2 : 0.3,
}));

const PLAYERS: Record<Cue, Player> = {
  // Lautsprechergong, absichtlich etwas verstimmt
  gong(c, o, t) {
    [622, 494, 554].forEach((freq, i) => {
      const at = t + i * 0.3;
      tone(c, o, { t: at, dur: 1.1, freq, gain: 0.2, attack: 0.01 });
      tone(c, o, { t: at, dur: 0.7, freq: freq * 2.01, gain: 0.06 });
      tone(c, o, { t: at, dur: 0.25, freq: freq * 3.9, gain: 0.03 });
    });
  },
  cash: coins([1480, 1865], 0.09),
  cashBig: coins([1319, 1661, 1976, 2489], 0.1),
  // feucht
  handshake(c, o, t) {
    for (let i = 0; i < 3; i++) {
      hiss(c, o, { t: t + i * 0.13, dur: 0.12, gain: 0.3, freq: 500, to: 1700, q: 5, attack: 0.03 });
      tone(c, o, { t: t + i * 0.13, dur: 0.1, freq: 190, to: 320, gain: 0.1, attack: 0.02 });
    }
  },
  fax(c, o, t) {
    tone(c, o, { t, dur: 0.35, freq: 1180, gain: 0.07, attack: 0.02 });
    tone(c, o, { t: t + 0.4, dur: 0.3, freq: 2050, gain: 0.05, attack: 0.02 });
    for (let i = 0; i < 12; i++) {
      tone(c, o, { t: t + 0.75 + i * 0.055, dur: 0.05, freq: 900 + ((i * 7) % 5) * 260, gain: 0.05, type: 'square' });
    }
    hiss(c, o, { t: t + 0.75, dur: 0.8, gain: 0.12, freq: 1800, to: 2600, q: 2, attack: 0.05 });
  },
  stamp(c, o, t) {
    tone(c, o, { t, dur: 0.16, freq: 170, to: 55, gain: 0.5 });
    hiss(c, o, { t, dur: 0.07, gain: 0.35, freq: 900, filter: 'lowpass' });
    hiss(c, o, { t: t + 0.17, dur: 0.05, gain: 0.12, freq: 2600 });
  },
  reject(c, o, t) {
    tone(c, o, { t, dur: 0.16, freq: 208, gain: 0.07, type: 'square' });
    tone(c, o, { t: t + 0.18, dur: 0.34, freq: 147, gain: 0.08, type: 'square' });
  },
  // „Hmpf!“
  angry(c, o, t) {
    tone(c, o, { t, dur: 0.14, freq: 150, to: 190, gain: 0.12, type: 'sawtooth', attack: 0.03 });
    tone(c, o, { t: t + 0.15, dur: 0.24, freq: 185, to: 95, gain: 0.14, type: 'sawtooth', attack: 0.02 });
    hiss(c, o, { t: t + 0.3, dur: 0.2, gain: 0.12, freq: 1500, q: 0.7, attack: 0.03 });
  },
  oops(c, o, t) {
    tone(c, o, { t, dur: 0.42, freq: 620, to: 170, gain: 0.16, type: 'triangle' });
    tone(c, o, { t: t + 0.42, dur: 0.12, freq: 120, to: 70, gain: 0.3 });
  },
  build(c, o, t) {
    for (const [at, freq] of [[0, 330], [0.15, 350], [0.3, 300]]) {
      tone(c, o, { t: t + at, dur: 0.09, freq, to: freq * 0.6, gain: 0.25, type: 'triangle' });
      hiss(c, o, { t: t + at, dur: 0.05, gain: 0.25, freq: 2100 });
    }
  },
  demolish(c, o, t) {
    hiss(c, o, { t, dur: 0.7, gain: 0.45, freq: 1400, to: 180, filter: 'lowpass' });
    [0, 0.12, 0.21, 0.38].forEach((at, i) => tone(c, o, { t: t + at, dur: 0.14, freq: 160 - i * 22, to: 50, gain: 0.28 }));
  },
  hire(c, o, t) {
    hiss(c, o, { t, dur: 0.1, gain: 0.08, freq: 3800, to: 5200, attack: 0.03 });
    hiss(c, o, { t: t + 0.12, dur: 0.16, gain: 0.08, freq: 4600, to: 3200, attack: 0.03 });
    tone(c, o, { t: t + 0.3, dur: 0.3, freq: 880, gain: 0.09, type: 'triangle' });
  },
  slam(c, o, t) {
    tone(c, o, { t, dur: 0.3, freq: 110, to: 38, gain: 0.55 });
    hiss(c, o, { t, dur: 0.18, gain: 0.45, freq: 700, filter: 'lowpass' });
    for (let i = 0; i < 3; i++) hiss(c, o, { t: t + 0.2 + i * 0.07, dur: 0.04, gain: 0.07, freq: 3200 });
  },
  // Schritte mit Aktenkoffer
  inspect(c, o, t) {
    [131, 139, 123, 117].forEach((freq, i) => {
      tone(c, o, { t: t + i * 0.34, dur: 0.3, freq, gain: 0.2, type: 'triangle', attack: 0.02 });
      hiss(c, o, { t: t + i * 0.34, dur: 0.04, gain: 0.16, freq: 1300 });
    });
  },
  paper(c, o, t) {
    hiss(c, o, { t, dur: 0.22, gain: 0.14, freq: 2600, to: 6200, q: 0.6, attack: 0.08 });
    hiss(c, o, { t: t + 0.24, dur: 0.18, gain: 0.11, freq: 5600, to: 3000, q: 0.6, attack: 0.05 });
  },
  hum(c, o, t) {
    let at = t;
    for (const n of EARWORM) {
      const freq = 233 * 2 ** (n.step / 12);
      tone(c, o, { t: at, dur: n.length + 0.06, freq: freq * 0.97, to: freq, gain: 0.06, type: 'triangle', attack: 0.05 });
      tone(c, o, { t: at, dur: n.length + 0.06, freq: freq * 2, gain: 0.012, attack: 0.05 });
      at += n.length;
    }
  },
  // Knall, dann entweicht das Ego flatternd durch den Raum
  pop(c, o, t) {
    hiss(c, o, { t, dur: 0.14, gain: 1, freq: 2200, to: 700, q: 0.5, attack: 0.001 });
    tone(c, o, { t, dur: 0.2, freq: 260, to: 45, gain: 0.7, attack: 0.001 });
    let at = t + 0.1;
    for (let i = 0; i < 38; i++) {
      const k = i / 38;
      const freq = (560 - 400 * k) * (1 + 0.28 * Math.sin(i * 0.75));
      const dur = 0.021 + 0.022 * k;
      tone(c, o, { t: at, dur: dur + 0.008, freq, to: freq * 0.8, gain: 0.2 * (1 - k * 0.6), type: 'sawtooth', attack: 0.004 });
      at += dur;
    }
    hiss(c, o, { t: t + 0.08, dur: 1.15, gain: 0.16, freq: 3400, to: 800, q: 1.5, attack: 0.03 });
    tone(c, o, { t: at + 0.05, dur: 0.12, freq: 1300, to: 900, gain: 0.08 });
  },
  // Fußpumpe mit quietschendem Gelenk
  pump(c, o, t) {
    tone(c, o, { t, dur: 0.13, freq: 640, to: 980, gain: 0.14, type: 'triangle', attack: 0.02 });
    hiss(c, o, { t: t + 0.08, dur: 0.38, gain: 0.9, freq: 700, to: 2600, q: 1.4, attack: 0.09 });
    tone(c, o, { t: t + 0.1, dur: 0.32, freq: 120, to: 260, gain: 0.26, type: 'triangle', attack: 0.06 });
  },
  plop(c, o, t) {
    tone(c, o, { t, dur: 0.1, freq: 240, to: 1050, gain: 0.5, attack: 0.004 });
    tone(c, o, { t: t + 0.14, dur: 0.3, freq: 1568, gain: 0.07, type: 'triangle' });
  },
  // Kolbenflöte abwärts, dann der Aufprall
  slip(c, o, t) {
    tone(c, o, { t, dur: 0.16, freq: 700, to: 1500, gain: 0.12, type: 'triangle', attack: 0.02 });
    tone(c, o, { t: t + 0.16, dur: 0.42, freq: 1500, to: 240, gain: 0.13, type: 'triangle', attack: 0.01 });
    tone(c, o, { t: t + 0.6, dur: 0.2, freq: 130, to: 45, gain: 0.45 });
    hiss(c, o, { t: t + 0.6, dur: 0.12, gain: 0.25, freq: 600, filter: 'lowpass' });
  },
  sweep(c, o, t) {
    for (let i = 0; i < 3; i++) hiss(c, o, { t: t + i * 0.38, dur: 0.28, gain: 0.07, freq: i % 2 ? 4200 : 2600, to: i % 2 ? 2600 : 4400, q: 0.8, attack: 0.09 });
  },
  // brummt etwas in den Bart
  grumble(c, o, t) {
    [118, 104, 126, 98, 88].forEach((freq, i) => tone(c, o, { t: t + i * 0.11, dur: 0.12, freq, to: freq * (i % 2 ? 1.12 : 0.86), gain: 0.1, type: 'sawtooth', attack: 0.02 }));
  },
  toss(c, o, t) {
    hiss(c, o, { t, dur: 0.22, gain: 0.05, freq: 900, to: 2400, q: 1.5, attack: 0.08 });
    tone(c, o, { t: t + 0.42, dur: 0.12, freq: 410, to: 300, gain: 0.1, type: 'triangle' });
  },
  // Zahnarztbohrer, zum Glück im Nebenraum
  drill(c, o, t) {
    for (const [at, dur] of [[0, 0.7], [0.85, 1]]) {
      tone(c, o, { t: t + at, dur, freq: 1900, to: 2500, gain: 0.035, type: 'sawtooth', attack: 0.12 });
      hiss(c, o, { t: t + at, dur, gain: 0.05, freq: 5200, q: 3, attack: 0.12 });
    }
  },
  // „Ha… ha… tschi!“, danach landet etwas klappernd am Boden
  sneeze(c, o, t) {
    tone(c, o, { t, dur: 0.14, freq: 300, to: 420, gain: 0.08, type: 'triangle', attack: 0.04 });
    hiss(c, o, { t: t + 0.18, dur: 0.3, gain: 0.5, freq: 3600, to: 900, q: 0.7, attack: 0.01 });
    tone(c, o, { t: t + 0.18, dur: 0.22, freq: 480, to: 170, gain: 0.14, type: 'sawtooth', attack: 0.01 });
    PLAYERS.chatter(c, o, t + 0.6);
  },
  chatter(c, o, t) {
    [0, 0.09, 0.17, 0.24, 0.3, 0.42].forEach((at, i) => {
      tone(c, o, { t: t + at, dur: 0.045, freq: i % 2 ? 1150 : 920, to: 700, gain: 0.16, type: 'triangle', attack: 0.002 });
      hiss(c, o, { t: t + at, dur: 0.025, gain: 0.14, freq: 3300, attack: 0.002 });
    });
  },
  // Blasmusik, ein Ton sitzt nicht ganz
  fanfare(c, o, t) {
    for (const [at, dur, freq] of [[0, 0.16, 392], [0.18, 0.16, 392], [0.36, 0.16, 392], [0.54, 0.4, 523], [0.98, 0.22, 466], [1.22, 0.9, 672]]) {
      tone(c, o, { t: t + at, dur, freq, gain: 0.07, type: 'sawtooth', attack: 0.03 });
      tone(c, o, { t: t + at, dur, freq: freq / 2, gain: 0.08, type: 'triangle', attack: 0.03 });
    }
  },
  // Schere, Auslöser, Blitz
  camera(c, o, t) {
    hiss(c, o, { t, dur: 0.12, gain: 0.25, freq: 3200, to: 6400, q: 2, attack: 0.03 });
    for (const at of [0.3, 0.38]) hiss(c, o, { t: t + at, dur: 0.035, gain: 0.45, freq: 2400, q: 1.5 });
    tone(c, o, { t: t + 0.42, dur: 0.6, freq: 3800, to: 7600, gain: 0.025, attack: 0.05 });
  },
  // dumpfer Plumps, dann geht es auf der Harfe nach oben
  ghost(c, o, t) {
    tone(c, o, { t: t + 0.12, dur: 0.22, freq: 120, to: 45, gain: 0.4 });
    [262, 330, 392, 494, 523, 659, 784, 988].forEach((freq, i) => {
      tone(c, o, { t: t + 1 + i * 0.13, dur: 0.9, freq, gain: 0.07, type: 'triangle', attack: 0.01 });
      tone(c, o, { t: t + 1 + i * 0.13, dur: 0.5, freq: freq * 2, gain: 0.02, attack: 0.01 });
    });
  },
  won(c, o, t) {
    [392, 494, 440, 587, 740, 784].forEach((freq, i) => {
      const last = i === 5;
      tone(c, o, { t: t + i * 0.15, dur: last ? 1.2 : 0.22, freq, gain: 0.14, type: 'triangle', attack: 0.01 });
      tone(c, o, { t: t + i * 0.15, dur: last ? 1.2 : 0.22, freq: freq / 2, gain: 0.08, attack: 0.01 });
    });
  },
  bankrupt(c, o, t) {
    [311, 294, 262, 196].forEach((freq, i) => {
      const last = i === 3;
      tone(c, o, { t: t + i * 0.36, dur: last ? 1.4 : 0.34, freq, to: last ? 156 : undefined, gain: 0.16, type: 'triangle', attack: 0.03 });
    });
  },
};

export function playCue(ctx: BaseAudioContext, out: AudioNode, cue: Cue, t: number) {
  PLAYERS[cue](ctx, out, t);
}
