import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { DISEASE_IDS, DISEASES, EGO_COMPLIMENTS, EGO_DONE, EGO_POP, EGO_PUMP, EGO_PUMPS, EGO_REMARKS, URGENCY, type LitterKind, type RoomType, type Urgency } from '../sim/content';
import { BUILD_H, DIRS, H, W, type Door, type Rect } from '../sim/grid';
import { TICK, ticketOf, type Agent, type Minister, type Patient, type Room, type Staff, type SimEvent, type Simulation } from '../sim/simulation';
import { CELL_H, FOOT_Y, NECK_UP, NECK_Y, PeopleAtlas, type Face, type Pose } from './people';
import { HALF_H, HALF_W, INK, isoX, isoY, noise, quad } from './iso';
import { drawBed, drawBin, drawDenture, drawGhost, drawRibbon, drawVehicle, drawWetSign, LITTER, type Vehicle } from './props';
import { drawFixtures, drawGround, drawRooms, electionPoster } from './scenery';
import type { Law } from '../sim/reforms';

export type Selection = { kind: 'patient' | 'staff' | 'room' | 'inspector' | 'visitor' | 'bin'; id: number } | null;
export interface Preview { rect: Rect; ok: boolean; doors: Door[] | null; hoverDoor: Door | null }

interface View {
  body: Sprite; mood: Sprite | null; tag: Sprite | null; form: Sprite | null; head: Sprite | null; quip: Text | null; ghost: Container | null;
  /** Höhe des Kopfs über Normalmaß */
  lift: number;
  flip: number; phase: number; ox: number; oy: number;
}
interface Floater { text: Text; life: number }
interface Dropped { sprite: Sprite; x: number; y: number; age: number }
interface Flying { sprite: Sprite; x: number; y: number; tx: number; ty: number; t: number }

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

