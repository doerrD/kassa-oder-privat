import { version } from '../../package.json';
import {
  APPROVAL_RULES, BALANCE, BREAK_RULES, CLEANLINESS, DISEASE_IDS, DISEASES, FINDINGS, lisp, MINISTER_PLANS, PHOTOS, QUEUE_ORDERS, ROLES, ROOM_MODES, ROOM_ORDER, ROOMS, URGENCY,
  type ApprovalRule, type BreakRule, type MinisterPlan, type QueueOrder, type Role, type RoomMode, type RoomType,
} from '../sim/content';
import { CAMPAIGN, CLINICS, gradeFor, GRADES, isUnlocked, type CampaignId, type GoalKind, type Grade } from '../sim/campaign';
import { REFORMS, type ReformId } from '../sim/reforms';
import type { Level, Sound } from '../audio/sound';
import { readProgress, slotInfo, SLOTS, writeGentle, type SaveInfo, type Slot } from '../save';
import type { Selection } from '../render/renderer';
import type { InspectionResult, Patient, PhotoResult, QuarterReport, Simulation, Staff } from '../sim/simulation';

export type StartMode = 'empty' | 'furnished' | 'stress' | `clinic:${CampaignId}`;
type Tab = 'clinic' | 'build' | 'staff' | 'kassa';

export interface UiHost {
  sim: Simulation;
  speed: number;
  selection: Selection;
  buildType: RoomType | 'bin' | null;
  /** es läuft eine Partie, zu der man zurückkehren kann */
  playing: boolean;
  sound: Sound;
  start(mode: StartMode): void;
  save(slot: Slot): boolean;
  load(slot: Slot): boolean;
  exportSave(): void;
  importSave(done: (ok: boolean) => void): void;
  chooseRoom(type: RoomType | 'bin'): void;
  /** Bild derer, die in diesem Raum behandelt werden */
  portrait(type: RoomType): string | null;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const euro = (n: number) => `${Math.round(n).toLocaleString('de-DE')}&nbsp;€`;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const GOALS: Record<GoalKind, (n: number) => string> = {
  cured: n => `${n} Patienten heilen`,
  kassa: n => `${n} Patienten auf Kassa heilen`,
  money: n => `${euro(n)} auf dem Konto`,
  reputation: n => `Ruf von ${n} %`,
  clean: n => (n === 1 ? 'Einen Prüfbesuch ohne Beanstandung' : `${n} Prüfbesuche ohne Beanstandung`),
  reforms: n => `${n} Reformen überstehen`,
};
const medal = (g: Grade) => `<span class="medal g${g}" role="img" aria-label="${GRADES[g]}">${'★'.repeat(g)}</span>`;
const stars = (skill: number) => '★'.repeat(Math.max(1, Math.round(skill * 5))).padEnd(5, '☆');

/** ihr Können spielt keine Rolle, nur das Tempo */
const unskilled = (r: Role) => r === 'receptionist' || r === 'janitor';

export class Ui {
  private tab: Tab = 'clinic';
  private html = new Map<string, string>();
  private hintUntil = 0;
  private readAloud = false;
  /** Dialoge, die warten, bis der aktuelle geschlossen ist */
  private pending: string[] = [];
  private resumeSpeed = 1;
  /** belegter Platz, dessen Überschreiben noch bestätigt werden muss */
  private overwrite: Slot | null = null;

  constructor(private host: UiHost) {
    document.addEventListener('click', e => {
      const b = (e.target as Element).closest<HTMLElement>('[data-do]');
      if (b) this.act(b.dataset.do!, b.dataset.arg ?? '');
    });
    // Startdialog lässt sich nicht wegdrücken, bevor eine Wahl getroffen ist
    $('dialog').addEventListener('cancel', e => e.preventDefault());
  }

  private act(action: string, arg: string) {
    const { host } = this;
    const { sim } = host;
    const n = Number(arg);
    switch (action) {
      case 'speed': host.speed = n; break;
      case 'tab': this.tab = arg as Tab; break;
      case 'room': host.chooseRoom(arg as RoomType | 'bin'); break;
      case 'hire': sim.hire(n); host.sound.play('hire'); break;
      case 'fire': sim.fire(n); host.sound.play('slam'); host.selection = null; break;
      case 'sell': sim.sell(n); host.sound.play('demolish'); host.selection = null; break;
      case 'unbin': sim.removeBin(n); host.sound.play('demolish'); host.selection = null; break;
      case 'nudge': sim.nudge(n); break;
      case 'close': host.selection = null; break;
      case 'open': sim.openClinic(); break;
      case 'order': sim.order = arg as QueueOrder; break;
      case 'breaks': sim.breakRule = arg as BreakRule; break;
      case 'break': sim.sendToBreak(n); break;
      case 'pick': host.selection = { kind: 'staff', id: n }; break;
      case 'rule': sim.approvalRule = arg as ApprovalRule; break;
      case 'fax': sim.refax(n); host.sound.play('fax'); break;
      case 'risk': sim.allowRisk(n); break;
      case 'cake': sim.offerCake(); break;
      case 'ballot': this.showBallot(); break;
      case 'vote': {
        const winner = sim.vote(arg as ReformId);
        if (!winner) return;
        host.sound.play('stamp');
        this.showElected(winner, winner === arg);
        break;
      }
      case 'plan': sim.planMinister(arg as MinisterPlan); this.act('dismiss', ''); return;
      case 'mode': {
        const [id, mode] = arg.split(':');
        sim.setMode(Number(id), mode as RoomMode);
        break;
      }
      case 'mute': host.sound.update({ muted: !host.sound.settings.muted }); break;
      case 'effects': host.sound.update({ effects: n as Level }); host.sound.play('cash'); break;
      case 'music': host.sound.update({ music: n as Level }); break;
      case 'voice':
        this.readAloud = !this.readAloud;
        if (!this.readAloud) window.speechSynthesis?.cancel();
        break;
      case 'gentle':
        sim.mortal = !sim.mortal;
        writeGentle(!sim.mortal);
        break;
      case 'reload': location.reload(); return;
      case 'menu': this.showStart(); break;
      case 'campaign': this.showCampaign(); break;
      case 'briefing': this.showBriefing(arg as CampaignId); break;
      case 'saves': this.overwrite = null; this.showSaves(); break;
      case 'save': {
        const slot = arg as Slot;
        if (slotInfo(slot) && this.overwrite !== slot) {
          this.overwrite = slot;
          this.showSaves('Platz ist belegt. Nochmals klicken zum Überschreiben.');
        } else {
          this.overwrite = null;
          this.showSaves(host.save(slot) ? 'Gespeichert. In dreifacher Ausfertigung.' : 'Speichern nicht möglich. Der Browser verweigert die Annahme. Sichere die Partie als Datei.');
        }
        break;
      }
      case 'load': this.loaded(host.load(arg as Slot)); break;
      case 'export': host.exportSave(); break;
      case 'import': host.importSave(ok => this.loaded(ok)); break;
      case 'start': this.pending = []; $<HTMLDialogElement>('dialog').close(); host.start(arg as StartMode); this.tab = host.sim.rooms.length > 3 ? 'clinic' : 'build'; break;
      case 'dismiss': {
        $<HTMLDialogElement>('dialog').close();
        const next = this.pending.shift();
        if (next) this.dialog(next);
        else host.speed = this.resumeSpeed;
        break;
      }
    }
    this.update();
  }

