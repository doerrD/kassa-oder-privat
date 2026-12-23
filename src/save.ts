import { CAMPAIGN, CLINICS, type ClinicId, type Progress } from './sim/campaign';
import { Simulation } from './sim/simulation';

/** auto: laufende Partie, previous: die Partie davor, 1 bis 3: von Hand gespeichert */
export const SLOTS = ['auto', 'previous', '1', '2', '3'] as const;
export type Slot = (typeof SLOTS)[number];

/** campaign: Fortschritt, damit er mit einer Datei auch auf andere Rechner mitkommt */
interface SaveFile { game: 'kassa-oder-privat'; savedAt: number; sim: unknown; campaign?: unknown }
export interface SaveInfo { savedAt: number; day: number; money: number; cured: number; clinic: ClinicId }

const key = (slot: Slot) => `kassa-oder-privat:${slot}`;

export function serialize(sim: Simulation): string {
  return JSON.stringify({ game: 'kassa-oder-privat', savedAt: Date.now(), sim: sim.save(), campaign: readProgress() } satisfies SaveFile);
}

function parse(text: string): SaveFile {
  // Dateien können von anderen stammen und Texte landen im HTML der Oberfläche
  const data = JSON.parse(text, (_k, v) => (typeof v === 'string' ? v.replace(/[<>"&]/g, '') : v)) as SaveFile | null;
  if (data?.game !== 'kassa-oder-privat') throw new Error('Kein Spielstand von „Kassa oder Privat?“');
  return data;
}

/** Wirft einen Fehler, wenn der Text kein brauchbarer Spielstand ist */
export function deserialize(text: string): Simulation {
  const { sim } = parse(text);
  // Probelauf mit einer Kopie: Beschädigtes fällt hier auf und nicht erst mitten im Spiel
  const probe = Simulation.load(structuredClone(sim));
  for (let i = 0; i < 20; i++) probe.tick();
  return Simulation.load(sim);
}

const GENTLE = 'kassa-oder-privat:ohne-tod';
/** Ohne Todesfälle spielen: gilt für alle Partien in diesem Browser */
export function readGentle(): boolean {
  try {
    return localStorage.getItem(GENTLE) === '1';
  } catch {
    return false;
  }
}
export function writeGentle(on: boolean) {
  try {
    localStorage.setItem(GENTLE, on ? '1' : '0');
  } catch { /* Einstellung gilt dann nur für diese Partie */ }
}

const PROGRESS = 'kassa-oder-privat:campaign';
/** hält den Fortschritt wenigstens bis zum Schließen, falls der Speicher gesperrt ist */
let remembered: Progress = {};

/** Der jeweils bessere Tag gewinnt; Unbrauchbares wird übergangen */
export function mergeProgress(a: Progress, raw: unknown): Progress {
  const out = { ...a };
  for (const id of CAMPAIGN) {
    const day = (raw as Record<string, unknown> | null)?.[id];
    if (typeof day === 'number' && Number.isInteger(day) && day > 0) out[id] = Math.min(day, out[id] ?? Infinity);
  }
  return out;
}

export function readProgress(): Progress {
  try {
    return mergeProgress(remembered, JSON.parse(localStorage.getItem(PROGRESS) ?? 'null'));
  } catch {
    return remembered;
  }
}

export function addProgress(more: unknown) {
  remembered = mergeProgress(readProgress(), more);
  try {
    localStorage.setItem(PROGRESS, JSON.stringify(remembered));
  } catch { /* dann gilt er nur bis zum Schließen */ }
}

export const progressIn = (text: string): unknown => parse(text).campaign;

/** Speicher kann voll oder gesperrt sein (privates Fenster), daher Rückgabe statt Ausnahme */
export function writeSlot(slot: Slot, sim: Simulation): boolean {
  try {
    localStorage.setItem(key(slot), serialize(sim));
    return true;
  } catch {
    return false;
  }
}

export function readSlot(slot: Slot): string | null {
  try {
    return localStorage.getItem(key(slot));
  } catch {
    return null;
  }
}

export function removeSlot(slot: Slot) {
  try {
    localStorage.removeItem(key(slot));
  } catch { /* dann gibt es auch nichts zu löschen */ }
}

/** Hebt die letzte Partie auf, bevor eine neue den automatischen Platz belegt */
export function keepPrevious() {
  const text = readSlot('auto');
  if (!text) return;
  try {
    localStorage.setItem(key('previous'), text);
    localStorage.removeItem(key('auto'));
  } catch { /* der automatische Stand bleibt dann einfach liegen */ }
}

export function slotInfo(slot: Slot): SaveInfo | null {
  const text = readSlot(slot);
  if (!text) return null;
  try {
    const { savedAt, sim } = parse(text);
    const { day, money, cured, clinic } = sim as SaveInfo;
    return { savedAt: Number(savedAt), day: Number(day), money: Number(money), cured: Number(cured), clinic: Object.hasOwn(CLINICS, clinic ?? '') ? clinic : 'free' };
  } catch {
    return null;
  }
}
