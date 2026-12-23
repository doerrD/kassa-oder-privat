import {
  BALANCE, BREAK_RULES, DEATH_ANNOUNCEMENTS, DEATH_QUIPS, DEATH_QUIPS_PRIVATE, DENTURE_QUIPS, EGO_STEPS, HIDING_THOUGHT, MINISTER_PLANS, MINISTER_SPEECH, PHOTOS, REJECTIONS, RESIGNATIONS, DISEASES, DISEASE_IDS, FIRST_NAMES, IDLE_ANNOUNCEMENTS,
  JANITOR_GRUMBLES, JANITOR_RESTS, JANITOR_WET, LAST_NAMES, LITTER_KINDS, ROLES, ROOMS, TRAITS,
  type ApprovalRule, type BreakRule, type DiseaseId, type Finding, type LitterKind, type MinisterPlan, type PhotoOutcome, type QueueOrder, type Role, type RoomMode, type RoomType, type Urgency,
} from './content';
import { CLINICS, lawsOf, type ClinicDef, type ClinicId, type GoalKind } from './campaign';
import { REFORM_IDS, REFORMS, VOTE_WINS, type Law, type ReformId } from './reforms';
import {
  allReachable, BUILD_H, doorCandidates, ENTRANCE, EXIT, Grid, idx, layoutRoom, SPAWN, W,
  type Door, type Layout, type Placement, type Rect,
} from './grid';

export const TICK = 0.1;

export interface Agent {
  id: number;
  name: string;
  x: number;
  y: number;
  /** Position im vorigen Schritt, für flüssige Darstellung */
  px: number;
  py: number;
  tile: number;
  next: number;
  target: number;
  look: number;
  /** liegt noch so viele Sekunden am Boden; bei Verstorbenen die Zeit, bis der Geist oben ist */
  slip: number;
}

export type PatientState = 'queue' | 'called' | 'inRoom' | 'leaving';
export interface Patient extends Agent {
  kind: 'patient';
  disease: DiseaseId;
  /** zusatzversichert */
  isPrivate: boolean;
  /** würde als Kassenpatient den Wahlarzt selbst bezahlen */
  willPay: boolean;
  urgency: Urgency;
  /** Dringlichkeit wird erst am Empfang eingeschätzt */
  triaged: boolean;
  /** Bewilligung der Kassa; 'none' heißt, es wurde nie eine gebraucht */
  approval: 'none' | 'pending' | 'granted';
  approvalIn: number;
  faxIn: number;
  /** darf ohne Bewilligung behandelt werden */
  risk: boolean;
  /** Aufschieberitis: wie oft schon vertagt und wie lange noch */
  postponed: number;
  postponeIn: number;
  /** Wartezeit seit der letzten Verschlechterung */
  decline: number;
  /** gesamte Wartezeit */
  waited: number;
  state: PatientState;
  need: RoomType;
  diagnosed: boolean;
  patience: number;
  seat: number;
  thought: string;
  /** Sekunden, bis wieder etwas weggeworfen wird */
  trashIn: number;
  /** neuer Zahnersatz: herausnehmbar auf Kassa, sonst festsitzend */
  teeth: 'none' | 'loose' | 'fixed';
  /** Sekunden im Flur bis zum Nieser, 0 = keiner */
  sneezeIn: number;
  /** ausgenieste Zähne am Boden (ID) und wie lange noch an der falschen Stelle gesucht wird */
  lostTeeth: number;
  search: number;
  outcome: 'cured' | 'failed' | 'angry' | 'priced' | 'transferred' | 'died' | null;
}

export interface Candidate {
  id: number;
  role: Role;
  name: string;
  skill: number;
  speed: number;
  salary: number;
  trait: string;
  look: number;
}
export interface Staff extends Agent, Omit<Candidate, 'id' | 'name' | 'look'> {
  kind: 'staff';
  room: number;
  /** 0 bis 100 */
  energy: number;
  /** Arbeitssekunden in völliger Erschöpfung */
  strain: number;
  /** Platz im Pausenraum oder -1 */
  breakSeat: number;
  /** wurde von der Klinikleitung in die Pause geschickt */
  sendBreak: boolean;
  /** hat gekündigt und ist auf dem Weg hinaus */
  quitting: boolean;
  /** nur Hausmeister: Müll oder Mülleimer in Arbeit (ID), Fortschritt und Restzeit am Besenstiel */
  chore: number;
  work: number;
  lean: number;
  thought: string;
}

/** ox, oy: Lage auf dem Feld */
export interface Litter { id: number; tile: number; kind: LitterKind; ox: number; oy: number }
/** Steht am Rand eines Felds und versperrt niemandem den Weg */
export interface Bin { id: number; tile: number; fill: number }

export interface Room extends Placement {
  id: number;
  layout: Layout;
  mode: RoomMode;
  staff: number;
  patient: number;
  timer: number;
  /** 0 bis 1: wie großzügig der Raum über der Mindestgröße liegt */
  comfort: number;
  spent: number;
  earned: number;
  treated: number;
}

export interface Inspector extends Agent {
  kind: 'inspector';
  /** Räume, die noch besichtigt werden */
  stations: number[];
  wait: number;
  findings: Set<Finding>;
  cake: 'none' | 'accepted' | 'refused';
  leaving: boolean;
}
export const CREW = ['minister', 'photographer', 'aide'] as const;
export interface Visitor extends Agent { kind: 'visitor'; role: (typeof CREW)[number] }
export interface Minister {
  phase: 'arriving' | 'speech' | 'leaving';
  /** in der Reihenfolge von CREW */
  crew: Visitor[];
  /** Raum, der feierlich eröffnet wird (ID, 0 = das Haus an sich) */
  room: number;
  /** wo das Band hängt und wo die geborgten Betten stehen */
  spot: number;
  beds: number[];
  timer: number;
  /** Einstieg in die Rede */
  speech: number;
  slipped: boolean;
}
export interface PhotoResult { outcome: PhotoOutcome; room: string }

export interface InspectionResult {
  findings: Finding[];
  fine: number;
  bonus: number;
  cake: Inspector['cake'];
}

export interface QuarterReport {
  number: number;
  fromKassa: number;
  fromWahl: number;
  fromInsurance: number;
  costs: number;
  /** Strafen abzüglich Prämien aus Prüfbesuchen */
  fines: number;
  /** geltende Reform und was sie eingebracht oder (negativ) gekostet hat */
  reform: Law;
  reformMoney: number;
  /** Honorar, das ohne Bewilligung nicht bezahlt wurde */
  denied: number;
  /** Behandlungen auf Kassa */
  kassaCases: number;
  /** was die Kassa wegen des Limits nicht bezahlt hat */
  unpaid: number;
  cured: number;
  angry: number;
  priced: number;
  transferred: number;
  died: number;
  /** Kündigungen */
  quit: number;
  /** vom Boden aufgelesen */
  swept: number;
  waitKassa: number;
  waitPrivate: number;
  countKassa: number;
  countPrivate: number;
}
const newQuarter = (number: number): QuarterReport => ({
  number, fromKassa: 0, fromWahl: 0, fromInsurance: 0, costs: 0, fines: 0, reform: 'none', reformMoney: 0, denied: 0, kassaCases: 0, unpaid: 0,
  cured: 0, angry: 0, priced: 0, transferred: 0, died: 0, quit: 0, swept: 0, waitKassa: 0, waitPrivate: 0, countKassa: 0, countPrivate: 0,
});

/** Anlässe für Geräusche; was davon wie klingt, entscheidet src/audio */
export type SimCue = 'cash' | 'cashBig' | 'handshake' | 'stamp' | 'reject' | 'angry' | 'oops' | 'slam' | 'inspect' | 'pop' | 'pump' | 'plop' | 'slip' | 'sweep' | 'grumble' | 'ghost' | 'drill' | 'sneeze' | 'chatter' | 'fanfare' | 'camera';

export type SimEvent =
  | { type: 'cue'; cue: SimCue }
  | { type: 'quarter'; report: QuarterReport }
  | { type: 'announce'; text: string }
  | { type: 'float'; x: number; y: number; text: string; tone: 'good' | 'bad' | 'plain'; cue?: SimCue }
  /** etwas fliegt Richtung Mülleimer */
  | { type: 'toss'; x: number; y: number; bin: number; kind: LitterKind }
  /** Zähne fliegen aus dem Mund an ihren Platz am Boden */
  | { type: 'sneeze'; x: number; y: number; litter: number }
  | { type: 'inspection'; result: InspectionResult }
  /** Wahltag: sim.ballot enthält die Listen */
  | { type: 'ballot' }
  /** Besuch angekündigt: Zeit, sich einen Plan zurechtzulegen */
  | { type: 'minister' }
  | { type: 'photo'; result: PhotoResult }
  | { type: 'won' }
  | { type: 'bankrupt' };

export type BuildResult = { ok: true } | { ok: false; reason: string };

export const SAVE_VERSION = 11;
/** Felder, die unverändert in den Spielstand wandern. Neue Zustände hier ergänzen. */
const PLAIN_FIELDS = [
  'money', 'reputation', 'day', 'dayTime', 'open', 'over', 'won', 'cured', 'lost', 'order', 'quarter',
  'approvalRule', 'breakRule', 'attention', 'visitIn', 'candidates', 'queues', 'nextId', 'seed', 'spawnIn', 'assignIn',
  'announceIn', 'clock', 'freeSeats', 'skips', 'riskCases', 'deathCases', 'clinic', 'curedKassa', 'cleanVisits',
  'litter', 'bins', 'wet', 'ministerIn', 'ministerPlan',
  'reform', 'pastReform', 'ballot', 'reforms',
] as const;

