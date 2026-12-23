import { Container, Graphics, Matrix, Sprite, Text, type Texture } from 'pixi.js';
import type { ClinicDef, Decor } from '../sim/campaign';
import { ROOMS, type RoomType } from '../sim/content';
import { BUILD_H, ENTRANCE, H, idx, W, type Door, type FurnitureKind, type Rect } from '../sim/grid';
import type { Room, Simulation } from '../sim/simulation';

export const HALF_W = 32;
export const HALF_H = 16;
export const isoX = (x: number, y: number) => (x - y) * HALF_W;
export const isoY = (x: number, y: number) => (x + y) * HALF_H;

const WALL = 46;
const SILL = 16;
const LOW = 9;

export function quad(g: Graphics, r: Rect): Graphics {
  const [x0, y0, x1, y1] = [r.x - 0.5, r.y - 0.5, r.x + r.w - 0.5, r.y + r.h - 0.5];
  return g.poly([isoX(x0, y0), isoY(x0, y0), isoX(x1, y0), isoY(x1, y0), isoX(x1, y1), isoY(x1, y1), isoX(x0, y1), isoY(x0, y1)]);
}

export function shade(color: number, f: number): number {
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((color >> s) & 255) * f)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Quader auf Feldkoordinaten; z ist die Höhe der Unterkante in Pixeln */
function box(g: Graphics, x: number, y: number, w: number, d: number, h: number, color: number, z = 0) {
  const p = (a: number, b: number, up: number) => [isoX(a, b), isoY(a, b) - up];
  const [x1, y1, t] = [x + w, y + d, z + h];
  g.poly([...p(x, y1, z), ...p(x1, y1, z), ...p(x1, y1, t), ...p(x, y1, t)]).fill(shade(color, 0.86));
  g.poly([...p(x1, y, z), ...p(x1, y1, z), ...p(x1, y1, t), ...p(x1, y, t)]).fill(shade(color, 0.7));
  g.poly([...p(x, y, t), ...p(x1, y, t), ...p(x1, y1, t), ...p(x, y1, t)]).fill(color);
}

/** Fläche an der Vorderseite (Blick nach links unten) eines Quaders */
function front(g: Graphics, x: number, w: number, y: number, z: number, h: number, color: number) {
  g.poly([isoX(x, y), isoY(x, y) - z, isoX(x + w, y), isoY(x + w, y) - z, isoX(x + w, y), isoY(x + w, y) - z - h, isoX(x, y), isoY(x, y) - z - h]).fill(color);
}

