import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/600.css';
import './ui/style.css';
import { Sound } from './audio/sound';
import { Renderer, type Preview, type Selection } from './render/renderer';
import { ROOMS, type RoomType } from './sim/content';
import { addProgress, deserialize, keepPrevious, progressIn, readGentle, readSlot, removeSlot, serialize, writeSlot, type Slot } from './save';
import type { CampaignId } from './sim/campaign';
import { DIRS, type Door, type Rect } from './sim/grid';
import { campaignClinic, furnishedClinic, stressClinic } from './sim/presets';
import { Simulation, TICK } from './sim/simulation';
import { Ui, type StartMode, type UiHost } from './ui/ui';

const STRESS_PATIENTS = 1000;
/** Schutz vor Aufschaukeln, falls ein Rechner nicht nachkommt */
const MAX_TICKS_PER_FRAME = 12;
const AUTOSAVE_SECONDS = 20;

class Game implements UiHost {
  sim = new Simulation(1);
  speed = 0;
  selection: Selection = null;
  buildType: RoomType | 'bin' | null = null;
  playing = false;
  readonly sound = new Sound();

  private renderer = new Renderer();
  private ui = new Ui(this);
  private host = document.getElementById('game')!;
  private preview: Preview | null = null;
  /** Eckfeld beim Aufziehen eines Raums */
  private anchor: { x: number; y: number } | null = null;
  private pointer = { x: 0, y: 0, downX: 0, downY: 0, button: -1, panning: false };
  private keys = new Set<string>();
  private acc = 0;
  private uiIn = 0;
  private autosaveIn = AUTOSAVE_SECONDS;
  private perf = { frames: 0, time: 0, simMs: 0, ticks: 0 };

  async run() {
    await Promise.all([document.fonts.load('600 12px "Barlow Condensed"'), document.fonts.load('400 15px "Barlow"')]);
    await this.renderer.init(this.host);
    this.bindInput();
    this.ui.update();
    this.ui.announce('Willkommen. Bitte ziehen Sie eine Nummer. Der Nummernautomat ist defekt.');
    this.ui.showStart();
    const tick = (t: { elapsedMS: number }) => {
      try {
        this.frame(t.elapsedMS / 1000);
      } catch (e) {
        // sonst liefe die Klinik bei leerem Bild unbemerkt weiter
        console.error(e);
        this.renderer.app.ticker.remove(tick);
        this.playing = false;
        this.sound.setCalm(true);
        this.ui.showCrash();
      }
    };
    this.renderer.app.ticker.add(tick);
  }

  start(mode: StartMode) {
    const seed = (Math.random() * 1e9) | 0;
    this.autosave();
    if (mode !== 'stress') keepPrevious();
    this.adopt(mode === 'stress' ? stressClinic(seed, STRESS_PATIENTS) : mode === 'furnished' ? furnishedClinic(seed)
      : mode === 'empty' ? new Simulation(seed) : campaignClinic(seed, mode.slice('clinic:'.length) as CampaignId));
  }

  private adopt(sim: Simulation) {
    this.cancelBuild();
    this.selection = null;
    this.sim = sim;
    sim.mortal = !readGentle();
    this.playing = true;
    this.autosaveIn = AUTOSAVE_SECONDS;
    this.speed = 1;
    this.acc = 0;
    this.perf = { frames: 0, time: 0, simMs: 0, ticks: 0 };
    this.ui.perf(sim.stressTarget ? 'Messung läuft …' : null);
    this.renderer.centre();
  }

  private announce(text: string) {
    this.sound.play('gong');
    this.ui.announce(text);
  }

  // ---------- Speichern ----------
  private autosave() {
    if (this.playing && this.sim.rooms.length && !this.sim.over && !this.sim.stressTarget) writeSlot('auto', this.sim);
  }

  save(slot: Slot): boolean {
    return writeSlot(slot, this.sim);
  }

  load(slot: Slot): boolean {
    // zuerst lesen: das Sichern der laufenden Partie kann genau diesen Platz überschreiben
    const text = readSlot(slot);
    return !!text && this.loadText(text, slot === 'auto' && !this.playing);
  }

