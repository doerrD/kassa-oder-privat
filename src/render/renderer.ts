import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { DISEASE_IDS, DISEASES, EGO_COMPLIMENTS, EGO_DONE, EGO_POP, EGO_PUMP, EGO_PUMPS, EGO_REMARKS, URGENCY, type RoomType, type Urgency } from '../sim/content';
import { BUILD_H, DIRS, W, type Door, type Rect } from '../sim/grid';
import type { Agent, Patient, Room, Staff, SimEvent, Simulation } from '../sim/simulation';
import { CELL_H, FOOT_Y, NECK_UP, NECK_Y, PeopleAtlas, type Face, type Pose } from './people';
import { drawGround, drawRooms, HALF_H, HALF_W, isoX, isoY, quad } from './scenery';

export type Selection = { kind: 'patient' | 'staff' | 'room' | 'inspector'; id: number } | null;
export interface Preview { type: RoomType; rect: Rect; ok: boolean; doors: Door[] | null; hoverDoor: Door | null }

interface View {
  body: Sprite; mood: Sprite | null; tag: Sprite | null; form: Sprite | null; head: Sprite | null; quip: Text | null;
  /** Höhe des Kopfs über Normalmaß */
  lift: number;
  flip: number; phase: number; ox: number; oy: number;
}
interface Floater { text: Text; life: number }

/** Ballonkopf im Verhältnis zu einem normalen */
const BALLOON = 1.95;
const SHRUNK = 0.36;

/** size: Größe gegenüber dem gemalten Kopf */
interface HeadPose { face: Face; size: number; dx: number; dy: number; tilt: number }

/** Verlauf in der Kränkungskammer; allein aus dem Behandlungsfortschritt berechnet, damit Pause und Laden stimmen */
function egoTreatment(f: number): HeadPose {
  if (f < EGO_POP) {
    const k = f / EGO_POP;
    const shake = k > 0.7 ? Math.sin(f * 900) * 1.6 : 0;
    return { face: k > 0.7 ? 'shock' : 'proud', size: 1 + 0.14 * k, dx: shake, dy: 0, tilt: 0 };
  }
  if (f < EGO_PUMP) {
    // saust an der eigenen Luft durch den Raum
    const k = (f - EGO_POP) / (EGO_PUMP - EGO_POP);
    const left = (1 - k) ** 0.7;
    return {
      face: 'plain', size: SHRUNK + (BALLOON - SHRUNK) * (1 - k) ** 1.6,
      dx: Math.sin(k * 17) * 30 * left, dy: -Math.abs(Math.sin(k * 11)) * 26 * left, tilt: Math.sin(k * 23) * 1.1 * left,
    };
  }
  const k = Math.min(1, (f - EGO_PUMP) / (EGO_DONE - EGO_PUMP)) * EGO_PUMPS;
  const step = Math.min(EGO_PUMPS - 1, Math.floor(k));
  const t = Math.min(1, (k - step) * 2);
  const swell = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
  return { face: 'plain', size: SHRUNK + ((1 - SHRUNK) * (step + swell)) / EGO_PUMPS, dx: 0, dy: 0, tilt: Math.sin(t * Math.PI) * 0.12 };
}

const FLOATER_LIFE = 1.6;
const MAX_FLOATERS = 24;

export class Renderer {
  readonly app = new Application();
  private world = new Container();
  private ground = new Container();
  private floor = new Container();
  private objects = new Container({ sortableChildren: true });
  private overlay = new Container();
  private previewG = new Graphics();
  private marker = new Graphics();
  private bars = new Graphics();
  /** Pfeil über der ausgewählten Figur */
  private pointer = new Graphics();
  private atlas!: PeopleAtlas;
  private angry!: Texture;
  private form!: Texture;
  private tired!: Texture;
  private cup!: Texture;
  private tags!: Record<Urgency, Texture>;
  private views = new Map<number, View>();
  private scenery: Container[] = [];
  private drawn: Simulation | null = null;
  private drawnVersion = -1;
  private floaters: Floater[] = [];
  private pool: Text[] = [];
  /** Uhr der Darstellung, steht bei Pause */
  private time = 0;

  /** Bild derer, die im jeweiligen Raum behandelt werden */
  portraitUrl(type: RoomType): string | null {
    const id = DISEASE_IDS.find(d => DISEASES[d].room === type);
    return (id && this.atlas?.portraits[id].url) ?? null;
  }

