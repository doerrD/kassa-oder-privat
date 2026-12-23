import { Container, Graphics, Matrix } from 'pixi.js';
import type { RoomType } from '../sim/content';
import { idx, type Door } from '../sim/grid';
import type { Room } from '../sim/simulation';
import { face, INK, isoX, isoY, line, mix, quad, shade } from './iso';

export const WALL = 46;
const SILL = 16;
const LOW = 9;
/** Wandstärke in Feldern */
const THICK = 0.09;

export const isDoor = (d: Door | null, x: number, y: number, dir: number) => !!d && idx(d.x, d.y) === idx(x, y) && d.dir === dir;

export interface Segment { x: number; y: number; along: 'x' | 'y'; back: boolean; door: boolean }

export function wallSegment(s: Segment, color: number): Graphics {
  const g = new Graphics();
  const flat = s.along === 'x';
  const [x2, y2] = flat ? [s.x + 1, s.y] : [s.x, s.y + 1];
  const strip = (from: number, to: number, c: number, alpha = 1) =>
    face(g, [[s.x, s.y, from], [x2, y2, from], [x2, y2, to], [s.x, s.y, to]], { color: c, alpha });
  /** Oberseite der Wand, damit sie nicht wie Papier wirkt */
  const cap = (up: number) => {
    const [dx, dy] = flat ? [0, -THICK] : [-THICK, 0];
    face(g, [[s.x, s.y, up], [x2, y2, up], [x2 + dx, y2 + dy, up], [s.x + dx, s.y + dy, up]], mix(color, 0xffffff, 0.42));
  };
  const tone = shade(color, flat ? 1.05 : 0.88);
  if (s.door) {
    const top = s.back ? WALL : 22;
    // offener Türflügel, schwingt in den Raum
    const inward = s.back ? 0.72 : -0.72;
    const [hx, hy] = flat ? [s.x + 0.04, s.y] : [s.x, s.y + 0.04];
    const [ex, ey] = flat ? [hx, hy + inward] : [hx + inward, hy];
    const leaf = s.back ? WALL - 6 : 20;
    face(g, [[hx, hy], [ex, ey], [ex, ey, leaf], [hx, hy, leaf]], { color: mix(color, 0xffffff, 0.55), alpha: 0.72 });
    g.poly([isoX(hx, hy), isoY(hx, hy), isoX(ex, ey), isoY(ex, ey), isoX(ex, ey), isoY(ex, ey) - leaf, isoX(hx, hy), isoY(hx, hy) - leaf])
      .stroke({ width: 1.6, color: shade(color, 0.62), join: 'round' });
    const [kx, ky] = [hx + (ex - hx) * 0.82, hy + (ey - hy) * 0.82];
    g.circle(isoX(kx, ky), isoY(kx, ky) - leaf / 2, 1.6).fill(0xf2c230);
    for (const [x, y] of [[s.x, s.y], [x2, y2]]) g.rect(isoX(x, y) - 1.8, isoY(x, y) - top, 3.6, top).fill(shade(color, 0.55));
    if (s.back) {
      strip(WALL - 5, WALL, shade(color, 0.6));
      cap(WALL);
    }
  } else if (s.back) {
    strip(0, SILL, tone);
    strip(0, 3, shade(color, 0.72));
    strip(SILL, WALL, 0xe4f1ea, 0.42);
    // Spiegelung im Glas
    const at = (k: number, up: number): [number, number, number] => [s.x + (x2 - s.x) * k, s.y + (y2 - s.y) * k, up];
    face(g, [at(0.18, SILL + 2), at(0.36, SILL + 2), at(0.62, WALL - 4), at(0.44, WALL - 4)], { color: 0xffffff, alpha: 0.26 });
    face(g, [at(0.44, SILL + 2), at(0.5, SILL + 2), at(0.76, WALL - 4), at(0.7, WALL - 4)], { color: 0xffffff, alpha: 0.2 });
    strip(SILL, SILL + 2, shade(color, 0.7));
    strip(WALL - 4, WALL, shade(color, 0.75));
    g.rect(isoX(s.x, s.y) - 0.9, isoY(s.x, s.y) - WALL, 1.8, WALL - SILL).fill(shade(color, 0.75));
    cap(WALL);
  } else {
    strip(0, LOW, tone);
    strip(0, 2.5, shade(color, 0.72));
    cap(LOW);
  }
  g.zIndex = (s.x + x2) / 2 + (s.y + y2) / 2;
  return g;
}

