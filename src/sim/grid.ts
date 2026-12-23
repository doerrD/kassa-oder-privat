import { ROOMS, type RoomType } from './content';

export const W = 26;
/** Zeilen des Gebäudes; darunter liegt der Vorplatz */
export const BUILD_H = 18;
export const H = 23;
export const ENTRANCE = [12, 13];
export const SPAWN = (H - 1) * W + ENTRANCE[0];
export const EXIT = (H - 1) * W + ENTRANCE[1];
/** 0 oben, 1 rechts, 2 unten, 3 links */
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export interface Rect { x: number; y: number; w: number; h: number }
/** Innenfeld der Tür und Richtung nach außen */
export interface Door { x: number; y: number; dir: number }
export interface Placement { type: RoomType; rect: Rect; door: Door | null }
export type FurnitureKind = 'counter' | 'chair' | 'desk' | 'pump' | 'scanner' | 'dish' | 'plant' | 'sofa' | 'kitchen' | 'studio' | 'clock' | 'drawers' | 'egopump' | 'denture';
export interface Furniture { kind: FurnitureKind; x: number; y: number }
export interface Layout {
  furniture: Furniture[];
  seats: number[];
  patientSpot: number;
  staffSpot: number;
}

export const idx = (x: number, y: number) => y * W + x;

const MACHINE: Partial<Record<RoomType, FurnitureKind>> = {
  gp: 'desk', caffeine: 'pump', unformat: 'scanner', antenna: 'dish',
  ego: 'egopump', studio: 'studio', deadline: 'clock', lostfound: 'drawers', teeth: 'denture',
};

export function layoutRoom(type: RoomType, r: Rect): Layout {
  if (type === 'reception') {
    return {
      furniture: [{ kind: 'counter', x: r.x, y: r.y + 1 }],
      seats: [], staffSpot: idx(r.x, r.y), patientSpot: idx(r.x, r.y + 2),
    };
  }
  if (type === 'waiting') {
    const furniture: Furniture[] = [];
    const seats: number[] = [];
    for (let y = r.y; y < r.y + r.h; y += 2) {
      for (let x = r.x; x < r.x + r.w; x++) {
        furniture.push({ kind: 'chair', x, y });
        seats.push(idx(x, y));
      }
    }
    return { furniture, seats, staffSpot: -1, patientSpot: seats[0] };
  }
  if (type === 'lounge') {
    const furniture: Furniture[] = [
      { kind: 'kitchen', x: r.x + 1, y: r.y },
      { kind: 'plant', x: r.x + r.w - 1, y: r.y },
    ];
    const seats: number[] = [];
    for (let x = r.x; x < r.x + r.w - 1; x += 2) {
      for (let y = r.y; y < r.y + r.h; y++) {
        furniture.push({ kind: 'sofa', x, y });
        seats.push(idx(x, y));
      }
    }
    return { furniture, seats, staffSpot: -1, patientSpot: idx(r.x + 1, r.y + 1) };
  }
  const mx = r.x + 1;
  const furniture: Furniture[] = [
    { kind: MACHINE[type]!, x: mx, y: r.y },
    { kind: 'plant', x: r.x + r.w - 1, y: r.y },
  ];
  return { furniture, seats: [], staffSpot: idx(r.x, r.y), patientSpot: idx(mx, r.y + 1) };
}

/** Begehbarkeit samt Wänden. Unveränderlich: nach jedem Umbau entsteht ein neues Raster. */
export class Grid {
  /** ID des umwandeten Raums, 0 = Flur */
  readonly wall = new Int16Array(W * H);
  readonly area = new Int16Array(W * H);
  readonly blocked = new Uint8Array(W * H);
  private readonly doors = new Set<number>();
  private readonly fields = new Map<number, Int16Array>();
  private readonly orders = new Map<number, number[]>();