const DRAW: Record<FurnitureKind, (g: Graphics) => void> = {
  counter(g) {
    box(g, -0.45, -0.3, 0.95, 0.6, 20, 0xa8683f);
    front(g, -0.38, 0.8, 0.3, 5, 9, 0xe0a83c);
    box(g, -0.5, -0.35, 1.05, 0.7, 3, 0xf0e3c4, 20);
    box(g, -0.3, -0.2, 0.3, 0.35, 2, 0xffffff, 23);
    g.ellipse(isoX(0.3, 0.1), isoY(0.3, 0.1) - 25, 4, 3).fill(0xd8b24a);
    g.circle(isoX(0.3, 0.1), isoY(0.3, 0.1) - 29, 1.4).fill(0x33302b);
  },
  chair(g) {
    box(g, -0.3, -0.3, 0.6, 0.6, 7, 0xd07a45);
    box(g, -0.32, -0.36, 0.64, 0.1, 22, 0xb5613a);
  },
  // Mischpult mit Trichter
  studio(g) {
    box(g, -0.44, -0.3, 0.88, 0.6, 14, 0x6b3f52);
    box(g, -0.46, -0.33, 0.92, 0.66, 2, 0xe9dfc6, 14);
    for (let i = 0; i < 4; i++) box(g, -0.32 + i * 0.13, 0.02 - (i % 2) * 0.12, 0.05, 0.12, 3, i % 2 ? 0xf2c230 : 0xb95f7c, 16);
    g.moveTo(isoX(0.26, -0.1), isoY(0.26, -0.1) - 16).lineTo(isoX(0.26, -0.1), isoY(0.26, -0.1) - 36).stroke({ width: 3.5, color: 0x5c5850 });
    const [x, y] = [isoX(0.26, -0.1), isoY(0.26, -0.1) - 40];
    g.poly([x + 6, y - 4, x + 6, y + 4, x - 14, y + 13, x - 14, y - 11]).fill(0xd8a23a);
    g.ellipse(x - 14, y + 1, 5, 12).fill(0x8a5f1c);
    g.ellipse(x - 14, y + 1, 3, 8).fill(0x33302b);
  },
  // Komplimentpumpe: Kessel mit Manometer, Kolben und Schlauch
  egopump(g) {
    box(g, -0.42, -0.36, 0.84, 0.72, 5, 0x6a655c);
    g.roundRect(-15, -44, 30, 41, 9).fill(0xc4663a);
    g.roundRect(5, -44, 10, 41, 8).fill(0x9f4e2a);
    g.rect(-15, -34, 30, 3).rect(-15, -13, 30, 3).fill(0xf2c230);
    g.rect(-2, -60, 4, 18).fill(0xb8b2a6);
    g.roundRect(-13, -64, 26, 6, 3).fill(0x33302b);
    g.circle(-3, -23, 7.5).fill(0x33302b).circle(-3, -23, 6).fill(0xfffaf0);
    g.moveTo(-3, -23).lineTo(1, -27).stroke({ width: 1.6, color: 0xd8402b, cap: 'round' });
    g.moveTo(-13, -8).bezierCurveTo(-30, -10, -20, 10, -34, 2).stroke({ width: 4, color: 0x33302b, cap: 'round' });
  },
  clock(g) {
    box(g, -0.3, -0.28, 0.6, 0.56, 6, 0x5a4632);
    box(g, -0.24, -0.22, 0.48, 0.44, 40, 0x8b6a4a, 6);
    front(g, -0.15, 0.3, 0.22, 10, 16, 0x3b2f24);
    g.circle(isoX(0, 0.22), isoY(0, 0.22) - 15, 3).fill(0xf2c230);
    box(g, -0.32, -0.3, 0.64, 0.6, 5, 0x5a4632, 46);
    const [x, y] = [isoX(0, 0.22), isoY(0, 0.22) - 38];
    g.circle(x, y, 8.5).fill(0x33302b).circle(x, y, 7).fill(0xfffaf0);
    g.moveTo(x, y).lineTo(x, y - 5.5).stroke({ width: 1.5, color: 0x33302b });
    g.moveTo(x, y).lineTo(x - 2.5, y - 4).stroke({ width: 1.8, color: 0xd8402b });
    for (const [px, pz] of [[0.3, 20], [0.34, 34]]) g.rect(isoX(px, 0) - 3, isoY(px, 0) - pz, 9, 9).fill(0xf6e27a);
  },
  drawers(g) {
    box(g, -0.46, -0.32, 0.92, 0.5, 46, 0xa58c6c);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const open = row === 2 && col === 1;
        const [x, z] = [-0.42 + col * 0.22, 4 + row * 10.5];
        if (open) box(g, x, 0.18, 0.18, 0.16, 7, 0xd9c39c, z);
        else front(g, x, 0.18, 0.18, z, 8, 0xd9c39c);
        front(g, x + 0.07, 0.04, open ? 0.34 : 0.18, z + 3, 2, 0x5a4632);
      }
    }
    box(g, 0.05, -0.2, 0.22, 0.22, 8, 0xc2607a, 46);
    box(g, -0.32, -0.18, 0.16, 0.16, 5, 0x5b7fa6, 46);
  },
  sofa(g) {
    box(g, -0.32, -0.42, 0.64, 0.84, 7, 0x5f8d86);
    box(g, -0.44, -0.44, 0.16, 0.88, 21, 0x4a756f);
  },
  kitchen(g) {
    box(g, -0.45, -0.4, 0.9, 0.55, 18, 0xe9dfc6);
    box(g, -0.48, -0.42, 0.96, 0.6, 2, 0x8b6a4a, 18);
    box(g, -0.36, -0.3, 0.3, 0.3, 14, 0x3d4a4a, 20);
    front(g, -0.28, 0.13, 0, 22, 4, 0xfaf5e8);
    front(g, -0.32, 0.08, 0, 29, 2, 0xd8402b);
    box(g, 0.08, -0.2, 0.1, 0.12, 6, 0xf2c230, 20);
    box(g, 0.24, -0.1, 0.1, 0.12, 6, 0xc96f4a, 20);
  },
  desk(g) {
    box(g, -0.42, -0.25, 0.84, 0.5, 15, 0x9a6a45);
    box(g, -0.45, -0.3, 0.9, 0.6, 2, 0xc99667, 15);
    box(g, -0.3, -0.15, 0.36, 0.1, 13, 0x3d4a4a, 18);
    front(g, -0.27, 0.3, -0.05, 20, 9, 0x9fd6c8);
    for (let i = 0; i < 5; i++) box(g, 0.14 + (i % 2) * 0.03, -0.1, 0.24, 0.26, 2, i % 2 ? 0xfaf5e8 : 0xe6dcc4, 17 + i * 2);
  },
  pump(g) {
    box(g, -0.4, -0.35, 0.8, 0.7, 5, 0x6a655c);
    box(g, -0.32, -0.28, 0.64, 0.56, 42, 0xb5453a, 5);
    front(g, -0.24, 0.48, 0.28, 30, 11, 0xf5ecd2);
    front(g, -0.18, 0.24, 0.28, 33, 5, 0x3b2a1f);
    front(g, -0.24, 0.48, 0.28, 14, 10, 0x8f342c);
    box(g, -0.36, -0.32, 0.72, 0.64, 6, 0xf0e3c4, 47);
    const [hx, hy] = [isoX(0.32, 0), isoY(0.32, 0)];
    g.moveTo(hx, hy - 34).bezierCurveTo(hx + 14, hy - 30, hx + 10, hy - 4, hx + 3, hy - 16).stroke({ width: 2.5, color: 0x33302b });
    g.ellipse(isoX(0, 0), isoY(0, 0) - 57, 8, 4).fill(0x4a2f20);
    g.ellipse(isoX(0, 0), isoY(0, 0) - 60, 8, 4).fill(0x7a4a2c);
  },
  scanner(g) {
    box(g, -0.45, -0.35, 0.9, 0.7, 8, 0xd8d3c4);
    box(g, -0.45, -0.3, 0.18, 0.6, 40, 0x5b7fa6, 8);
    box(g, -0.27, -0.3, 0.55, 0.25, 34, 0xe9f3e2, 8);
    for (let i = 1; i < 4; i++) front(g, -0.27, 0.55, -0.05, 8 + i * 8, 1, 0x4c9a68);
    for (let i = 0; i < 3; i++) front(g, -0.14 + i * 0.14, 0.02, -0.05, 8, 34, 0x4c9a68);
    box(g, 0.28, -0.3, 0.18, 0.6, 40, 0x5b7fa6, 8);
    box(g, -0.48, -0.33, 0.96, 0.66, 7, 0x44678c, 48);
    g.circle(isoX(0.37, 0.3), isoY(0.37, 0.3) - 38, 2.5).fill(0xf2c230);
  },
  dish(g) {
    box(g, -0.42, -0.3, 0.84, 0.6, 14, 0x7c6188);
    box(g, -0.45, -0.34, 0.9, 0.68, 2, 0xcfc4d6, 14);
    g.moveTo(0, -14).lineTo(0, -34).stroke({ width: 4, color: 0x5c5850 });
    g.ellipse(0, -42, 19, 15).fill(0xb8b2a6);
    g.ellipse(-2, -41, 17, 13).fill(0xf3eee0);
    g.ellipse(-3, -40, 10, 7.5).fill(0xe0d9c8);
    g.moveTo(-3, -40).lineTo(-16, -32).stroke({ width: 2, color: 0x5c5850 });
    g.circle(-16, -32, 3.2).fill(0xd8402b);
  },
  plant(g) {
    box(g, -0.18, -0.18, 0.36, 0.36, 11, 0xc06a45);
    for (const [x, y, c] of [[-9, -23, 0x55804a], [9, -24, 0x4a7442], [0, -33, 0x6d9a58], [-5, -29, 0x5f8d50], [6, -31, 0x55804a]]) {
      g.ellipse(x, y, 5, 10).fill(c);
    }
  },
};