  async init(host: HTMLElement) {
    await this.app.init({
      resizeTo: host, antialias: true, backgroundColor: 0x8fae72,
      resolution: Math.min(2, window.devicePixelRatio || 1), autoDensity: true, preference: 'webgl',
    });
    host.appendChild(this.app.canvas);
    this.atlas = new PeopleAtlas();
    this.angry = this.app.renderer.generateTexture({
      target: new Graphics().circle(8, 8, 8).fill(0xd8402b).roundRect(6.8, 3, 2.4, 6.2, 1).circle(8, 11.8, 1.4).fill(0xfff8e6),
      resolution: 4,
    });
    // ein bis drei Striche, damit die Dringlichkeit auch ohne Farbe lesbar ist
    const tag = (u: Urgency) => {
      const g = new Graphics().roundRect(0, 0, 15, 13, 3).fill(0x33302b).roundRect(1.2, 1.2, 12.6, 10.6, 2).fill(URGENCY[u].color);
      for (let i = 0; i < u; i++) g.rect(7.5 - (u * 3.4 - 1.4) / 2 + i * 3.4, 3.5, 2, 6).fill(0x33302b);
      return this.app.renderer.generateTexture({ target: g, resolution: 4 });
    };
    const z = (g: Graphics, x: number, y: number, s: number) => g.moveTo(x, y).lineTo(x + s, y).lineTo(x, y + s).lineTo(x + s, y + s);
    const sleepy = new Graphics().roundRect(0, 0, 19, 16, 5).fill(0x44678c);
    z(sleepy, 3.5, 6.5, 6);
    z(sleepy, 11.5, 3.5, 4);
    sleepy.stroke({ width: 1.6, color: 0xfff8e6, cap: 'round', join: 'round' });
    this.tired = this.app.renderer.generateTexture({ target: sleepy, resolution: 4 });
    this.cup = this.app.renderer.generateTexture({
      target: new Graphics().circle(12, 9, 3.5).stroke({ width: 2, color: 0x33302b }).roundRect(1, 4, 11, 11, 3).fill(0x33302b)
        .roundRect(2.2, 5.2, 8.6, 8.6, 2).fill(0xfff8e6).rect(2.2, 5.2, 8.6, 2.2).fill(0x7a4a2c),
      resolution: 4,
    });
    this.form = this.app.renderer.generateTexture({
      target: new Graphics().rect(0, 0, 12, 15).fill(0x33302b).rect(1, 1, 10, 13).fill(0xfffaf0)
        .rect(2.5, 3, 7, 1).rect(2.5, 5.5, 7, 1).rect(2.5, 8, 4, 1).fill(0x8a8270).circle(8, 11, 1.8).fill(0xa8432c),
      resolution: 4,
    });
    this.tags = { 1: tag(1), 2: tag(2), 3: tag(3) };
    this.world.addChild(this.ground, this.floor, this.marker, this.objects, this.overlay);
    this.overlay.addChild(this.bars, this.pointer, this.previewG);
    this.app.stage.addChild(this.world);
    this.centre();
  }

  // ---------- Kamera ----------
  centre() {
    const { width, height } = this.app.screen;
    const free = Math.max(320, width - 290);
    const zoom = Math.max(0.45, Math.min(1.5, free / ((W + BUILD_H) * HALF_W + 60), (height - 170) / ((W + BUILD_H) * HALF_H + 60)));
    this.world.scale.set(zoom);
    const [mx, my] = [(W - 1) / 2, (BUILD_H - 1) / 2];
    this.world.position.set(width - free / 2 - isoX(mx, my) * zoom, height / 2 - 10 - isoY(mx, my) * zoom);
  }
  pan(dx: number, dy: number) {
    const { width, height } = this.app.screen;
    const p = this.world.position;
    const z = this.world.scale.x;
    // Klinik darf nicht ganz aus dem Bild geschoben werden
    p.x = clamp(p.x + dx, -W * HALF_W * z + 80, width + BUILD_H * HALF_W * z - 80);
    p.y = clamp(p.y + dy, -(W + BUILD_H) * HALF_H * z + 80, height - 80);
  }
  zoomAt(sx: number, sy: number, factor: number) {
    const old = this.world.scale.x;
    const z = clamp(old * factor, 0.4, 3);
    this.world.position.set(sx - ((sx - this.world.x) * z) / old, sy - ((sy - this.world.y) * z) / old);
    this.world.scale.set(z);
  }
  /** Bildschirm- zu Feldkoordinaten; ganze Zahlen sind Feldmitten */
  toTile(sx: number, sy: number): { x: number; y: number } {
    const a = (sx - this.world.x) / this.world.scale.x / HALF_W;
    const b = (sy - this.world.y) / this.world.scale.y / HALF_H;
    return { x: (a + b) / 2, y: (b - a) / 2 };
  }