  private loaded(ok: boolean) {
    if (!ok) return this.showSaves('Dieser Spielstand ist unleserlich. Vermutlich ärztliche Handschrift.');
    this.pending = [];
    this.tab = 'clinic';
    $<HTMLDialogElement>('dialog').close();
    this.update();
  }

  /** Schreibt nur bei Änderungen ins DOM, damit Klicks und Fokus nicht verloren gehen */
  private set(id: string, html: string) {
    if (this.html.get(id) === html) return;
    this.html.set(id, html);
    const el = $(id);
    const active = document.activeElement as HTMLElement | null;
    const focus = active && el.contains(active) ? [active.dataset.do, active.dataset.arg ?? ''] : null;
    el.innerHTML = html;
    if (focus) [...el.querySelectorAll<HTMLElement>('[data-do]')].find(b => b.dataset.do === focus[0] && (b.dataset.arg ?? '') === focus[1])?.focus();
  }

  update() {
    const { sim, speed } = this.host;
    const stat = (label: string, value: string, bad = false) =>
      `<span class="stat"><span class="label">${label}</span><b class="${bad ? 'bad' : ''}">${value}</b></span>`;
    this.set('stats', `
      <h1>Kassa oder <em>Privat?</em></h1>
      ${stat('Konto', euro(sim.money), sim.money < 0)}
      ${stat('Tag', String(sim.day))}
      ${stat('Ruf', `${Math.round(sim.reputation)} %`, sim.reputation < 25)}
      ${stat('Geheilt', String(sim.cured))}
      ${stat('Im Haus', String(sim.patients.size))}
      <span class="speeds" role="group" aria-label="Geschwindigkeit">
        ${[[0, 'Pause'], [1, '1×'], [2, '2×'], [4, '4×']].map(([v, l]) => `<button data-do="speed" data-arg="${v}" aria-pressed="${speed === v}">${l}</button>`).join('')}
        <button data-do="mute" title="Taste M">${this.host.sound.settings.muted ? 'Ton an' : 'Ton aus'}</button>
        <button data-do="menu">Menü</button>
      </span>`);

    const pending = sim.pendingApprovals().length;
    const tabs: [Tab, string][] = [['clinic', 'Klinik'], ['build', 'Bauen'], ['staff', 'Personal'], ['kassa', `Kassa${pending ? ` (${pending})` : ''}`]];
    this.set('tabs', tabs.map(([id, l]) => `<button data-do="tab" data-arg="${id}" aria-selected="${this.tab === id}" role="tab">${l}</button>`).join(''));
    this.set('panel', this.tab === 'clinic' ? this.clinicPanel() : this.tab === 'build' ? this.buildPanel() : this.tab === 'staff' ? this.staffPanel() : this.kassaPanel());
    this.updateInspector();
    if (this.hintUntil && performance.now() > this.hintUntil) this.hint(null);
  }

  /** Tag, ab dem die zugehörige Krankheit auftritt; 0, wenn sie schon da ist, Infinity, wenn sie hier nie kommt */
  private arrivesOn(type: RoomType): number {
    const { sim } = this.host;
    const id = DISEASE_IDS.find(d => DISEASES[d].room === type);
    const day = id ? sim.diseaseDay(id) : 0;
    return day > sim.day ? day : 0;
  }

  private levels(kind: 'effects' | 'music', label: string): string {
    const { settings } = this.host.sound;
    const current = settings.muted ? 0 : settings[kind];
    return `<div class="levels" role="group" aria-label="${label}"><span>${label}</span>${['Aus', 'Leise', 'Laut'].map((l, i) =>
      `<button data-do="${kind}" data-arg="${i}" aria-pressed="${current === i}">${l}</button>`).join('')}</div>`;
  }

  private clinicPanel(): string {
    const { sim } = this.host;
    const done = (ok: boolean, text: string) => `<li class="${ok ? 'done' : ''}">${text}</li>`;
    const has = (t: RoomType) => sim.rooms.some(r => r.type === t);
    const staffed = (r: Role) => sim.hasRole(r);
    const missing = sim.missingToOpen();
    const treatments = sim.knownDiseases().map(d => DISEASES[d].room);
    const opening = sim.open ? '' : `
      <h2>Vor der Eröffnung</h2>
      <ul class="todo">
        ${done(has('reception'), 'Empfang bauen')}
        ${done(has('gp'), 'Sprechzimmer bauen')}
        ${done(staffed('receptionist'), 'Empfangskraft einstellen')}
        ${done(staffed('doctor'), 'Arzt oder Ärztin einstellen')}
        ${done(has('waiting'), 'Wartebereich bauen (empfohlen)')}
        ${done(has('lounge'), 'Pausenraum bauen (empfohlen)')}
        ${done(staffed('janitor'), 'Hausmeister/in einstellen (empfohlen)')}
        ${done(sim.bins.length > 0, 'Mülleimer aufstellen (empfohlen)')}
        ${treatments.map(t => done(has(t), `${ROOMS[t].name} bauen (empfohlen)`)).join('')}
      </ul>
      <button class="primary wide" data-do="open" ${missing.length ? 'disabled' : ''}>Klinik eröffnen</button>`;
    const queues = ROOM_ORDER.filter(t => ROOMS[t].role && (has(t) || sim.queues[t].length || !this.arrivesOn(t))).map(t =>
      `<dt>${ROOMS[t].name}</dt><dd>${sim.queues[t].length}${has(t) ? '' : ' (fehlt)'}</dd>`).join('');
    return `${opening}
      <h2>${sim.clinic === 'free' ? 'Ziel' : sim.setting.name}</h2>
      ${sim.clinic === 'free' ? '' : `<p><small>${sim.won ? 'Ziele erreicht. Du bleibst freiwillig.' : 'Alle Ziele müssen gleichzeitig erfüllt sein.'}</small></p>`}
      <ul class="todo">
        ${sim.goals().map(g => done(g.done, `${GOALS[g.kind](g.target)}${g.kind === 'cured' || g.kind === 'kassa' || g.kind === 'reforms' ? ` (${Math.min(g.value, g.target)})` : ''}`)).join('')}
      </ul>
      ${sim.clinic === 'free' || sim.won ? '' : `<p class="chance">${this.chance(sim.clinic, sim.day)}</p>`}
      <h2>Es warten</h2>
      <dl class="queues">${queues}</dl>
      ${this.neighbour()}
      ${this.visit()}
      <h2>Sauberkeit</h2>
      ${this.cleanliness()}
      <h2>Wer kommt zuerst dran?</h2>
      ${(Object.keys(QUEUE_ORDERS) as QueueOrder[]).map(o => `<label class="switch"><input type="radio" name="order" data-do="order" data-arg="${o}" ${sim.order === o ? 'checked' : ''}>
        <span>${QUEUE_ORDERS[o].name}<small>${QUEUE_ORDERS[o].note}</small></span></label>`).join('')}
      <h2>Nachbarspital</h2>
      <label class="switch"><input type="checkbox" data-do="gentle" ${sim.mortal ? '' : 'checked'}>
        <span>Ohne Todesfälle<small>Das Nachbarspital findet dann immer noch ein Bett.</small></span></label>
      <h2>Lautsprecher</h2>
      ${this.levels('effects', 'Geräusche')}
      ${this.levels('music', 'Musik')}
      <label class="switch"><input type="checkbox" data-do="voice" ${this.readAloud ? 'checked' : ''}>
        <span>Durchsagen vorlesen<small>Mit der Stimme deines Browsers.</small></span></label>
      <p><small>Laufende Kosten: ${euro(sim.dailyCosts())} pro Tag</small></p>`;
  }