/** Boden, Vorplatz und Außenhaut: ändert sich nie */
/** Was rund ums Haus herumsteht, gezeichnet um den Nullpunkt */
const DECOR: Record<Decor, (g: Graphics, n: number) => void> = {
  tree(g, n) {
    const s = 1 + (n % 3) * 0.18;
    g.ellipse(4, 2, 20 * s, 8 * s).fill({ color: 0x33302b, alpha: 0.14 });
    g.rect(-3, -18, 6, 19).fill(0x7a5a3c);
    g.circle(0, -34 * s, 18 * s).fill(0x5d8a4e).circle(-9 * s, -27 * s, 12 * s).fill(0x6b9a58).circle(7 * s, -41 * s, 9 * s).fill(0x78a863);
  },
  hay(g, n) {
    g.ellipse(4, 3, 24, 9).fill({ color: 0x33302b, alpha: 0.14 });
    box(g, -0.42, -0.3, 0.84, 0.6, 15, 0xe0bd5a);
    if (n % 3) box(g, -0.3, -0.24, 0.6, 0.48, 13, 0xd4ae49, 15);
    front(g, -0.42, 0.84, 0.3, 6, 2, 0xa8432c);
  },
  car(g, n) {
    const color = [0xb5573c, 0x5b7fa6, 0xe9dfc6, 0x6f8a5e][n % 4];
    box(g, -0.75, -0.42, 1.5, 0.84, 3, 0x33302b);
    box(g, -0.8, -0.44, 1.6, 0.88, 10, color, 3);
    box(g, -0.4, -0.38, 0.85, 0.76, 9, 0xbfd6d4, 13);
    box(g, -0.36, -0.36, 0.77, 0.72, 2, color, 22);
  },
  topiary(g) {
    g.ellipse(3, 3, 18, 7).fill({ color: 0x33302b, alpha: 0.14 });
    box(g, -0.24, -0.24, 0.48, 0.48, 10, 0xe9dfc6);
    g.circle(0, -21, 13).fill(0x3f7a55).circle(0, -40, 9.5).fill(0x478660).circle(0, -54, 6).fill(0x519269);
    g.circle(-4, -25, 4).circle(-3, -43, 3).fill({ color: 0xffffff, alpha: 0.18 });
  },
  crane(g, n) {
    if (n % 5) {
      // Absperrung statt Kran
      for (const x of [-0.45, 0.4]) box(g, x, -0.05, 0.08, 0.1, 17, 0x5c5850);
      for (let i = 0; i < 5; i++) front(g, -0.5 + i * 0.2, 0.2, 0.06, 9, 7, i % 2 ? 0xfff8e6 : 0xc8452f);
      return;
    }
    box(g, -0.5, -0.5, 1, 1, 7, 0xa9a596);
    g.rect(-4, -138, 8, 132).fill(0xe0a83c);
    for (let z = 12; z < 136; z += 10) g.moveTo(-4, -z).lineTo(4, -z - 8).stroke({ width: 1.5, color: 0x9a6f1e });
    g.poly([-34, -124, 92, -140, 92, -134, -34, -117]).fill(0xe0a83c);
    g.rect(-36, -122, 15, 14).fill(0x5c5850);
    g.rect(68, -136, 1.6, 52).fill(0x33302b).rect(60, -84, 18, 10).fill(0xb5573c);
  },
};
/** hinter dem Haus und auf der Wiese davor, wo weder Weg noch Straße verläuft */
const DECOR_SPOTS = [[1, -4], [5, -3], [10, -5], [14, -3], [18, -5], [23, -3], [-4, 0], [-3, 4], [-5, 8], [-3, 12], [-4, 16], [3, 19.4], [7, 19.4], [18, 19.4], [22, 19.4]];