  pickAt(sim: Simulation, sx: number, sy: number): Selection {
    const wx = (sx - this.world.x) / this.world.scale.x;
    const wy = (sy - this.world.y) / this.world.scale.y;
    let best: Selection = null;
    let depth = -Infinity;
    const test = (kind: 'patient' | 'staff' | 'inspector', id: number) => {
      const v = this.views.get(id);
      if (!v) return;
      const b = v.body;
      const reach = v.lift && wy < b.y - 30 ? 20 : 13;
      if (Math.abs(wx - b.x) < reach && wy < b.y + 4 && wy > b.y - 56 - v.lift && b.zIndex > depth) {
        depth = b.zIndex;
        best = { kind, id };
      }
    };
    for (const p of sim.patients.values()) test('patient', p.id);
    for (const s of sim.staff.values()) test('staff', s.id);
    if (sim.inspector) test('inspector', sim.inspector.id);
    if (best) return best;
    const t = this.toTile(sx, sy);
    const [x, y] = [Math.round(t.x), Math.round(t.y)];
    const room = sim.rooms.find(r => x >= r.rect.x && x < r.rect.x + r.rect.w && y >= r.rect.y && y < r.rect.y + r.rect.h);
    return room ? { kind: 'room', id: room.id } : null;
  }

  // ---------- Zeichnen ----------
  private reset() {
    for (const v of this.views.values()) this.dropView(v);
    this.views.clear();
    for (const f of this.floaters) { f.text.visible = false; this.pool.push(f.text); }
    this.floaters = [];
  }
  private dropView(v: View) {
    v.body.destroy();
    v.mood?.destroy();
    v.tag?.destroy();
    v.form?.destroy();
    v.head?.destroy();
    v.quip?.destroy();
  }

  /** alpha: Anteil zwischen vorigem und aktuellem Simulationsschritt; dt: echte Sekunden */
  render(sim: Simulation, alpha: number, dt: number, moving: boolean, selection: Selection, preview: Preview | null) {
    if (this.drawn !== sim) {
      this.reset();
      this.ground.removeChildren().forEach(c => c.destroy());
      this.ground.addChild(drawGround(sim.setting));
      this.app.renderer.background.color = sim.setting.lawn;
    }
    if (this.drawn !== sim || this.drawnVersion !== sim.version) {
      this.scenery.forEach(c => c.destroy({ children: true }));
      this.scenery = drawRooms(sim, this.floor, this.objects, type => {
        const id = DISEASE_IDS.find(d => DISEASES[d].room === type);
        return id ? this.atlas.portraits[id].texture : null;
      });
      this.drawn = sim;
      this.drawnVersion = sim.version;
    }
    if (moving) this.time += dt;
    this.bars.clear();
    for (const p of sim.patients.values()) {
      this.drawPatient(p, alpha, dt, moving);
      if (p.disease === 'egoblaehung') this.drawEgo(sim, p);
    }
    for (const s of sim.staff.values()) this.drawStaff(s, alpha, dt, moving);
    const boss = sim.inspector;
    if (boss) this.place(boss, 'inspector-0', 'stand', alpha, dt, moving, false);
    for (const [id, v] of this.views) {
      if (id !== boss?.id && !sim.patients.has(id) && !sim.staff.has(id)) {
        this.dropView(v);
        this.views.delete(id);
      }
    }
    this.drawBars(sim);
    this.drawMarker(sim, selection);
    this.drawPreview(preview);
    this.updateFloaters(dt);
  }