  /** Warnung, bevor es ernst wird */
  private neighbour(): string {
    const { sim } = this.host;
    if (!sim.mortal) return '';
    const n = sim.transferBeds;
    return `<p><small>${n ? `Das Nachbarspital nimmt dieses Quartal noch ${n === 1 ? 'einen dringenden Fall' : `${n} dringende Fälle`}.`
      : '<b>Das Nachbarspital ist voll.</b> Wer dringend ist und zu lange wartet, stirbt.'}</small></p>`;
  }

  private visit(): string {
    const { sim } = this.host;
    if (!sim.minister && !sim.ministerIn) return '';
    const status = !sim.minister ? `Das Ministerium ist unterwegs. Plan: ${MINISTER_PLANS[sim.ministerPlan].name}.`
      : sim.minister.phase === 'arriving' ? 'Der Tross ist im Haus und winkt.'
        : sim.speeching ? '<b>Es wird geredet.</b> Bis dahin wird niemand zur Behandlung aufgerufen.' : 'Der Tross zieht ab. Das Band bleibt als Sondermüll zurück.';
    return `<h2>Hoher Besuch</h2><p><small>${status}</small></p>`;
  }

  private cleanliness(): string {
    const { sim } = this.host;
    const n = sim.litter.length;
    const missing = [sim.hasRole('janitor') ? '' : 'Es fehlt jemand mit Besen.', sim.bins.length ? '' : 'Es gibt keinen einzigen Mülleimer.'].filter(Boolean).join(' ');
    return `<p><small>${n ? `Am Boden ${n === 1 ? 'liegt 1 Stück' : `liegen ${n} Stück`} Müll. ` : ''}${CLEANLINESS.filter(c => n >= c.from).at(-1)!.text}${missing ? `<br><b>${missing}</b>` : ''}</small></p>`;
  }

  /** Welches Stethoskop ist noch drin? */
  private chance(id: CampaignId, day: number): string {
    const grade = gradeFor(id, day);
    const until = grade === 3 ? CLINICS[id].gold : CLINICS[id].silver;
    return `${medal(grade)} ${GRADES[grade]}${grade > 1 ? ` bis Tag ${until}` : ', ohne Eile'}`;
  }

  private kassaPanel(): string {
    const { sim } = this.host;
    const list = sim.pendingApprovals();
    const shown = list.slice(0, 5);
    // in Zehnerschritten, damit die Liste nicht dauernd neu aufgebaut wird
    const level = Math.min(100, Math.floor(sim.attention / 10) * 10);
    const mood = sim.inspector ? (sim.inspector.leaving ? 'Der Aktenkoffer verlässt das Haus.' : 'Es wird gerade geprüft. Lächeln!')
      : sim.visitIn > 0 ? 'Ein Prüfbesuch ist unterwegs.'
        : level < 40 ? 'Man hält deine Klinik für einen Tippfehler.'
          : level < 80 ? 'Jemand hat eine Mappe mit deinem Namen angelegt.' : 'Die Mappe liegt obenauf.';
    return `<h2>Quartal ${sim.quarter.number}, Tag ${((sim.day - 1) % sim.balance.quarterDays) + 1} von ${sim.balance.quarterDays}</h2>
      ${this.quota()}
      ${this.law()}
      <h2>Offene Bewilligungen</h2>
      ${shown.length ? shown.map(p => `<div class="application"><b>${p.name}</b><small>${this.applicationStatus(p)}</small>${this.approvalButtons(p)}</div>`).join('')
        : '<p><small>Keine. Für Entformatierungen und Zahnersatz auf Kassa braucht es einen Stempel.</small></p>'}
      ${list.length > shown.length ? `<p><small>und ${list.length - shown.length} weitere im Stapel</small></p>` : ''}
      <h2>Wenn der Stempel fehlt</h2>
      ${(Object.keys(APPROVAL_RULES) as ApprovalRule[]).map(r => `<label class="switch"><input type="radio" name="rule" data-do="rule" data-arg="${r}" ${sim.approvalRule === r ? 'checked' : ''}>
        <span>${APPROVAL_RULES[r].name}<small>${APPROVAL_RULES[r].note}</small></span></label>`).join('')}
      <h2>Aufmerksamkeit der Kassa</h2>
      <meter aria-label="Aufmerksamkeit der Kassa" min="0" max="100" low="40" high="80" optimum="0" value="${sim.inspector || sim.visitIn > 0 ? 100 : level}"></meter>
      <p><small>${mood}</small></p>`;
  }

  private law(): string {
    const { sim } = this.host;
    if (sim.ballot.length) return '<h2>Reform des Quartals</h2><button class="primary wide" data-do="ballot">Zur Wahlurne</button>';
    if (sim.reform === 'none') return '';
    const r = REFORMS[sim.reform];
    return `<h2>Reform des Quartals</h2><p><b>${r.name}</b><br><small>${r.effect}</small></p>`;
  }

  private applicationStatus(p: Patient): string {
    const stage = p.approvalIn > 20 ? 'Liegt im Eingang' : p.approvalIn > 8 ? 'Wird geprüft' : 'Wird abgestempelt, so oder so';
    return `${URGENCY[p.urgency].name}. ${p.risk ? 'Wird ohne Stempel behandelt' : stage}`;
  }

  private approvalButtons(p: Patient): string {
    if (p.risk) return '';
    return `<div class="pair"><button data-do="fax" data-arg="${p.id}" ${p.faxIn > 0 ? 'disabled' : ''}>${p.faxIn > 0 ? 'Fax glüht' : 'Neu faxen'}</button>
      <button data-do="risk" data-arg="${p.id}">Riskieren</button></div>`;
  }

