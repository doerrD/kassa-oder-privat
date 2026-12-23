import { describe, expect, it } from 'vitest';
import { deserialize, mergeProgress, serialize } from '../src/save';
import { CAMPAIGN, CLINICS, gradeFor, isUnlocked, type CampaignId } from '../src/sim/campaign';
import { DISEASE_IDS, DISEASES, ROOMS, type Role, type RoomType } from '../src/sim/content';
import type { Door, Rect } from '../src/sim/grid';
import { campaignClinic } from '../src/sim/presets';
import { Simulation } from '../src/sim/simulation';

type Plan = [RoomType, Rect, Door | null];
const PLAN: Plan[] = [
  ['reception', { x: 9, y: 11, w: 2, h: 3 }, null],
  ['gp', { x: 5, y: 2, w: 3, h: 3 }, { x: 6, y: 4, dir: 2 }],
  ['waiting', { x: 15, y: 9, w: 6, h: 4 }, null],
  ['caffeine', { x: 9, y: 2, w: 3, h: 3 }, { x: 10, y: 4, dir: 2 }],
  ['antenna', { x: 18, y: 2, w: 3, h: 4 }, { x: 19, y: 5, dir: 2 }],
  ['unformat', { x: 13, y: 2, w: 4, h: 3 }, { x: 14, y: 4, dir: 2 }],
  ['ego', { x: 9, y: 7, w: 3, h: 3 }, { x: 10, y: 9, dir: 2 }],
  ['studio', { x: 1, y: 7, w: 3, h: 3 }, { x: 2, y: 9, dir: 2 }],
  ['deadline', { x: 5, y: 7, w: 3, h: 3 }, { x: 6, y: 9, dir: 2 }],
  ['lostfound', { x: 22, y: 8, w: 4, h: 3 }, { x: 23, y: 10, dir: 2 }],
  ['teeth', { x: 1, y: 13, w: 4, h: 3 }, { x: 4, y: 14, dir: 1 }],
  ['lounge', { x: 22, y: 2, w: 3, h: 3 }, { x: 23, y: 4, dir: 2 }],
];
const SECOND_GP: Plan = ['gp', { x: 1, y: 2, w: 3, h: 3 }, { x: 2, y: 4, dir: 2 }];

/** Spielt vernünftig, aber ohne Tricks: baut, was gebraucht wird, und stellt passend ein */
function manage(sim: Simulation) {
  if (sim.ballot.length) sim.vote(sim.ballot[0]);
  const build = ([type, rect, door]: Plan) => {
    if (sim.money < sim.roomCost(type, rect) + (sim.open ? 4000 : 0)) return false;
    expect(sim.build(type, rect, door)).toEqual({ ok: true });
    return true;
  };
  for (const plan of PLAN) {
    const disease = DISEASE_IDS.find(d => DISEASES[d].room === plan[0]);
    if (disease && sim.diseaseDay(disease) > sim.day) continue;
    if (!sim.rooms.some(r => r.type === plan[0]) && !build(plan)) break;
  }
  if (sim.day > 3 && sim.money > 14_000 && sim.rooms.filter(r => r.type === 'gp').length < 2) build(SECOND_GP);
  for (const role of ['receptionist', 'doctor', 'nurse'] as Role[]) {
    const rooms = sim.rooms.filter(r => ROOMS[r.type].role === role).length;
    const team = [...sim.staff.values()].filter(s => s.role === role && !s.quitting).length;
    const c = sim.candidates.find(x => x.role === role);
    if (c && team < Math.ceil(rooms * 0.8)) sim.hire(c.id);
  }
  const janitor = sim.candidates.find(c => c.role === 'janitor');
  if (janitor && !sim.hasRole('janitor')) sim.hire(janitor.id);
  for (const [x, y] of [[14, 11], [21, 12], [12, 12]]) if (!sim.binAt(x, y)) sim.placeBin(x, y);
}

function play(id: CampaignId, seed: number, active = true): Simulation {
  const sim = campaignClinic(seed, id);
  sim.order = 'urgency';
  manage(sim);
  expect(sim.missingToOpen()).toEqual([]);
  sim.openClinic();
  while (!sim.won && !sim.over && sim.day < 60) {
    for (let i = 0; i < 10; i++) sim.tick();
    if (active) manage(sim);
    sim.events.length = 0;
  }
  return sim;
}

