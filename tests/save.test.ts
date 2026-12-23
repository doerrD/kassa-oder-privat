import { describe, expect, it } from 'vitest';
import { deserialize, serialize } from '../src/save';
import { furnishedClinic } from '../src/sim/presets';
import { Simulation } from '../src/sim/simulation';

const run = (sim: Simulation, ticks: number) => {
  for (let i = 0; i < ticks; i++) sim.tick();
};
const state = (sim: Simulation) => JSON.stringify(sim.save());

/** Zustände, die nicht gespeichert werden müssen: abgeleitet oder nur für die Darstellung */
const DERIVED = ['hummers', 'grid', 'version', 'events', 'wahlOnly', 'stressTarget', 'mortal'];

describe('Spielstand', () => {
  it('läuft nach dem Laden exakt gleich weiter, egal wann gespeichert wurde', () => {
    let withInspector = 0;
    let withApproval = 0;
    let withChore = 0;
    let withMinister = 0;
    let withReform = 0;
    for (const seed of [1, 2, 3]) {
      const original = furnishedClinic(seed);
      original.order = 'wallet';
      original.approvalRule = 'urgent';
      original.setMode(original.rooms.find(r => r.type === 'antenna')!.id, 'wahl');
      original.openClinic();
      for (let round = 0; round < 25; round++) {
        run(original, 173);
        withInspector += Number(!!original.inspector);
        if (original.ballot.length && round % 2) original.vote(original.ballot[0]);
        withReform += Number(original.reform !== 'none');
        withMinister += Number(!!original.minister);
        if (round === 3) {
          original.ministerIn = 1;
          original.planMinister((['real', 'hide', 'borrow'] as const)[seed - 1]);
        }
        withApproval += original.pendingApprovals().length;
        withChore += [...original.staff.values()].filter(s => s.chore).length;
        const copy = deserialize(serialize(original));
        expect(state(copy)).toBe(state(original));
        const reference = deserialize(serialize(original));
        run(copy, 400);
        run(reference, 400);
        expect(state(copy)).toBe(state(reference));
      }
      const copy = deserialize(serialize(original));
      run(copy, 1500);
      run(original, 1500);
      expect(state(copy)).toBe(state(original));
    }
    expect(withInspector).toBeGreaterThan(0);
    expect(withApproval).toBeGreaterThan(0);
    expect(withChore).toBeGreaterThan(0);
    expect(withMinister).toBeGreaterThan(0);
    expect(withReform).toBeGreaterThan(0);
  });

  it('vergisst kein Feld der Simulation', () => {
    const sim = new Simulation(1);
    const saved = Object.keys(sim.save());
    const missing = Object.keys(sim).filter(k => !saved.includes(k) && !DERIVED.includes(k));
    expect(missing).toEqual([]);
  });

  it('lässt sich nach dem Laden umbauen', () => {
    const sim = furnishedClinic(1);
    sim.openClinic();
    run(sim, 900);
    const copy = deserialize(serialize(sim));
    copy.sell(copy.rooms.find(r => r.type === 'waiting')!.id);
    expect(copy.build('waiting', { x: 15, y: 9, w: 4, h: 2 }).ok).toBe(true);
    run(copy, 600);
    expect(copy.cured).toBeGreaterThanOrEqual(sim.cured);
  });

  it('weist Fremdes und Beschädigtes ab', () => {
    const good = JSON.parse(serialize(furnishedClinic(1)));
    const broken = (change: (d: any) => void) => {
      const d = structuredClone(good);
      change(d);
      return () => deserialize(JSON.stringify(d));
    };
    expect(() => deserialize('')).toThrow();
    expect(() => deserialize('null')).toThrow();
    expect(() => deserialize('{"foo":1}')).toThrow();
    expect(broken(d => { d.sim.version = 99; })).toThrow();
    expect(broken(d => { d.sim.money = null; })).toThrow();
    expect(broken(d => { d.sim.rooms[0].type = 'casino'; })).toThrow();
    expect(broken(d => { d.sim.queues.gp = [12345]; })).toThrow();
    expect(broken(d => { d.sim.bins[0].tile = 9999; })).toThrow();
    expect(broken(d => { d.sim.litter = [{ id: 1, tile: 3, kind: 'sofa', ox: 0, oy: 0 }]; })).toThrow();
    expect(broken(() => {})).not.toThrow();
  });

  it('lädt Spielstände aus der Zeit vor dem Pausenraum', () => {
    const d = JSON.parse(serialize(furnishedClinic(1)));
    d.sim.version = 1;
    delete d.sim.breakRule;
    for (const q of ['lounge', 'ego', 'studio', 'deadline', 'lostfound', 'teeth']) delete d.sim.queues[q];
    delete d.sim.quarter.quit;
    d.sim.rooms = d.sim.rooms.filter((r: any) => r.type !== 'lounge');
    for (const s of d.sim.staff) for (const k of ['energy', 'strain', 'breakSeat', 'sendBreak', 'quitting']) delete s[k];
    const sim = deserialize(JSON.stringify(d));
    sim.openClinic();
    run(sim, 1800);
    expect(sim.cured).toBeGreaterThan(3);
  });

  it('lädt Spielstände aus der Zeit vor dem Hausmeister', () => {
    const old = furnishedClinic(1);
    old.openClinic();
    run(old, 600);
    const d = JSON.parse(serialize(old));
    d.sim.version = 5;
    for (const k of ['litter', 'bins', 'wet']) delete d.sim[k];
    delete d.sim.quarter.swept;
    d.sim.staff = d.sim.staff.filter((s: any) => s.role !== 'janitor');
    for (const s of d.sim.staff) for (const k of ['slip', 'chore', 'work', 'lean', 'thought']) delete s[k];
    for (const p of d.sim.patients) for (const k of ['slip', 'trashIn']) delete p[k];
    const sim = deserialize(JSON.stringify(d));
    run(sim, 1800);
    expect(sim.litter.length).toBeGreaterThan(0);
    expect(sim.candidates.some(c => c.role === 'janitor')).toBe(true);
    expect(sim.cured).toBeGreaterThan(old.cured);
  });

  it('lädt Spielstände aus der Zeit vor den Todesfällen', () => {
    const d = JSON.parse(serialize(furnishedClinic(1)));
    d.sim.version = 6;
    delete d.sim.deathCases;
    delete d.sim.quarter.died;
    expect(deserialize(JSON.stringify(d)).quarter.died).toBe(0);
  });

  it('lädt Spielstände aus der Zeit vor der Beißerei', () => {
    const old = furnishedClinic(1);
    old.openClinic();
    run(old, 600);
    const d = JSON.parse(serialize(old));
    d.sim.version = 7;
    delete d.sim.queues.teeth;
    for (const p of d.sim.patients) for (const k of ['teeth', 'sneezeIn', 'lostTeeth', 'search']) delete p[k];
    expect(JSON.parse(state(deserialize(JSON.stringify(d))))).toEqual(JSON.parse(state(old)));
  });

  it('lädt Spielstände aus der Zeit vor dem Ministerbesuch', () => {
    const d = JSON.parse(serialize(furnishedClinic(1)));
    d.sim.version = 8;
    for (const k of ['minister', 'ministerIn', 'ministerPlan']) delete d.sim[k];
    const sim = deserialize(JSON.stringify(d));
    expect([sim.minister, sim.ministerIn, sim.ministerPlan]).toEqual([null, 0, 'real']);
  });

  it('lädt Spielstände aus der Zeit vor den Reformen und weist erfundene ab', () => {
    const d = JSON.parse(serialize(furnishedClinic(1)));
    d.sim.version = 9;
    for (const k of ['reform', 'pastReform', 'ballot']) delete d.sim[k];
    for (const k of ['reform', 'reformMoney']) delete d.sim.quarter[k];
    const sim = deserialize(JSON.stringify(d));
    expect([sim.reform, sim.ballot, sim.quarter.reformMoney]).toEqual(['none', [], 0]);
    const fake = JSON.parse(serialize(sim));
    fake.sim.reform = 'constructor';
    expect(() => deserialize(JSON.stringify(fake))).toThrow();
  });

  it('lädt Spielstände aus der Zeit vor dem Ministerium', () => {
    const d = JSON.parse(serialize(furnishedClinic(1)));
    d.sim.version = 10;
    delete d.sim.reforms;
    expect(deserialize(JSON.stringify(d)).reforms).toBe(0);
  });

  it('entschärft HTML in fremden Dateien', () => {
    const d = JSON.parse(serialize(furnishedClinic(1)));
    d.sim.staff[0].name = '<img src=x onerror="alert(1)">';
    const sim = deserialize(JSON.stringify(d));
    expect([...sim.staff.values()][0].name).not.toMatch(/[<>"]/);
  });
});