  private quota(): string {
    const n = this.host.sim.quarter.kassaCases;
    const { full, half } = this.host.sim.kassaQuota();
    const text = n < full ? `Noch ${full - n} Behandlungen zum vollen Kassentarif`
      : n < half ? `Halber Tarif, noch ${half - n} Behandlungen`
        : 'Die Kassa zahlt nur noch mit Händedruck';
    return `<div class="quota" style="--full:${(full / half) * 100}%;--used:${Math.min(100, (n / half) * 100)}%"><i></i></div>
      <p><small>${text}. Jedes neue Fachgebiet erhöht das Kontingent.</small></p>`;
  }

  private buildPanel(): string {
    const { sim, buildType } = this.host;
    const bin = `<button class="item" style="--c:#4f7a3f" data-do="room" data-arg="bin" aria-pressed="${buildType === 'bin'}" ${sim.money < BALANCE.binCost ? 'disabled' : ''}>
      <i></i><b>Mülleimer</b><span class="price">${euro(BALANCE.binCost)}</span>
      ${sim.bins.length ? `<small class="built">✓ ${sim.bins.length}× aufgestellt</small>` : ''}
      <small>Ohne Mülleimer wird der Boden zu einem. Am besten dort, wo gewartet wird.</small>
      <small>Wird von Hausmeister/in geleert, 1 × 1</small></button>`;
    return ROOM_ORDER.filter(t => this.arrivesOn(t) !== Infinity).map(t => {
      const d = ROOMS[t];
      const built = sim.rooms.filter(r => r.type === t).length;
      return `<button class="item" style="--c:${hex(d.color)}" data-do="room" data-arg="${t}" aria-pressed="${buildType === t}" ${sim.money < d.cost ? 'disabled' : ''}>
        <i></i><b>${d.name}</b><span class="price">${d.costPerTile ? 'ab ' : ''}${euro(d.cost)}</span>
        ${built ? `<small class="built">✓ ${built}× gebaut</small>` : ''}
        <small>${d.description}</small>
        ${this.host.portrait(t) ? `<small class="who"><img src="${this.host.portrait(t)}" alt="">Hilft bei: ${Object.values(DISEASES).find(x => x.room === t)!.name}</small>` : ''}
        <small>${d.role ? `Braucht: ${ROLES[d.role].name}` : 'Braucht kein Personal'}, mind. ${d.minW} × ${d.minH}</small>
        ${this.arrivesOn(t) ? `<small><b>Gebraucht ab Tag ${this.arrivesOn(t)}</b></small>` : ''}</button>${t === 'waiting' ? bin : ''}`;
    }).join('');
  }

  private staffPanel(): string {
    const { sim } = this.host;
    const team = [...sim.staff.values()];
    const roles = Object.keys(ROLES) as Role[];
    const list = roles.flatMap(r => team.filter(s => s.role === r));
    return `<h2>Team</h2>
      ${list.map(s => `<button class="member" data-do="pick" data-arg="${s.id}"><b>${s.name}</b><small>${ROLES[s.role].name}. ${this.staffStatus(s)}</small>${this.energyMeter(s)}</button>`).join('')
        || '<p><small>Noch niemand da. Es ist herrlich ruhig.</small></p>'}
      <h2>Wann gibt es Pause?</h2>
      ${(Object.keys(BREAK_RULES) as BreakRule[]).map(r => `<label class="switch"><input type="radio" name="breaks" data-do="breaks" data-arg="${r}" ${sim.breakRule === r ? 'checked' : ''}>
        <span>${BREAK_RULES[r].name}<small>${BREAK_RULES[r].note}</small></span></label>`).join('')}
      ${sim.rooms.some(r => r.type === 'lounge') ? '' : '<p><small>Dafür braucht es einen Pausenraum.</small></p>'}
      <h2>Bewerbungen</h2>
      ${sim.candidates.map(c => `<button class="item" data-do="hire" data-arg="${c.id}">
        <i></i><b>${c.name}</b><span class="price">${euro(c.salary)}/Tag</span>
        <small>${ROLES[c.role].name}${unskilled(c.role) ? '' : `, Können ${stars(c.skill)}`}, Tempo ${Math.round(c.speed * 100)} %</small>
        <small>${c.trait}</small></button>`).join('') || '<p>Niemand. Nur der Traktor hat nochmals nachgefragt.</p>'}
      ${this.nextApplicants()}
      <p><small>Ein Klick stellt sofort ein. Das Team verteilt sich selbst auf die Räume.</small></p>`;
  }

  private nextApplicants(): string {
    const { sim } = this.host;
    const days = sim.setting.shortage?.days;
    return days ? `<p><b>Neue Bewerbungen ab Tag ${sim.day + days - ((sim.day - 1) % days)}</b></p>` : '';
  }

  private staffStatus(s: Staff): string {
    const { sim } = this.host;
    if (s.quitting) return 'Hat gekündigt';
    if (s.breakSeat >= 0) return 'Macht Pause';
    if (s.role === 'janitor') {
      const job = s.lean > 0 ? 'Lehnt am Besen' : !s.chore ? 'Sucht Schmutz, nicht sehr gründlich' : sim.bins.some(b => b.id === s.chore) ? 'Leert einen Mülleimer' : 'Kehrt';
      return s.sendBreak ? `${job}, dann Pause` : job;
    }
    const room = sim.rooms.find(r => r.id === s.room);
    const place = room ? ROOMS[room.type].name : 'Steht im Weg';
    return s.sendBreak ? `${place}, dann Pause` : place;
  }
  /** in Zehnerschritten, damit die Liste nicht dauernd neu aufgebaut wird */
  private energyMeter(s: Staff): string {
    return `<meter aria-label="Energie" min="0" max="100" low="25" high="50" optimum="100" value="${Math.ceil(s.energy / 10) * 10}"></meter>`;
  }