/** Hebt ältere Spielstände auf das aktuelle Format */
function migrate(d: Record<string, any>) {
  if (d.version === 1) {
    d.version = 2;
    d.breakRule = 'late';
    d.queues.lounge = [];
    d.quarter.quit = 0;
    for (const s of d.staff) Object.assign(s, freshStaff());
  }
  if (d.version === 2) {
    d.version = 3;
    for (const type of ['studio', 'deadline', 'lostfound']) d.queues[type] = [];
    for (const p of d.patients) Object.assign(p, { postponed: 0, postponeIn: 0 });
  }
  if (d.version === 3) {
    d.version = 4;
    d.queues.ego = [];
  }
  if (d.version === 4) {
    d.version = 5;
    Object.assign(d, { clinic: 'free', curedKassa: 0, cleanVisits: 0 });
  }
  if (d.version === 5) {
    d.version = 6;
    Object.assign(d, { litter: [], bins: [], wet: [] });
    d.quarter.swept = 0;
    for (const s of d.staff) Object.assign(s, { slip: 0, chore: 0, work: 0, lean: 0, thought: '' });
    for (const p of d.patients) Object.assign(p, { slip: 0, trashIn: BALANCE.trashMin });
    if (d.inspector) d.inspector.slip = 0;
  }
  if (d.version === 6) {
    d.version = 7;
    d.deathCases = 0;
    d.quarter.died = 0;
  }
  if (d.version === 7) {
    d.version = 8;
    d.queues.teeth = [];
    for (const p of d.patients) Object.assign(p, freshTeeth());
  }
  if (d.version === 8) {
    d.version = 9;
    Object.assign(d, { ministerIn: 0, ministerPlan: 'real', minister: null });
  }
  if (d.version === 9) {
    d.version = 10;
    Object.assign(d, { reform: 'none', pastReform: 'none', ballot: [] });
    Object.assign(d.quarter, { reform: 'none', reformMoney: 0 });
  }
  if (d.version === 10) {
    d.version = 11;
    d.reforms = 0;
  }
}
const freshTeeth = () => ({ teeth: 'none' as const, sneezeIn: 0, lostTeeth: 0, search: 0 });
const freshStaff = () => ({ energy: 100, strain: 0, breakSeat: -1, sendBreak: false, quitting: false, chore: 0, work: 0, lean: 0, thought: '' });

export class Simulation {
  money = BALANCE.startMoney;
  reputation = BALANCE.startReputation;
  day = 1;
  dayTime = 0;
  open = false;
  over = false;
  won = false;
  cured = 0;
  /** davon auf Kassa */
  curedKassa = 0;
  lost = 0;
  /** Prüfbesuche ohne Beanstandung */
  cleanVisits = 0;
  order: QueueOrder = 'arrival';
  quarter = newQuarter(1);
  approvalRule: ApprovalRule = 'wait';
  breakRule: BreakRule = 'late';
  /** 0 bis 100: ab 100 kündigt sich ein Prüfbesuch an */
  attention = 0;
  /** Sekunden bis zum angekündigten Besuch, 0 = keiner angekündigt */
  visitIn = 0;
  inspector: Inspector | null = null;
  /** Sekunden bis zum angekündigten Ministerbesuch, 0 = keiner angekündigt */
  ministerIn = 0;
  ministerPlan: MinisterPlan = 'real';
  minister: Minister | null = null;
  /** geltende Reform, die davor und die Listen, zwischen denen noch gewählt werden muss */
  reform: Law = 'none';
  pastReform: Law = 'none';
  ballot: ReformId[] = [];
  /** überstandene Reformen */
  reforms = 0;
  rooms: Room[] = [];
  patients = new Map<number, Patient>();
  staff = new Map<number, Staff>();
  candidates: Candidate[] = [];
  queues: Record<RoomType, number[]> = { reception: [], waiting: [], gp: [], caffeine: [], unformat: [], antenna: [], ego: [], studio: [], deadline: [], lostfound: [], teeth: [], lounge: [] };
  litter: Litter[] = [];
  bins: Bin[] = [];
  /** frisch gewischte Felder und wie lange sie noch nass sind */
  wet: { tile: number; left: number }[] = [];
  events: SimEvent[] = [];
  grid = new Grid([]);
  /** ändert sich bei jedem Umbau */
  version = 0;
  /** hält im Stresstest konstant so viele Patienten, ohne Geldsorgen */
  stressTarget = 0;
  /** Einstellung der Spielenden, nicht Teil des Spielstands: false heißt, das Nachbarspital hat immer Platz */
  mortal = true;

  private nextId = 1;
  private seed: number;
  private spawnIn = 1;
  private assignIn = 0;
  private announceIn = 14;
  private warned = new Map<string, number>();
  private clock = 0;
  private freeSeats: number[] = [];
  /** Raumarten, die es nur als Wahlarzt gibt */
  /** wartende Ohrwurmträger, jeden Schritt neu ermittelt */
  private hummers: Patient[] = [];
  private wahlOnly = new Set<RoomType>();
  /** Aktenlage seit dem letzten Prüfbesuch */
  private skips = 0;
  private riskCases = 0;
  private deathCases = 0;

  constructor(seed = 1, public clinic: ClinicId = 'free') {
    this.seed = seed;
    this.money = this.balance.startMoney;
    this.reputation = this.balance.startReputation;
    this.refreshCandidates();
  }

  get setting(): ClinicDef {
    return CLINICS[this.clinic];
  }
  /** Spielwerte dieser Klinik unter der geltenden Reform */
  get balance() {
    return lawsOf[this.clinic][this.reform];
  }

  // ---------- Spielstand ----------
  save(): Record<string, unknown> {
    const plain = this as unknown as Record<string, unknown>;
    return {
      version: SAVE_VERSION,
      ...Object.fromEntries(PLAIN_FIELDS.map(k => [k, plain[k]])),
      rooms: this.rooms.map(({ layout: _layout, ...room }) => room),
      patients: [...this.patients.values()],
      staff: [...this.staff.values()],
      warned: [...this.warned],
      minister: this.minister,
      inspector: this.inspector && { ...this.inspector, findings: [...this.inspector.findings] },
    };
  }

  /** Übernimmt die Daten; wirft bei unbekanntem oder widersprüchlichem Inhalt */
  static load(raw: unknown): Simulation {
    const data = raw as Record<string, any> | null;
    const check = (ok: unknown, what: string) => { if (!ok) throw new Error(`Spielstand unbrauchbar: ${what}`); };
    check(data && typeof data === 'object', 'leer');
    const d = data!;
    migrate(d);
    check(d.version === SAVE_VERSION, 'andere Version');
    check(Object.hasOwn(CLINICS, d.clinic), 'unbekannte Klinik');
    const sim = new Simulation(1);
    const target = sim as unknown as Record<string, unknown>;
    for (const k of PLAIN_FIELDS) {
      check(typeof d[k] === typeof target[k] && d[k] !== null, k);
      check(typeof d[k] !== 'number' || Number.isFinite(d[k]), k);
      target[k] = d[k];
    }
    for (const list of ['rooms', 'patients', 'staff', 'warned', 'candidates', 'freeSeats', 'litter', 'bins', 'wet', 'ballot']) check(Array.isArray(d[list]), list);

    for (const r of d.rooms) {
      check(r.type in ROOMS && [r.rect.x, r.rect.y, r.rect.w, r.rect.h].every(Number.isInteger), 'Raum');
      check(r.rect.x >= 0 && r.rect.y >= 0 && r.rect.x + r.rect.w <= W && r.rect.y + r.rect.h <= BUILD_H, 'Raumlage');
      sim.rooms.push({ ...r, layout: layoutRoom(r.type, r.rect) });
    }
    check(allReachable(sim.rooms), 'Grundriss');
    sim.grid = new Grid(sim.rooms);
    sim.updateWahlOnly();

    const inside = (t: number) => Number.isInteger(t) && t >= 0 && t < W * BUILD_H;
    for (const l of sim.litter) check(inside(l.tile) && [...LITTER_KINDS, 'denture'].includes(l.kind) && Number.isFinite(l.ox) && Number.isFinite(l.oy), 'Müll');
    for (const b of sim.bins) check(inside(b.tile) && Number.isInteger(b.fill) && b.fill >= 0, 'Mülleimer');
    for (const w of sim.wet) check(inside(w.tile) && Number.isFinite(w.left), 'nasser Boden');

    const agent = (a: Agent, looks: number) => {
      check([a.id, a.tile, a.next, a.target].every(Number.isInteger) && [a.x, a.y, a.px, a.py, a.slip].every(Number.isFinite), 'Figur');
      check(Number.isInteger(a.look) && a.look >= 0 && a.look < looks, 'Aussehen');
    };
    for (const p of d.patients as Patient[]) {
      agent(p, 4);
      check(p.disease in DISEASES && p.need in ROOMS && [1, 2, 3].includes(p.urgency), 'Patient');
      check([p.sneezeIn, p.lostTeeth, p.search].every(Number.isFinite), 'Zähne');
      sim.patients.set(p.id, p);
    }
    for (const s of d.staff as Staff[]) {
      agent(s, 3);
      check(s.role in ROLES && Number.isFinite(s.energy) && Number.isInteger(s.breakSeat), 'Personal');
      sim.staff.set(s.id, s);
    }
    for (const type of Object.keys(ROOMS) as RoomType[]) {
      check(Array.isArray(sim.queues[type]) && sim.queues[type].every(id => sim.patients.has(id)), 'Warteschlange');
    }
    sim.warned = new Map(d.warned);
    check(Object.hasOwn(MINISTER_PLANS, d.ministerPlan), 'Ministerplan');
    check([d.reform, d.pastReform, d.quarter.reform].every(r => r === 'none' || Object.hasOwn(REFORMS, r)), 'Reform');
    check(d.ballot.every((r: string) => Object.hasOwn(REFORMS, r)) && [0, 2].includes(d.ballot.length), 'Wahlzettel');
    if (d.minister) {
      const m = d.minister as Minister;
      check(['arriving', 'speech', 'leaving'].includes(m.phase) && [m.timer, m.room, m.speech].every(Number.isFinite), 'Ministerbesuch');
      check(Array.isArray(m.crew) && m.crew.length === CREW.length && m.crew.every((v, n) => v.role === CREW[n]), 'Tross');
      check(inside(m.spot) && Array.isArray(m.beds) && m.beds.every(inside), 'Festplatz');
      for (const v of m.crew) agent(v, 1);
      sim.minister = m;
    }
    if (d.inspector) {
      agent(d.inspector, 1);
      sim.inspector = { ...d.inspector, findings: new Set(d.inspector.findings) };
    }
    return sim;
  }