  private drawStaff(s: Staff, alpha: number, dt: number, moving: boolean) {
    const resting = s.breakSeat >= 0 && s.tile === s.breakSeat && s.next < 0;
    const v = this.place(s, `${s.role}-${s.look}`, resting ? 'sit' : 'stand', alpha, dt, moving, !s.room && s.breakSeat < 0);
    const icon = s.quitting ? this.angry : s.breakSeat >= 0 ? this.cup : s.energy < 25 ? this.tired : null;
    if (icon && !v.mood) {
      v.mood = new Sprite();
      v.mood.anchor.set(0.5);
      this.objects.addChild(v.mood);
    }
    if (!v.mood) return;
    v.mood.visible = !!icon;
    if (icon) v.mood.texture = icon;
    v.mood.position.set(v.body.x - 15, v.body.y - 52);
    // vor dem Raumschild, das sonst alles an der Rückwand verdeckt
    v.mood.zIndex = v.body.zIndex + 4;
  }

  private drawPatient(p: Patient, alpha: number, dt: number, moving: boolean) {
    const seated = p.seat >= 0 && p.tile === p.seat && p.next < 0;
    const loose = p.state === 'leaving' || (p.state === 'queue' && p.seat < 0);
    const key = PeopleAtlas.patientKey(p.outcome === 'cured' ? undefined : p.disease, p.isPrivate, p.look);
    const v = this.place(p, key, seated ? 'sit' : 'stand', alpha, dt, moving, loose);
    const upset = p.outcome === 'angry' || (p.state === 'queue' && p.patience < 30);
    if (upset && !v.mood) {
      v.mood = new Sprite(this.angry);
      v.mood.anchor.set(0.5);
      this.objects.addChild(v.mood);
    }
    const showTag = p.triaged && p.state !== 'leaving';
    if (showTag && !v.tag) {
      v.tag = new Sprite();
      v.tag.anchor.set(0.5);
      this.objects.addChild(v.tag);
    }
    if (v.tag) {
      v.tag.visible = showTag;
      v.tag.texture = this.tags[p.urgency];
      v.tag.position.set(v.body.x - 13 - v.lift * 0.35, v.body.y - 54 - v.lift * 0.8);
      v.tag.zIndex = v.body.zIndex;
    }
    const showForm = p.approval === 'pending' && p.state === 'queue';
    if (showForm && !v.form) {
      v.form = new Sprite(this.form);
      v.form.anchor.set(0.5);
      this.objects.addChild(v.form);
    }
    if (v.form) {
      v.form.visible = showForm;
      v.form.position.set(v.body.x + 13, v.body.y - 20);
      v.form.zIndex = v.body.zIndex;
    }
    if (v.mood) {
      v.mood.visible = upset;
      v.mood.position.set(v.body.x + 11, v.body.y - 56 - v.lift);
      v.mood.zIndex = v.body.zIndex;
    }
  }

  /** Der Kopf bei Egoblähung sitzt als eigenes Bild auf dem Rumpf, damit er platzen kann */
  private drawEgo(sim: Simulation, p: Patient) {
    const v = this.views.get(p.id)!;
    if (p.outcome === 'cured') {
      if (v.head) v.head.visible = false;
      if (v.quip) v.quip.visible = false;
      v.lift = 0;
      return;
    }
    if (!v.head) {
      v.head = new Sprite();
      v.head.anchor.set(0.5, NECK_Y / CELL_H);
      this.objects.addChild(v.head);
    }
    const room = p.need === 'ego' && p.state === 'inRoom' ? sim.rooms.find(r => r.patient === p.id) : undefined;
    const f = room ? room.timer / sim.durationOf(room) : 0;
    const walking = p.x !== p.px || p.y !== p.py;
    const pose: HeadPose = f > 0 ? egoTreatment(f)
      : p.outcome === 'failed' ? { face: 'plain', size: 0.5, dx: 0, dy: 0, tilt: 0 }
        : { face: 'proud', size: 1, dx: 0, dy: 0, tilt: walking ? Math.sin(v.phase * Math.PI) * 0.13 : Math.sin(this.time * 1.7 + p.id) * 0.05 };
    const seated = p.seat >= 0 && p.tile === p.seat && p.next < 0;
    const neck = v.body.y - NECK_UP + (seated ? 3 : 0);
    v.head.texture = this.atlas.head(pose.face, p.look);
    v.head.scale.set((v.flip * pose.size) / 3, pose.size / 3);
    v.head.rotation = pose.tilt;
    v.head.position.set(v.body.x + pose.dx, neck + pose.dy);
    v.head.zIndex = v.body.zIndex + 0.001;
    v.lift = pose.face === 'plain' ? 0 : 46 * pose.size - 22;

    let quip = '';
    if (f > EGO_POP * 0.3 && f < EGO_POP) quip = EGO_REMARKS[p.id % EGO_REMARKS.length];
    else if (f > EGO_PUMP + 0.04) quip = EGO_COMPLIMENTS[(p.id + (f > (EGO_PUMP + EGO_DONE) / 2 ? 1 : 0)) % EGO_COMPLIMENTS.length];
    if (quip && !v.quip) {
      v.quip = new Text({ text: '', resolution: 4, anchor: 0.5, style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 15, fill: 0x33302b } });
      this.overlay.addChild(v.quip);
    }
    if (v.quip) v.quip.visible = !!quip;
    if (quip) this.drawQuip(v.quip!, quip, v.head.x, neck, f < EGO_POP ? Math.min(1, (f / EGO_POP - 0.3) / 0.7) : null);