  private updateInspector() {
    const { sim, selection: sel } = this.host;
    let body = '';
    let actions = '<button data-do="close">Schließen</button>';
    if (sel?.kind === 'patient') {
      const p = sim.patients.get(sel.id);
      if (p) {
        const d = DISEASES[p.disease];
        const toothless = p.disease === 'bissverlust' && (p.lostTeeth > 0 || p.outcome !== 'cured' && p.outcome !== 'failed');
        const status = p.lostTeeth ? 'Geheilt, sucht noch die Zähne' : p.outcome === 'died' ? 'Verstorben. Verlässt die Klinik nach oben' : p.state === 'leaving' ? (p.outcome === 'cured' ? 'Geheilt, geht nach Hause' : 'Verlässt die Klinik')
          : p.state === 'queue' ? `Wartet auf: ${ROOMS[p.need].name}` : `In Behandlung: ${ROOMS[p.need].name}`;
        body = `<h2>${p.name}</h2>
          <p><span class="badge ${p.isPrivate ? 'private' : ''}">${p.isPrivate ? 'Zusatzversichert' : 'Kassa'}</span></p>
          <p><b>${p.diagnosed ? d.name : 'Noch ohne Diagnose'}</b><br>${d.symptom}</p>
          <blockquote>„${toothless ? lisp(p.thought) : p.thought}“</blockquote>
          <p>${status}</p>
          ${p.state === 'leaving' ? '' : `<p class="who"><img src="${this.host.portrait(d.room)}" alt="">Zuständig: ${ROOMS[d.room].name}${sim.rooms.some(r => r.type === d.room) ? '' : ' (fehlt)'}</p>`}
          ${p.outcome === 'died' ? '' : `<p>${p.triaged ? `<span class="urgency" style="--c:${hex(URGENCY[p.urgency].color)}"></span><b>${URGENCY[p.urgency].name}</b><br><small>${URGENCY[p.urgency].note}</small>` : 'Dringlichkeit: wird am Empfang geschätzt'}</p>`}
          ${p.approval === 'pending' && p.state === 'queue' ? `<p><b>Bewilligung offen</b><br><small>${this.applicationStatus(p)}</small></p>` : ''}
          ${p.outcome === 'died' ? '' : `<label>Geduld <meter min="0" max="100" low="30" high="60" optimum="100" value="${Math.max(0, Math.round(p.patience))}"></meter></label>`}`;
        if (p.approval === 'pending' && p.state === 'queue') actions = this.approvalButtons(p) + actions;
      }
    } else if (sel?.kind === 'staff') {
      const s = sim.staff.get(sel.id);
      if (s) {
        body = `<h2>${s.name}</h2><p>${ROLES[s.role].name}</p><blockquote>${s.trait}</blockquote>${s.thought ? `<blockquote>„${s.thought}“</blockquote>` : ''}
          <dl>${unskilled(s.role) ? '' : `<dt>Können</dt><dd>${stars(s.skill)}</dd>`}<dt>Tempo</dt><dd>${Math.round(s.speed * 100)} %</dd>
          <dt>Gehalt</dt><dd>${euro(s.salary)}/Tag</dd><dt>Einsatz</dt><dd>${this.staffStatus(s)}</dd></dl>
          <label>Energie ${this.energyMeter(s)}</label>
          ${s.energy < BALANCE.exhaustedBelow ? `<p><small>Völlig erschöpft. ${s.role === 'janitor' ? 'Hält sich nur noch am Besen fest.' : 'Die Kündigung ist schon formuliert.'}</small></p>` : s.energy < BALANCE.tiredBelow ? `<p><small>Müde: arbeitet langsamer${s.role === 'janitor' ? '' : ' und macht mehr Fehler'}.</small></p>` : ''}`;
        const lounge = sim.rooms.some(r => r.type === 'lounge');
        if (s.breakSeat < 0 && !s.quitting) actions = `<button class="primary" data-do="break" data-arg="${s.id}" ${lounge && !s.sendBreak ? '' : 'disabled'}>${!lounge ? 'Kein Pausenraum' : s.sendBreak ? 'Pause ist vorgemerkt' : 'In die Pause schicken'}</button>${actions}`;
        if (s.lean > 0 && s.breakSeat < 0) actions = `<button class="primary" data-do="nudge" data-arg="${s.id}">„Ist der Boden schon sauber?“</button>${actions}`;
        if (!s.quitting) actions += `<button class="danger" data-do="fire" data-arg="${s.id}">Entlassen</button>`;
      }
    } else if (sel?.kind === 'inspector') {
      const i = sim.inspector;
      if (i && i.id === sel.id) {
        const remark = i.cake === 'accepted' ? 'Mmh. Wo war ich? Egal.' : i.cake === 'refused' ? 'Das muss ich leider ins Protokoll aufnehmen. Und mitnehmen.' : 'Tun Sie so, als wäre ich nicht da. Ich notiere mir, wie gut Sie das können.';
        body = `<h2>${i.name}</h2><p>Prüfdienst der Allgemeinen Zuschusskassa</p><blockquote>„${remark}“</blockquote>
          <dl><dt>Notizen bisher</dt><dd>${i.findings.size}</dd><dt>Status</dt><dd>${i.leaving ? 'Geht wieder' : 'Prüft'}</dd></dl>`;
        if (!i.leaving && i.cake === 'none') {
          body += '<p><small>Eine Mehlspeise lässt vielleicht eine Beanstandung vergessen. Oder sie wird selbst eine.</small></p>';
          actions = `<button class="primary" data-do="cake">Golatsche anbieten (${euro(BALANCE.cakeCost)})</button>${actions}`;
        }
      }
    } else if (sel?.kind === 'visitor') {
      const v = sim.minister?.crew.find(o => o.id === sel.id);
      if (v) {
        const [job, remark] = {
          minister: ['Oberste Etage im Gesundheitsministerium', sim.speechLine() ?? 'Schön haben Sie es hier. Was ist das hier?'],
          photographer: ['Pressestelle, Abteilung Schokoladenseite', 'Bitte alle gesund schauen. Ja, Sie mit dem Gips auch.'],
          aide: ['Kabinett, zuständig für Zustimmung', 'Ich halte nur das Schild. Die Meinung kommt per Mail.'],
        }[v.role];
        body = `<h2>${v.name}</h2><p>${job}</p><blockquote>„${remark}“</blockquote>`;
      }
    } else if (sel?.kind === 'bin') {
      const b = sim.bins.find(x => x.id === sel.id);
      if (b) {
        const full = b.fill >= BALANCE.binSize;
        body = `<h2>Mülleimer</h2><p>${full ? 'Voll. Ab jetzt wird rundherum gestapelt.' : b.fill >= BALANCE.binEmptyFrom ? 'Fast voll. Mit etwas Druck geht noch was.' : 'Nimmt alles an, auch ohne Überweisung.'}</p>
          <dl><dt>Inhalt</dt><dd>${b.fill} von ${BALANCE.binSize}</dd></dl>`;
        actions += `<button class="danger" data-do="unbin" data-arg="${b.id}">Entfernen (+${euro(BALANCE.binCost * BALANCE.refund)})</button>`;
      }
    } else if (sel?.kind === 'room') {
      const r = sim.rooms.find(x => x.id === sel.id);
      if (r) {
        const d = ROOMS[r.type];
        const s = sim.staff.get(r.staff);
        const seats = r.layout.seats;
        const used = r.type === 'lounge' ? [...sim.staff.values()].filter(x => seats.includes(x.breakSeat)).length
          : seats.length ? [...sim.patients.values()].filter(p => seats.includes(p.seat)).length : 0;
        body = `<h2>${d.name}</h2><p>${d.description}</p><dl>${seats.length
          ? `<dt>Plätze belegt</dt><dd>${used} von ${seats.length}</dd>`
          : `<dt>Personal</dt><dd>${s ? s.name : `${ROLES[d.role!].name} fehlt`}</dd><dt>Es warten</dt><dd>${sim.queues[r.type].length}</dd>
             <dt>Patienten bisher</dt><dd>${r.treated}</dd><dt>Eingenommen</dt><dd>${euro(r.earned)}</dd>
             ${d.open ? '' : `<dt>Großzügigkeit</dt><dd>${Math.round(r.comfort * 100)} %</dd>`}`}</dl>`;
        if (!d.open && d.role) {
          body += `<p><b>Verrechnung: ${ROOM_MODES[r.mode].name}</b><br><small>${(d.modeNotes ?? {})[r.mode] ?? ROOM_MODES[r.mode].note}</small></p>`;
          const other: RoomMode = r.mode === 'kassa' ? 'wahl' : 'kassa';
          actions = `<button class="primary" data-do="mode" data-arg="${r.id}:${other}">Auf ${ROOM_MODES[other].name} umstellen</button>${actions}`;
        }
        actions += `<button class="danger" data-do="sell" data-arg="${r.id}">Abreißen (+${euro(r.spent * BALANCE.refund)})</button>`;
      }
    }
    if (!body) this.host.selection = null;
    $('inspector').hidden = !body;
    this.set('inspector-body', body);
    this.set('inspector-actions', actions);
  }

