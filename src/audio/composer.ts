/** Erfindet Wartezimmermusik: gemütlich, harmlos, endlos. Jeder Abschnitt entsteht neu aus Zufall und ein paar Regeln. */

export interface Note { beat: number; length: number; midi: number; voice: 'lead' | 'chord' | 'bass' | 'shaker' }
export interface Section { beats: number; bpm: number; notes: Note[] }

const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** Stufen der Tonleiter, zwischen denen gewechselt werden darf */
const NEXT: Record<number, number[]> = { 0: [3, 5, 1], 1: [4], 2: [5, 3], 3: [1, 4, 0], 4: [0, 2], 5: [1, 3] };
const BARS = 8;

const degree = (root: number, d: number) => root + SCALE[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

export function composeSection(rnd: () => number): Section {
  const pick = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)];
  const root = 48 + Math.floor(rnd() * 7);
  const notes: Note[] = [];

  const chords = [0];
  while (chords.length < BARS - 1) chords.push(pick(NEXT[chords[chords.length - 1]]));
  chords.push(4);

  // ein kurzes Motiv, das wiederkehrt und dabei der Harmonie folgt
  const motif: { beat: number; length: number; step: number }[] = [];
  for (let beat = pick([0, 0.5, 1]); beat < 7;) {
    const length = pick([0.5, 0.5, 1, 1, 1.5, 2]);
    if (rnd() < 0.75) motif.push({ beat, length, step: pick([-1, 0, 0, 2, 2, 4, 5]) });
    beat += length;
  }

  chords.forEach((d, bar) => {
    const at = bar * 4;
    notes.push({ beat: at, length: 1.4, midi: degree(root - 12, d), voice: 'bass' });
    notes.push({ beat: at + 1.5, length: 0.5, midi: degree(root - 12, d + 4), voice: 'bass' });
    notes.push({ beat: at + 2, length: 1.6, midi: degree(root - 12, d + 4), voice: 'bass' });
    for (const hit of [0, 1.5, 3]) {
      for (const third of [0, 2, 4, 6]) notes.push({ beat: at + hit, length: 0.9, midi: degree(root, d + third), voice: 'chord' });
    }
    for (let i = 0; i < 8; i++) notes.push({ beat: at + i / 2, length: 0.1, midi: i % 4 === 3 ? 1 : 0, voice: 'shaker' });
  });

  for (let phrase = 0; phrase < BARS / 2; phrase++) {
    // die dritte Phrase macht Pause, da wird jemand aufgerufen
    if (phrase === 2 && rnd() < 0.6) continue;
    for (const m of motif) {
      const beat = phrase * 8 + m.beat;
      const vary = rnd() < 0.2 ? pick([-1, 1]) : 0;
      notes.push({ beat, length: m.length, midi: degree(root + 12, chords[Math.floor(beat / 4)] + m.step + vary), voice: 'lead' });
    }
  }
  notes.sort((a, b) => a.beat - b.beat);
  return { beats: BARS * 4, bpm: 92 + Math.floor(rnd() * 14), notes };
}
