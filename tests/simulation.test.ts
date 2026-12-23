import { describe, expect, it } from 'vitest';
import { BALANCE, DENTURE_QUIPS, DISEASES, lisp, PHOTOS, ROOMS, type MinisterPlan } from '../src/sim/content';
import { allReachable, EXIT, Grid, idx, SPAWN } from '../src/sim/grid';
import { furnishedClinic, stressClinic } from '../src/sim/presets';
import { REFORM_IDS, REFORMS, type ReformId } from '../src/sim/reforms';
import { Simulation, type QuarterReport } from '../src/sim/simulation';

const run = (sim: Simulation, seconds: number) => {
  for (let i = 0; i < seconds * 10; i++) sim.tick();
};

describe('Raster und Wegfindung', () => {
  it('führt nur durch die Tür in einen Raum', () => {
    const grid = new Grid([{ type: 'gp', rect: { x: 5, y: 5, w: 3, h: 3 }, door: { x: 6, y: 7, dir: 2 } }]);
    expect(grid.neighbour(idx(6, 8), 0)).toBe(idx(6, 7));
    expect(grid.neighbour(idx(5, 8), 0)).toBe(-1);
    expect(grid.field(SPAWN)[EXIT]).toBeGreaterThan(0);
  });

  it('erkennt eingemauerte Räume', () => {
    const inner = { type: 'gp' as const, rect: { x: 0, y: 0, w: 3, h: 3 }, door: { x: 1, y: 2, dir: 2 } };
    const blocker = { type: 'gp' as const, rect: { x: 0, y: 3, w: 3, h: 3 }, door: { x: 1, y: 5, dir: 2 } };
    expect(allReachable([inner])).toBe(true);
    expect(allReachable([inner, blocker])).toBe(false);
  });
});

describe('Bauen', () => {
  it('lehnt Überlappung, falsche Größe, fehlende Tür und Geldmangel ab', () => {
    const sim = new Simulation(1);
    expect(sim.build('gp', { x: 2, y: 2, w: 3, h: 3 }, { x: 3, y: 4, dir: 2 }).ok).toBe(true);
    expect(sim.money).toBe(BALANCE.startMoney - 5000);
    expect(sim.build('gp', { x: 3, y: 3, w: 3, h: 3 }, { x: 4, y: 5, dir: 2 }).ok).toBe(false);
    expect(sim.build('gp', { x: 8, y: 2, w: 2, h: 3 }).ok).toBe(false);
    expect(sim.build('gp', { x: 8, y: 2, w: 3, h: 3 }).ok).toBe(false);
    sim.money = 100;
    expect(sim.build('waiting', { x: 8, y: 8, w: 2, h: 2 }).ok).toBe(false);
  });

  it('lässt beim Bauen und Abreißen im Betrieb niemanden stecken', () => {
    const sim = furnishedClinic(3);
    sim.money = 500_000;
    sim.openClinic();
    for (let round = 0; round < 12; round++) {
      run(sim, 15);
      const type = (['gp', 'waiting', 'caffeine', 'reception'] as const)[round % 4];
      const old = sim.rooms.find(r => r.type === type)!;
      sim.sell(old.id);
      run(sim, 5);
      expect(sim.build(type, old.rect, old.door).ok).toBe(true);
      const reach = sim.grid.field(SPAWN);
      for (const p of sim.patients.values()) expect(reach[p.tile]).toBeGreaterThanOrEqual(0);
    }
    run(sim, 60);
    const seats = [...sim.patients.values()].filter(p => p.seat >= 0).map(p => p.seat);
    expect(new Set(seats).size).toBe(seats.length);
    expect(sim.cured).toBeGreaterThan(5);
  });
});

/** Behandlungsräume für später auftretende Krankheiten */
const EXTRA = [
  ['ego', { x: 9, y: 7, w: 3, h: 3 }, { x: 10, y: 9, dir: 2 }],
  ['studio', { x: 1, y: 7, w: 3, h: 3 }, { x: 2, y: 9, dir: 2 }],
  ['deadline', { x: 5, y: 7, w: 3, h: 3 }, { x: 6, y: 9, dir: 2 }],
  ['lostfound', { x: 22, y: 8, w: 4, h: 3 }, { x: 23, y: 10, dir: 2 }],
  ['teeth', { x: 1, y: 13, w: 4, h: 3 }, { x: 4, y: 14, dir: 1 }],
] as const;