describe('Kampagne', () => {
  for (const id of CAMPAIGN) {
    it(`${CLINICS[id].name} ist zu schaffen, aber nicht durch Zuschauen`, () => {
      const seeds = [1, 2, 3, 4, 5, 6];
      const days = seeds.map(seed => {
        const sim = play(id, seed);
        expect(sim.won, `Seed ${seed}`).toBe(true);
        return sim.day;
      });
      const idle = seeds.map(seed => { const sim = play(id, seed, false); return sim.won ? sim.day : 60; });
      console.log(id, 'aktiv', days.join(' '), 'Stethoskope', days.map(d => gradeFor(id, d)).join(' '), 'passiv', idle.join(' '));
      const sum = (list: number[]) => list.reduce((a, b) => a + b);
      expect(sum(days)).toBeLessThan(sum(idle));
      expect(Math.min(...days)).toBeGreaterThan(3);
      // eine verkorkste Partie von sechs darf vorkommen
      expect([...days].sort((a, b) => a - b)[4]).toBeLessThan(CLINICS[id].silver * 1.5);
    });
  }

  it('bringt nur Krankheiten, die zur Klinik gehören', () => {
    for (const id of CAMPAIGN) {
      const sim = campaignClinic(1, id);
      expect(sim.knownDiseases().length).toBeGreaterThan(0);
      sim.day = 50;
      expect(sim.knownDiseases().every(d => sim.diseaseDay(d) < 50)).toBe(true);
    }
    const land = campaignClinic(1, 'land');
    land.day = 50;
    expect(land.knownDiseases()).not.toContain('tabellenblick');
  });

  it('lässt am Land nur alle zwei Tage neue Bewerbungen zu, ohne vor der Eröffnung festzufahren', () => {
    const sim = campaignClinic(1, 'land');
    const hire = (role: Role) => sim.hire(sim.candidates.find(c => c.role === role)!.id);
    hire('receptionist');
    expect(sim.candidates).toHaveLength(3);
    sim.fire([...sim.staff.keys()][0]);
    expect(sim.candidates).toHaveLength(4);
    for (const role of ['receptionist', 'doctor', 'nurse', 'janitor'] as Role[]) hire(role);
    sim.openClinic();
    while (sim.day < 2) sim.tick();
    expect(sim.candidates).toHaveLength(0);
    while (sim.day < 3) sim.tick();
    expect(sim.candidates).toHaveLength(4);
  });

  it('lässt im Ministerium von Beginn an und immer nach Wunsch regieren', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const sim = campaignClinic(seed, 'ministerium');
      sim.openClinic();
      for (let n = 0; n < 3; n++) {
        expect(sim.ballot).toHaveLength(2);
        expect(sim.reforms).toBe(n);
        const wish = sim.ballot[1];
        expect(sim.vote(wish)).toBe(wish);
        while (!sim.ballot.length) { sim.tick(); sim.money = 50_000; }
        expect(sim.day).toBe(4 + n * 3);
      }
      expect(sim.goals().find(g => g.kind === 'reforms')).toMatchObject({ value: 3, target: 6, done: false });
    }
  });

  it('merkt sich Klinik und Zielstand im Spielstand', () => {
    const sim = campaignClinic(2, 'bezirk');
    sim.openClinic();
    for (let i = 0; i < 2400; i++) sim.tick();
    expect(sim.curedKassa).toBeGreaterThan(0);
    expect(sim.curedKassa).toBeLessThanOrEqual(sim.cured);
    const copy = deserialize(serialize(sim));
    expect(copy.clinic).toBe('bezirk');
    expect(copy.goals()).toEqual(sim.goals());
    const d = JSON.parse(serialize(sim));
    d.sim.clinic = 'constructor';
    expect(() => deserialize(JSON.stringify(d))).toThrow();
  });

  it('macht aus alten Spielständen ein freies Spiel', () => {
    const d = JSON.parse(serialize(new Simulation(1)));
    d.sim.version = 4;
    for (const k of ['clinic', 'curedKassa', 'cleanVisits']) delete d.sim[k];
    const sim = deserialize(JSON.stringify(d));
    expect(sim.clinic).toBe('free');
    expect(sim.goals().map(g => g.kind)).toEqual(['cured', 'money']);
  });

  it('schaltet der Reihe nach frei und behält das bessere Ergebnis', () => {
    expect(CAMPAIGN.filter(id => isUnlocked(id, {}))).toEqual(['kurpark']);
    expect(CAMPAIGN.filter(id => isUnlocked(id, { kurpark: 12 }))).toEqual(['kurpark', 'land']);
    expect(mergeProgress({ kurpark: 12 }, { kurpark: 9, land: 20 })).toEqual({ kurpark: 9, land: 20 });
    expect(mergeProgress({ kurpark: 9 }, { kurpark: 12, land: 'x', casino: 1, bezirk: -3 })).toEqual({ kurpark: 9 });
    expect(mergeProgress({}, null)).toEqual({});
    expect([9, 14, 15].map(d => gradeFor('kurpark', d))).toEqual([3, 2, 1]);
  });
});