    // Knall
    const burst = (f - EGO_POP) / 0.045;
    if (burst > 0 && burst < 1) {
      const [cx, cy] = [v.body.x, neck - 24];
      const star = (r: number) => Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const d = r * (i % 2 ? 0.55 : i % 4 ? 0.85 : 1);
        return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85];
      }).flat();
      const r = 34 + 34 * burst;
      this.bars.poly(star(r)).fill({ color: 0xf2c230, alpha: 1 - burst * 0.8 }).stroke({ width: 2.5, color: 0x33302b, alpha: 1 - burst, join: 'round' });
      this.bars.poly(star(r * 0.6)).fill({ color: 0xfff8e6, alpha: 1 - burst });
    }
  }

  /** Sprechblase; bei einer spitzen Bemerkung ist der Zipfel eine Nadel, die dem Kopf immer näher kommt */
  private drawQuip(text: Text, words: string, headX: number, neck: number, needle: number | null) {
    text.text = words;
    const [w, h] = [text.width + 16, 23];
    const x = headX + 38 + w / 2;
    const y = neck - (needle === null ? 34 : 72);
    text.position.set(x, y);
    const g = this.bars;
    if (needle === null) {
      g.poly([x - w / 2 + 4, y - 5, x - w / 2 + 4, y + 7, x - w / 2 - 12, y + 10]).fill(0xfffaf0).stroke({ width: 1.5, color: 0x33302b, join: 'round' });
    } else {
      // Spitze: vom Blasenrand bis an die gespannte Haut
      const [tx, ty] = [headX + 21 + (1 - needle) * 13, neck - 32 - (1 - needle) * 14];
      g.poly([x - w / 2 + 6, y + 9, x - w / 2 + 20, y + 9, tx, ty]).fill(0xdfe4e6).stroke({ width: 1.5, color: 0x33302b, join: 'round' });
    }
    g.roundRect(x - w / 2, y - h / 2, w, h, 7).fill(0xfffaf0).stroke({ width: 1.5, color: 0x33302b });
  }

  private place(a: Agent, key: string, still: Pose, alpha: number, dt: number, moving: boolean, loose: boolean): View {
    let v = this.views.get(a.id);
    if (!v) {
      const body = new Sprite();
      body.anchor.set(0.5, FOOT_Y / CELL_H);
      this.objects.addChild(body);
      v = { body, mood: null, tag: null, form: null, head: null, quip: null, lift: 0, flip: 1, phase: a.id % 2, ox: 0, oy: 0 };
      this.views.set(a.id, v);
    }
    const dx = a.x - a.px;
    const dy = a.y - a.py;
    const walking = dx !== 0 || dy !== 0;
    if (walking && moving) v.phase += dt * 6;
    if (walking && dx - dy !== 0) v.flip = dx - dy > 0 ? 1 : -1;
    // wer frei herumsteht, steht nicht exakt auf der Feldmitte
    const want = loose ? 1 : 0;
    const ease = Math.min(1, dt * 6);
    v.ox += (want * (((a.id * 37) % 50) / 100 - 0.25) - v.ox) * ease;
    v.oy += (want * (((a.id * 61) % 50) / 100 - 0.25) - v.oy) * ease;
    const x = a.px + dx * alpha + v.ox;
    const y = a.py + dy * alpha + v.oy;
    v.body.texture = this.atlas.get(key, walking ? (v.phase % 2 < 1 ? 'walkA' : 'walkB') : still);
    v.body.scale.set(v.flip / 3, 1 / 3);
    v.body.position.set(isoX(x, y), isoY(x, y) - (still === 'sit' && !walking ? 5 : 0));
    v.body.zIndex = x + y;
    return v;
  }

  /** Behandlungsfortschritt über dem Patienten */
  private drawBars(sim: Simulation) {
    for (const r of sim.rooms) {
      if (!r.patient || r.timer <= 0) continue;
      const [x, y] = [r.layout.patientSpot % W, (r.layout.patientSpot / W) | 0];
      const [sx, sy] = [isoX(x, y) - 18, r.type === 'ego' ? isoY(x, y) + 12 : isoY(x, y) - 66 - (this.views.get(r.patient)?.lift ?? 0)];
      this.bars.roundRect(sx, sy, 36, 6, 3).fill(0x33302b);
      this.bars.roundRect(sx + 1, sy + 1, Math.max(4, 34 * Math.min(1, r.timer / sim.durationOf(r))), 4, 2).fill(0xf2c230);
    }
  }

  private drawMarker(sim: Simulation, sel: Selection) {
    this.marker.clear();
    this.pointer.clear();
    if (!sel) return;
    if (sel.kind === 'room') {
      const room: Room | undefined = sim.rooms.find(r => r.id === sel.id);
      if (room) quad(this.marker, room.rect).stroke({ width: 4, color: 0xfff8e6 });
      return;
    }
    const v = this.views.get(sel.id);
    // zeigt, wohin die Reise geht
    const p = sel.kind === 'patient' ? sim.patients.get(sel.id) : undefined;
    if (p && p.state !== 'leaving') {
      for (const r of sim.rooms) if (r.type === DISEASES[p.disease].room) quad(this.marker, r.rect).stroke({ width: 5, color: 0xf2c230 });
    }
    const top = v ? v.body.y - 78 - v.lift : 0;
    if (v) this.pointer.poly([v.body.x - 9, top, v.body.x + 9, top, v.body.x, top + 13]).fill(0xf2c230).stroke({ width: 2, color: 0x33302b, join: 'round' });
  }

  private drawPreview(p: Preview | null) {
    const g = this.previewG.clear();
    if (!p) return;
    const color = p.ok ? 0x2f8f6b : 0xd8402b;
    quad(g, p.rect).fill({ color, alpha: 0.35 }).stroke({ width: 3, color });
    for (const d of p.doors ?? []) this.edge(g, d, 0xfff8e6, 5);
    if (p.hoverDoor) this.edge(g, p.hoverDoor, 0xf2a51f, 10);
  }
  private edge(g: Graphics, d: Door, color: number, width: number) {
    const [dx, dy] = DIRS[d.dir];
    const [cx, cy] = [d.x + dx / 2, d.y + dy / 2];
    const [ax, ay] = [dy ? 0.4 : 0, dx ? 0.4 : 0];
    g.moveTo(isoX(cx - ax, cy - ay), isoY(cx - ax, cy - ay)).lineTo(isoX(cx + ax, cy + ay), isoY(cx + ax, cy + ay))
      .stroke({ width, color, cap: 'round' });
  }

  float(e: Extract<SimEvent, { type: 'float' }>) {
    if (this.floaters.length >= MAX_FLOATERS) return;
    const text = this.pool.pop() ?? new Text({
      text: '', resolution: 3, anchor: 0.5,
      style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 17, fill: 0xffffff, stroke: { color: 0xfff8e6, width: 4, join: 'round' } },
    });
    text.text = e.text;
    text.style.fill = e.tone === 'good' ? 0x1f6b4d : 0xb53320;
    text.visible = true;
    text.position.set(isoX(e.x, e.y), isoY(e.x, e.y) - 62);
    this.overlay.addChild(text);
    this.floaters.push({ text, life: FLOATER_LIFE });
  }
  private updateFloaters(dt: number) {
    this.floaters = this.floaters.filter(f => {
      f.life -= dt;
      f.text.y -= dt * 18;
      f.text.alpha = Math.min(1, f.life / 0.5);
      if (f.life > 0) return true;
      f.text.visible = false;
      this.pool.push(f.text);
      return false;
    });
  }
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