/** Flugzeit von Weggeworfenem und Ausgeniestem in Sekunden */
const FLIGHT = 0.5;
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
  private litterTextures!: Record<LitterKind, Texture>;
  private binTextures!: Texture[];
  private signTexture!: Texture;
  private ghostTextures!: { kassa: Texture; private: Texture };
  /** Pfützen und Müll, unter allen Figuren */
  private dirt = new Container();
  private puddles = new Graphics();
  private litter = new Map<number, Dropped>();
  private bins = new Map<number, Sprite>();
  private signs: Sprite[] = [];
  /** Band und Betten für den Festakt */
  private stage: Graphics[] = [];
  private stageKey = '';
  private flying: Flying[] = [];
  /** Zähne, die gerade erst ausgeniest wurden und noch fliegen */
  private sneezed = new Set<number>();
  private fixtures: Container[] = [];
  private poster: Container | null = null;
  private postered: Law = 'none';
  private traffic: { sprite: Graphics; offset: number; speed: number }[] = [];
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
    // Schräge Kanten treppen bei normaler Pixeldichte, daher feiner rechnen, solange es nicht zu viele Pixel werden
    const finer = host.clientWidth * host.clientHeight * 4 < 9e6 ? 2 : 1.5;
    await this.app.init({
      resizeTo: host, antialias: true, backgroundColor: 0x8fae72,
      resolution: Math.min(2, Math.max(finer, window.devicePixelRatio || 1)), autoDensity: true, preference: 'webgl',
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
    const texture = (draw: (g: Graphics) => void) => {
      const g = new Graphics();
      draw(g);
      const { minX, minY, width, height } = g.getLocalBounds();
      return this.app.renderer.generateTexture({ target: g, resolution: 4, defaultAnchor: { x: -minX / width, y: -minY / height } });
    };
    this.litterTextures = Object.fromEntries(Object.entries(LITTER).map(([kind, draw]) => [kind, texture(draw)])) as Record<LitterKind, Texture>;
    this.binTextures = [0, 1, 2, 3].map(level => texture(g => drawBin(g, level)));
    this.signTexture = texture(drawWetSign);
    this.ghostTextures = { kassa: texture(g => drawGhost(g, false)), private: texture(g => drawGhost(g, true)) };
    this.dirt.addChild(this.puddles);
    this.world.addChild(this.ground, this.floor, this.dirt, this.marker, this.objects, this.overlay);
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
    const test = (kind: 'patient' | 'staff' | 'inspector' | 'visitor', id: number) => {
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
    for (const v of sim.minister?.crew ?? []) test('visitor', v.id);
    if (best) return best;
    const t = this.toTile(sx, sy);
    const [x, y] = [Math.round(t.x), Math.round(t.y)];
    const bin = sim.binAt(x, y) ?? [...sim.bins].reverse().find(b => {
      const s = this.bins.get(b.id);
      return s && Math.abs(wx - s.x) < 11 && wy < s.y + 4 && wy > s.y - 30;
    });
    if (bin) return { kind: 'bin', id: bin.id };
    const room = sim.rooms.find(r => x >= r.rect.x && x < r.rect.x + r.rect.w && y >= r.rect.y && y < r.rect.y + r.rect.h);
    return room ? { kind: 'room', id: room.id } : null;
  }

  // ---------- Zeichnen ----------
  private reset() {
    for (const v of this.views.values()) this.dropView(v);
    this.views.clear();
    for (const f of this.floaters) { f.text.visible = false; this.pool.push(f.text); }
    this.floaters = [];
    for (const l of this.litter.values()) l.sprite.destroy();
    this.litter.clear();
    for (const s of this.bins.values()) s.destroy();
    this.bins.clear();
    this.sneezed.clear();
    this.setStage(null);
    for (const f of this.flying) f.sprite.destroy();
    this.flying = [];
  }
  private dropView(v: View) {
    v.body.destroy();
    v.mood?.destroy();
    v.tag?.destroy();
    v.form?.destroy();
    v.head?.destroy();
    v.quip?.destroy();
    v.ghost?.destroy({ children: true });
  }

  /** alpha: Anteil zwischen vorigem und aktuellem Simulationsschritt; dt: echte Sekunden */
  render(sim: Simulation, alpha: number, dt: number, moving: boolean, selection: Selection, preview: Preview | null) {
    if (this.drawn !== sim) {
      this.reset();
      this.ground.removeChildren().forEach(c => c.destroy({ children: true }));
      this.fixtures.forEach(c => c.destroy({ children: true }));
      this.fixtures = drawFixtures(sim.setting);
      this.objects.addChild(...this.fixtures);
      this.startTraffic(sim);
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
    if (this.postered !== sim.reform) {
      this.poster?.destroy({ children: true });
      this.poster = electionPoster(sim.reform);
      if (this.poster) this.objects.addChild(this.poster);
      this.postered = sim.reform;
    }
    if (moving) this.time += dt;
    this.bars.clear();
    this.drawFloorDirt(sim, dt);
    this.drawTraffic();
    for (const p of sim.patients.values()) {
      this.drawPatient(p, alpha, dt, moving);
      if (p.outcome === 'died') this.drawGhostOf(sim, p, alpha);
      else if (p.disease === 'egoblaehung') this.drawEgo(sim, p);
    }
    for (const s of sim.staff.values()) this.drawStaff(s, alpha, dt, moving);
    const boss = sim.inspector;
    if (boss) this.place(boss, 'inspector-0', 'stand', alpha, dt, moving, false);
    this.drawMinister(sim, alpha, dt, moving);
    const crew = sim.minister?.crew ?? [];
    for (const [id, v] of this.views) {
      if (id !== boss?.id && !sim.patients.has(id) && !sim.staff.has(id) && !crew.some(c => c.id === id)) {
        this.dropView(v);
        this.views.delete(id);
      }
    }
    this.drawEffects(sim);
    this.drawBars(sim);
    this.drawMarker(sim, selection);
    this.drawPreview(preview);
    this.updateFloaters(dt);
  }

  // ---------- Müll und Wischwasser ----------
  private drawFloorDirt(sim: Simulation, dt: number) {
    const present = new Set<number>();
    for (const l of sim.litter) {
      present.add(l.id);
      let d = this.litter.get(l.id);
      if (!d) {
        const [x, y] = [(l.tile % W) + l.ox, ((l.tile / W) | 0) + l.oy];
        const sprite = new Sprite(this.litterTextures[l.kind]);
        sprite.scale.x = l.id % 2 ? 1 : -1;
        this.dirt.addChild(sprite);
        // ausgenieste Zähne fliegen erst noch, geladene liegen schon
        d = { sprite, x: isoX(x, y), y: isoY(x, y), age: l.kind !== 'denture' ? 0 : this.sneezed.delete(l.id) ? -FLIGHT : 1 };
        this.litter.set(l.id, d);
      }
      // fällt aus der Hand und hüpft einmal nach
      d.age += dt;
      const t = d.age / 0.32;
      const up = t < 1 ? 24 * (1 - t * t) : t < 1.7 ? Math.sin(((t - 1) / 0.7) * Math.PI) * 4 : 0;
      d.sprite.visible = d.age >= 0;
      d.sprite.position.set(d.x, d.y - up);
      if (l.kind === 'denture' && d.age > 0.6) {
        // klappert in Schüben über den Boden
        const beat = (this.time + l.id) % 1.6 < 0.8 ? Math.abs(Math.sin(this.time * 16)) : 0;
        d.sprite.y -= beat * 5;
        d.sprite.rotation = beat * Math.sin(this.time * 8) * 0.25;
      }
    }
    for (const [id, d] of this.litter) {
      if (present.has(id)) continue;
      d.sprite.destroy();
      this.litter.delete(id);
    }

    for (const b of sim.bins) {
      let s = this.bins.get(b.id);
      if (!s) {
        s = new Sprite();
        this.objects.addChild(s);
        this.bins.set(b.id, s);
      }
      const [x, y] = [(b.tile % W) - 0.3, ((b.tile / W) | 0) - 0.3];
      const { binSize, binEmptyFrom } = sim.balance;
      s.texture = this.binTextures[b.fill >= binSize ? 3 : b.fill >= binEmptyFrom ? 2 : b.fill > 2 ? 1 : 0];
      s.position.set(isoX(x, y), isoY(x, y));
      s.zIndex = x + y;
      // wackelt beim Ausleeren
      const emptying = [...sim.staff.values()].some(o => o.chore === b.id && o.work > 0);
      s.rotation = emptying ? Math.sin(this.time * 22) * 0.12 : 0;
    }
    for (const [id, s] of this.bins) {
      if (sim.bins.some(b => b.id === id)) continue;
      s.destroy();
      this.bins.delete(id);
    }

    this.puddles.clear();
    sim.wet.forEach((w, i) => {
      const [x, y] = [isoX(w.tile % W, (w.tile / W) | 0), isoY(w.tile % W, (w.tile / W) | 0)];
      const k = Math.min(1, w.left / 3);
      this.puddles.ellipse(x, y, 25, 11.5).fill({ color: 0x7fb4c4, alpha: 0.36 * k }).ellipse(x - 6, y - 3, 9, 2.6).ellipse(x + 9, y + 3, 5, 1.6).fill({ color: 0xffffff, alpha: 0.6 * k });
      if (!this.signs[i]) {
        this.signs[i] = new Sprite(this.signTexture);
        this.objects.addChild(this.signs[i]);
      }
      this.signs[i].visible = true;
      this.signs[i].position.set(x + 15, y - 5);
      this.signs[i].zIndex = (w.tile % W) + ((w.tile / W) | 0) - 0.05;
    });
    for (let i = sim.wet.length; i < this.signs.length; i++) this.signs[i].visible = false;

    this.flying = this.flying.filter(f => {
      f.t += dt / FLIGHT;
      if (f.t >= 1) {
        f.sprite.destroy();
        return false;
      }
      f.sprite.position.set(f.x + (f.tx - f.x) * f.t, f.y + (f.ty - f.y) * f.t - Math.sin(f.t * Math.PI) * 34);
      f.sprite.rotation = f.t * 11;
      return true;
    });
  }

  toss(sim: Simulation, e: Extract<SimEvent, { type: 'toss' }>) {
    const bin = sim.bins.find(b => b.id === e.bin);
    if (!bin || this.flying.length > 20) return;
    const [bx, by] = [(bin.tile % W) - 0.3, ((bin.tile / W) | 0) - 0.3];
    const sprite = new Sprite(this.litterTextures[e.kind]);
    this.overlay.addChildAt(sprite, 0);
    this.flying.push({ sprite, x: isoX(e.x, e.y), y: isoY(e.x, e.y) - 22, tx: isoX(bx, by), ty: isoY(bx, by) - 22, t: 0 });
  }

  sneeze(sim: Simulation, e: Extract<SimEvent, { type: 'sneeze' }>) {
    const l = sim.litter.find(o => o.id === e.litter);
    if (!l) return;
    const [x, y] = [(l.tile % W) + l.ox, ((l.tile / W) | 0) + l.oy];
    const sprite = new Sprite(this.litterTextures.denture);
    this.overlay.addChildAt(sprite, 0);
    this.sneezed.add(l.id);
    this.flying.push({ sprite, x: isoX(e.x, e.y), y: isoY(e.x, e.y) - 38, tx: isoX(x, y), ty: isoY(x, y), t: 0 });
  }

  // ---------- Straße ----------
  private startTraffic(sim: Simulation) {
    for (const c of this.traffic) c.sprite.destroy();
    const local: Vehicle = sim.setting.decor === 'hay' ? 'tractor' : 'car';
    const fleet: [Vehicle, number][] = [['car', 0x5b7fa6], [local, 0xb5573c], ['ambulance', 0], ['car', 0xe0a83c]];
    this.traffic = fleet.map(([kind, color], i) => {
      const sprite = new Graphics();
      drawVehicle(sprite, kind, color);
      this.objects.addChild(sprite);
      // alle gleich schnell, sonst fahren sie durcheinander durch
      return { sprite, offset: i * 27 + noise(i + 5) * 12, speed: 3.4 };
    });
  }
  private drawTraffic() {
    for (const c of this.traffic) {
      const x = ((this.time * c.speed + c.offset) % 116) - 44;
      const y = H + 0.75;
      c.sprite.position.set(isoX(x, y), isoY(x, y) + Math.sin(this.time * 13 + c.offset) * 0.5);
      c.sprite.zIndex = x + y;
    }
  }

  // ---------- Ministerbesuch ----------
  private setStage(m: Minister | null) {
    const key = m ? [m.phase === 'leaving', m.spot, ...m.beds].join() : '';
    if (key === this.stageKey) return;
    this.stageKey = key;
    for (const g of this.stage) g.destroy();
    this.stage = [];
    if (!m) return;
    const put = (tile: number, front: number, draw: (g: Graphics) => void) => {
      const g = new Graphics();
      draw(g);
      const [x, y] = [tile % W, (tile / W) | 0];
      g.position.set(isoX(x, y), isoY(x, y));
      g.zIndex = x + y + front;
      this.objects.addChild(g);
      this.stage.push(g);
    };
    put(m.spot, 0.42, g => drawRibbon(g, m.phase === 'leaving'));
    for (const t of m.beds) put(t, 0, drawBed);
  }

  private drawMinister(sim: Simulation, alpha: number, dt: number, moving: boolean) {
    const m = sim.minister;
    this.setStage(m);
    if (!m) return;
    for (const v of m.crew) this.place(v, `visitor-${v.role}`, 'stand', alpha, dt, moving, false);
    const [boss, camera] = m.crew.map(v => this.views.get(v.id)!);
    // Blitzlicht, im Zweifel öfter als nötig
    const k = (this.time % 1.7) / 0.16;
    if (m.phase === 'speech' && k < 1) {
      const [x, y] = [camera.body.x + camera.flip * 6, camera.body.y - 26];
      const star = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const r = (i % 2 ? 9 : 24) * (0.6 + k * 0.6);
        return [x + Math.cos(a) * r, y + Math.sin(a) * r];
      }).flat();
      this.bars.poly(star).fill({ color: 0xffffff, alpha: 1 - k * 0.5 });
    }
    const words = sim.speechLine();
    if (words && !boss.quip) {
      boss.quip = new Text({ text: '', resolution: 4, anchor: 0.5, style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 15, fill: INK } });
      this.overlay.addChild(boss.quip);
    }
    if (boss.quip) boss.quip.visible = !!words;
    if (words) this.drawQuip(boss.quip!, words, boss.body.x - 14, boss.body.y - 32, null);
  }

  // ---------- Leben in den Räumen ----------
  private drawEffects(sim: Simulation) {
    const g = this.bars;
    const t = this.time;
    for (const r of sim.rooms) {
      if (!r.patient || r.timer <= 0) continue;
      const machine = r.layout.furniture[0];
      const [x, y] = [isoX(machine.x, machine.y), isoY(machine.x, machine.y)];
      const f = r.timer / sim.durationOf(r);
      if (r.type === 'caffeine') {
        for (let i = 0; i < 4; i++) {
          const k = (t * 0.7 + i / 4) % 1;
          g.circle(x + Math.sin(k * 7 + i) * 4, y - 62 - k * 24, 2.5 + k * 4.5).fill({ color: 0xfffaf0, alpha: 0.75 * (1 - k) });
        }
      } else if (r.type === 'antenna') {
        for (let i = 0; i < 3; i++) {
          const k = (t * 0.9 + i / 3) % 1;
          const radius = 6 + k * 24;
          g.moveTo(x - 16 + Math.cos(2.2) * radius, y - 32 + Math.sin(2.2) * radius).arc(x - 16, y - 32, radius, 2.2, 4.1).stroke({ width: 2.6, color: 0xd8402b, alpha: 1 - k, cap: 'round' });
        }
      } else if (r.type === 'unformat') {
        const k = Math.abs(((t * 0.8) % 2) - 1);
        g.poly([x - 9, y - 9 - k * 30, x + 11, y + 1 - k * 30, x + 11, y + 4 - k * 30, x - 9, y - 6 - k * 30]).fill({ color: 0x5fe08a, alpha: 0.9 });
      } else if (r.type === 'studio') {
        for (let i = 0; i < 3; i++) this.note(x - 6, y - 48, (t * 0.55 + i / 3) % 1, i);
      } else if (r.type === 'deadline') {
        const ring = Math.sin(t * 34) * 2;
        for (const s of [-1, 1]) g.moveTo(x + s * (17 + ring), y - 62).lineTo(x + s * (24 + ring), y - 68).moveTo(x + s * (18 + ring), y - 54).lineTo(x + s * (27 + ring), y - 55).stroke({ width: 2.4, color: 0xd8402b, cap: 'round' });
      } else if (r.type === 'lostfound') {
        for (let i = 0; i < 3; i++) {
          const k = (t * 0.6 + i / 3) % 1;
          const [px, py] = [x - 8 + i * 11 + Math.sin(k * 5 + i) * 7, y - 34 - Math.sin(k * Math.PI) * 34];
          g.rect(px - 4, py - 5, 8, 10).fill({ color: [0xfffaf0, 0xf6e27a, 0xbfd6d4][i], alpha: Math.min(1, (1 - k) * 3) }).stroke({ width: 1, color: INK, alpha: Math.min(1, (1 - k) * 3) });
        }
      } else if (r.type === 'teeth') {
        // das Mustergebiss führt vor, wie es ginge
        drawDenture(g, x + 1, y - 20, 1.35, 1.5 + Math.abs(Math.sin(t * 9)) * 5);
      } else if (r.type === 'gp' && f > 0.15) {
        // „Hm.“
        const [bx, by] = [isoX(r.rect.x, r.rect.y) - 21, isoY(r.rect.x, r.rect.y) - 60];
        g.roundRect(bx - 13, by - 8, 26, 15, 6).poly([bx + 5, by + 6, bx + 12, by + 13, bx + 11, by + 4]).fill(0xfffaf0);
        for (let i = 0; i < 3; i++) g.circle(bx - 6 + i * 6, by - 0.5 - Math.max(0, Math.sin(t * 5 - i * 0.9)) * 2.5, 1.7).fill(INK);
      }
    }
    if (sim.patients.size > 150) return;
    for (const p of sim.patients.values()) {
      const v = this.views.get(p.id);
      if (!v) continue;
      if (p.teeth === 'fixed') this.sparkle(v.body.x + v.flip * 4, v.body.y - 37, (t * 0.9 + p.id * 0.31) % 1);
      if (p.lostTeeth && p.slip <= 0) this.question(v.body.x + 14, v.body.y - 60 + Math.sin(t * 5) * 2);
      if (p.state !== 'queue') continue;
      if (p.disease === 'ohrwurm') this.note(v.body.x + 15, v.body.y - 42, (t * 0.5 + p.id * 0.37) % 1, p.id);
      else if (p.disease === 'montagitis' && p.seat >= 0 && p.tile === p.seat && p.next < 0) {
        const k = (t * 0.35 + p.id * 0.29) % 1;
        const [zx, zy, s] = [v.body.x + 14 + k * 9, v.body.y - 48 - k * 20, 4 + k * 4];
        g.moveTo(zx, zy).lineTo(zx + s, zy).lineTo(zx, zy + s).lineTo(zx + s, zy + s).stroke({ width: 1.8, color: 0x44678c, alpha: Math.sin(k * Math.PI), cap: 'round', join: 'round' });
      }
    }
  }
  /** Zahnpastawerbung, k von 0 bis 1 */
  private sparkle(x: number, y: number, k: number) {
    const r = Math.sin(Math.min(1, k * 2) * Math.PI) * 13;
    if (r < 1) return;
    const star = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + k;
      return [x + Math.cos(a) * r * (i % 2 ? 0.22 : 1), y + Math.sin(a) * r * (i % 2 ? 0.22 : 1)];
    }).flat();
    this.bars.poly(star).fill(0xffffff).stroke({ width: 1.2, color: 0xf2c230, join: 'round' });
  }
  private question(x: number, y: number) {
    this.bars.circle(x, y, 9).fill(0xfffaf0).stroke({ width: 1.4, color: INK });
    this.bars.moveTo(x - 3, y - 2.5).quadraticCurveTo(x - 2.5, y - 5.5, x + 0.3, y - 5.3).quadraticCurveTo(x + 3.6, y - 4.8, x + 2.8, y - 2)
      .quadraticCurveTo(x + 2, y - 0.4, x, y + 0.6).lineTo(x, y + 1.8).stroke({ width: 1.8, color: 0xa8432c, cap: 'round' });
    this.bars.circle(x, y + 4.8, 1.2).fill(0xa8432c);
  }

  /** aufsteigende Musiknote, k von 0 bis 1 */
  private note(x: number, y: number, k: number, n: number) {
    const [nx, ny, alpha] = [x + Math.sin(k * 6 + n) * 5 + k * 5, y - k * 26, Math.sin(k * Math.PI)];
    this.bars.moveTo(nx + 2.4, ny).lineTo(nx + 2.4, ny - 9).quadraticCurveTo(nx + 6, ny - 8, nx + 6, ny - 4).stroke({ width: 1.5, color: 0xa34f70, alpha });
    this.bars.ellipse(nx, ny, 2.9, 2.2).fill({ color: 0xa34f70, alpha });
  }

  private drawStaff(s: Staff, alpha: number, dt: number, moving: boolean) {
    const resting = s.breakSeat >= 0 && s.tile === s.breakSeat && s.next < 0;
    const pose = resting ? 'sit' : s.work > 0 ? (this.time * 3.2 % 1 < 0.5 ? 'sweepA' : 'sweepB') : 'stand';
    const v = this.place(s, `${s.role}-${s.look}`, pose, alpha, dt, moving, !s.room && s.breakSeat < 0 && !s.chore);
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
    const died = p.outcome === 'died';
    const loose = died ? p.seat < 0 : p.state === 'leaving' || (p.state === 'queue' && p.seat < 0);
    const key = PeopleAtlas.patientKey(p.outcome === 'cured' || (died && p.disease === 'egoblaehung') ? undefined : p.disease, p.isPrivate, p.look);
    const v = this.place(p, key, died ? 'blink' : seated ? 'sit' : 'stand', alpha, dt, moving, loose);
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

  /** Kippt um, dann steigt der Geist samt Wartenummer nach oben. Allein aus der Restzeit berechnet, damit Pause und Laden stimmen. */
  private drawGhostOf(sim: Simulation, p: Patient, alpha: number) {
    const v = this.views.get(p.id)!;
    const total = sim.balance.dyingTime;
    const t = Math.max(0, total - p.slip - TICK * (1 - alpha));
    if (v.head) v.head.visible = false;
    v.lift = 0;
    v.body.rotation = -v.flip * Math.min(1, t / 0.3) ** 2 * 1.45;
    v.body.alpha *= clamp((total - t) / 0.8, 0, 1);

    const k = clamp((t - 0.9) / (total - 0.9), 0, 1);
    if (!v.ghost) {
      const sprite = new Sprite(this.ghostTextures[p.isPrivate ? 'private' : 'kassa']);
      const ticket = new Text({ text: String(ticketOf(p)), resolution: 4, anchor: 0.5, style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 10, fill: INK } });
      ticket.position.set(17, -15.5);
      v.ghost = new Container();
      v.ghost.addChild(sprite, ticket);
      this.overlay.addChild(v.ghost);
    }
    v.ghost.visible = k > 0;
    v.ghost.alpha = 0.92 * Math.min(1, k * 8, (1 - k) * 5);
    v.ghost.position.set(v.body.x + Math.sin(t * 2.2) * 7, v.body.y - 6 - k * 125);
    v.ghost.rotation = Math.sin(t * 2.2 + 1) * 0.07;

    if (!v.quip) {
      v.quip = new Text({ text: '', resolution: 4, anchor: 0.5, style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 15, fill: INK } });
      this.overlay.addChild(v.quip);
    }
    v.quip.visible = k > 0.12 && k < 0.88;
    if (v.quip.visible) this.drawQuip(v.quip, p.thought, v.ghost.x, v.ghost.y, null);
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
    v.head.alpha = v.body.alpha;
    v.head.visible = p.slip <= 0;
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
      v = { body, mood: null, tag: null, form: null, head: null, quip: null, ghost: null, lift: 0, flip: 1, phase: a.id % 2, ox: 0, oy: 0 };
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
    // blinzelt, atmet und federt beim Gehen
    const blink = (this.time + a.id * 0.73) % 3.7 < 0.14;
    const pose: Pose = walking ? (v.phase % 2 < 1 ? 'walkA' : 'walkB') : blink && still === 'stand' ? 'blink' : blink && still === 'sit' ? 'sitBlink' : still;
    const breath = walking ? 0 : Math.sin(this.time * 2.1 + a.id) * 0.012;
    const hop = walking ? Math.abs(Math.sin(v.phase * Math.PI)) * 2.2 : 0;
    v.body.texture = this.atlas.get(key, pose);
    v.body.scale.set(v.flip / 3, (1 + breath) / 3);
    v.body.position.set(isoX(x, y), isoY(x, y) - (still === 'sit' && !walking ? 5 : 0) - hop);
    // auf der Bananenschale: Beine hoch, kurz liegen, aufrappeln
    const down = a.slip > 0 ? Math.min(1, (1.4 - a.slip) / 0.18, a.slip / 0.3) : 0;
    v.body.rotation = -v.flip * down * 1.45;
    // steigt am Straßenrand ins Bild, statt aus dem Nichts aufzutauchen
    v.body.alpha = clamp(1 - (a.py + dy * alpha - (H - 1.6)) / 0.6, 0, 1);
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
    if (sel.kind === 'bin') {
      const bin = sim.bins.find(b => b.id === sel.id);
      if (bin) quad(this.marker, { x: bin.tile % W, y: (bin.tile / W) | 0, w: 1, h: 1 }).stroke({ width: 4, color: 0xf2c230 });
      return;
    }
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
    text.style.fill = e.tone === 'good' ? 0x1f6b4d : e.tone === 'plain' ? INK : 0xb53320;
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