describe('Betrieb', () => {
  it('heilt Patienten und verdient Geld', () => {
    let cured = 0;
    let earned = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const sim = furnishedClinic(seed);
      expect(sim.missingToOpen()).toEqual([]);
      const before = sim.money;
      sim.openClinic();
      run(sim, 240);
      cured += sim.cured;
      earned += sim.money - before;
    }
    expect(cured / 6).toBeGreaterThan(8);
    expect(earned).toBeGreaterThan(0);
  });

  it('belohnt Ausbau: aktive Klinik gewinnt, und zwar schneller als die passive', () => {
    const play = (seed: number, active: boolean) => {
      const sim = furnishedClinic(seed);
      if (active) sim.order = 'urgency';
      sim.openClinic();
      let expanded = false;
      while (!sim.won && !sim.over && sim.day < 60) {
        sim.tick();
        if (active && !expanded && sim.money > 14_000) {
          expanded = true;
          expect(sim.build('gp', { x: 1, y: 2, w: 3, h: 3 }, { x: 2, y: 4, dir: 2 }).ok).toBe(true);
          sim.hire(sim.candidates.find(c => c.role === 'doctor')!.id);
        }
        if (active && expanded) {
          for (const [type, rect, door] of EXTRA) {
            if (sim.rooms.some(r => r.type === type) || !sim.knownDiseases().some(d => DISEASES[d].room === type)) continue;
            if (sim.money < sim.roomCost(type, rect) + 5000) break;
            expect(sim.build(type, rect, door).ok).toBe(true);
            sim.hire(sim.candidates.find(c => c.role === ROOMS[type].role)!.id);
          }
        }
      }
      const visits = sim.events.filter(e => e.type === 'inspection').length;
      console.log(`Seed ${seed} (${visits} Prüfungen) ${active ? 'aktiv ' : 'passiv'}: Tag ${sim.day}, geheilt ${sim.cured}, verloren ${sim.lost}, Ruf ${sim.reputation.toFixed(0)}, ${sim.money} €`);
      return sim;
    };
    let activeDays = 0;
    let passiveDays = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const a = play(seed, true);
      expect(a.won).toBe(true);
      expect(a.day).toBeGreaterThan(5);
      activeDays += a.day;
      const p = play(seed, false);
      passiveDays += p.won ? p.day : 60;
    }
    expect(activeDays).toBeLessThan(passiveDays);
  });

  it('geht ohne Behandlungsräume pleite', () => {
    const sim = new Simulation(2);
    sim.build('reception', { x: 9, y: 11, w: 2, h: 3 });
    sim.build('gp', { x: 5, y: 2, w: 3, h: 3 }, { x: 6, y: 4, dir: 2 });
    for (const role of ['receptionist', 'doctor', 'doctor', 'doctor', 'nurse', 'nurse']) sim.hire(sim.candidates.find(c => c.role === role)!.id);
    sim.openClinic();
    while (!sim.over && sim.day < 80) sim.tick();
    expect(sim.over).toBe(true);
    expect(sim.cured).toBe(0);
  });

  /** Schickt vorbereitete Patienten direkt in die Schlange vor dem Sprechzimmer */
  const waiting = (sim: Simulation, ...list: { isPrivate: boolean; urgency: 1 | 2 | 3; willPay?: boolean }[]) => list.map(props => {
    const p = sim.spawnPatient();
    sim.queues.reception = [];
    Object.assign(p, { willPay: false, ...props, need: 'gp', triaged: true });
    sim.queues.gp.push(p.id);
    return p;
  });

  it('reiht nach Ankunft, Dringlichkeit oder Geldbörsel', () => {
    for (const [order, expected] of [['arrival', 0], ['urgency', 1], ['wallet', 2]] as const) {
      const sim = furnishedClinic(1);
      sim.order = order;
      const list = waiting(sim, { isPrivate: false, urgency: 1 }, { isPrivate: false, urgency: 3 }, { isPrivate: true, urgency: 1 });
      const reputation = sim.reputation;
      sim.tick();
      expect(list.findIndex(p => p.state === 'called')).toBe(expected);
      expect(sim.reputation < reputation).toBe(order === 'wallet');
    }
  });

  it('schreckt beim Wahlarzt ab, wer nicht zahlen will, außer es gibt auch Kassa', () => {
    const sim = furnishedClinic(1);
    sim.setMode(sim.rooms.find(r => r.type === 'gp')!.id, 'wahl');
    const [poor, rich] = waiting(sim, { isPrivate: false, urgency: 1 }, { isPrivate: false, urgency: 1, willPay: true });
    sim.tick();
    expect(poor.outcome).toBe('priced');
    expect(rich.state).toBe('called');
    expect(sim.build('gp', { x: 1, y: 2, w: 3, h: 3 }, { x: 2, y: 4, dir: 2 }).ok).toBe(true);
    const [patient] = waiting(sim, { isPrivate: false, urgency: 1 });
    sim.tick();
    expect(patient.outcome).toBe(null);
  });

  it('behandelt Kassenfälle erst mit Bewilligung, auf Risiko oder als Wahlarzt', () => {
    const setup = () => {
      const sim = furnishedClinic(1);
      const [p] = waiting(sim, { isPrivate: false, urgency: 1, willPay: true });
      sim.queues.gp = [];
      sim.queues.unformat.push(p.id);
      Object.assign(p, { need: 'unformat', disease: 'tabellenblick', diagnosed: true, approval: 'pending', approvalIn: 20 });
      return { sim, p };
    };
    const a = setup();
    run(a.sim, 10);
    expect(a.p.state).toBe('queue');
    expect(a.sim.pendingApprovals()).toEqual([a.p]);
    a.p.approval = 'granted';
    run(a.sim, 1);
    expect(a.p.state).toBe('called');

    const b = setup();
    b.sim.allowRisk(b.p.id);
    b.sim.tick();
    expect(b.p.state).toBe('called');

    const c = setup();
    c.sim.setMode(c.sim.rooms.find(r => r.type === 'unformat')!.id, 'wahl');
    c.sim.tick();
    expect(c.p.state).toBe('called');

    const d = setup();
    d.sim.approvalRule = 'urgent';
    d.sim.tick();
    expect(d.p.state).toBe('queue');
    d.p.urgency = 3;
    d.sim.tick();
    expect(d.p.state).toBe('called');
  });

  it('lässt Faxen den Antrag beschleunigen oder zurückwerfen, aber nicht im Dauerfeuer', () => {
    const results = new Set<boolean>();
    for (let seed = 1; seed < 20; seed++) {
      const sim = furnishedClinic(seed);
      const [p] = waiting(sim, { isPrivate: false, urgency: 1 });
      Object.assign(p, { approval: 'pending', approvalIn: 10 });
      sim.refax(p.id);
      results.add(p.approvalIn <= 3);
      const after = p.approvalIn;
      sim.refax(p.id);
      expect(p.approvalIn).toBe(after);
    }
    expect(results.size).toBe(2);
  });

  it('prüft häufiger und strenger, wenn nach Geldbörsel gereiht wird', () => {
    const visit = (order: 'urgency' | 'wallet') => {
      let visits = 0;
      let findings = 0;
      for (const seed of [1, 2, 3, 4]) {
        const sim = furnishedClinic(seed);
        sim.order = order;
        sim.openClinic();
        while (sim.day < 16 && !sim.over) sim.tick();
        for (const e of sim.events) if (e.type === 'inspection') { visits++; findings += e.result.findings.length; }
        expect(sim.over).toBe(false);
      }
      console.log(`Prüfbesuche ${order}: ${visits}, Beanstandungen ${findings}`);
      return { visits, findings };
    };
    const fair = visit('urgency');
    const greedy = visit('wallet');
    expect(fair.visits).toBeGreaterThan(0);
    expect(greedy.visits).toBeGreaterThan(fair.visits);
    expect(greedy.findings).toBeGreaterThan(fair.findings);
  });

  it('beendet Prüfbesuche auch, wenn währenddessen Räume verschwinden', () => {
    const sim = furnishedClinic(2);
    sim.openClinic();
    sim.attention = 100;
    while (!sim.inspector) sim.tick();
    for (const r of [...sim.rooms]) {
      run(sim, 3);
      sim.sell(r.id);
    }
    run(sim, 60);
    expect(sim.inspector).toBe(null);
    expect(sim.events.filter(e => e.type === 'inspection').length).toBe(1);
  });

  it('verschlechtert den Zustand Wartender und verlegt dringende Fälle', () => {
    const sim = furnishedClinic(1);
    for (const s of [...sim.staff.values()]) sim.fire(s.id);
    const [p] = waiting(sim, { isPrivate: false, urgency: 2 });
    run(sim, 76);
    expect(p.urgency).toBe(3);
    p.patience = 100;
    run(sim, 66);
    expect(p.outcome).toBe('transferred');
  });

  describe('wenn das Nachbarspital voll ist', () => {
    const overdue = (mortal = true) => {
      const sim = furnishedClinic(1);
      sim.mortal = mortal;
      for (const s of [...sim.staff.values()]) sim.fire(s.id);
      const list = waiting(sim, ...Array.from({ length: 3 }, () => ({ isPrivate: false, urgency: 3 as const })));
      return { sim, list };
    };

    it('sterben dringende Fälle, geben ihren Platz frei und verschwinden', () => {
      const { sim, list } = overdue();
      const seats = sim['freeSeats'].length;
      const attention = sim.attention;
      run(sim, 66);
      expect(list.map(p => p.outcome)).toEqual(['transferred', 'transferred', 'died']);
      expect(sim.quarter).toMatchObject({ transferred: 2, died: 1 });
      expect(sim.reputation).toBe(BALANCE.startReputation - 2 * 3 - BALANCE.deathReputation);
      expect(sim.attention).toBe(attention + BALANCE.attentionPerDeath);
      expect(sim.queues.gp).toEqual([]);
      // mitten im Sterben umgebaut und gespeichert
      sim.sell(sim.rooms.find(r => r.type === 'gp')!.id);
      const copy = Simulation.load(structuredClone(sim.save()));
      for (const s of [sim, copy]) {
        run(s, BALANCE.dyingTime);
        expect(s.patients.has(list[2].id)).toBe(false);
        expect(s['freeSeats'].length).toBe(seats);
      }
    });

    it('wird mit der Einstellung „Ohne Todesfälle“ trotzdem verlegt', () => {
      const { sim, list } = overdue(false);
      run(sim, 66);
      expect(list.map(p => p.outcome)).toEqual(['transferred', 'transferred', 'transferred']);
    });

    it('beanstandet das der nächste Prüfbesuch genau einmal', () => {
      const { sim } = overdue();
      run(sim, 66);
      sim.open = true;
      sim['startInspection']();
      for (let i = 0; i < 3000 && !sim.events.some(e => e.type === 'inspection'); i++) sim.tick();
      expect(sim.events.flatMap(e => (e.type === 'inspection' ? e.result.findings : []))).toContain('death');
      expect(sim['deathCases']).toBe(0);
    });
  });

  it('deckelt Kassenleistungen pro Quartal und liefert stimmige Berichte', () => {
    const sim = furnishedClinic(4);
    sim.money = 500_000;
    sim.build('gp', { x: 1, y: 2, w: 3, h: 3 }, { x: 2, y: 4, dir: 2 });
    for (let i = 0; i < 2; i++) sim.hire(sim.candidates.find(c => c.role === 'doctor')!.id);
    sim.order = 'urgency';
    sim.reputation = 100;
    const before = sim.money;
    sim.openClinic();
    const reports: QuarterReport[] = [];
    while (reports.length < 4) {
      sim.tick();
      for (const e of sim.events) if (e.type === 'quarter') reports.push(e.report);
      sim.events = [];
    }
    expect(sim.day).toBe(4 * BALANCE.quarterDays + 1);
    expect(reports.some(r => r.kassaCases > BALANCE.kassaFull && r.unpaid > 0)).toBe(true);
    const profit = reports.reduce((sum, r) => sum + r.fromKassa + r.fromWahl + r.fromInsurance - r.costs - r.fines, 0);
    // im letzten Schritt kann schon Geld fürs neue Quartal eingegangen sein
    const q = sim.quarter;
    expect(sim.money - before).toBe(profit + q.fromKassa + q.fromWahl + q.fromInsurance - q.fines);
  });

  it('lässt Zusatzversicherte bei Reihung nach Geldbörsel kürzer warten', () => {
    const wait = { kassa: 0, private: 0, nKassa: 0, nPrivate: 0 };
    for (const seed of [1, 2, 3, 4]) {
      const sim = furnishedClinic(seed);
      sim.order = 'wallet';
      sim.openClinic();
      while (sim.day < 11) sim.tick();
      for (const e of sim.events) {
        if (e.type !== 'quarter') continue;
        wait.kassa += e.report.waitKassa;
        wait.nKassa += e.report.countKassa;
        wait.private += e.report.waitPrivate;
        wait.nPrivate += e.report.countPrivate;
      }
    }
    console.log(`Wartezeit: Kassa ${(wait.kassa / wait.nKassa).toFixed(0)}, Privat ${(wait.private / wait.nPrivate).toFixed(0)}`);
    expect(wait.private / wait.nPrivate).toBeLessThan(wait.kassa / wait.nKassa);
  });

  it('schickt müdes Personal in den Pausenraum und wieder zurück', () => {
    const sim = furnishedClinic(1);
    run(sim, 20);
    const nurse = [...sim.staff.values()].find(s => s.role === 'nurse')!;
    const post = sim.rooms.find(r => r.id === nurse.room)!;
    nurse.energy = 10;
    run(sim, 1);
    expect(nurse.breakSeat).toBeGreaterThanOrEqual(0);
    expect(post.staff).toBe(0);
    run(sim, 45);
    expect(nurse.energy).toBeGreaterThan(90);
    expect(post.staff).toBe(nurse.id);
  });

  it('belegt Pausenplätze nur einmal und verkraftet den Abriss des Pausenraums', () => {
    const sim = furnishedClinic(1);
    run(sim, 20);
    for (const s of sim.staff.values()) s.energy = 5;
    run(sim, 2);
    const seats = [...sim.staff.values()].map(s => s.breakSeat).filter(t => t >= 0);
    expect(seats.length).toBe(3);
    expect(new Set(seats).size).toBe(3);
    sim.sell(sim.rooms.find(r => r.type === 'lounge')!.id);
    run(sim, 20);
    for (const s of sim.staff.values()) {
      expect(s.breakSeat).toBe(-1);
      if (s.role === 'janitor') continue;
      expect(s.room).toBeGreaterThan(0);
    }
  });

  it('lässt Personal ohne Pausen kündigen, mit Pausen nicht', () => {
    const quits = { early: 0, late: 0, never: 0 };
    for (const rule of ['early', 'late', 'never'] as const) {
      let cured = 0;
      let lost = 0;
      for (const seed of [1, 2, 3, 4]) {
        const sim = furnishedClinic(seed);
        sim.breakRule = rule;
        sim.order = 'urgency';
        sim.openClinic();
        while (sim.day < 16) sim.tick();
        for (const e of sim.events) if (e.type === 'quarter') quits[rule] += e.report.quit;
        cured += sim.cured;
        lost += sim.lost;
      }
      console.log(`Pausen ${rule}: ${quits[rule]} Kündigungen, ${cured} geheilt, ${lost} verloren`);
    }
    expect(quits.early).toBe(0);
    expect(quits.late).toBe(0);
    expect(quits.never).toBeGreaterThan(2);
  });

  it('bringt neue Krankheiten erst nach und nach und kündigt sie an', () => {
    const sim = furnishedClinic(1);
    sim.money = 500_000;
    sim.openClinic();
    const first: Record<string, number> = {};
    while (sim.day < 20) {
      sim.tick();
      for (const p of sim.patients.values()) first[p.disease] ??= sim.day;
    }
    for (const [id, d] of Object.entries(DISEASES)) {
      expect(first[id]).toBeGreaterThanOrEqual(d.fromDay);
      if (d.news) expect(sim.events.filter(e => e.type === 'announce' && e.text === d.news).length).toBe(1);
    }
  });

  it('heilt jede Krankheit im passenden Raum', () => {
    const treated: Record<string, number> = {};
    for (const seed of [1, 2, 3, 4]) {
      const sim = furnishedClinic(seed);
      sim.money = 500_000;
      for (const [type, rect, door] of EXTRA) expect(sim.build(type, rect, door).ok).toBe(true);
      for (let i = 0; i < 6; i++) sim.hire(sim.candidates.find(c => c.role === (i % 2 ? 'doctor' : 'nurse'))!.id);
      sim.openClinic();
      sim.day = 14;
      while (sim.day < 36) { sim.tick(); sim.money = 500_000; }
      for (const r of sim.rooms) treated[r.type] = (treated[r.type] ?? 0) + r.treated;
    }
    for (const d of Object.values(DISEASES)) expect(treated[d.room], d.name).toBeGreaterThan(8);
  });

  it('gibt jeder neuen Krankheit ihre Eigenheit', () => {
    // Ohrwurm: Sitznachbarn verlieren schneller die Geduld
    const loss = (disease: 'ohrwurm' | 'montagitis') => {
      const sim = furnishedClinic(1);
      for (const s of [...sim.staff.values()]) sim.fire(s.id);
      const [a, b] = waiting(sim, { isPrivate: false, urgency: 1 }, { isPrivate: false, urgency: 1 });
      a.disease = 'montagitis';
      b.disease = disease;
      const spot = sim.rooms.find(r => r.type === 'waiting')!.layout.seats;
      [a, b].forEach((p, i) => Object.assign(p, { seat: spot[i], target: spot[i], tile: spot[i], x: spot[i] % 26, y: Math.floor(spot[i] / 26) }));
      run(sim, 20);
      return 100 - a.patience;
    };
    expect(loss('ohrwurm')).toBeGreaterThan(loss('montagitis') * 1.4);

    // Aufschieberitis: vertagt höchstens zweimal, kommt aber dran
    let postponed = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const sim = furnishedClinic(seed);
      const [p] = waiting(sim, { isPrivate: false, urgency: 1 });
      p.disease = 'aufschieberitis';
      run(sim, 45);
      postponed += p.postponed;
      expect(p.postponed).toBeLessThanOrEqual(BALANCE.postponeMax);
      expect(sim.rooms.find(r => r.type === 'gp')!.treated).toBeGreaterThan(0);
    }
    expect(postponed).toBeGreaterThan(3);

    // Egoblähung: drängt sich vor, aber nicht vor ein anderes großes Ego
    const vip = furnishedClinic(1);
    const people = (['montagitis', 'egoblaehung', 'egoblaehung', 'funkloch'] as const).map(disease => {
      const q = vip.spawnPatient();
      q.disease = disease;
      vip.queues.reception = [];
      vip['enqueue'](q, 'gp');
      return q.id;
    });
    expect(vip.queues.gp).toEqual([people[1], people[2], people[0], people[3]]);
    expect(vip.patients.get(people[0])!.patience).toBe(100 - 2 * BALANCE.pushPatience);

    // Passwortschwund: Anmeldung dauert doppelt so lang
    const sim = furnishedClinic(1);
    const desk = sim.rooms.find(r => r.type === 'reception')!;
    const p = sim.spawnPatient();
    desk.patient = p.id;
    p.disease = 'montagitis';
    const normal = sim.durationOf(desk);
    p.disease = 'passwortschwund';
    expect(sim.durationOf(desk)).toBe(normal * BALANCE.forgetfulFactor);
  });

  it('lässt den Ballonkopf erst platzen und pumpt ihn dann auf', () => {
    const sim = furnishedClinic(1);
    const [type, rect, door] = EXTRA[0];
    expect(sim.build(type, rect, door).ok).toBe(true);
    sim.hire(sim.candidates.find(c => c.role === 'doctor')!.id);
    const p = sim.spawnPatient();
    sim.queues.reception = [];
    p.disease = 'egoblaehung';
    p.need = 'ego';
    sim.queues.ego.push(p.id);
    run(sim, 60);
    const cues = sim.events.flatMap(e => (e.type === 'cue' ? [e.cue] : []));
    expect(cues).toEqual(['pop', 'pump', 'pump', 'pump', 'pump', 'plop']);
    expect(sim.patients.has(p.id)).toBe(false);
  });

  describe('Beißerei', () => {
    /** frisch behandelt und auf dem Heimweg */
    const treated = (props: { isPrivate?: boolean; mode?: 'kassa' | 'wahl' }, seed = 1) => {
      const sim = furnishedClinic(seed);
      const [type, rect, door] = EXTRA[4];
      expect(sim.build(type, rect, door).ok).toBe(true);
      const room = sim.rooms.find(r => r.type === 'teeth')!;
      sim.setMode(room.id, props.mode ?? 'kassa');
      const [p] = waiting(sim, { isPrivate: !!props.isPrivate, urgency: 1, willPay: true });
      sim.queues.gp = [];
      Object.assign(p, { disease: 'bissverlust', x: 2, y: 14, px: 2, py: 14, tile: idx(2, 14) });
      sim['leave'](p, 'cured', '');
      sim['fitTeeth'](p, room);
      return { sim, p };
    };

    it('gibt auf Kassa Herausnehmbares und sonst Festsitzendes', () => {
      expect(treated({}).p.teeth).toBe('loose');
      for (const props of [{ mode: 'wahl' }, { isPrivate: true }] as const) {
        const { p } = treated(props);
        expect(p.teeth).toBe('fixed');
        expect(p.sneezeIn).toBe(0);
      }
    });

    it('verlangt eine Bewilligung und listet sie bei den offenen Anträgen', () => {
      const { sim } = treated({});
      const [p] = waiting(sim, { isPrivate: false, urgency: 1 });
      sim.queues.gp = [];
      Object.assign(p, { disease: 'bissverlust', need: 'teeth', diagnosed: true, approval: 'pending', approvalIn: 20 });
      sim.queues.teeth.push(p.id);
      run(sim, 5);
      expect(p.state).toBe('queue');
      expect(sim.pendingApprovals()).toEqual([p]);
    });

    it('lässt ausgenieste Zähne suchen und wiederfinden, auch nach dem Laden', () => {
      for (let seed = 1; seed <= 8; seed++) {
        const { sim, p } = treated({}, seed);
        for (const s of [...sim.staff.values()]) sim.fire(s.id);
        p.sneezeIn = 1;
        run(sim, 4);
        expect(p.lostTeeth).toBeGreaterThan(0);
        expect(sim.litter.map(l => [l.id, l.kind])).toEqual([[p.lostTeeth, 'denture']]);
        const copy = Simulation.load(structuredClone(sim.save()));
        for (const s of [sim, copy]) {
          const q = s.patients.get(p.id)!;
          run(s, 8);
          expect(s.litter).toEqual([]);
          expect(q.thought).toBe(DENTURE_QUIPS.found);
          run(s, 20);
          expect(s.patients.has(p.id)).toBe(false);
        }
      }
    });

    it('schickt ohne Zähne heim, wenn sie weggekehrt oder verbaut wurden', () => {
      const { sim, p } = treated({});
      p.sneezeIn = 1;
      run(sim, 4);
      const reputation = sim.reputation;
      sim.litter = [];
      sim.tick();
      expect(p.thought).toBe(DENTURE_QUIPS.lost);
      expect(sim.reputation).toBe(reputation - BALANCE.toothReputation);
      run(sim, 20);
      expect(sim.patients.has(p.id)).toBe(false);
    });

    it('macht Sprache ohne Zähne schwer verständlich', () => {
      expect(lisp('Schöne Zähne sind Luxus.')).toBe('Föne Fähne find Luxuf.');
    });
  });

  describe('Reformen', () => {
    const elected = (id: ReformId, seed = 1) => {
      const sim = furnishedClinic(seed);
      const other = REFORM_IDS.find(r => r !== id)!;
      do sim.ballot = [id, other]; while (sim.vote(id) !== id);
      return sim;
    };

    it('lässt nach jedem Quartal wählen und vergisst das alte Versprechen', () => {
      const sim = furnishedClinic(1);
      sim.openClinic();
      const seen: string[] = [];
      while (seen.length < 6) {
        sim.tick();
        sim.money = 50_000;
        if (!sim.ballot.length) continue;
        expect((sim.day - 1) % BALANCE.quarterDays).toBe(0);
        expect(sim.reform).toBe('none');
        expect(sim.pastReform).toBe(seen.at(-1) ?? 'none');
        expect(new Set(sim.ballot).size).toBe(2);
        expect(sim.ballot).not.toContain(sim.pastReform);
        seen.push(sim.vote(sim.ballot[0])!);
        expect(sim.vote(sim.ballot[0])).toBe(null);
      }
      expect(sim.events.filter(e => e.type === 'ballot').length).toBe(6);
    });

    it('gewinnt meistens die eigene Liste, aber nicht immer', () => {
      let mine = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const sim = furnishedClinic(seed);
        sim.ballot = ['fusion', 'digital'];
        mine += Number(sim.vote('digital') === 'digital');
      }
      expect(mine).toBeGreaterThan(120);
      expect(mine).toBeLessThan(160);
    });

    it('ändert genau das, was im Kleingedruckten steht', () => {
      for (const id of REFORM_IDS) {
        const sim = elected(id);
        const change = REFORMS[id].change(BALANCE);
        expect(sim.balance).toEqual({ ...BALANCE, ...change });
        for (const k of Object.keys(change) as (keyof typeof BALANCE)[]) expect(change[k], `${id}: ${k}`).not.toBe(BALANCE[k]);
      }
      const plain = furnishedClinic(1);
      expect(elected('bonus').dailyCosts()).toBeGreaterThan(plain.dailyCosts());
      const desk = (s: Simulation) => s.durationOf(s.rooms.find(r => r.type === 'reception')!);
      expect(desk(elected('digital'))).toBe(desk(plain) * 1.5);
      expect(elected('gebuehr').spawnPatient().patience).toBe(88);
    });

    it('verbucht die Einsparung der Kassenfusion und die Ambulanzgebühr', () => {
      const before = furnishedClinic(1);
      before.ballot = ['fusion', 'digital'];
      const { money } = before;
      while (before.vote('fusion') !== 'fusion') before.ballot = ['fusion', 'digital'];
      expect(before.money).toBe(money - 215);
      expect(before.quarter.reformMoney).toBe(-215);

      const sim = elected('gebuehr');
      const start = sim.money - sim.quarter.reformMoney;
      sim.openClinic();
      run(sim, 55);
      const q = sim.quarter;
      expect(q.reformMoney).toBeGreaterThan(0);
      expect(q.reformMoney % 35).toBe(0);
      expect(sim.money - start).toBe(q.fromKassa + q.fromWahl + q.fromInsurance - q.costs - q.fines + q.reformMoney);
    });
  });

  describe('Ministerbesuch', () => {
    const announced = (plan: MinisterPlan, seed = 1) => {
      const sim = furnishedClinic(seed);
      run(sim, 20);
      sim.ministerIn = 1;
      sim.planMinister(plan);
      return sim;
    };
    const until = (sim: Simulation, done: () => unknown) => {
      for (let i = 0; i < 1500 && !done(); i++) sim.tick();
      expect(done()).toBeTruthy();
    };
    const photo = (sim: Simulation) => sim.events.flatMap(e => (e.type === 'photo' ? [e.result] : []))[0];

    it('meldet sich jedes zweite Quartal an und geht auch wieder', () => {
      const sim = furnishedClinic(1);
      sim.openClinic();
      while (sim.day < 21) { sim.tick(); sim.money = 50_000; }
      expect(sim.events.filter(e => e.type === 'minister').length).toBe(2);
      expect(sim.events.filter(e => e.type === 'photo').length).toBe(2);
      expect(sim.minister).toBe(null);
    });

    it('hält während der Rede den Betrieb auf, danach geht es weiter', () => {
      const sim = announced('real');
      until(sim, () => sim.speeching);
      const [p] = waiting(sim, { isPrivate: false, urgency: 1 });
      run(sim, BALANCE.speechTime - 2);
      expect(p.state).toBe('queue');
      expect(sim.speechLine()).toBeTruthy();
      run(sim, 3);
      expect(p.state).not.toBe('queue');
    });

    it('zeigt ohne Plan die Wahrheit', () => {
      const clean = announced('real');
      const before = clean.reputation;
      until(clean, () => photo(clean));
      expect(photo(clean)).toEqual({ outcome: 'shiny', room: ROOMS.antenna.name });
      expect(clean.reputation).toBe(before + PHOTOS.shiny.reputation);

      const bad = announced('real');
      for (const s of [...bad.staff.values()]) bad.fire(s.id);
      bad.litter = [];
      until(bad, () => bad.speeching);
      for (let i = 0; i < 20; i++) bad['dropLitter'](idx(3, 15), 'cup');
      const [p] = waiting(bad, { isPrivate: false, urgency: 3 });
      p.waited = 61;
      until(bad, () => photo(bad));
      expect(photo(bad).outcome).toBe('disaster');
    });

    it('verrechnet geborgte Betten einmal und macht die Kassa neugierig', () => {
      const sim = furnishedClinic(1);
      sim.ministerIn = 1;
      const { money, attention } = sim;
      sim.planMinister('borrow');
      sim.planMinister('borrow');
      expect(sim.money).toBe(money - BALANCE.bedRental);
      until(sim, () => sim.minister);
      expect(sim.minister!.beds.length).toBe(2);
      until(sim, () => photo(sim));
      expect(photo(sim).outcome).toBe('staged');
      expect(sim.attention).toBe(attention + BALANCE.attentionPerBeds);
      expect(sim.ministerPlan).toBe('real');

      const poor = furnishedClinic(1);
      poor.ministerIn = 1;
      poor.money = 100;
      poor.planMinister('borrow');
      expect(poor.ministerPlan).toBe('real');
    });

    it('versteckt Wartende im Eck und setzt sie danach wieder hin', () => {
      const outcomes = new Set<string>();
      for (let seed = 1; seed <= 12; seed++) {
        const sim = announced('hide', seed);
        const seats = sim['freeSeats'].length;
        for (const s of [...sim.staff.values()]) sim.fire(s.id);
        const [p] = waiting(sim, { isPrivate: false, urgency: 1 });
        until(sim, () => sim.speeching);
        expect(p.seat).toBe(-1);
        expect(sim['freeSeats'].length).toBe(seats);
        until(sim, () => photo(sim));
        outcomes.add(photo(sim).outcome);
        run(sim, 12);
        expect(p.seat).toBeGreaterThanOrEqual(0);
      }
      expect([...outcomes].sort()).toEqual(['empty', 'exposed']);
    });

    it('macht aus einer Bananenschale die beste Schlagzeile', () => {
      const sim = messy(1);
      sim.ministerIn = 1;
      for (let y = 14; y <= 17; y++) for (let x = 11; x <= 14; x++) for (let i = 0; i < 3; i++) sim['dropLitter'](idx(x, y), 'banana');
      until(sim, () => photo(sim));
      expect(photo(sim).outcome).toBe('slipped');
    });

    it('verträgt Umbauten mittendrin und kommt dem Prüfdienst nicht in die Quere', () => {
      const sim = announced('borrow');
      sim.openClinic();
      sim.attention = 100;
      let both = false;
      let round = 0;
      for (let i = 0; i < 2500; i++) {
        sim.tick();
        both ||= !!sim.minister && !!sim.inspector;
        if (sim.minister && i % 30 === 0 && round < 4) sim.sell(sim.rooms[sim.rooms.length - 1 - (round++ % 2)].id);
      }
      expect(round).toBe(4);
      expect(both).toBe(false);
      expect(photo(sim)).toBeTruthy();
      expect(sim.events.some(e => e.type === 'inspection')).toBe(true);
      expect(sim.minister).toBe(null);
    });
  });

  /** eingerichtete Klinik ohne Hausmeister und Mülleimer */
  const messy = (seed: number) => {
    const sim = furnishedClinic(seed);
    for (const b of [...sim.bins]) sim.removeBin(b.id);
    for (const s of [...sim.staff.values()]) if (s.role === 'janitor') sim.fire(s.id);
    return sim;
  };
  const janitorOf = (sim: Simulation) => [...sim.staff.values()].find(s => s.role === 'janitor')!;

  it('vermüllt ohne Mülleimer und Hausmeister, und zwar mit Folgen', () => {
    for (const seed of [1, 2, 3]) {
      const dirty = messy(seed);
      const tidy = furnishedClinic(seed);
      for (const sim of [dirty, tidy]) {
        sim.openClinic();
        while (sim.day < 7) sim.tick();
      }
      expect(dirty.litter.length).toBeGreaterThan(20);
      expect(tidy.litter.length).toBeLessThan(dirty.litter.length / 2);
      expect(dirty.litter.every(l => !dirty.grid.wall[l.tile] && !dirty.grid.blocked[l.tile])).toBe(true);
      expect(dirty.events.some(e => e.type === 'announce' && e.text.includes('Hausmeister'))).toBe(true);
    }
  });

  it('lässt den Hausmeister alles auflesen und volle Mülleimer leeren', () => {
    const sim = furnishedClinic(2);
    run(sim, 20);
    for (let i = 0; i < 8; i++) sim['dropLitter'](idx(3 + i * 2, 15), 'cup');
    sim.bins[0].fill = BALANCE.binSize;
    run(sim, 150);
    expect(sim.litter).toEqual([]);
    expect(sim.bins[0].fill).toBe(0);
    expect(sim.quarter.swept).toBe(8);
    const s = janitorOf(sim);
    s.lean = 5;
    sim.nudge(s.id);
    expect(s.lean).toBe(0);
  });

  it('wirft in Mülleimer in Reichweite, bis sie voll sind', () => {
    const sim = messy(1);
    const [p] = waiting(sim, { isPrivate: false, urgency: 1 });
    Object.assign(p, { tile: idx(12, 10), x: 12, y: 10 });
    expect(sim.placeBin(12, 9).ok).toBe(true);
    expect(sim.placeBin(12, 9).ok).toBe(false);
    for (let i = 0; i < 40; i++) sim['dispose'](p);
    expect(sim.bins[0].fill).toBe(BALANCE.binSize);
    expect(sim.litter.length).toBeGreaterThanOrEqual(30);
  });

  it('stellt Mülleimer nicht in Räume, auf Möbel oder ins Freie, und niemand baut sie zu', () => {
    const sim = furnishedClinic(1);
    const waitingRoom = sim.rooms.find(r => r.type === 'waiting')!;
    for (const [x, y] of [[6, 3], [waitingRoom.rect.x, waitingRoom.rect.y], [12, 20], [-1, 2]]) expect(sim.placeBin(x, y).ok).toBe(false);
    expect(sim.placeBin(2, 13).ok).toBe(true);
    expect(sim.build('gp', { x: 1, y: 12, w: 3, h: 3 }, { x: 2, y: 14, dir: 2 }).ok).toBe(false);
  });

  it('lässt auf Bananenschalen ausrutschen, auch den Prüfdienst', () => {
    const sim = messy(1);
    sim.openClinic();
    sim.attention = 100;
    while (!sim.inspector) sim.tick();
    for (let y = 14; y <= 17; y++) for (let x = 11; x <= 14; x++) for (let i = 0; i < 3; i++) sim['dropLitter'](idx(x, y), 'banana');
    let slipped = false;
    for (let i = 0; i < 200 && !slipped; i++) {
      sim.tick();
      slipped = (sim.inspector?.slip ?? 0) > 0;
    }
    expect(slipped).toBe(true);
    expect(sim.inspector!.findings.has('dirty')).toBe(true);
    const at = sim.inspector!.tile;
    run(sim, 6);
    expect(sim.inspector?.tile).not.toBe(at);
  });

  it('rechnet mit 1.000 Patienten schnell genug für zehn Schritte pro Sekunde', () => {
    const sim = stressClinic(1, 1000);
    run(sim, 10);
    const t = performance.now();
    run(sim, 60);
    const perTick = (performance.now() - t) / 600;
    console.log(`Stresstest: ${perTick.toFixed(3)} ms pro Schritt`);
    expect(sim.patients.size).toBeGreaterThan(990);
    expect(perTick).toBeLessThan(10);
  });
});
