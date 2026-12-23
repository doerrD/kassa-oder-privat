import { expect, it } from 'vitest';
import { composeSection } from '../src/audio/composer';

const random = (seed: number) => () => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return seed / 0x7fffffff * 0.999999;
};

it('komponiert spielbare und abwechslungsreiche Abschnitte', () => {
  const melodies = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const s = composeSection(random(seed * 7919));
    expect(s.notes.length).toBeGreaterThan(50);
    for (const [i, n] of s.notes.entries()) {
      expect(n.beat).toBeGreaterThanOrEqual(i ? s.notes[i - 1].beat : 0);
      expect(n.beat).toBeLessThan(s.beats);
      if (n.voice !== 'shaker') {
        expect(Number.isInteger(n.midi)).toBe(true);
        expect(n.midi).toBeGreaterThanOrEqual(33);
        expect(n.midi).toBeLessThanOrEqual(90);
      }
    }
    melodies.add(s.notes.filter(n => n.voice === 'lead').map(n => `${n.beat}:${n.midi}`).join());
  }
  expect(melodies.size).toBeGreaterThan(190);
});