// ---------- Böden ----------
type Pattern = 'tiles' | 'check' | 'sheet' | 'rings' | 'rug' | 'stripes' | 'planks';
const FLOOR: Partial<Record<RoomType, Pattern>> = {
  gp: 'tiles', caffeine: 'check', unformat: 'sheet', antenna: 'rings', ego: 'rug', studio: 'stripes', deadline: 'planks', lostfound: 'tiles', teeth: 'check', lounge: 'planks',
};

/** Jeder Raum bekommt seinen eigenen Bodenbelag */
export function drawFloor(g: Graphics, room: Room, color: number) {
  const r = room.rect;
  const base = mix(0xf4ead4, color, 0.4);
  const [x0, y0, x1, y1] = [r.x - 0.5, r.y - 0.5, r.x + r.w - 0.5, r.y + r.h - 0.5];
  const dark = { width: 1, color: shade(color, 0.7), alpha: 0.32 };
  const pattern = FLOOR[room.type];
  quad(g, r).fill(base);
  if (pattern === 'tiles') {
    for (let x = x0 + 1; x < x1; x++) line(g, x, y0, x, y1, dark);
    for (let y = y0 + 1; y < y1; y++) line(g, x0, y, x1, y, dark);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if ((x + y) % 2) quad(g, { x, y, w: 1, h: 1 }).fill({ color: 0xffffff, alpha: 0.13 });
  } else if (pattern === 'check') {
    for (let y = 0; y < r.h * 2; y++) for (let x = y % 2; x < r.w * 2; x += 2) {
      quad(g, { x: x0 + x / 2 + 0.5, y: y0 + y / 2 + 0.5, w: 0.5, h: 0.5 }).fill({ color: 0xfffaf0, alpha: 0.45 });
    }
  } else if (pattern === 'sheet') {
    // Tabellenblatt mit Kopfzeile und einer markierten Zelle
    quad(g, { x: r.x, y: r.y, w: r.w, h: 0.34 }).fill({ color, alpha: 0.28 });
    quad(g, { x: r.x, y: r.y, w: 0.4, h: r.h }).fill({ color, alpha: 0.28 });
    for (let x = x0 + 0.4; x < x1; x += 0.72) line(g, x, y0, x, y1, dark);
    for (let y = y0 + 0.34; y < y1; y += 0.38) line(g, x0, y, x1, y, dark);
    quad(g, { x: x0 + 0.5 + 0.4 + 0.72 * 2, y: y0 + 0.5 + 0.34 + 0.38 * 3, w: 0.72, h: 0.38 }).fill({ color: 0xfffaf0, alpha: 0.7 }).stroke({ width: 2, color: 0x2e7a4d });
  } else if (pattern === 'stripes') {
    for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.5) quad(g, { x: x + 0.5, y: r.y, w: 0.25, h: r.h }).fill({ color, alpha: 0.24 });
  } else if (pattern === 'planks') {
    let row = 0;
    for (let y = y0; y < y1 - 0.01; y += 0.25, row++) {
      line(g, x0, y, x1, y, dark);
      for (let x = x0 + ((row * 0.7) % 1.5); x < x1; x += 1.5) line(g, x, y, x, y + 0.25, dark);
      if (row % 3 === 1) quad(g, { x: r.x, y: y + 0.5, w: r.w, h: 0.25 }).fill({ color: 0xffffff, alpha: 0.12 });
    }
  }
  if (pattern === 'rings' || pattern === 'rug') {
    // rund um den Behandlungsplatz
    const [cx, cy] = [isoX(r.x + 1, r.y + 1), isoY(r.x + 1, r.y + 1)];
    const disc = (radius: number) => g.ellipse(cx, cy, radius * 45.25, radius * 22.6);
    if (pattern === 'rug') {
      disc(1.25).fill(shade(color, 0.82));
      disc(1.12).fill(mix(color, 0xfff3d6, 0.62));
      disc(0.86).fill(mix(color, 0xfff3d6, 0.28));
      disc(0.5).fill(mix(color, 0xfff3d6, 0.68));
    } else for (const radius of [1.38, 1.05, 0.72, 0.39]) disc(radius).stroke({ width: 3, color, alpha: 0.34 });
  }
  if (room.type === 'lounge') {
    quad(g, { x: r.x + 0.75, y: r.y + r.h - 1.6, w: 1.1, h: 1.25 }).fill(0xb5573c).stroke({ width: 1.5, color: 0x8a3d28 });
    quad(g, { x: r.x + 0.88, y: r.y + r.h - 1.47, w: 0.84, h: 0.99 }).stroke({ width: 1.5, color: 0xf0d9a8 });
  }
  // Schatten der hohen Wände
  face(g, [[x0, y0], [x1, y0], [x1, y0 + 0.16], [x0, y0 + 0.16]], { color: INK, alpha: 0.1 });
  face(g, [[x0, y0], [x0 + 0.16, y0], [x0 + 0.16, y1], [x0, y1]], { color: INK, alpha: 0.1 });
}