  hint(text: string | null, bad = false, seconds = 0) {
    const el = $('hint');
    el.hidden = !text;
    el.classList.toggle('bad', bad);
    if (text) el.textContent = text;
    this.hintUntil = text && seconds ? performance.now() + seconds * 1000 : 0;
  }

  announce(text: string) {
    $('speaker-text').textContent = text;
    if (!this.readAloud || !window.speechSynthesis || speechSynthesis.speaking) return;
    const u = new SpeechSynthesisUtterance(`Achtung, eine Durchsage. ${text}`);
    u.lang = 'de-DE';
    u.rate = 0.92;
    // erst der Gong, dann die Stimme
    setTimeout(() => { if (this.readAloud) speechSynthesis.speak(u); }, this.host.sound.effectsOn ? 1300 : 0);
  }

  perf(text: string | null) {
    $('perf').hidden = !text;
    if (text) $('perf').textContent = text;
  }

  private dialog(html: string, wait = false) {
    const d = $<HTMLDialogElement>('dialog');
    if (wait && d.open) {
      this.pending.push(html);
      return;
    }
    if (this.host.speed) this.resumeSpeed = this.host.speed;
    this.host.speed = 0;
    d.innerHTML = html;
    if (!d.open) d.showModal();
  }
  private startButtons = () => `
    <button class="primary" data-do="campaign">Kampagne<small>Sechs Kliniken, sechs Arten von Überlastung. ${CAMPAIGN.filter(id => readProgress()[id]).length} von ${CAMPAIGN.length} geschafft.</small></button>
    <h3>Freies Spiel</h3>
    <button data-do="start" data-arg="furnished">Eingerichtete Klinik übernehmen<small>Alles steht, das Team ist da. Du musst nur noch eröffnen.</small></button>
    <button data-do="start" data-arg="empty">Leeres Gebäude<small>${euro(BALANCE.startMoney)} Startkapital und viel Zuversicht.</small></button>
    <button data-do="start" data-arg="stress">Stresstest mit 1.000 Patienten<small>Zeigt Bildrate und Rechenzeit. Medizinisch nicht empfohlen.</small></button>`;

  showStart() {
    const { playing, sim } = this.host;
    const auto = playing ? null : slotInfo('auto');
    this.dialog(`<h2>Kassa oder Privat?</h2>
      <p>Willkommen in der Klinikleitung. Dein Vorgänger ist auf unbestimmte Zeit im Wartezimmer.</p>
      <p class="remark cramped">Dieses Wartezimmer ist sehr klein. Bitte nehmen Sie an einem Computer mit Maus Platz, dort sieht man auch, wer vor einem dran ist.</p>
      ${playing ? '<button class="primary" data-do="dismiss">Weiterspielen</button>' : ''}
      ${auto ? `<button class="primary" data-do="load" data-arg="auto">Letzte Partie fortsetzen<small>${this.describe(auto)}</small></button>` : ''}
      <button data-do="saves">${playing && !sim.stressTarget ? 'Speichern und laden' : 'Spielstand laden'}</button>
      <h3>Neue Klinik</h3>${this.startButtons()}
      <p><small>Version ${version}</small></p>`);
  }

  private showCampaign() {
    const progress = readProgress();
    this.dialog(`<h2>Kampagne</h2>
      <p>Die Allgemeine Zuschusskassa versetzt dich quer durchs Land. Sie nennt es Karriere.</p>
      ${CAMPAIGN.map((id, n) => {
        const c = CLINICS[id];
        const day = progress[id];
        return `<button class="clinic" style="--c:${hex(c.lawn)}" data-do="briefing" data-arg="${id}" ${isUnlocked(id, progress) ? '' : 'disabled'}>
          <i></i><b>${n + 1}. ${c.name}</b>${day ? medal(gradeFor(id, day)) : '<span></span>'}
          <small>${isUnlocked(id, progress) ? c.teaser : 'Noch gesperrt. Schaffe zuerst die Klinik davor.'}${day ? ` Geschafft an Tag ${day}.` : ''}</small></button>`;
      }).join('')}
      <button data-do="menu">Zurück</button>`);
  }

  private showBriefing(id: CampaignId) {
    const c = CLINICS[id];
    this.dialog(`<h2>${c.name}</h2>
      <p>${c.briefing}</p>
      <p class="remark">${c.twist}</p>
      <h3>Deine Ziele</h3>
      <ul class="todo">${(Object.entries(c.goals) as [GoalKind, number][]).map(([k, n]) => `<li>${GOALS[k](n)}</li>`).join('')}</ul>
      <dl><dt>${medal(3)} ${GRADES[3]}</dt><dd>bis Tag ${c.gold}</dd><dt>${medal(2)} ${GRADES[2]}</dt><dd>bis Tag ${c.silver}</dd><dt>${medal(1)} ${GRADES[1]}</dt><dd>irgendwann</dd></dl>
      <p></p>
      <button class="primary" data-do="start" data-arg="clinic:${id}">Dienst antreten<small>${euro(c.balance.startMoney ?? BALANCE.startMoney)} Startkapital. ${{ nothing: 'Das Gebäude ist leer.', practice: 'Empfang, Sprechzimmer und Wartebereich stehen schon.', hospital: 'Räume und Team sind schon da.' }[c.takeover]}</small></button>
      <button data-do="campaign">Zurück</button>`);
  }