export function drawGround({ lawn, tiles, decor }: ClinicDef): Container {
  const g = new Graphics();
  quad(g, { x: -7, y: -7, w: W + 14, h: H + 12 }).fill(lawn);
  quad(g, { x: -7, y: H - 2, w: W + 14, h: 4 }).fill(0x6f706b);
  for (let x = -6; x < W + 6; x += 3) quad(g, { x, y: H - 0.1, w: 1.4, h: 0.16 }).fill(0xe8dfc6);
  quad(g, { x: ENTRANCE[0] - 0.3, y: BUILD_H, w: 2.6, h: H - BUILD_H - 2 }).fill(0xd9ccab);
  quad(g, { x: -0.35, y: -0.35, w: W + 0.7, h: BUILD_H + 0.7 }).fill(0xa99c80);
  quad(g, { x: 0, y: 0, w: W, h: BUILD_H }).fill(tiles[0]);
  for (let y = 0; y < BUILD_H; y++) {
    for (let x = y % 2; x < W; x += 2) quad(g, { x, y, w: 1, h: 1 }).fill(tiles[1]);
  }
  quad(g, { x: ENTRANCE[0], y: BUILD_H - 0.9, w: 2, h: 0.8 }).fill(0xb5573c);
  const all = new Container();
  all.addChild(g);
  DECOR_SPOTS.map(([x, y], n) => ({ x, y, n })).sort((a, b) => a.x + a.y - b.x - b.y).forEach(({ x, y, n }) => {
    const d = new Graphics();
    DECOR[decor](d, n);
    d.position.set(isoX(x, y), isoY(x, y));
    all.addChild(d);
  });
  return all;
}