// ---------- Wandschmuck ----------
type Art = (g: Graphics) => void;
const paper = (g: Graphics, w = 22, h = 24, color = 0xfffaf0) => g.rect(0, 0, w, h).fill(color).stroke({ width: 1.3, color: INK });
const rows = (g: Graphics, y: number, n: number, color = 0x8a8270) => { for (let i = 0; i < n; i++) g.rect(3, y + i * 3, i === n - 1 ? 9 : 16, 1.2).fill(color); };

/** Bilder in einem Feld von 22 × 24 */
const ART = {
  eyes(g) {
    paper(g);
    [[6], [4, 4], [3, 3, 3], [2, 2, 2, 2], [1.4, 1.4, 1.4, 1.4, 1.4]].forEach((sizes, i) => {
      const y = [3, 9.5, 14, 17.8, 20.8][i];
      const total = sizes.reduce((a, b) => a + b + 1.4, -1.4);
      sizes.reduce((x, s) => { g.rect(x, y, s, s * 0.85).fill(INK); return x + s + 1.4; }, 11 - total / 2);
    });
  },
  bones(g) {
    paper(g, 22, 24, 0x27434a);
    const bone = { width: 1.3, color: 0xe9f3ee, cap: 'round' as const };
    g.circle(11, 5, 2.8).fill(0xe9f3ee).circle(10, 5, 0.7).circle(12, 5, 0.7).fill(0x27434a);
    g.moveTo(11, 8).lineTo(11, 16).moveTo(11, 16).lineTo(8.5, 22).moveTo(11, 16).lineTo(13.5, 22).stroke(bone);
    for (const y of [10, 12, 14]) g.moveTo(7.5, y).lineTo(14.5, y).stroke(bone);
    g.moveTo(7.5, 10).lineTo(5, 15).moveTo(14.5, 10).lineTo(17, 5).stroke(bone);
  },
  diploma(g) {
    paper(g, 22, 17, 0xd8a23a);
    g.rect(2, 2, 18, 13).fill(0xfffaf0).rect(6, 4, 10, 1.4).fill(INK).rect(4.5, 7, 13, 0.9).rect(4.5, 9, 13, 0.9).fill(0x8a8270).circle(16, 12, 1.9).fill(0xc8452f);
  },
  menu(g) {
    paper(g, 22, 24, 0x2f3a35);
    g.roundRect(6, 4, 8, 6, 1.5).fill(0xfffaf0).circle(15, 6.8, 1.8).stroke({ width: 1, color: 0xfffaf0 });
    [13, 16, 19].forEach((y, i) => { g.rect(3, y, 9 - i, 1.1).fill(0xf0e3c4); g.rect(15, y, 4, 1.1).fill(0xf2c230); });
  },
  clock(g) {
    g.circle(11, 11, 9.5).fill(INK).circle(11, 11, 7.8).fill(0xfffaf0);
    for (let i = 0; i < 12; i++) g.circle(11 + Math.sin(i * Math.PI / 6) * 6.2, 11 + Math.cos(i * Math.PI / 6) * 6.2, 0.6).fill(INK);
    g.moveTo(11, 11).lineTo(11, 5.5).moveTo(11, 11).lineTo(15, 13).stroke({ width: 1.4, color: INK, cap: 'round' });
  },
  chart(g) {
    paper(g);
    [5, 9, 7, 13].forEach((h, i) => g.rect(3 + i * 4.3, 20 - h, 3, h).fill([0x4c9a68, 0x5b7fa6, 0xf2c230, 0xc8452f][i]));
    g.moveTo(2, 20.5).lineTo(20, 20.5).stroke({ width: 1, color: INK });
    g.moveTo(3, 9).lineTo(8, 6).lineTo(12, 8).lineTo(19, 3).stroke({ width: 1.2, color: 0xa8432c });
  },
  signal(g) {
    paper(g, 22, 24, 0xe9e2f0);
    [4, 7, 10, 13].forEach((h, i) => g.rect(3 + i * 4.3, 21 - h, 3, h).fill(i ? 0xcfc4d6 : 0x8a6a9c));
    g.moveTo(4, 3).lineTo(8, 7).moveTo(8, 3).lineTo(4, 7).stroke({ width: 1.5, color: 0xc8452f });
  },
  mirror(g) {
    g.ellipse(11, 12, 10, 12).fill(0xd8a23a).stroke({ width: 1.2, color: INK });
    g.ellipse(11, 12, 7.6, 9.6).fill(0xcfe4e6);
    g.moveTo(7.5, 14).lineTo(12, 5.5).moveTo(10.5, 16).lineTo(14.5, 9).stroke({ width: 1.8, color: 0xffffff, alpha: 0.9, cap: 'round' });
  },
  portrait(g) {
    paper(g, 22, 24, 0xd8a23a);
    g.rect(2.5, 2.5, 17, 19).fill(0x7c4a3a).ellipse(11, 11, 6.5, 7).fill(0xf0c7a0);
    g.poly([6, 21.5, 9.5, 17.5, 12.5, 17.5, 16, 21.5]).fill(0x44678c);
    g.moveTo(7, 10).quadraticCurveTo(8.5, 11.4, 10, 10).moveTo(12, 10).quadraticCurveTo(13.5, 11.4, 15, 10).moveTo(8, 13.5).quadraticCurveTo(11, 16, 14, 13.5).stroke({ width: 1, color: INK });
  },
  foam(g) {
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      const [u, v] = [x * 7.6, y * 8];
      g.rect(u, v, 7.2, 7.6).fill(0x5c3a49);
      if ((x + y) % 2) g.poly([u, v, u + 7.2, v, u + 3.6, v + 3.8]).poly([u, v + 7.6, u + 7.2, v + 7.6, u + 3.6, v + 3.8]).fill(0x8a5a70);
      else g.poly([u, v, u, v + 7.6, u + 3.6, v + 3.8]).poly([u + 7.2, v, u + 7.2, v + 7.6, u + 3.6, v + 3.8]).fill(0x8a5a70);
    }
  },
  record(g) {
    paper(g, 22, 24, 0x3b2a33);
    g.circle(11, 10.5, 8).fill(0xe0b040).circle(11, 10.5, 5.8).stroke({ width: 0.7, color: 0x9a7420 }).circle(11, 10.5, 2.6).fill(0xb95f7c).circle(11, 10.5, 0.7).fill(INK);
    g.rect(7, 20, 8, 2).fill(0xe0b040);
  },
  calendar(g) {
    paper(g);
    g.rect(0.6, 0.6, 20.8, 5).fill(0xc8452f);
    for (let i = 0; i < 15; i++) g.rect(2.5 + (i % 5) * 3.6, 8 + Math.floor(i / 5) * 5, 2.6, 3.4).fill(i === 13 ? 0xf2c230 : 0xd9cdb0);
    for (let i = 0; i < 9; i++) { const [x, y] = [2.5 + (i % 5) * 3.6, 8 + Math.floor(i / 5) * 5]; g.moveTo(x, y).lineTo(x + 2.6, y + 3.4).stroke({ width: 0.9, color: 0xa8432c }); }
  },
  reminder(g) {
    for (const [x, y] of [[0, 3], [6, 0]]) g.rect(x, y, 16, 20).fill(0xfffaf0).stroke({ width: 1.2, color: INK });
    for (let i = 0; i < 4; i++) g.rect(9, 3 + i * 3, 10, 1.1).fill(0x8a8270);
    g.poly([7, 16, 20, 11, 21, 14.5, 8, 19.5]).fill(0xc8452f);
  },
  hooks(g) {
    g.rect(0, 2, 22, 3.4).fill(0x8b6a4a).stroke({ width: 1, color: INK });
    g.moveTo(5, 5).lineTo(5, 19).quadraticCurveTo(5, 22, 7.5, 21).stroke({ width: 1.4, color: INK });
    g.poly([5, 6, 2, 16, 8, 16]).fill(0xc8452f).stroke({ width: 0.8, color: INK, join: 'round' });
    g.ellipse(15.5, 11, 6, 2).fill(0x5b7fa6).stroke({ width: 0.9, color: INK }).roundRect(12, 5.4, 7, 5.4, 2).fill(0x5b7fa6).rect(12, 9, 7, 1.3).fill(0xf2c230);
  },
  wanted(g) {
    paper(g, 22, 24, 0xf0e3c4);
    g.rect(4, 3, 14, 2).fill(0xa8432c);
    g.moveTo(8, 10.5).quadraticCurveTo(8, 7.5, 11, 7.5).quadraticCurveTo(14.5, 7.5, 14, 10.5).quadraticCurveTo(13.5, 12.5, 11, 13.5).lineTo(11, 15).stroke({ width: 1.8, color: INK, cap: 'round' });
    g.circle(11, 18, 1.2).fill(INK);
  },
  pinboard(g) {
    paper(g, 22, 21, 0xc99667);
    for (const [x, y, c] of [[2.5, 3, 0xf6e27a], [10, 2.5, 0xfffaf0], [16, 5, 0xe07a9f], [4, 11, 0xbfd6d4], [12, 11, 0xf6e27a]]) {
      g.rect(x, y, 5, 6).fill(c).circle(x + 2.5, y + 0.8, 0.9).fill(0xc8452f);
    }
  },
  tooth(g) {
    paper(g, 22, 24, 0xdff0ee);
    g.moveTo(5, 8).quadraticCurveTo(5, 3.5, 8.5, 4).quadraticCurveTo(11, 5.4, 13.5, 4).quadraticCurveTo(17, 3.5, 17, 8).quadraticCurveTo(17, 12, 15, 18)
      .quadraticCurveTo(13.5, 20, 13, 15).quadraticCurveTo(11, 11.5, 9, 15).quadraticCurveTo(8.5, 20, 7, 18).quadraticCurveTo(5, 12, 5, 8).closePath().fill(0xffffff).stroke({ width: 1.2, color: INK, join: 'round' });
  },
  prices(g) {
    // unten billig und wackelig, oben mit Krone
    paper(g);
    [3, 9, 15].forEach((y, i) => {
      g.rect(3, y, 5, 4.4).fill([0xf2c230, 0xffffff, 0xe58a93][i]).stroke({ width: 0.8, color: INK });
      for (let k = 0; k < 3 - i; k++) g.circle(12 + k * 3.2, y + 2.2, 1.2).fill(0xc8452f);
    });
  },
  rules(g) { paper(g, 18, 24); g.rect(3, 3, 12, 2.2).fill(0x1f5c57); rows(g, 8, 5); },
} satisfies Record<string, Art>;

