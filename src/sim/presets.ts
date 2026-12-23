import { CLINICS, type CampaignId } from './campaign';
import type { Role } from './content';
import { SPAWN, W } from './grid';
import { Simulation } from './simulation';

function furnish(sim: Simulation, roles: Role[]) {
  const results = [
    sim.build('reception', { x: 9, y: 11, w: 2, h: 3 }),
    sim.build('waiting', { x: 15, y: 9, w: 6, h: 4 }),
    sim.build('gp', { x: 5, y: 2, w: 3, h: 3 }, { x: 6, y: 4, dir: 2 }),
    sim.build('caffeine', { x: 9, y: 2, w: 3, h: 3 }, { x: 10, y: 4, dir: 2 }),
    sim.build('unformat', { x: 13, y: 2, w: 4, h: 3 }, { x: 14, y: 4, dir: 2 }),
    sim.build('antenna', { x: 18, y: 2, w: 3, h: 4 }, { x: 19, y: 5, dir: 2 }),
    sim.build('lounge', { x: 22, y: 2, w: 3, h: 3 }, { x: 23, y: 4, dir: 2 }),
  ];
  for (const [x, y] of [[14, 11], [21, 12]]) results.push(sim.placeBin(x, y));
  const failed = results.find(r => !r.ok);
  if (failed && !failed.ok) throw new Error(failed.reason);
  for (const role of roles) sim.hire(sim.candidates.find(c => c.role === role)!.id);
}

/** Fertig eingerichtete Klinik zum sofortigen Losspielen */
export function furnishedClinic(seed: number): Simulation {
  const sim = new Simulation(seed);
  furnish(sim, ['receptionist', 'doctor', 'doctor', 'nurse', 'nurse', 'janitor']);
  return sim;
}

/** Klinik der Kampagne, mit allem, was die Vorgänger stehen ließen */
export function campaignClinic(seed: number, id: CampaignId): Simulation {
  const sim = new Simulation(seed, id);
  const { takeover } = CLINICS[id];
  if (takeover === 'nothing') return sim;
  const budget = sim.money;
  sim.money = 1_000_000;
  if (takeover === 'hospital') furnish(sim, ['receptionist', 'doctor', 'doctor', 'nurse', 'nurse', 'janitor']);
  else {
    sim.build('reception', { x: 9, y: 11, w: 2, h: 3 });
    sim.build('waiting', { x: 15, y: 9, w: 4, h: 4 });
    sim.build('gp', { x: 5, y: 2, w: 3, h: 3 }, { x: 6, y: 4, dir: 2 });
  }
  sim.money = budget;
  return sim;
}

/** Volle Klinik mit konstant vielen Patienten, um die Leistung zu messen */
export function stressClinic(seed: number, patients: number): Simulation {
  const sim = new Simulation(seed);
  sim.money = 1_000_000;
  sim.stressTarget = patients;
  furnish(sim, ['receptionist', 'receptionist', 'doctor', 'doctor', 'doctor', 'nurse', 'nurse']);
  sim.build('reception', { x: 5, y: 11, w: 2, h: 3 });
  sim.build('gp', { x: 1, y: 2, w: 3, h: 3 }, { x: 2, y: 4, dir: 2 });
  const spots = sim.grid.corridorBy(SPAWN);
  for (let i = 0; i < patients; i++) sim.spawnPatient(spots[(i * 7) % spots.length] ?? W);
  sim.openClinic();
  return sim;
}