  constructor(rooms: Placement[]) {
    for (let y = BUILD_H; y < H; y++) {
      for (let x = 0; x < W; x++) if (!ENTRANCE.includes(x)) this.blocked[idx(x, y)] = 1;
    }
    rooms.forEach((room, n) => {
      const { rect, door, type } = room;
      for (let y = rect.y; y < rect.y + rect.h; y++) {
        for (let x = rect.x; x < rect.x + rect.w; x++) {
          this.area[idx(x, y)] = n + 1;
          if (!ROOMS[type].open) this.wall[idx(x, y)] = n + 1;
        }
      }
      for (const f of layoutRoom(type, rect).furniture) {
        if (f.kind !== 'chair' && f.kind !== 'sofa') this.blocked[idx(f.x, f.y)] = 1;
      }
      if (door) {
        const [dx, dy] = DIRS[door.dir];
        this.doors.add(idx(door.x, door.y) * 4 + door.dir);
        this.doors.add(idx(door.x + dx, door.y + dy) * 4 + ((door.dir + 2) % 4));
      }
    });
  }

  /** Nachbarfeld in Richtung dir oder -1, wenn dort Wand, Möbel oder Weltende ist */
  neighbour(i: number, dir: number): number {
    const x = (i % W) + DIRS[dir][0];
    const y = ((i / W) | 0) + DIRS[dir][1];
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    const j = idx(x, y);
    if (this.blocked[j]) return -1;
    if (this.wall[i] !== this.wall[j] && !this.doors.has(i * 4 + dir)) return -1;
    return j;
  }

  /** Entfernung aller Felder zum Ziel. Einmal berechnet, von allen Figuren geteilt. */
  field(target: number): Int16Array {
    let f = this.fields.get(target);
    if (f) return f;
    f = new Int16Array(W * H).fill(-1);
    if (!this.blocked[target]) {
      const queue = [target];
      f[target] = 0;
      for (let q = 0; q < queue.length; q++) {
        const i = queue[q];
        for (let d = 0; d < 4; d++) {
          const j = this.neighbour(i, d);
          if (j >= 0 && f[j] < 0) {
            f[j] = f[i] + 1;
            queue.push(j);
          }
        }
      }
    }
    this.fields.set(target, f);
    return f;
  }

  /** Flurfelder im Gebäude, nach Entfernung zum Ziel sortiert */
  corridorBy(target: number): number[] {
    let order = this.orders.get(target);
    if (!order) {
      const f = this.field(target);
      order = [];
      for (let i = 0; i < W * BUILD_H; i++) if (f[i] >= 0 && !this.area[i]) order.push(i);
      order.sort((a, b) => f[a] - f[b]);
      this.orders.set(target, order);
    }
    return order;
  }
}

export function doorCandidates(type: RoomType, rect: Rect, grid: Grid): Door[] {
  if (ROOMS[type].open) return [];
  const taken = new Set(layoutRoom(type, rect).furniture.map(f => idx(f.x, f.y)));
  const out: Door[] = [];
  const add = (x: number, y: number, dir: number) => {
    const ox = x + DIRS[dir][0];
    const oy = y + DIRS[dir][1];
    if (ox < 0 || oy < 0 || ox >= W || oy >= BUILD_H) return;
    const o = idx(ox, oy);
    if (!taken.has(idx(x, y)) && !grid.wall[o] && !grid.blocked[o]) out.push({ x, y, dir });
  };
  for (let x = rect.x; x < rect.x + rect.w; x++) {
    add(x, rect.y, 0);
    add(x, rect.y + rect.h - 1, 2);
  }
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    add(rect.x, y, 3);
    add(rect.x + rect.w - 1, y, 1);
  }
  return out;
}

/** Prüft, dass vom Eingang aus jeder Raum erreichbar bleibt */
export function allReachable(rooms: Placement[]): boolean {
  const f = new Grid(rooms).field(SPAWN);
  if (f[EXIT] < 0) return false;
  return rooms.every(r => {
    const l = layoutRoom(r.type, r.rect);
    return f[l.patientSpot] >= 0 && (l.staffSpot < 0 || f[l.staffSpot] >= 0) && l.seats.every(s => f[s] >= 0);
  });
}