  private loadText(text: string, replacesAuto = false): boolean {
    let sim: Simulation;
    try {
      sim = deserialize(text);
      addProgress(progressIn(text));
    } catch (e) {
      console.info('Spielstand nicht geladen:', e);
      return false;
    }
    if (!replacesAuto) {
      this.autosave();
      keepPrevious();
    }
    this.adopt(sim);
    this.autosave();
    return true;
  }

  exportSave() {
    const url = URL.createObjectURL(new Blob([serialize(this.sim)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kassa-oder-privat-tag-${this.sim.day}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  importSave(done: (ok: boolean) => void) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (file) done(this.loadText(await file.text().catch(() => '')));
    };
    input.click();
  }

  private frame(elapsed: number) {
    const dt = Math.min(elapsed, 0.25);
    this.acc += dt * this.speed;
    let ticks = Math.floor(this.acc / TICK);
    if (ticks > MAX_TICKS_PER_FRAME) {
      ticks = MAX_TICKS_PER_FRAME;
      this.acc = ticks * TICK;
    }
    this.acc -= ticks * TICK;
    const t0 = performance.now();
    for (let i = 0; i < ticks; i++) {
      this.sim.tick();
      if (this.sim.events.some(e => e.type === 'quarter' || e.type === 'won' || e.type === 'inspection' || e.type === 'minister' || e.type === 'photo' || e.type === 'ballot')) break;
    }
    this.perf.simMs += performance.now() - t0;
    this.perf.ticks += ticks;

    for (const e of this.sim.events) {
      if (e.type === 'announce') this.announce(e.text);
      else if (e.type === 'cue') this.sound.play(e.cue, e.cue === 'inspect' ? 1.3 : 0);
      else if (e.type === 'float') {
        this.renderer.float(e);
        if (e.cue) this.sound.play(e.cue);
      }
      else if (e.type === 'toss') {
        this.renderer.toss(this.sim, e);
        this.sound.play('toss');
      }
      else if (e.type === 'sneeze') this.renderer.sneeze(this.sim, e);
      else if (e.type === 'quarter') {
        this.sound.play('paper');
        this.ui.showQuarter(e.report);
      }
      else if (e.type === 'ballot') this.ui.showBallot();
      else if (e.type === 'minister') this.ui.showMinister();
      else if (e.type === 'photo') this.ui.showPhoto(e.result);
      else if (e.type === 'inspection') {
        this.sound.play('paper');
        this.ui.showInspection(e.result);
      } else if (e.type === 'won') {
        this.sound.play('won');
        if (this.sim.clinic !== 'free') addProgress({ [this.sim.clinic]: this.sim.day });
        this.ui.showWon();
      }
      else {
        this.playing = false;
        this.sound.play('bankrupt');
        removeSlot('auto');
        this.ui.showBankrupt();
      }
    }
    this.sim.events.length = 0;
    if (this.speed && (this.autosaveIn -= dt) <= 0) {
      this.autosaveIn = AUTOSAVE_SECONDS;
      this.autosave();
    }

    this.sound.setCalm(!this.speed);
    if (this.speed && this.sim.humming) this.sound.play('hum');
    const pan = 700 * dt;
    const k = (a: string, b: string) => Number(this.keys.has(a) || this.keys.has(b));
    const [px, py] = [k('ArrowLeft', 'a') - k('ArrowRight', 'd'), k('ArrowUp', 'w') - k('ArrowDown', 's')];
    if (px || py) this.renderer.pan(px * pan, py * pan);

    this.renderer.render(this.sim, Math.min(1, this.acc / TICK), dt * Math.min(2, this.speed || 1), this.speed > 0, this.selection, this.preview);
    if ((this.uiIn -= dt) <= 0) {
      this.uiIn = 0.2;
      this.ui.update();
    }
    this.perf.frames++;
    if ((this.perf.time += elapsed) >= 1 && this.sim.stressTarget) {
      const { frames, time, simMs, ticks: n } = this.perf;
      this.ui.perf(`${Math.round(frames / time)} Bilder/s, Simulation ${(simMs / Math.max(1, n)).toLocaleString('de-DE', { maximumFractionDigits: 2 })} ms je Schritt, ${this.sim.patients.size} Patienten`);
      this.perf = { frames: 0, time: 0, simMs: 0, ticks: 0 };
    }
  }

  portrait(type: RoomType) {
    return this.renderer.portraitUrl(type);
  }

  // ---------- Bauen ----------
  chooseRoom(type: RoomType | 'bin') {
    if (this.buildType === type) return this.cancelBuild();
    this.cancelBuild();
    this.selection = null;
    this.buildType = type;
    this.host.classList.add('building');
    this.ui.hint(type === 'bin' ? BIN_HINT : isFixed(type) ? 'Klicke auf einen freien Platz. Rechtsklick bricht ab.' : 'Ziehe den Raum mit gedrückter Maustaste auf. Ein Klick baut die Mindestgröße.');
  }

  private cancelBuild() {
    this.buildType = null;
    this.preview = null;
    this.anchor = null;
    this.host.classList.remove('building');
    this.ui.hint(null);
  }

  private tileAtPointer() {
    const t = this.renderer.toTile(this.pointer.x, this.pointer.y);
    return { x: Math.round(t.x), y: Math.round(t.y) };
  }

  /** Bleibt danach in der Hand, denn einer reicht nie */
  private placeBin() {
    const { x, y } = this.tileAtPointer();
    const result = this.sim.placeBin(x, y);
    if (result.ok) this.sound.play('build');
    this.ui.hint(result.ok ? BIN_HINT : result.reason, !result.ok);
    this.updatePreview();
    this.ui.update();
  }

  private rectAt(type: RoomType): Rect {
    const { x, y } = this.tileAtPointer();
    const d = ROOMS[type];
    const a = this.anchor;
    if (!a || (a.x === x && a.y === y)) return { x: a?.x ?? x, y: a?.y ?? y, w: d.minW, h: d.minH };
    if (isFixed(type)) return { x, y, w: d.minW, h: d.minH };
    return { x: Math.min(a.x, x), y: Math.min(a.y, y), w: Math.abs(a.x - x) + 1, h: Math.abs(a.y - y) + 1 };
  }

  private updatePreview() {
    const type = this.buildType;
    if (!type) return;
    if (type === 'bin') {
      const { x, y } = this.tileAtPointer();
      this.preview = { rect: { x, y, w: 1, h: 1 }, ok: this.sim.checkBin(x, y).ok, doors: null, hoverDoor: null };
      return;
    }
    if (this.preview?.doors) {
      const t = this.renderer.toTile(this.pointer.x, this.pointer.y);
      let best = Infinity;
      for (const d of this.preview.doors) {
        const [dx, dy] = DIRS[d.dir];
        const dist = Math.hypot(d.x + dx / 2 - t.x, d.y + dy / 2 - t.y);
        if (dist < best) { best = dist; this.preview.hoverDoor = d; }
      }
      return;
    }
    const rect = this.rectAt(type);
    const check = this.sim.checkRect(type, rect);
    this.preview = { rect, ok: check.ok, doors: null, hoverDoor: null };
    if (this.anchor) this.ui.hint(check.ok ? `${rect.w} × ${rect.h} Felder, ${this.sim.roomCost(type, rect).toLocaleString('de-DE')} €` : check.reason, !check.ok);
  }

  /** Raumfläche steht fest: entweder gleich bauen oder Tür wählen lassen */
  private commitRect(type: RoomType) {
    this.updatePreview();
    const rect = this.preview!.rect;
    this.anchor = null;
    const check = this.sim.checkRect(type, rect);
    if (!check.ok) return this.ui.hint(check.reason, true, 3);
    if (ROOMS[type].open) return this.finishBuild(type, rect, null);
    const doors = this.sim.doorOptions(type, rect);
    if (!doors.length) return this.ui.hint('Hier passt keine Tür hin, ohne jemanden einzumauern.', true, 3);
    this.preview!.doors = doors;
    this.updatePreview();
    this.ui.hint('Und jetzt die Tür: Klicke auf eine der hellen Kanten.');
  }

  private finishBuild(type: RoomType, rect: Rect, door: Door | null) {
    const result = this.sim.build(type, rect, door);
    if (!result.ok) {
      this.preview = null;
      return this.ui.hint(result.reason, true, 3);
    }
    this.sound.play('build');
    this.cancelBuild();
    this.ui.update();
  }

  // ---------- Eingabe ----------
  private bindInput() {
    const p = this.pointer;
    const at = (e: PointerEvent | WheelEvent) => { p.x = e.clientX; p.y = e.clientY; };
    this.host.addEventListener('contextmenu', e => e.preventDefault());
    this.host.addEventListener('pointerdown', e => {
      (document.activeElement as HTMLElement | null)?.blur();
      at(e);
      Object.assign(p, { downX: p.x, downY: p.y, button: e.button, panning: false });
      this.host.setPointerCapture(e.pointerId);
      if (e.button === 0 && this.buildType && this.buildType !== 'bin' && !this.preview?.doors) {
        this.anchor = this.tileAtPointer();
        this.updatePreview();
      }
    });
    this.host.addEventListener('pointermove', e => {
      const [ox, oy] = [p.x, p.y];
      at(e);
      if (p.button >= 0 && !(p.button === 0 && this.buildType)) {
        if (Math.hypot(p.x - p.downX, p.y - p.downY) > 5) p.panning = true;
        if (p.panning) {
          this.host.classList.add('dragging');
          this.renderer.pan(p.x - ox, p.y - oy);
        }
      }
      this.updatePreview();
    });
    this.host.addEventListener('pointerup', e => {
      at(e);
      const { button, panning } = p;
      p.button = -1;
      this.host.classList.remove('dragging');
      if (panning) return;
      if (button === 2) return this.cancelBuild();
      if (button !== 0) return;
      if (!this.buildType) {
        this.selection = this.renderer.pickAt(this.sim, p.x, p.y);
        this.ui.update();
      } else if (this.buildType === 'bin') {
        this.placeBin();
      } else if (this.preview?.doors) {
        this.updatePreview();
        this.finishBuild(this.buildType, this.preview.rect, this.preview.hoverDoor);
      } else if (this.anchor) {
        this.commitRect(this.buildType);
      }
    });
    this.host.addEventListener('pointercancel', () => {
      p.button = -1;
      this.anchor = null;
      this.host.classList.remove('dragging');
    });
    this.host.addEventListener('wheel', e => {
      e.preventDefault();
      at(e);
      this.renderer.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0012));
    }, { passive: false });

    window.addEventListener('keydown', e => {
      if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        this.cancelBuild();
        this.selection = null;
      } else if (e.key === ' ' && !(document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLInputElement)) {
        e.preventDefault();
        this.speed = this.speed ? 0 : 1;
      }
      if (keyName(e) === 'm' && !e.repeat) {
        this.sound.update({ muted: !this.sound.settings.muted });
        this.ui.update();
      }
      this.keys.add(keyName(e));
    });
    window.addEventListener('keyup', e => this.keys.delete(keyName(e)));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.autosave();
      this.sound.setHidden(document.hidden);
    });
    for (const type of ['pointerdown', 'keydown', 'click']) window.addEventListener(type, () => this.sound.unlock(), { capture: true });
    window.addEventListener('pagehide', () => this.autosave());
    window.addEventListener('blur', () => this.keys.clear());
  }
}

const BIN_HINT = 'Klicke dorthin, wo gewartet wird. Rechtsklick beendet das Aufstellen.';
const keyName = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
const isFixed = (t: RoomType) => ROOMS[t].minW === ROOMS[t].maxW && ROOMS[t].minH === ROOMS[t].maxH;

const game = new Game();
if (import.meta.env.DEV) Object.assign(window, { game });
game.run();