interface Segment { x: number; y: number; along: 'x' | 'y'; back: boolean; door: boolean }

function wallSegment(s: Segment, color: number): Graphics {
  const g = new Graphics();
  const [x2, y2] = s.along === 'x' ? [s.x + 1, s.y] : [s.x, s.y + 1];
  const strip = (from: number, to: number, c: number, alpha = 1) =>
    g.poly([isoX(s.x, s.y), isoY(s.x, s.y) - from, isoX(x2, y2), isoY(x2, y2) - from, isoX(x2, y2), isoY(x2, y2) - to, isoX(s.x, s.y), isoY(s.x, s.y) - to]).fill({ color: c, alpha });
  const tone = shade(color, s.along === 'x' ? 1.05 : 0.88);
  if (s.door) {
    const top = s.back ? WALL : 20;
    for (const [x, y] of [[s.x, s.y], [x2, y2]]) g.rect(isoX(x, y) - 1.5, isoY(x, y) - top, 3, top).fill(shade(color, 0.55));
    if (s.back) strip(WALL - 5, WALL, shade(color, 0.6));
  } else if (s.back) {
    strip(0, SILL, tone);
    strip(SILL, WALL, 0xe4f1ea, 0.42);
    strip(SILL, SILL + 2, shade(color, 0.7));
    strip(WALL - 4, WALL, shade(color, 0.75));
  } else {
    strip(0, LOW, tone);
    strip(LOW - 2, LOW, shade(color, 0.7));
  }
  g.zIndex = (s.x + x2) / 2 + (s.y + y2) / 2;
  return g;
}