  private describe(i: SaveInfo): string {
    const when = new Date(i.savedAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' });
    return `${i.clinic === 'free' ? '' : `${CLINICS[i.clinic].name}. `}Tag ${i.day}, ${euro(i.money)}, ${i.cured} geheilt. Gespeichert ${when}`;
  }

  private showSaves(message = '') {
    const { playing, sim } = this.host;
    const canSave = playing && !sim.over && !sim.stressTarget;
    const names: Record<Slot, string> = { auto: 'Automatisch gespeichert', previous: 'Partie davor', 1: 'Platz 1', 2: 'Platz 2', 3: 'Platz 3' };
    const rows = SLOTS.map(slot => {
      const info = slotInfo(slot);
      const manual = slot !== 'auto' && slot !== 'previous';
      if (!info && !manual) return '';
      return `<div class="slot"><span><b>${names[slot]}</b><small>${info ? this.describe(info) : 'Leer, wie das Wartezimmer nie'}</small></span>
        ${manual && canSave ? `<button data-do="save" data-arg="${slot}">${this.overwrite === slot ? 'Überschreiben?' : 'Speichern'}</button>` : ''}
        ${info ? `<button data-do="load" data-arg="${slot}">Laden</button>` : ''}</div>`;
    }).join('');
    this.dialog(`<h2>Spielstände</h2>
      <p role="status">${message || 'Die laufende Partie wird alle paar Sekunden automatisch gesichert.'}</p>
      ${rows}
      <div class="pair">${canSave ? '<button data-do="export">Als Datei sichern</button>' : ''}<button data-do="import">Aus Datei laden</button></div>
      <button class="primary" data-do="menu">Zurück</button>`);
  }
  showWon() {
    const { sim } = this.host;
    if (sim.clinic !== 'free') return this.showPromotion(sim.clinic);
    this.dialog(`<h2>Die Kassa ist beeindruckt</h2>
      <p>${sim.cured} Geheilte und ${euro(sim.money)} nach ${sim.day} Tagen. Zur Belohnung bekommst du ein Formular, mit dem du eine Belohnung beantragen kannst.</p>
      <button class="primary" data-do="dismiss">Weiter behandeln</button><button data-do="menu">Neue Klinik</button>`, true);
  }
  private showPromotion(id: CampaignId) {
    const { sim } = this.host;
    const grade = gradeFor(id, sim.day);
    const next = CAMPAIGN[CAMPAIGN.indexOf(id) + 1];
    const all = CAMPAIGN.filter(c => readProgress()[c]);
    this.dialog(`<h2>Ziele erreicht</h2>
      <p class="award">${medal(grade)}<b>${GRADES[grade]}</b></p>
      <p>${CLINICS[id].name}, Tag ${sim.day}: ${sim.cured} Geheilte, ${euro(sim.money)}, Ruf ${Math.round(sim.reputation)}&nbsp;%.${grade < 3 ? ` Gold gibt es bis Tag ${CLINICS[id].gold}.` : ''}</p>
      <p class="remark">${CLINICS[id].farewell}</p>
      ${next ? `<button class="primary" data-do="briefing" data-arg="${next}">Nächste Versetzung<small>${CLINICS[next].name}</small></button>`
        : `<p>${all.length === CAMPAIGN.length ? 'Das war die letzte Klinik. Alle sechs laufen jetzt, zumindest auf dem Papier. Weiter oben gibt es nur noch den Balkon.' : 'Das war die letzte Klinik der Kampagne.'}</p><button class="primary" data-do="campaign">Zur Kampagne</button>`}
      <button data-do="dismiss">Hier weiter behandeln</button>`, true);
  }
  showQuarter(r: QuarterReport) {
    const income = r.fromKassa + r.fromWahl + r.fromInsurance;
    const profit = income - r.costs - r.fines + r.reformMoney;
    const wait = (sum: number, count: number) => (count ? Math.round(sum / count) : null);
    const kassa = wait(r.waitKassa, r.countKassa);
    const priv = wait(r.waitPrivate, r.countPrivate);
    const days = (n: number | null) => (n === null ? 'niemand da' : `${n} ${n === 1 ? 'Tag' : 'Tage'}`);
    const bar = (label: string, n: number | null, cls: string) => `<div class="wait"><span>${label}</span>
      <i class="${cls}" style="--w:${((n ?? 0) / Math.max(1, kassa ?? 0, priv ?? 0)) * 100}%"></i><b>${days(n)}</b></div>`;
    const row = (label: string, value: string) => `<dt>${label}</dt><dd>${value}</dd>`;
    let remark = 'Ein unauffälliges Quartal. Bitte fragen Sie nicht nach.';
    if (r.died) remark = 'Verstorbene werden gebeten, offene Termine selbst abzusagen. Andernfalls wird eine Ausfallgebühr verrechnet.';
    else if (r.quit > 1) remark = 'Die Personalkosten sind gesunken. Das Personal auch, nämlich um mehrere Personen.';
    else if (kassa !== null && priv !== null && kassa > priv * 1.5) remark = 'Die Wartezeiten unterscheiden sich. Die Klinikleitung sieht keinen Zusammenhang.';
    else if (r.transferred > 2) remark = 'Mehrere dringende Fälle wurden verlegt. Die Statistik fühlt sich dadurch deutlich besser.';
    else if (r.priced > r.cured) remark = 'Die meisten wurden durch die Preisliste geheilt. Zumindest kamen sie nicht wieder.';
    else if (r.unpaid > 1500) remark = 'Im nächsten Quartal werden die Menschen gebeten, vor Erreichen des Limits krank zu werden.';
    else if (profit < 0) remark = 'Alle wurden gut versorgt, nur das Konto nicht. Es wartet noch auf einen Termin.';
    this.dialog(`<h2>${r.number}. Quartalsbericht</h2>
      <h3>Gefühlte Wartezeit</h3>
      ${bar('Kassa', kassa, 'kassa')}${bar('Privat', priv, 'private')}
      <h3>Geld</h3>
      <dl>${row('Von der Kassa', euro(r.fromKassa))}${row('Von Zusatzversicherungen', euro(r.fromInsurance))}${row('Aus Wahlarzthonoraren', euro(r.fromWahl))}
        ${row('Personal und Betrieb', euro(-r.costs))}${r.fines ? row(r.fines > 0 ? 'Prüfbesuche, Mehlspeisen und Leihbetten' : 'Prämie für brave Kliniken', euro(-r.fines)) : ''}${r.reform !== 'none' && r.reformMoney ? row(REFORMS[r.reform].ledger ?? REFORMS[r.reform].name, euro(r.reformMoney)) : ''}${row('<b>Ergebnis ohne Umbauten</b>', `<b>${euro(profit)}</b>`)}
        ${r.unpaid ? row('Wegen Limit nicht bezahlt', euro(r.unpaid)) : ''}${r.denied ? row('Ohne Bewilligung nicht bezahlt', euro(r.denied)) : ''}</dl>
      <h3>Menschen</h3>
      <dl>${row('Geheilt', String(r.cured))}${row('Vor Wut gegangen', String(r.angry))}${row('An der Preisliste gescheitert', String(r.priced))}${row('Als dringend verlegt', String(r.transferred))}${r.died ? row('Beim Warten verstorben', String(r.died)) : ''}${r.quit ? row('Personal, das gekündigt hat', String(r.quit)) : ''}${r.swept ? row('Müll vom Boden aufgelesen', `${r.swept} Stück`) : ''}</dl>
      <p class="remark">${remark}</p>
      <button class="primary" data-do="dismiss">Zur Kenntnis genommen</button>`, true);
  }
  showInspection(r: InspectionResult) {
    const cake = r.cake === 'accepted' && r.findings.length ? ' Ein weiterer Punkt ist unter einem Topfenfleck nicht mehr lesbar.' : '';
    this.dialog(r.findings.length
      ? `<h2>Prüfbericht</h2><p>Die Allgemeine Zuschusskassa hat ${r.findings.length === 1 ? 'eine Beanstandung' : `${r.findings.length} Beanstandungen`}.${cake}</p>
        <ul class="findings">${r.findings.map(f => `<li>${FINDINGS[f]}</li>`).join('')}</ul>
        <dl><dt><b>Strafe</b></dt><dd><b>${euro(r.fine)}</b></dd></dl>
        <p class="remark">Zahlbar sofort. Ein Einspruch ist möglich und braucht eine Bewilligung.</p>
        <button class="primary" data-do="dismiss">Betroffen nicken</button>`
      : `<h2>Prüfbericht</h2><p>Keine Beanstandungen. Das ist so ungewöhnlich, dass der Bericht dreimal gegengelesen wurde.</p>
        <dl><dt><b>Prämie</b></dt><dd><b>${euro(r.bonus)}</b></dd></dl>
        <p class="remark">Wir kommen wieder. Aus Neugier.</p>
        <button class="primary" data-do="dismiss">Unauffällig jubeln</button>`, true);
  }
  showBallot() {
    const { sim } = this.host;
    if (!sim.ballot.length) return;
    const past = sim.pastReform === 'none' ? null : REFORMS[sim.pastReform];
    this.dialog(`<h2>Wahltag</h2>
      ${past ? `<h3>Was wurde aus: ${past.name}?</h3><p>${past.fate}</p>` : `<p>Das Gesundheitssystem wird reformiert. Wie, ${sim.setting.ministry ? 'entscheidest du' : 'entscheidet die Mehrheit'}. Wie lange, entscheidet das nächste Quartal.</p>`}
      <h3>Zur Wahl stehen</h3>
      ${sim.ballot.map(id => { const r = REFORMS[id]; return `<button data-do="vote" data-arg="${id}" style="border-left:7px solid ${hex(r.color)}"><b>${r.party}: ${r.name}</b><small>„${r.promise}“</small><small><b>Kleingedrucktes:</b> ${r.effect}</small></button>`; }).join('')}
      <p class="remark">${sim.setting.ministry ? 'Hier gilt, was du versprichst. Es ist also deine Schuld.' : 'Deine Stimme zählt. Manchmal gewinnt trotzdem die andere Liste.'}</p>`, true);
  }
  private showElected(id: ReformId, mine: boolean) {
    const r = REFORMS[id];
    this.dialog(`<h3>${this.host.sim.setting.ministry ? 'Per Erlass in Kraft' : mine ? 'Deine Liste hat gewonnen' : 'Es wurde die andere'}</h3>
      <h2>${r.name}</h2>
      <p>${mine ? `${r.party} setzt das Versprechen sofort um. Das hat alle überrascht, auch die Partei.` : `${r.party} regiert mit knapper Mehrheit und großer Erinnerungslücke.`}</p>
      <p>${r.effect}</p>
      <p class="remark">Gilt ein Quartal lang. Danach will es niemand gewesen sein.</p>
      <button class="primary" data-do="dismiss">Wahlkabine verlassen</button>`);
  }
  showMinister() {
    const { sim } = this.host;
    const plans = Object.keys(MINISTER_PLANS) as MinisterPlan[];
    this.dialog(`<h2>Hoher Besuch</h2>
      <p>${sim.setting.ministry ? 'Das Ministerium besucht sich selbst' : 'Das Ministerium kommt zum Eröffnen'}, mit Band, Schere und Fotograf. Während der Rede steht der Betrieb still. Was soll auf dem Foto zu sehen sein?</p>
      ${plans.map(p => `<button data-do="plan" data-arg="${p}" ${p === 'borrow' && sim.money < sim.balance.bedRental ? 'disabled' : ''}>${MINISTER_PLANS[p].name}${p === 'borrow' ? ` (${euro(sim.balance.bedRental)})` : ''}<small>${MINISTER_PLANS[p].note}</small></button>`).join('')}`, true);
  }
  showPhoto({ outcome, room }: PhotoResult) {
    const { headline, text, reputation } = PHOTOS[outcome];
    this.dialog(`<h3>Das Krankenblatt, Abendausgabe</h3>
      <h2>${headline}</h2>
      <p>${text.replace('{room}', room)}</p>
      <dl><dt>Ruf</dt><dd>${reputation > 0 ? '+' : '−'}${Math.abs(reputation)}&nbsp;%</dd><dt>Zugesagte Förderung</dt><dd>demnächst</dd><dt><b>Überwiesene Förderung</b></dt><dd><b>${euro(0)}</b></dd></dl>
      <p class="remark">Das Band wird für die nächste Eröffnung wieder zusammengeklebt.</p>
      <button class="primary" data-do="dismiss">Ausschneiden und aufhängen</button>`, true);
  }
  showCrash() {
    this.pending = [];
    this.dialog(`<h2>Die Anzeige ist zusammengebrochen</h2>
      <p>Sie wurde in die stabile Seitenlage gebracht. Deine Partie ist bis auf die letzten Sekunden gesichert. Nach dem Neuladen findest du sie unter „Letzte Partie fortsetzen“.</p>
      <button class="primary" data-do="reload">Neu laden</button>`);
  }
  showBankrupt() {
    const { sim } = this.host;
    this.pending = [];
    this.dialog(`<h2>Die Klinik ist pleite</h2>
      <p>Diagnose: akuter Kontoschwund nach ${sim.day} Tagen. Immerhin ${sim.cured} Geheilte. Das Gebäude wird jetzt ein Parkhaus und ist sofort profitabel.</p>
      ${sim.clinic === 'free' ? '' : `<button class="primary" data-do="briefing" data-arg="${sim.clinic}">Nochmals versuchen<small>${sim.setting.name}</small></button>`}
      <button data-do="saves">Spielstand laden</button>${this.startButtons()}`);
  }
}
