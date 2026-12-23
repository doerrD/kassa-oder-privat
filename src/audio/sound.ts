import { composeSection, type Note, type Section } from './composer';
import { hiss, playCue, tone, type Cue } from './cues';

export type Level = 0 | 1 | 2;
export interface SoundSettings { effects: Level; music: Level; muted: boolean }

const STORAGE_KEY = 'kassa-oder-privat:ton';
const EFFECT_GAIN = [0, 0.6, 1.4];
const MUSIC_GAIN = [0, 0.16, 0.4];
/** so weit im Voraus wird Musik eingeplant (Sekunden) */
const LOOKAHEAD = 0.6;
/** gleiche Geräusche nicht öfter als alle … Sekunden, sonst rattert es bei 4× */
const MIN_GAP: Partial<Record<Cue, number>> = { gong: 2, cash: 0.18, cashBig: 0.25, angry: 0.4, handshake: 0.5, hum: 8, pop: 0.3, grumble: 2, sweep: 1.2, toss: 0.3, slip: 0.5, ghost: 1.5 };

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function playNote(ctx: BaseAudioContext, out: AudioNode, n: Note, t: number, beat: number) {
  const dur = Math.max(0.08, n.length * beat);
  if (n.voice === 'shaker') hiss(ctx, out, { t, dur: 0.05, gain: n.midi ? 0.07 : 0.03, freq: 6500, q: 0.8 });
  else if (n.voice === 'bass') tone(ctx, out, { t, dur: dur + 0.1, freq: freq(n.midi), gain: 0.3, type: 'triangle', attack: 0.015 });
  else if (n.voice === 'chord') tone(ctx, out, { t, dur, freq: freq(n.midi), gain: 0.055, type: 'triangle', attack: 0.02 });
  else {
    tone(ctx, out, { t, dur: dur + 0.25, freq: freq(n.midi), gain: 0.16, attack: 0.02 });
    tone(ctx, out, { t, dur: 0.2, freq: freq(n.midi) * 4, gain: 0.03 });
  }
}

/** Klingt wie ein Deckenlautsprecher von 1983 */
export function ceilingSpeaker(ctx: BaseAudioContext, out: AudioNode): AudioNode {
  const low = ctx.createBiquadFilter();
  low.type = 'highpass';
  low.frequency.value = 140;
  const high = ctx.createBiquadFilter();
  high.type = 'lowpass';
  high.frequency.value = 2600;
  low.connect(high).connect(out);
  return low;
}

export class Sound {
  readonly settings: SoundSettings = { effects: 2, music: 1, muted: false };
  private ctx: AudioContext | null = null;
  private effects!: GainNode;
  private music!: GainNode;
  private speaker!: AudioNode;
  private last = new Map<Cue, number>();
  private section: Section | null = null;
  private sectionStart = 0;
  private nextNote = 0;
  private calm = false;
  private duckUntil = 0;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      const level = (v: unknown, or: Level): Level => (v === 0 || v === 1 || v === 2 ? v : or);
      this.settings = { effects: level(s.effects, 2), music: level(s.music, 1), muted: s.muted === true };
    } catch { /* dann gelten die Voreinstellungen */ }
  }

  /** Browser erlauben Ton erst nach einer Eingabe, daher Aufruf bei jedem Klick */
  unlock() {
    if (!this.ctx) {
      if (!window.AudioContext) return;
      this.ctx = new AudioContext();
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 12;
      limiter.connect(this.ctx.destination);
      this.effects = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.effects.gain.value = 0;
      this.music.gain.value = 0;
      this.effects.connect(limiter);
      this.music.connect(limiter);
      this.speaker = ceilingSpeaker(this.ctx, this.music);
      this.applyGains();
      setInterval(() => this.schedule(), 150);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }

  /** Bei verstecktem Tab schweigt die Klinik */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    void (hidden ? this.ctx.suspend() : this.ctx.resume());
  }

  update(change: Partial<SoundSettings>) {
    Object.assign(this.settings, change);
    if (change.effects || change.music) this.settings.muted = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch { /* Einstellung gilt dann nur für diese Sitzung */ }
    this.applyGains();
  }

  /** leiser während Pausen und Dialogen */
  setCalm(calm: boolean) {
    if (this.calm === calm) return;
    this.calm = calm;
    this.applyGains();
  }

  get effectsOn() {
    return !!this.ctx && !this.settings.muted && this.settings.effects > 0;
  }

  play(cue: Cue, delay = 0) {
    if (!this.ctx || !this.effectsOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(cue) ?? -Infinity) < (MIN_GAP[cue] ?? 0.08)) return;
    this.last.set(cue, now);
    if (cue === 'gong') {
      this.duckUntil = now + 3;
      this.applyGains();
    }
    playCue(this.ctx, this.effects, cue, now + 0.01 + delay);
  }

  private applyGains() {
    if (!this.ctx) return;
    const { effects, music, muted } = this.settings;
    const now = this.ctx.currentTime;
    const duck = now < this.duckUntil ? 0.35 : 1;
    this.effects.gain.setTargetAtTime(muted ? 0 : EFFECT_GAIN[effects], now, 0.03);
    this.music.gain.setTargetAtTime(muted ? 0 : MUSIC_GAIN[music] * duck * (this.calm ? 0.4 : 1), now, 0.25);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.duckUntil && ctx.currentTime >= this.duckUntil) {
      this.duckUntil = 0;
      this.applyGains();
    }
    if (this.settings.muted || !this.settings.music) {
      this.section = null;
      return;
    }
    if (!this.section) this.newSection(ctx.currentTime + 0.2);
    const horizon = ctx.currentTime + LOOKAHEAD;
    for (;;) {
      const s: Section = this.section!;
      const beat = 60 / s.bpm;
      const n = s.notes[this.nextNote];
      if (!n) {
        const end = this.sectionStart + s.beats * beat;
        if (end > horizon) return;
        // zwischen zwei Stücken manchmal kurz Stille
        this.newSection(end + (Math.random() < 0.3 ? beat * 4 : 0));
        continue;
      }
      const t = this.sectionStart + n.beat * beat;
      if (t > horizon) return;
      // nach einem Aussetzer Verpasstes überspringen statt nachholen
      if (t >= ctx.currentTime - 0.05) playNote(ctx, this.speaker, n, Math.max(t, ctx.currentTime), beat);
      this.nextNote++;
    }
  }

  private newSection(start: number) {
    this.section = composeSection(Math.random);
    this.sectionStart = start;
    this.nextNote = 0;
  }
}