/** erst an der linken Wand, dann an der hinteren */
const DECOR: Partial<Record<RoomType, (keyof typeof ART)[]>> = {
  gp: ['eyes', 'diploma', 'bones', 'clock'], caffeine: ['menu', 'clock', 'rules'], unformat: ['chart', 'rules', 'eyes', 'chart'], antenna: ['signal', 'rules', 'clock'],
  ego: ['mirror', 'portrait', 'mirror'], studio: ['foam', 'record', 'foam', 'foam'], deadline: ['reminder', 'calendar', 'clock', 'reminder'],
  lostfound: ['hooks', 'wanted', 'rules', 'hooks'], teeth: ['tooth', 'prices', 'mirror', 'tooth'], lounge: ['pinboard', 'clock', 'rules'],
};

/** Hängt Bilder an freie Wandstücke, perspektivisch geschert */
export function wallArt(room: Room): Container[] {
  const { rect: r, door } = room;
  const spots: { x: number; y: number; m: Matrix; z: number }[] = [];
  for (let y = r.y + 1; y < r.y + r.h; y++) {
    if (isDoor(door, r.x, y, 3)) continue;
    spots.push({ x: r.x, y, m: new Matrix(1, -0.5, 0, 1, isoX(r.x - 0.5, y + 0.5) + 5, isoY(r.x - 0.5, y + 0.5) - 45), z: r.x - 0.5 + y });
  }
  // dahinter stehen Gerät und Topfpflanze
  for (let x = r.x + 2; x < r.x + r.w - 1; x++) {
    if (isDoor(door, x, r.y, 0)) continue;
    spots.push({ x, y: r.y, m: new Matrix(1, 0.5, 0, 1, isoX(x - 0.5, r.y - 0.5) + 5, isoY(x - 0.5, r.y - 0.5) - 40), z: x + r.y - 0.5 });
  }
  return (DECOR[room.type] ?? []).slice(0, spots.length).map((name, i) => {
    const g = new Graphics();
    ART[name](g);
    g.setFromMatrix(spots[i].m);
    g.zIndex = spots[i].z + 0.02;
    return g;
  });
}