  // ---------- Zufall ----------
  private rnd(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  private pick<T>(list: readonly T[]): T {
    return list[(this.rnd() * list.length) | 0];
  }
  private randomName() {
    return `${this.pick(FIRST_NAMES)} ${this.pick(LAST_NAMES)}`;
  }

  // ---------- Bauen ----------
  roomCost(type: RoomType, rect: Rect): number {
    const d = ROOMS[type];
    return d.cost + Math.max(0, rect.w * rect.h - d.minW * d.minH) * d.costPerTile;
  }

  /** Schnelle Prüfung von Größe, Lage und Preis, noch ohne Tür */
  checkRect(type: RoomType, r: Rect): BuildResult {
    const d = ROOMS[type];
    if (r.x < 0 || r.y < 0 || r.x + r.w > W || r.y + r.h > BUILD_H) return no('Außerhalb des Gebäudes. Zelten ist nicht genehmigt.');
    if (r.w < d.minW || r.h < d.minH) return no(`Zu klein. Mindestens ${d.minW} × ${d.minH} Felder.`);
    if (r.w > d.maxW || r.h > d.maxH) return no(`Zu groß. Höchstens ${d.maxW} × ${d.maxH} Felder.`);
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (this.grid.area[idx(x, y)]) return no('Hier steht schon etwas.');
        if (this.binAt(x, y)) return no('Hier steht ein Mülleimer. Er war zuerst da.');
        if (y === BUILD_H - 1 && ENTRANCE.includes(x)) return no('Der Eingang muss frei bleiben. Leider.');
      }
    }
    if (this.roomCost(type, r) > this.money) return no('Dafür reicht das Geld nicht.');
    return { ok: true };
  }

  doorOptions(type: RoomType, rect: Rect): Door[] {
    return doorCandidates(type, rect, this.grid)
      .filter(door => allReachable([...this.rooms, { type, rect, door }]));
  }

  build(type: RoomType, rect: Rect, door: Door | null = null): BuildResult {
    const check = this.checkRect(type, rect);
    if (!check.ok) return check;
    const d = ROOMS[type];
    if (!d.open) {
      const valid = door && doorCandidates(type, rect, this.grid).some(c => c.x === door.x && c.y === door.y && c.dir === door.dir);
      if (!valid) return no('Die Tür braucht einen freien Platz davor und dahinter.');
    }
    const placement: Placement = { type, rect, door: d.open ? null : door };
    if (!allReachable([...this.rooms, placement])) return no('Damit wäre ein Raum eingemauert. Das gibt schlechte Bewertungen.');
    const cost = this.roomCost(type, rect);
    this.money -= cost;
    const min = d.minW * d.minH;
    this.rooms.push({
      ...placement, id: this.nextId++, layout: layoutRoom(type, rect), mode: 'kassa', staff: 0, patient: 0, timer: 0,
      comfort: Math.min(1, (rect.w * rect.h - min) / min), spent: cost, earned: 0, treated: 0,
    });
    this.rebuildGrid();
    return { ok: true };
  }

  sell(roomId: number) {
    const room = this.rooms.find(r => r.id === roomId);
    if (!room) return;
    const p = this.patients.get(room.patient);
    if (p) this.enqueue(p, room.type, true);
    const s = this.staff.get(room.staff);
    if (s) s.room = 0;
    this.money += Math.round(room.spent * this.balance.refund);
    this.rooms = this.rooms.filter(r => r !== room);
    this.rebuildGrid();
  }

  binAt(x: number, y: number): Bin | undefined {
    return this.bins.find(b => b.tile === idx(x, y));
  }
  checkBin(x: number, y: number): BuildResult {
    if (x < 0 || y < 0 || x >= W || y >= BUILD_H) return no('Draußen macht das die Gemeinde. Angeblich.');
    const t = idx(x, y);
    if (this.binAt(x, y)) return no('Hier steht schon einer.');
    if (this.grid.wall[t]) return no('Im Behandlungsraum wird nichts weggeworfen, nur verrechnet.');
    if (this.grid.blocked[t] || this.rooms.some(r => r.layout.seats.includes(t))) return no('Dieser Platz ist besetzt.');
    if (this.balance.binCost > this.money) return no('Dafür reicht das Geld nicht. Nicht einmal dafür.');
    return { ok: true };
  }
  placeBin(x: number, y: number): BuildResult {
    const check = this.checkBin(x, y);
    if (!check.ok) return check;
    this.money -= this.balance.binCost;
    this.bins.push({ id: this.nextId++, tile: idx(x, y), fill: 0 });
    return check;
  }
  removeBin(id: number) {
    const b = this.bins.find(o => o.id === id);
    if (!b) return;
    this.bins = this.bins.filter(o => o !== b);
    this.money += Math.round(this.balance.binCost * this.balance.refund);
    // der Inhalt bleibt da
    for (let i = 0; i < b.fill; i++) this.dropLitter(b.tile, this.pick(LITTER_KINDS));
  }

  setMode(roomId: number, mode: RoomMode) {
    const room = this.rooms.find(r => r.id === roomId);
    if (!room || room.mode === mode || !ROOMS[room.type].role || ROOMS[room.type].open) return;
    room.mode = mode;
    this.updateWahlOnly();
    this.version++;
  }

  private updateWahlOnly() {
    const kassa = new Set(this.rooms.filter(r => r.mode === 'kassa').map(r => r.type));
    this.wahlOnly = new Set(this.rooms.map(r => r.type).filter(t => !kassa.has(t)));
  }

  private rebuildGrid() {
    this.updateWahlOnly();
    this.grid = new Grid(this.rooms);
    this.version++;
    const open = ({ tile }: { tile: number }) => !this.grid.wall[tile] && !this.grid.blocked[tile];
    this.litter = this.litter.filter(open);
    this.wet = this.wet.filter(open);
    const seats = new Set(this.rooms.filter(r => r.type === 'waiting').flatMap(r => r.layout.seats));
    const sofas = new Set(this.rooms.filter(r => r.type === 'lounge').flatMap(r => r.layout.seats));
    const reach = this.grid.field(SPAWN);
    const rescue = (a: Agent) => {
      a.next = -1;
      a.tile = idx(Math.round(a.x), Math.round(a.y));
      if (reach[a.tile] >= 0) return;
      // steht jetzt in einem Möbelstück: auf das nächste freie Flurfeld stellen
      let best = SPAWN;
      let bestD = Infinity;
      for (const t of this.grid.corridorBy(SPAWN)) {
        const d = Math.abs((t % W) - a.x) + Math.abs(((t / W) | 0) - a.y);
        if (d < bestD) { bestD = d; best = t; }
      }
      a.tile = best;
      a.x = a.px = best % W;
      a.y = a.py = (best / W) | 0;
    };
    for (const p of this.patients.values()) {
      rescue(p);
      if (p.seat >= 0 && !seats.has(p.seat)) p.seat = -1;
      else if (p.seat >= 0) seats.delete(p.seat);
      if (p.state === 'queue' && p.seat < 0) p.target = -1;
    }
    for (const s of this.staff.values()) {
      rescue(s);
      if (!sofas.has(s.breakSeat)) s.breakSeat = -1;
      if (!s.room && s.breakSeat < 0 && !s.quitting) s.target = -1;
    }
    if (this.inspector) {
      rescue(this.inspector);
      if (!this.inspector.leaving) this.inspector.target = -1;
    }
    if (this.minister) {
      this.minister.crew.forEach(rescue);
      if (this.minister.phase !== 'leaving') this.placeCrew(this.minister);
    }
    this.freeSeats = [...seats];
    this.assignIn = 0;
  }

  // ---------- Personal ----------
  private makeCandidate(role: Role): Candidate {
    const trait = this.pick(TRAITS[role]);
    const skill = clamp(0.35 + this.rnd() * 0.45 + trait.skill, 0.1, 1);
    const speed = trait.speed;
    const salary = Math.round((ROLES[role].salary * (0.75 + skill * 0.4 + (speed - 1) * 0.3)) / 10) * 10;
    return { id: this.nextId++, role, name: this.randomName(), skill, speed, salary, trait: trait.text, look: (this.rnd() * 3) | 0 };
  }

  private refreshCandidates() {
    const roles: Role[] = this.setting.shortage?.roles ?? ['receptionist', 'doctor', 'doctor', 'doctor', 'nurse', 'nurse', 'janitor'];
    this.candidates = roles.map(r => this.makeCandidate(r));
  }

  hire(candidateId: number) {
    const n = this.candidates.findIndex(c => c.id === candidateId);
    if (n < 0) return;
    const c = this.candidates[n];
    if (this.setting.shortage) this.candidates.splice(n, 1);
    else this.candidates[n] = this.makeCandidate(c.role);
    this.staff.set(c.id, { ...c, ...this.agent(c.id, c.name, c.look), kind: 'staff', room: 0, ...freshStaff() });
    this.assignIn = 0;
  }

  fire(staffId: number) {
    const s = this.staff.get(staffId);
    if (!s) return;
    const room = this.rooms.find(r => r.id === s.room);
    if (room) { room.staff = 0; room.timer = 0; }
    this.staff.delete(staffId);
    // vor der Eröffnung vergeht kein Tag, es kämen also nie neue Bewerbungen
    if (this.setting.shortage && !this.open) {
      const { id, role, name, skill, speed, salary, trait, look } = s;
      this.candidates.push({ id, role, name, skill, speed, salary, trait, look });
    }
  }

  /** Verteilt freie Kräfte dorthin, wo am meisten Leute warten */
  private assignStaff() {
    const vacant = this.rooms
      .filter(r => ROOMS[r.type].role && !r.staff)
      .sort((a, b) => this.demand(b) - this.demand(a));
    for (const room of vacant) {
      const role = ROOMS[room.type].role;
      let helper: Staff | undefined;
      for (const s of this.staff.values()) {
        if (s.role !== role || s.quitting || s.breakSeat >= 0) continue;
        if (!s.room) {
          // wer frei ist, geht vor; unter mehreren die Ausgeruhteste
          if (!helper || helper.room || s.energy > helper.energy) helper = s;
          continue;
        }
        if (helper || !this.demand(room)) continue;
        const current = this.rooms.find(r => r.id === s.room);
        if (current && !current.patient && !this.demand(current)) helper = s;
      }
      if (!helper) continue;
      const old = this.rooms.find(r => r.id === helper.room);
      if (old) old.staff = 0;
      helper.room = room.id;
      helper.target = room.layout.staffSpot;
      room.staff = helper.id;
    }
  }
  private demand(room: Room) {
    return this.queues[room.type].length + (room.patient ? 1 : 0);
  }

  // ---------- Klinikbetrieb ----------
  /** Was zur Eröffnung noch fehlt */
  missingToOpen(): string[] {
    const out: string[] = [];
    if (!this.rooms.some(r => r.type === 'reception')) out.push('Empfang');
    if (!this.rooms.some(r => r.type === 'gp')) out.push('Sprechzimmer');
    if (!this.hasRole('receptionist')) out.push('Empfangskraft');
    if (!this.hasRole('doctor')) out.push('Arzt/Ärztin');
    return out;
  }
  hasRole(role: Role) {
    for (const s of this.staff.values()) if (s.role === role && !s.quitting) return true;
    return false;
  }
  openClinic() {
    if (this.open || this.missingToOpen().length) return;
    this.open = true;
    this.announce('Die Klinik ist eröffnet. Bitte bilden Sie eine unordentliche Schlange.');
    if (this.setting.ministry) this.callElection();
  }

  announce(text: string) {
    this.events.push({ type: 'announce', text });
  }
  private warn(key: string, text: string) {
    if ((this.warned.get(key) ?? -Infinity) > this.clock - 25) return;
    this.warned.set(key, this.clock);
    this.announce(text);
  }

  private agent(id: number, name: string, look: number): Agent {
    const x = SPAWN % W;
    const y = (SPAWN / W) | 0;
    return { id, name, look, x, y, px: x, py: y, tile: SPAWN, next: -1, target: -1, slip: 0 };
  }

  knownDiseases(): DiseaseId[] {
    return DISEASE_IDS.filter(id => this.diseaseDay(id) <= this.day);
  }
  /** Tag, ab dem die Krankheit hier auftritt; Infinity, wenn nie */
  diseaseDay(id: DiseaseId): number {
    const { diseases } = this.setting;
    return diseases ? diseases[id] ?? Infinity : DISEASES[id].fromDay;
  }
  /** summt gerade jemand im Haus? */
  get humming(): boolean {
    return this.hummers.length > 0;
  }

  spawnPatient(at = SPAWN): Patient {
    const id = this.nextId++;
    const roll = this.rnd();
    const p: Patient = {
      ...this.agent(id, this.randomName(), (this.rnd() * 4) | 0),
      kind: 'patient', disease: this.pick(this.knownDiseases()), isPrivate: this.rnd() < this.balance.privateShare,
      willPay: this.rnd() < this.balance.wahlWilling,
      urgency: roll < 0.5 ? 1 : roll < 0.82 ? 2 : 3, triaged: false, approval: 'none', approvalIn: 0, faxIn: 0, risk: false, postponed: 0, postponeIn: 0, decline: 0, waited: 0,
      state: 'queue', need: 'reception', diagnosed: false, patience: this.balance.startPatience, seat: -1, outcome: null,
      thought: this.reform !== 'none' && id % 2 ? REFORMS[this.reform].thought : 'Ich war zuerst da.', trashIn: this.untilTrash(), ...freshTeeth(),
    };
    p.tile = at;
    p.x = p.px = at % W;
    p.y = p.py = (at / W) | 0;
    this.patients.set(id, p);
    this.lineUp(p);
    return p;
  }

  private enqueue(p: Patient, need: RoomType, front = false) {
    p.need = need;
    p.state = 'queue';
    p.target = -1;
    if (front) this.queues[need].unshift(p.id);
    else this.lineUp(p);
  }

  /** Hinten anstellen. Außer man ist sich zu wichtig dafür. */
  private lineUp(p: Patient) {
    const q = this.queues[p.need];
    const at = p.disease === 'egoblaehung' && !this.stressTarget ? q.findIndex(id => this.patients.get(id)!.disease !== 'egoblaehung') : -1;
    if (at < 0) {
      q.push(p.id);
      return;
    }
    for (const id of q.slice(at)) {
      const other = this.patients.get(id)!;
      other.patience -= this.balance.pushPatience;
      other.thought = 'Der Kopf war zuerst da, der Rest kam nach. Vorgedrängt ist es trotzdem.';
    }
    q.splice(at, 0, p.id);
    p.thought = 'Lassen Sie mich durch, ich bin ich!';
    this.events.push({ type: 'float', x: p.x, y: p.y - 0.6, text: 'Platz da!', tone: 'bad' });
  }

  private releaseSeat(p: Patient) {
    if (p.seat >= 0) this.freeSeats.push(p.seat);
    p.seat = -1;
  }

  private leave(p: Patient, outcome: Patient['outcome'], thought: string) {
    // Verstorbene behalten ihren Platz, bis sie ihn nicht mehr brauchen
    if (outcome !== 'died') this.releaseSeat(p);
    const q = this.quarter;
    if (outcome && outcome !== 'failed') q[outcome]++;
    if (p.isPrivate) { q.waitPrivate += p.waited; q.countPrivate++; }
    else { q.waitKassa += p.waited; q.countKassa++; }
    p.state = 'leaving';
    p.outcome = outcome;
    p.thought = thought;
    p.target = EXIT;
  }

  private changeReputation(by: number) {
    this.reputation = clamp(this.reputation + by, 0, 100);
  }

  tick(dt = TICK) {
    if (this.over) return;
    this.clock += dt;
    if (this.open) this.advanceDay(dt);
    if ((this.assignIn -= dt) <= 0) {
      this.assignIn = 0.5;
      this.assignStaff();
    }
    for (const s of this.staff.values()) this.updateStaff(s, dt);
    this.placeReceptionQueue();
    this.hummers = this.stressTarget ? [] : [...this.patients.values()].filter(p => p.disease === 'ohrwurm' && p.state === 'queue');
    for (const p of this.patients.values()) this.updatePatient(p, dt);
    for (const room of this.rooms) if (ROOMS[room.type].role) this.updateRoom(room, dt);
    this.updateFloor(dt);
    this.updateInspection(dt);
    this.updateMinister(dt);
    this.checkGoals();
  }

  // ---------- Müll und Hausmeister ----------
  private untilTrash() {
    return this.balance.trashMin + this.rnd() * (this.balance.trashMax - this.balance.trashMin);
  }
  private dropLitter(tile: number, kind: LitterKind) {
    if (this.litter.length >= this.balance.litterMax) return;
    this.litter.push({ id: this.nextId++, tile, kind, ox: this.rnd() * 0.7 - 0.35, oy: 0.12 + this.rnd() * 0.3 });
  }

  /** Mülleimer in Wurfweite? Sonst auf den Boden, sieht ja keiner. */
  private dispose(p: Patient) {
    if (this.grid.wall[p.tile] || p.tile >= W * BUILD_H) return;
    const kind = this.pick(LITTER_KINDS);
    let bin: Bin | undefined;
    let fullOne = false;
    let best = this.balance.binRange;
    for (const b of this.bins) {
      const d = Math.hypot((b.tile % W) - p.x, ((b.tile / W) | 0) - p.y);
      if (d > best) continue;
      if (b.fill >= this.balance.binSize) { fullOne = true; continue; }
      best = d;
      bin = b;
    }
    if (!bin) {
      // möglichst nicht vor die eigenen Füße
      const aside = this.grid.neighbour(p.tile, (this.rnd() * 4) | 0);
      this.dropLitter(aside >= 0 && aside < W * BUILD_H && !this.grid.wall[aside] ? aside : p.tile, kind);
      p.thought = fullOne ? 'Der Mülleimer ist voll. Ich lege es davor, das ist fast dasselbe.' : 'Kein Mülleimer weit und breit. Der Boden sieht aus, als würde er sammeln.';
      return;
    }
    this.events.push({ type: 'toss', x: p.x, y: p.y, bin: bin.id, kind });
    if (this.rnd() >= this.balance.binMiss) {
      bin.fill++;
      return;
    }
    this.dropLitter(bin.tile, kind);
    this.events.push({ type: 'float', x: p.x, y: p.y, text: 'Knapp daneben!', tone: 'plain' });
    p.thought = 'Der Wille zählt. Aufheben wäre jetzt auch komisch.';
  }

  private updateFloor(dt: number) {
    for (const w of this.wet) w.left -= dt;
    this.wet = this.wet.filter(w => w.left > 0);
    const n = this.litter.length;
    if (!this.open || n < this.balance.litterFinding) return;
    const over = n - this.balance.litterTolerated;
    if (over > 0) this.changeReputation(-dt * this.balance.litterReputation * over);
    if (!this.hasRole('janitor')) this.remind('litter', 60, () => this.announce('Der Boden ist unter dem Müll nicht mehr auffindbar. Hinweise bitte an den Hausmeister. Es gibt keinen.'));
    else if (!this.bins.length) this.remind('litter', 60, () => this.announce('Aus der Belegschaft kommt der Hinweis, dass es Mülleimer gibt. Nicht hier, aber generell.'));
  }
  /** höchstens alle paar Sekunden */
  private remind(key: string, seconds: number, act: () => void) {
    if ((this.warned.get(key) ?? -Infinity) > this.clock - seconds) return;
    this.warned.set(key, this.clock);
    act();
  }

  /** Neues Feld betreten: Bananenschale oder frisch gewischt? */
  private stepOn(a: Patient | Staff | Inspector | Visitor) {
    if (a.kind === 'staff' && a.role === 'janitor') return;
    const peel = this.litter.findIndex(l => l.tile === a.tile && l.kind === 'banana');
    if (peel >= 0 && this.rnd() < this.balance.slipChance) {
      this.litter.splice(peel, 1);
      a.slip = 1.4;
      this.events.push({ type: 'float', x: a.x, y: a.y, text: 'Huiii!', tone: 'bad', cue: 'slip' });
      if (a.kind === 'patient') {
        if (a.state !== 'leaving') a.patience -= this.balance.slipPatience;
        a.thought = 'Ich bin im Spital auf einer Bananenschale ausgerutscht. Wenigstens war der Weg kurz.';
      } else if (a.kind === 'inspector') a.findings.add('dirty');
      else if (a.kind === 'visitor' && a.role === 'minister' && this.minister?.phase === 'arriving') this.minister.slipped = true;
      return;
    }
    if (!this.wet.some(w => w.tile === a.tile)) return;
    for (const s of this.staff.values()) {
      if (s.role !== 'janitor' || s.quitting || s.breakSeat >= 0 || Math.hypot(s.x - a.x, s.y - a.y) > 6) continue;
      this.remind('wet', 6, () => this.shout(s, this.pick(JANITOR_WET)));
      return;
    }
  }

  private shout(s: Staff, text: string) {
    s.thought = text;
    this.events.push({ type: 'float', x: s.x, y: s.y, text, tone: 'plain', cue: 'grumble' });
  }

  private choreOf(s: Staff): Litter | Bin | undefined {
    return s.chore ? this.litter.find(l => l.id === s.chore) ?? this.bins.find(b => b.id === s.chore) : undefined;
  }

  /** Sucht das nächste Ärgernis und räumt es weg */
  private updateJanitor(s: Staff, dt: number) {
    if (s.lean > 0) {
      s.lean = Math.max(0, s.lean - dt);
      return;
    }
    let spot = this.choreOf(s);
    if (!spot) {
      s.chore = 0;
      s.work = 0;
      if (this.wantsBreak(s) && this.startBreak(s)) return;
      const taken = new Set([...this.staff.values()].map(o => o.chore));
      const f = this.grid.field(s.tile);
      let best = Infinity;
      for (const o of [...this.litter, ...this.bins.filter(b => b.fill >= this.balance.binEmptyFrom)]) {
        // ein voller Mülleimer macht bald viel mehr Arbeit und geht daher vor
        const d = f[o.tile] - ('fill' in o ? 8 : 0);
        if (f[o.tile] < 0 || taken.has(o.id) || d >= best) continue;
        best = d;
        spot = o;
      }
      if (!spot) return;
      s.chore = spot.id;
    }
    s.target = spot.tile;
    if (s.tile !== spot.tile || s.next >= 0) return;
    if (!s.work) this.events.push({ type: 'cue', cue: 'sweep' });
    s.work += dt * s.speed * (1 - 0.4 * tiredness(s));
    s.energy = Math.max(0, s.energy - dt * this.balance.drainWorking);
    const isBin = 'fill' in spot;
    if (s.work < (isBin ? this.balance.emptyTime : this.balance.sweepTime)) return;
    s.work = 0;
    s.chore = 0;
    if ('fill' in spot) spot.fill = 0;
    else {
      this.litter.splice(this.litter.indexOf(spot), 1);
      this.quarter.swept++;
      if (this.rnd() < this.balance.wetChance) this.wet.push({ tile: spot.tile, left: this.balance.wetFor });
      if (spot.kind === 'denture') this.shout(s, DENTURE_QUIPS.janitor);
      else if (this.rnd() < 0.3) this.shout(s, this.pick(JANITOR_GRUMBLES));
    }
    if (this.rnd() < this.balance.leanChance) {
      s.lean = 4 + this.rnd() * 5;
      s.thought = this.pick(JANITOR_RESTS);
    }
  }

  /** „Ist was?“: beendet das Lehnen am Besen */
  nudge(staffId: number) {
    const s = this.staff.get(staffId);
    if (!s || s.lean <= 0) return;
    s.lean = 0;
    this.shout(s, 'Ja, ja. Ich geh ja schon.');
  }

  // ---------- Herausnehmbarer Zahnersatz ----------
  /** Auf dem Heimweg: niesen, falsch suchen, richtig suchen, hoffentlich vor dem Hausmeister */
  private updateTeeth(p: Patient, dt: number) {
    if (p.lostTeeth) {
      const teeth = this.litter.find(l => l.id === p.lostTeeth);
      if (!teeth || this.grid.field(teeth.tile)[p.tile] < 0) {
        p.thought = DENTURE_QUIPS.lost;
        this.changeReputation(-this.balance.toothReputation);
        this.events.push({ type: 'float', x: p.x, y: p.y, text: 'Weg find fie!', tone: 'bad', cue: 'angry' });
      } else if ((p.search -= dt) > 0) return;
      else if (p.tile !== teeth.tile || p.next >= 0) {
        p.target = teeth.tile;
        return;
      } else {
        this.litter.splice(this.litter.indexOf(teeth), 1);
        p.thought = DENTURE_QUIPS.found;
        this.events.push({ type: 'float', x: p.x, y: p.y, text: 'Passt noch!', tone: 'good', cue: 'chatter' });
      }
      p.lostTeeth = 0;
      p.search = 0;
      p.target = EXIT;
      return;
    }
    if (p.sneezeIn <= 0 || p.slip > 0 || p.tile >= W * BUILD_H || this.grid.wall[p.tile] || (p.sneezeIn -= dt) > 0) return;
    p.sneezeIn = 0;
    if (this.litter.length >= this.balance.litterMax) return;
    const f = this.grid.field(p.tile);
    const near = this.grid.corridorBy(p.tile).filter(t => f[t] >= 2 && f[t] <= 4);
    if (!near.length) return;
    this.dropLitter(this.pick(near), 'denture');
    p.lostTeeth = this.litter[this.litter.length - 1].id;
    p.search = this.balance.toothSearch;
    p.target = this.pick(near);
    p.thought = DENTURE_QUIPS.gone;
    this.events.push({ type: 'float', x: p.x, y: p.y, text: 'Hatschi!', tone: 'bad', cue: 'sneeze' }, { type: 'sneeze', x: p.x, y: p.y, litter: p.lostTeeth });
  }

  // ---------- Bewilligungen ----------
  private processingTime() {
    return this.balance.approvalMin + this.rnd() * (this.balance.approvalMax - this.balance.approvalMin);
  }

  private updateApproval(p: Patient, dt: number) {
    if (p.approval !== 'pending') return;
    p.faxIn = Math.max(0, p.faxIn - dt);
    if ((p.approvalIn -= dt) > 0) return;
    if (this.rnd() < this.balance.approvalChance) {
      p.approval = 'granted';
      p.thought = DISEASES[p.disease].granted ?? 'Bewilligt! Mit Stempel. Den rahme ich mir ein.';
      this.events.push({ type: 'float', x: p.x, y: p.y, text: 'Bewilligt!', tone: 'good', cue: 'stamp' });
    } else {
      p.approvalIn = this.processingTime();
      p.thought = this.pick(DISEASES[p.disease].rejections ?? REJECTIONS);
      this.events.push({ type: 'float', x: p.x, y: p.y, text: 'Abgelehnt', tone: 'bad', cue: 'reject' });
    }
  }

  /** Alle, deren Antrag gerade bei der Kassa liegt */
  pendingApprovals(): Patient[] {
    return DISEASE_IDS.filter(id => DISEASES[id].approval).flatMap(id => this.queues[DISEASES[id].room]).map(id => this.patients.get(id)!).filter(p => p.approval === 'pending');
  }

  /** Beschleunigt den Antrag oder schickt ihn zurück an den Start */
  refax(patientId: number) {
    const p = this.patients.get(patientId);
    if (!p || p.state !== 'queue' || p.approval !== 'pending' || p.faxIn > 0) return;
    p.faxIn = this.balance.faxCooldown;
    if (this.rnd() < this.balance.faxChance) {
      p.approvalIn = Math.min(p.approvalIn, 3);
      p.thought = 'Das Fax ist durch. Jemand hat es sogar gelesen!';
    } else {
      p.approvalIn = this.processingTime();
      p.thought = 'Das Fax ist angekommen. Beim Bäcker.';
    }
  }

  allowRisk(patientId: number) {
    const p = this.patients.get(patientId);
    if (p?.approval !== 'pending') return;
    p.risk = true;
    p.thought = 'Ohne Stempel? Ist das überhaupt gesund?';
  }

  private callable(room: Room, p: Patient): boolean {
    if (p.postponeIn > 0) return false;
    if (p.isPrivate) return true;
    if (room.mode === 'wahl') return p.willPay;
    return p.approval !== 'pending' || p.risk || this.approvalRule === 'risk' || (this.approvalRule === 'urgent' && p.urgency === 3);
  }

  // ---------- Prüfbesuch ----------
  private updateInspection(dt: number) {
    if (!this.open || this.stressTarget) return;
    const i = this.inspector;
    if (!i) {
      if (this.visitIn > 0) {
        // zwei hohe Besuche auf einmal hält kein Empfang aus
        if (this.minister) return;
        if ((this.visitIn -= dt) <= 0) this.startInspection();
      } else if ((this.attention += dt * this.balance.attentionPerSecond) >= 100) {
        this.visitIn = this.balance.visitNotice;
        this.announce('Die Zuschusskassa kommt gleich unangekündigt zu Besuch. Bitte benehmen Sie sich ab jetzt wie immer, nur besser.');
      }
      return;
    }
    if (i.target < 0) this.nextStation(i);
    const arrived = this.walk(i, dt * 0.8);
    if (!arrived) return;
    if (i.leaving) {
      this.inspector = null;
    } else if ((i.wait -= dt) <= 0) {
      this.observe(i);
      this.nextStation(i);
    }
  }

  private startInspection() {
    this.visitIn = 0;
    this.attention = 0;
    const id = this.nextId++;
    const reception = this.rooms.filter(r => r.type === 'reception').slice(0, 1);
    const others = this.rooms.filter(r => !reception.includes(r)).map(r => ({ r, k: this.rnd() })).sort((a, b) => a.k - b.k).slice(0, 4).map(o => o.r);
    this.inspector = {
      ...this.agent(id, this.randomName(), 0), kind: 'inspector', stations: [...reception, ...others].map(r => r.id),
      wait: 0, findings: new Set(), cake: 'none', leaving: false,
    };
    this.events.push({ type: 'cue', cue: 'inspect' });
    this.announce('Eine Person mit Aktenkoffer hat das Gebäude betreten. Es besteht kein Grund zur Panik. Bitte panisch lächeln.');
  }

  private nextStation(i: Inspector) {
    while (i.stations.length) {
      const id = i.stations.shift();
      const room = this.rooms.find(r => r.id === id);
      const spot = room && this.grid.corridorBy(room.layout.patientSpot)[0];
      if (spot === undefined) continue;
      i.target = spot;
      i.wait = 3.5;
      return;
    }
    this.closeInspection(i);
  }

  private observe(i: Inspector) {
    if (this.order === 'wallet') i.findings.add('wallet');
    let standing = 0;
    for (const p of this.patients.values()) {
      if (p.state !== 'queue') continue;
      if (p.triaged && p.urgency === 3 && p.waited > 60) i.findings.add('urgent');
      if (p.need !== 'reception' && p.seat < 0) standing++;
    }
    if (standing >= 4) i.findings.add('crowd');
    if (this.litter.length >= this.balance.litterFinding) i.findings.add('dirty');
    for (const s of this.staff.values()) if (s.room && s.energy < this.balance.exhaustedBelow) i.findings.add('tired');
  }

  private closeInspection(i: Inspector) {
    if (this.skips >= 8) i.findings.add('coincidence');
    if (this.riskCases) i.findings.add('risk');
    if (this.deathCases && this.mortal) i.findings.add('death');
    const findings = [...i.findings];
    // die Mehlspeise lässt genau eine Beanstandung vergessen
    if (i.cake === 'accepted') findings.shift();
    const fine = findings.length * this.balance.finePerFinding + (findings.includes('risk') ? Math.min(5, this.riskCases) * this.balance.finePerRisk : 0);
    const bonus = findings.length ? 0 : this.balance.cleanBonus;
    if (!findings.length) this.cleanVisits++;
    this.money += bonus - fine;
    this.quarter.fines += fine - bonus;
    this.changeReputation(findings.length ? -2.5 * findings.length : 4);
    this.skips = 0;
    this.riskCases = 0;
    this.deathCases = 0;
    i.leaving = true;
    i.target = EXIT;
    this.events.push({ type: 'inspection', result: { findings, fine, bonus, cake: i.cake } });
  }

  /** Geht gut oder kommt ins Protokoll */
  offerCake() {
    const i = this.inspector;
    if (!i || i.leaving || i.cake !== 'none') return;
    this.money -= this.balance.cakeCost;
    this.quarter.fines += this.balance.cakeCost;
    if (this.rnd() < 0.55) {
      i.cake = 'accepted';
    } else {
      i.cake = 'refused';
      i.findings.add('cake');
    }
  }

  // ---------- Reformen ----------
  /** Das alte Versprechen läuft aus, zwei neue stehen zur Wahl */
  private callElection() {
    if (this.reform !== 'none') this.reforms++;
    this.pastReform = this.reform;
    this.reform = 'none';
    const list = REFORM_IDS.filter(r => r !== this.pastReform);
    const first = this.pick(list);
    this.ballot = [first, this.pick(list.filter(r => r !== first))];
    this.events.push({ type: 'ballot' });
  }

  /** Stimmt ab und setzt um, was gewinnt. Das muss nicht dasselbe sein. */
  vote(id: ReformId): ReformId | null {
    if (!this.ballot.includes(id)) return null;
    const winner = this.setting.ministry || this.rnd() < VOTE_WINS ? id : this.ballot.find(r => r !== id)!;
    this.ballot = [];
    this.reform = winner;
    this.quarter.reform = winner;
    this.money -= this.balance.reformCost;
    this.quarter.reformMoney -= this.balance.reformCost;
    return winner;
  }

  // ---------- Ministerbesuch ----------
  /** Legt fest, was auf dem Foto zu sehen sein soll. Nur bis zur Ankunft. */
  planMinister(plan: MinisterPlan) {
    if (this.ministerIn <= 0 || this.ministerPlan === 'borrow' || (plan === 'borrow' && this.money < this.balance.bedRental)) return;
    this.ministerPlan = plan;
    if (plan !== 'borrow') return;
    this.money -= this.balance.bedRental;
    this.quarter.fines += this.balance.bedRental;
  }

  /** Während der Festrede wird niemand aufgerufen */
  get speeching(): boolean {
    return this.minister?.phase === 'speech';
  }
  private get hiding(): boolean {
    return this.ministerPlan === 'hide' && !!this.minister && this.minister.phase !== 'leaving';
  }
  /** Satz, der gerade gesagt wird */
  speechLine(): string | null {
    const m = this.minister;
    if (m?.phase !== 'speech') return null;
    return MINISTER_SPEECH[(m.speech + Math.floor((this.balance.speechTime - m.timer) / this.balance.speechLine)) % MINISTER_SPEECH.length];
  }

  private updateMinister(dt: number) {
    const m = this.minister;
    if (!m) {
      if (this.ministerIn <= 0 || this.inspector || this.visitIn > 0) return;
      if ((this.ministerIn = Math.max(0, this.ministerIn - dt)) === 0) this.startMinister();
      return;
    }
    let arrived = true;
    for (const v of m.crew) if (!this.walk(v, dt * 0.9)) arrived = false;
    if (m.phase === 'speech') {
      if ((m.timer -= dt) <= 0) this.takePhoto(m);
    } else if (!arrived) return;
    else if (m.phase === 'arriving') {
      m.phase = 'speech';
      m.timer = this.balance.speechTime;
      this.announce('Festakt im Gang. Bitte werden Sie erst nach der Rede behandelt. Sie dauert so lange wie das Vertrauen in sie.');
    } else this.minister = null;
  }

  private startMinister() {
    // eröffnet wird, was zuletzt gebaut wurde und schon läuft
    const room = this.rooms.filter(r => !ROOMS[r.type].open && ROOMS[r.type].role).at(-1);
    const m: Minister = {
      phase: 'arriving', room: room?.id ?? 0, spot: SPAWN, beds: [], timer: 0, speech: (this.rnd() * MINISTER_SPEECH.length) | 0, slipped: false,
      crew: CREW.map(role => ({ ...this.agent(this.nextId++, this.randomName(), 0), kind: 'visitor', role })),
    };
    this.placeCrew(m);
    this.minister = m;
    this.events.push({ type: 'cue', cue: 'fanfare' });
    if (this.ministerPlan !== 'hide') return;
    for (const p of this.patients.values()) {
      if (p.state !== 'queue' || p.need === 'reception') continue;
      p.patience -= this.balance.hidePatience;
      p.thought = HIDING_THOUGHT;
    }
  }

  /** Stellt den Tross vor den Raum und merkt sich Platz für Band und Betten */
  private placeCrew(m: Minister) {
    const room = this.rooms.find(r => r.id === m.room);
    const near = this.grid.corridorBy(room ? room.layout.patientSpot : SPAWN);
    const spot = near[0];
    const f = this.grid.field(spot);
    const at = (d: number) => near.filter(t => f[t] === d);
    const aide = at(1)[0] ?? spot;
    const camera = at(2).at(-1) ?? aide;
    m.spot = spot;
    m.beds = this.ministerPlan === 'borrow' ? [...at(2), ...at(3)].filter(t => t !== camera).slice(0, 2) : [];
    [spot, camera, aide].forEach((t, n) => { m.crew[n].target = t; });
  }

  private judgePhoto(m: Minister): PhotoOutcome {
    if (m.slipped) return 'slipped';
    if (this.ministerPlan === 'borrow') return 'staged';
    if (this.ministerPlan === 'hide') return this.rnd() < this.balance.hideExposed ? 'exposed' : 'empty';
    const waiting = [...this.patients.values()].filter(p => p.state === 'queue' && p.need !== 'reception');
    const flaws = [
      waiting.filter(p => p.seat < 0).length >= 3,
      waiting.some(p => p.urgency === 3 && p.waited > 60),
      this.litter.length >= this.balance.litterFinding,
      [...this.staff.values()].some(s => s.room && s.energy < this.balance.exhaustedBelow),
    ].filter(Boolean).length;
    return flaws > 1 ? 'disaster' : flaws ? 'meh' : 'shiny';
  }

  private takePhoto(m: Minister) {
    const outcome = this.judgePhoto(m);
    const room = this.rooms.find(r => r.id === m.room);
    this.changeReputation(PHOTOS[outcome].reputation);
    if (this.ministerPlan === 'borrow') this.attention += this.balance.attentionPerBeds;
    m.phase = 'leaving';
    m.timer = 0;
    for (const v of m.crew) v.target = EXIT;
    this.ministerPlan = 'real';
    this.events.push({ type: 'cue', cue: 'camera' }, { type: 'photo', result: { outcome, room: room ? ROOMS[room.type].name : 'Eingang' } });
  }

  private advanceDay(dt: number) {
    if (this.stressTarget) {
      while (this.patients.size < this.stressTarget) this.spawnPatient();
    } else if ((this.spawnIn -= dt) <= 0) {
      this.spawnPatient();
      this.spawnIn = ((12 - this.reputation * 0.075) * (0.6 + this.rnd() * 0.8)) / this.balance.arrivals;
    }
    if ((this.announceIn -= dt) <= 0) {
      this.announceIn = 22 + this.rnd() * 18;
      // die örtlichen Durchsagen sind wenige und kommen dafür dreimal so oft
      const { lines } = this.setting;
      this.announce(this.pick([...IDLE_ANNOUNCEMENTS, ...lines, ...lines, ...lines]));
    }
    if ((this.dayTime += dt) >= this.balance.dayLength) {
      this.dayTime -= this.balance.dayLength;
      this.day++;
      if (!this.stressTarget) {
        const costs = this.dailyCosts();
        this.money -= costs;
        this.quarter.costs += costs;
        if ((this.day - 1) % this.balance.quarterDays === 0) {
          this.events.push({ type: 'quarter', report: this.quarter });
          this.quarter = newQuarter(this.quarter.number + 1);
          this.callElection();
        }
      }
      if ((this.day - 1) % (this.setting.shortage?.days ?? 1) === 0) this.refreshCandidates();
      if (!this.stressTarget && this.day % this.balance.ministerEvery === this.balance.ministerDay) {
        this.ministerIn = this.balance.ministerNotice;
        this.announce(this.setting.ministry ? 'Hoher Besuch: Das Ministerium besucht sich heute selbst. Es freut sich auf ein Kennenlernen.'
          : 'Hoher Besuch: Das Ministerium kommt zum Eröffnen. Was eröffnet wird, findet sich vor Ort.');
        this.events.push({ type: 'minister' });
      }
      const next = DISEASE_IDS.find(id => this.diseaseDay(id) === this.day + 1);
      const news = next && DISEASES[next].news;
      if (news && !this.stressTarget) {
        this.announce(news);
        this.announceIn = Math.max(this.announceIn, 15);
      }
    }
  }

  dailyCosts() {
    let sum = this.rooms.length * this.balance.roomUpkeep;
    for (const s of this.staff.values()) if (!s.quitting) sum += s.salary * this.balance.salaryFactor;
    return Math.round(sum);
  }

  /** Ziele dieser Klinik mit aktuellem Stand */
  goals(): { kind: GoalKind; target: number; value: number; done: boolean }[] {
    const values: Record<GoalKind, number> = {
      cured: this.cured, kassa: this.curedKassa, clean: this.cleanVisits, reforms: this.reforms, reputation: this.reputation, money: this.money,
    };
    return (Object.entries(this.setting.goals) as [GoalKind, number][]).map(([kind, target]) =>
      ({ kind, target, value: values[kind], done: values[kind] >= target }));
  }

  private checkGoals() {
    if (this.stressTarget) return;
    if (this.money < this.balance.bankruptAt) {
      this.over = true;
      this.events.push({ type: 'bankrupt' });
    } else if (!this.won && this.goals().every(g => g.done)) {
      this.won = true;
      this.events.push({ type: 'won' });
    }
  }

  private updateStaff(s: Staff, dt: number) {
    if (!s.room && s.breakSeat < 0 && !s.quitting) {
      if (s.role === 'janitor') this.updateJanitor(s, dt);
      if (!s.chore && s.lean <= 0 && s.breakSeat < 0 && this.wantsBreak(s, 60)) this.startBreak(s);
      if (s.target < 0) {
        const spots = this.grid.corridorBy(SPAWN);
        s.target = spots[Math.min(spots.length - 1, 4 + ((this.rnd() * 30) | 0))] ?? SPAWN;
      }
    }
    const arrived = this.walk(s, dt * 1.25);
    if (s.quitting) {
      if (arrived) this.staff.delete(s.id);
      return;
    }
    if (s.breakSeat >= 0) {
      if (!arrived) return;
      const lounge = this.rooms.find(r => r.layout.seats.includes(s.breakSeat));
      s.energy = Math.min(100, s.energy + dt * this.balance.restLounge * (1 + 0.5 * (lounge?.comfort ?? 0)));
      if (s.energy >= 97) {
        s.breakSeat = -1;
        s.target = -1;
        s.strain = 0;
        this.assignIn = 0;
      }
      return;
    }
    // Verschnaufen zwischendurch hilft ein wenig
    if (!s.work && !this.rooms.find(r => r.id === s.room)?.patient) s.energy = Math.min(100, s.energy + dt * this.balance.restIdle);
  }

  private wantsBreak(s: Staff, idleBelow = 0): boolean {
    if (s.sendBreak) return true;
    return this.breakRule !== 'never' && s.energy < Math.max(idleBelow, BREAK_RULES[this.breakRule].below);
  }

  /** false, wenn es keinen freien Platz gibt */
  private startBreak(s: Staff): boolean {
    const taken = new Set([...this.staff.values()].map(o => o.breakSeat));
    const seat = this.rooms.filter(r => r.type === 'lounge').flatMap(r => r.layout.seats).find(t => !taken.has(t));
    if (seat === undefined) return false;
    s.breakSeat = seat;
    s.target = seat;
    s.sendBreak = false;
    return true;
  }

  /** Zwischen zwei Patienten: Pause oder Kündigung? true, wenn der Posten verlassen wurde */
  private offDuty(room: Room, s: Staff): boolean {
    const wants = this.wantsBreak(s);
    if (wants && this.startBreak(s)) {
      s.room = 0;
      room.staff = 0;
      this.assignIn = 0;
      return true;
    }
    if (wants && !this.rooms.some(r => r.type === 'lounge')) {
      this.warn('lounge', 'Das Personal sucht den Pausenraum. Es gibt keinen. Es sucht trotzdem weiter.');
    }
    if (s.strain < this.balance.quitAfter) return false;
    s.quitting = true;
    s.sendBreak = false;
    s.room = 0;
    s.target = EXIT;
    room.staff = 0;
    this.assignIn = 0;
    this.quarter.quit++;
    this.changeReputation(-2);
    this.announce(`${s.name} ${this.pick(RESIGNATIONS)}`);
    this.events.push({ type: 'cue', cue: 'slam' });
    return true;
  }

  /** Schickt jemanden nach dem aktuellen Patienten in die Pause */
  sendToBreak(staffId: number) {
    const s = this.staff.get(staffId);
    if (s && !s.quitting && s.breakSeat < 0) s.sendBreak = true;
  }

  private placeReceptionQueue() {
    const desks = this.rooms.filter(r => r.type === 'reception');
    const q = this.queues.reception;
    for (let i = 0; i < q.length; i++) {
      const p = this.patients.get(q[i])!;
      const spots = this.grid.corridorBy(desks.length ? desks[i % desks.length].layout.patientSpot : SPAWN);
      p.target = spots[((i / (desks.length || 1)) | 0) % spots.length] ?? SPAWN;
    }
  }

  private updatePatient(p: Patient, dt: number) {
    if (p.outcome === 'died') {
      p.px = p.x;
      p.py = p.y;
      if ((p.slip -= dt) > 0) return;
      this.releaseSeat(p);
      this.patients.delete(p.id);
      return;
    }
    if (p.state === 'queue') {
      if (p.need !== 'reception') {
        if (this.hiding) {
          // möglichst weit weg von der Kamera
          const far = this.grid.corridorBy(this.minister!.spot);
          this.releaseSeat(p);
          p.target = far[Math.max(0, far.length - 1 - (p.id % 8))];
        } else if (p.seat < 0 && this.freeSeats.length) {
          const n = (this.rnd() * this.freeSeats.length) | 0;
          p.seat = this.freeSeats[n];
          this.freeSeats[n] = this.freeSeats[this.freeSeats.length - 1];
          this.freeSeats.pop();
          p.target = p.seat;
        } else if (p.target < 0) {
          p.target = this.pick(this.grid.corridorBy(SPAWN)) ?? SPAWN;
        }
      }
      if (!this.stressTarget) {
        this.updateWaiting(p, dt);
        if (p.state === 'queue' && p.triaged && (p.trashIn -= dt) <= 0) {
          p.trashIn = this.untilTrash();
          this.dispose(p);
        }
      }
    }
    if (p.state === 'leaving' && p.teeth === 'loose') this.updateTeeth(p, dt);
    const arrived = this.walk(p, dt);
    if (arrived && p.state === 'called') p.state = 'inRoom';
    else if (arrived && p.state === 'leaving' && !p.lostTeeth) this.patients.delete(p.id);
  }

  /** Geduld, Preisschock und Verschlechterung während des Wartens */
  private updateWaiting(p: Patient, dt: number) {
    p.waited += dt;
    this.updateApproval(p, dt);
    if (!p.isPrivate && !p.willPay && this.wahlOnly.has(p.need)) {
      this.lost++;
      this.changeReputation(-0.5);
      this.giveUp(p, 'priced', 'Wie viel?!', 'Um das Geld werde ich lieber von selbst gesund.');
      return;
    }
    p.postponeIn = Math.max(0, p.postponeIn - dt);
    const seated = p.seat >= 0 && p.tile === p.seat;
    const annoyed = p.disease !== 'ohrwurm' && this.hummers.some(h => h.state === 'queue' && Math.hypot(h.x - p.x, h.y - p.y) <= this.balance.humRange);
    if (annoyed && p.patience < 60) p.thought = 'Wenn das noch einmal von vorn losgeht, summe ich zurück.';
    let near = 0;
    for (const l of this.litter) if (Math.hypot((l.tile % W) - p.x, ((l.tile / W) | 0) - p.y) <= this.balance.litterRange) near++;
    if (near > 2 && p.patience < 60) p.thought = 'Am Boden klebt etwas. Ich glaube, es bin inzwischen ich.';
    // wer dringend Hilfe braucht, geht nicht so leicht
    p.patience -= dt * (seated ? this.balance.drainSeated : this.balance.drainStanding) * (p.isPrivate ? 1.25 : 1) * (p.urgency === 3 ? 0.6 : 1) * (annoyed ? this.balance.humFactor : 1) * (1 + this.balance.litterDrain * Math.min(4, near));
    if (p.patience <= 0) {
      this.lost++;
      this.changeReputation(-this.balance.angryReputation);
      this.giveUp(p, 'angry', 'Mir reicht’s!', 'Das gibt einen Stern. Und den nur fürs Parken.');
      return;
    }
    if ((p.decline += dt) < this.balance.declineAfter[p.urgency]) return;
    p.decline = 0;
    if (p.urgency < 3) {
      p.urgency = (p.urgency + 1) as Urgency;
      p.thought = 'Beim Reinkommen ging es mir noch besser.';
      return;
    }
    if (this.mortal && !this.transferBeds) {
      this.die(p);
      return;
    }
    this.lost++;
    this.changeReputation(-3);
    if (this.mortal && this.transferBeds === 1) this.announce('Das Nachbarspital ist bis Quartalsende voll. Dringende Fälle sind ab sofort selbst zu behandeln. So war das ursprünglich auch gedacht.');
    else this.warn('transfer', 'Ein dringender Fall wurde verlegt. Das andere Spital hat einen schöneren Gang zum Warten.');
    this.giveUp(p, 'transferred', 'Verlegt!', 'Man bringt mich in ein anderes Spital. Dort fange ich wieder hinten an.');
  }

  /** So viele dringende Fälle nimmt das Nachbarspital in diesem Quartal noch */
  get transferBeds(): number {
    return Math.max(0, this.balance.transferBeds - this.quarter.transferred);
  }

  /** Zu lange gewartet, und das Nachbarspital ist voll */
  private die(p: Patient) {
    this.lost++;
    this.deathCases++;
    this.changeReputation(-this.balance.deathReputation);
    if (!this.inspector) this.attention += this.balance.attentionPerDeath;
    const q = this.queues[p.need];
    q.splice(q.indexOf(p.id), 1);
    this.leave(p, 'died', this.pick(p.isPrivate ? DEATH_QUIPS_PRIVATE : DEATH_QUIPS));
    p.slip = this.balance.dyingTime;
    this.events.push({ type: 'cue', cue: 'ghost' });
    const n = ticketOf(p);
    this.remind('death', 12, () => this.announce(p.approval === 'pending'
      ? `Für Nummer ${n} ist soeben die Bewilligung eingetroffen.`
      : this.pick(DEATH_ANNOUNCEMENTS).replaceAll('{n}', String(n)).replaceAll('{next}', String(n + 1))));
  }

  private giveUp(p: Patient, outcome: Patient['outcome'], shout: string, thought: string) {
    const q = this.queues[p.need];
    q.splice(q.indexOf(p.id), 1);
    this.events.push({ type: 'float', x: p.x, y: p.y, text: shout, tone: 'bad', cue: 'angry' });
    this.leave(p, outcome, thought);
  }

  /** Bewegt die Figur Richtung Ziel; true, sobald sie dort steht */
  private walk(a: Patient | Staff | Inspector | Visitor, dt: number): boolean {
    a.px = a.x;
    a.py = a.y;
    if (a.slip > 0) {
      a.slip = Math.max(0, a.slip - dt);
      return false;
    }
    if (a.target < 0) return false;
    let dist = this.balance.walkSpeed * dt;
    while (dist > 0) {
      if (a.next < 0) {
        const cx = a.tile % W;
        const cy = (a.tile / W) | 0;
        if (a.tile === a.target && a.x === cx && a.y === cy) return true;
        a.next = a.tile === a.target ? a.tile : this.nextStep(a);
        if (a.next < 0) return false;
      }
      const dx = (a.next % W) - a.x;
      const dy = ((a.next / W) | 0) - a.y;
      const len = Math.hypot(dx, dy);
      if (len <= dist) {
        a.x = a.next % W;
        a.y = (a.next / W) | 0;
        a.tile = a.next;
        a.next = -1;
        dist -= len;
        if (this.litter.length || this.wet.length) this.stepOn(a);
        if (a.slip > 0) return false;
        if (a.tile === a.target) return true;
      } else {
        a.x += (dx / len) * dist;
        a.y += (dy / len) * dist;
        dist = 0;
      }
    }
    return false;
  }

  private nextStep(a: Agent): number {
    const f = this.grid.field(a.target);
    const here = f[a.tile];
    if (here < 0) return -1;
    // Startrichtung hängt von Figur und Feld ab, damit nicht alle im Gänsemarsch gehen
    for (let n = 0; n < 4; n++) {
      const j = this.grid.neighbour(a.tile, (n + a.id + a.tile) % 4);
      if (j >= 0 && f[j] >= 0 && f[j] < here) return j;
    }
    return -1;
  }

  /** Position des nächsten Patienten in der Schlange oder -1. Am Empfang gilt immer die Ankunft. */
  private chooseNext(room: Room, q: number[]): number {
    let best = -1;
    let bestRank = -1;
    for (let i = 0; i < q.length; i++) {
      const p = this.patients.get(q[i])!;
      if (!this.callable(room, p)) continue;
      if (room.type === 'reception' || this.order === 'arrival') return i;
      const rank = this.order === 'urgency' ? p.urgency : Number(p.isPrivate);
      if (rank > bestRank) { best = i; bestRank = rank; }
    }
    return best;
  }

  private callNext(room: Room) {
    const q = this.queues[room.type];
    const n = this.chooseNext(room, q);
    if (n < 0) return;
    const chosen = this.patients.get(q[n])!;
    if (chosen.disease === 'aufschieberitis' && room.type !== 'reception' && !this.stressTarget
      && chosen.postponed < this.balance.postponeMax && this.rnd() < this.balance.postponeChance) {
      chosen.postponed++;
      chosen.postponeIn = this.balance.postponeFor;
      chosen.thought = 'Jetzt? Nein, nehmen Sie ruhig jemand anderen. Ich sammle mich noch.';
      this.events.push({ type: 'float', x: chosen.x, y: chosen.y, text: 'Später!', tone: 'bad' });
      return;
    }
    if (n > 0 && this.order === 'wallet' && this.patients.get(q[n])!.isPrivate) {
      let skippedAny = false;
      let urgentSkipped = false;
      for (let i = 0; i < Math.min(n, 6); i++) {
        const skipped = this.patients.get(q[i])!;
        // wer ohnehin noch auf den Stempel wartet, wurde nicht übergangen
        if (!this.callable(room, skipped)) continue;
        skippedAny = true;
        skipped.patience -= 4;
        skipped.thought = 'Bin ich Luft? Kassenluft?';
        urgentSkipped ||= skipped.urgency === 3;
      }
      if (skippedAny && !this.stressTarget) {
        this.changeReputation(urgentSkipped ? -0.6 : -0.2);
        this.skips++;
        if (!this.inspector) this.attention += this.balance.attentionPerSkip;
      }
    }
    const p = this.patients.get(q.splice(n, 1)[0])!;
    this.releaseSeat(p);
    p.state = 'called';
    p.target = room.layout.patientSpot;
    room.patient = p.id;
    room.timer = 0;
  }

  /** Kassenkontingent im Quartal: wächst mit der Zahl der Fachgebiete */
  kassaQuota(): { full: number; half: number } {
    const fields = new Set(this.rooms.filter(r => ROOMS[r.type].role && r.type !== 'reception' && r.type !== 'gp').map(r => r.type)).size;
    const extra = Math.max(0, fields - 3) * this.balance.kassaPerField;
    return { full: this.balance.kassaFull + extra, half: this.balance.kassaHalf + extra };
  }

  /** Dauer der laufenden Behandlung bei normalem Tempo */
  durationOf(room: Room): number {
    const slow = room.type === 'reception' && this.patients.get(room.patient)?.disease === 'passwortschwund';
    return ROOMS[room.type].duration * (slow ? this.balance.forgetfulFactor : 1) * (room.type === 'reception' ? this.balance.receptionFactor : 1);
  }

  private updateRoom(room: Room, dt: number) {
    const s = this.staff.get(room.staff);
    if (!s) return;
    if (!room.patient) {
      if (this.offDuty(room, s) || (this.speeching && room.type !== 'reception')) return;
      this.callNext(room);
    }
    const p = this.patients.get(room.patient);
    if (!p || p.state !== 'inRoom' || s.tile !== room.layout.staffSpot || s.next >= 0) return;
    if (!this.stressTarget) {
      s.energy = Math.max(0, s.energy - dt * this.balance.drainWorking);
      if (s.energy < this.balance.exhaustedBelow) s.strain += dt;
    }
    const before = room.timer / this.durationOf(room);
    room.timer += dt * s.speed * (1 - 0.4 * tiredness(s));
    if (room.type === 'teeth' && !before) this.events.push({ type: 'cue', cue: 'drill' });
    if (room.type === 'ego') {
      const now = room.timer / this.durationOf(room);
      for (const step of EGO_STEPS) if (before < step.at && now >= step.at) this.events.push({ type: 'cue', cue: step.cue });
    }
    if (room.timer >= this.durationOf(room)) this.finish(room, p, s);
  }

  private finish(room: Room, p: Patient, s: Staff) {
    room.patient = 0;
    room.timer = 0;
    room.treated++;
    const skill = Math.max(0, s.skill - 0.4 * tiredness(s));
    if (room.type === 'reception') {
      p.triaged = true;
      p.thought = 'Ich habe jetzt eine Nummer. Es ist eine Kommazahl.';
      const fee = p.isPrivate ? 0 : this.balance.receptionFee;
      if (fee) {
        this.money += fee;
        this.quarter.reformMoney += fee;
        this.events.push({ type: 'float', x: p.x, y: p.y, text: `+${euro(fee)}`, tone: 'good', cue: 'cash' });
      }
      this.enqueue(p, 'gp');
      return;
    }
    if (room.type === 'gp') {
      this.earn(room, p, this.balance.diagnosisFee, false);
      if (this.rnd() < 0.6 + 0.4 * skill + 0.1 * room.comfort) {
        const d = DISEASES[p.disease];
        p.diagnosed = true;
        p.thought = room.mode === 'wahl' && !p.isPrivate
          ? `${euro(this.balance.diagnosisFee * this.balance.wahlFactor)} bezahlt, ${euro(this.balance.diagnosisFee * this.balance.wahlRefund)} kommen zurück. Per Post. Irgendwann.`
          : `${d.name}? Klingt teuer.`;
        this.enqueue(p, d.room);
        if (d.approval && !p.isPrivate && !this.stressTarget) {
          p.approval = 'pending';
          p.approvalIn = this.processingTime();
          if (room.mode === 'kassa') p.thought = 'Meine Behandlung liegt jetzt bei der Kassa. Auf einem Stapel. Unter einem Stapel.';
        }
        if (!this.rooms.some(r => r.type === d.room)) {
          this.warn(d.room, `Diagnose ${d.name}, aber es fehlt der Raum „${ROOMS[d.room].name}“.`);
        } else if (!this.hasRole(ROOMS[d.room].role!)) {
          this.warn(d.room, `„${ROOMS[d.room].name}“ steht leer. Gesucht wird: ${ROLES[ROOMS[d.room].role!].name}.`);
        }
      } else {
        p.thought = 'Die Diagnose war nur ein Hm. Abgerechnet wurde trotzdem.';
        this.enqueue(p, 'gp');
      }
      return;
    }
    const d = DISEASES[p.disease];
    this.earn(room, p, d.fee, true);
    if (this.rnd() < 0.75 + 0.25 * skill - 0.2 * tiredness(s) + 0.1 * room.comfort - 0.05 * (p.urgency - 1)) {
      this.cured++;
      if (!p.isPrivate && room.mode === 'kassa') this.curedKassa++;
      this.changeReputation(p.patience > 50 ? 1.5 : 0.8);
      this.leave(p, 'cured', d.cured);
      if (room.type === 'teeth') this.fitTeeth(p, room);
    } else {
      this.lost++;
      this.changeReputation(-1);
      this.events.push({ type: 'float', x: p.x, y: p.y - 0.6, text: 'Hoppla.', tone: 'bad', cue: 'oops' });
      this.leave(p, 'failed', d.failed);
    }
  }

  /** Festsitzend ist, was die Kassa nicht zahlt */
  private fitTeeth(p: Patient, room: Room) {
    p.teeth = p.isPrivate || room.mode === 'wahl' ? 'fixed' : 'loose';
    if (p.teeth === 'fixed') return;
    p.thought = DENTURE_QUIPS.cured;
    if (!this.stressTarget && this.rnd() < this.balance.sneezeChance) p.sneezeIn = 0.4 + this.rnd() * 2;
  }

  /** Wer zahlt was? Gleiche Leistung, drei verschiedene Rechnungen. */
  private earn(room: Room, p: Patient, tariff: number, treatment: boolean) {
    const q = this.quarter;
    let amount = tariff;
    let free = 'Händedruck';
    if (p.isPrivate) {
      amount = Math.round(tariff * this.balance.privateFactor);
      q.fromInsurance += amount;
    } else if (room.mode === 'wahl') {
      amount = Math.round(tariff * this.balance.wahlFactor);
      q.fromWahl += amount;
    } else {
      if (treatment) {
        const quota = this.kassaQuota();
        q.kassaCases++;
        if (q.kassaCases > quota.half) amount = 0;
        else if (q.kassaCases > quota.full) amount = Math.round(tariff / 2);
        if (!this.stressTarget) {
          if (q.kassaCases === quota.full) this.announce('Das Kassenkontingent ist ausgeschöpft. Ab jetzt gibt es den halben Tarif und volles Verständnis.');
          if (q.kassaCases === quota.half) this.announce('Die Kassa zahlt bis Quartalsende nur noch mit einem Händedruck. Er ist feucht.');
        }
      }
      q.unpaid += tariff - amount;
      if (treatment && p.approval === 'pending') {
        this.riskCases++;
        if (!this.inspector) this.attention += this.balance.attentionPerRisk;
        if (this.rnd() >= this.balance.riskPaid) {
          q.denied += amount;
          amount = 0;
          free = 'Nicht bewilligt';
        }
      }
      q.fromKassa += amount;
    }
    this.money += amount;
    room.earned += amount;
    this.events.push({ type: 'float', x: p.x, y: p.y, text: amount ? `+${euro(amount)}` : free, tone: amount ? 'good' : 'bad', cue: amount >= 700 ? 'cashBig' : amount ? 'cash' : 'handshake' });
  }
}

/** Wartenummer auf dem Zettel */
export const ticketOf = (p: Patient) => (p.id % 98) + 1;

/** 0 = fit, 1 = völlig erschöpft */
const tiredness = (s: Staff) => Math.max(0, 1 - s.energy / BALANCE.tiredBelow);

const euro = (n: number) => `${Math.round(n)} €`;
const no = (reason: string): BuildResult => ({ ok: false, reason });
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