/** Baut alle Räume neu auf. Wird nur nach einem Umbau aufgerufen. */
export function drawRooms(sim: Simulation, floor: Container, objects: Container, portrait: (type: RoomType) => Texture | null): Container[] {
  floor.removeChildren().forEach(c => c.destroy());
  const made: Container[] = [];
  const add = (c: Container) => { objects.addChild(c); made.push(c); };

  const f = new Graphics();
  floor.addChild(f);
  for (const room of sim.rooms) {
    const { rect: r, door } = room;
    const def = ROOMS[room.type];
    quad(f, r).fill({ color: def.color, alpha: def.open ? 0.3 : 0.42 });
    if (def.open) quad(f, r).stroke({ width: 2, color: shade(def.color, 0.8), alpha: 0.7 });
    if (door) quad(f, { x: door.x - 0.3 + 0.0, y: door.y - 0.3, w: 1.6 - 1, h: 1.6 - 1 }).fill({ color: shade(def.color, 0.6), alpha: 0.5 });

    for (const item of room.layout.furniture) {
      const g = new Graphics();
      DRAW[item.kind](g);
      g.position.set(isoX(item.x, item.y), isoY(item.x, item.y));
      g.zIndex = item.x + item.y - (item.kind === 'chair' || item.kind === 'sofa' ? 0.1 : 0);
      add(g);
    }
    if (def.open) continue;
    for (let x = r.x; x < r.x + r.w; x++) {
      add(wallSegment({ x: x - 0.5, y: r.y - 0.5, along: 'x', back: true, door: isDoor(door, x, r.y, 0) }, def.color));
      add(wallSegment({ x: x - 0.5, y: r.y + r.h - 0.5, along: 'x', back: false, door: isDoor(door, x, r.y + r.h - 1, 2) }, def.color));
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      add(wallSegment({ x: r.x - 0.5, y: y - 0.5, along: 'y', back: true, door: isDoor(door, r.x, y, 3) }, def.color));
      add(wallSegment({ x: r.x + r.w - 0.5, y: y - 0.5, along: 'y', back: false, door: isDoor(door, r.x + r.w - 1, y, 1) }, def.color));
    }
    add(roomSign(room));
    const face = portrait(room.type);
    if (face) add(emblem(room, face));
  }
  return made;
}

const isDoor = (d: Door | null, x: number, y: number, dir: number) => !!d && idx(d.x, d.y) === idx(x, y) && d.dir === dir;

/** Porträt links neben dem Schild: Wer so aussieht, ist hier richtig */
function emblem(room: Room, face: Texture): Container {
  const { rect: r } = room;
  const c = new Container();
  const sprite = new Sprite(face);
  sprite.anchor.set(0.5);
  sprite.setSize(36);
  c.addChild(new Graphics().circle(0, 0, 21).fill(shade(ROOMS[room.type].color, 0.62)).circle(0, 0, 18.5).fill(0xfff8e6), sprite);
  const [x, y] = [r.x - 0.5, r.y - 0.5];
  c.position.set(isoX(x, y) - 17, isoY(x, y) - WALL - 12);
  c.zIndex = r.x + r.w - 1 + r.y - 0.48;
  return c;
}

/** Schild auf der Oberkante der Rückwand, perspektivisch geschert */
function roomSign(room: Room): Container {
  const { rect: r } = room;
  const def = ROOMS[room.type];
  const sign = new Container();
  const text = new Text({
    text: def.sign, resolution: 4,
    style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 12, letterSpacing: 0.8, fill: 0xfff8e6 },
  });
  text.position.set(6, 1);
  sign.addChild(new Graphics().rect(0, 0, text.width + 12, 16).fill(shade(def.color, 0.62)), text);
  if (room.mode === 'wahl') {
    const price = new Text({ text: '€€', resolution: 4, style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 12, fill: 0x33302b } });
    price.position.set(text.width + 15, 1);
    sign.addChild(new Graphics().rect(text.width + 12, 0, price.width + 6, 16).fill(0xf2c230), price);
  }
  const [x, y] = [r.x - 0.5, r.y - 0.5];
  sign.setFromMatrix(new Matrix(1, 0.5, 0, 1, isoX(x, y) + 4, isoY(x, y) - WALL - 14));
  sign.zIndex = r.x + r.w - 1 + y + 0.01;
  return sign;
}
