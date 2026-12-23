import { Container, Graphics, Matrix, Sprite, Text, type Texture } from 'pixi.js';
import type { ClinicDef, Decor } from '../sim/campaign';
import { ROOMS, type RoomType } from '../sim/content';
import { REFORMS, type Law } from '../sim/reforms';
import { BUILD_H, ENTRANCE, H, W, type FurnitureKind } from '../sim/grid';
import type { Room, Simulation } from '../sim/simulation';
import { box, face, front, INK, isoX, isoY, line, mix, noise, quad, shade } from './iso';
import { drawDenture, drawVehicle } from './props';
import { drawFloor, isDoor, WALL, wallArt, wallSegment } from './walls';

const DRAW: Record<FurnitureKind, (g: Graphics) => void> = {
  counter(g) {
    box(g, -0.45, -0.3, 0.95, 0.6, 20, 0xa8683f);
    front(g, -0.45, 0.95, 0.3, 0, 3, 0x6b4128);
    front(g, -0.38, 0.8, 0.3, 5, 11, 0xe0a83c);
    front(g, -0.03, 0.08, 0.3, 6.5, 8, 0xfff8e6);
    front(g, -0.1, 0.22, 0.3, 9.2, 2.8, 0xfff8e6);
    box(g, -0.5, -0.35, 1.05, 0.7, 3, 0xf0e3c4, 20);
    // Bildschirm, Blumenvase, Papier und Glocke
    box(g, -0.42, -0.24, 0.32, 0.08, 14, 0x3d4a4a, 25);
    front(g, -0.39, 0.26, -0.16, 28, 9, 0x9fd6c8);
    box(g, -0.05, -0.12, 0.26, 0.32, 2, 0xffffff, 23);
    g.ellipse(isoX(0.36, 0.12), isoY(0.36, 0.12) - 25, 4.4, 3).fill(0xd8b24a).circle(isoX(0.36, 0.12), isoY(0.36, 0.12) - 29, 1.4).fill(INK);
    const [x, y] = [isoX(0.36, -0.22), isoY(0.36, -0.22) - 23];
    g.roundRect(x - 2.6, y - 8, 5.2, 8, 1.5).fill(0x5b7fa6);
    for (const [dx, dy, c] of [[-4, -13, 0xe07a9f], [0, -16, 0xf2c230], [4, -12, 0xc8452f]]) {
      g.moveTo(x, y - 7).lineTo(x + dx, y + dy).stroke({ width: 1, color: 0x55804a });
      g.circle(x + dx, y + dy, 2.7).fill(c).circle(x + dx, y + dy, 0.9).fill(0xfff8e6);
    }
  },
  chair(g) {
    for (const [x, y] of [[-0.26, 0.2], [0.2, -0.24], [0.2, 0.2]]) box(g, x, y, 0.06, 0.06, 6, 0x5c5850);
    box(g, -0.3, -0.3, 0.6, 0.6, 3, 0xd07a45, 6);
    box(g, -0.26, -0.24, 0.52, 0.5, 1.5, 0xe08e58, 9);
    box(g, -0.3, -0.35, 0.6, 0.08, 15, 0xb5613a, 10);
    front(g, -0.24, 0.48, -0.27, 13, 9, 0xd07a45);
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
  // Zahntechnik: Werkbank mit Mustergebiss, Lampe und Wasserglas
  denture(g) {
    box(g, -0.45, -0.32, 0.9, 0.64, 17, 0xe9dfc6);
    for (const x of [-0.38, -0.08, 0.22]) {
      front(g, x, 0.2, 0.32, 4, 9, 0xcf7f86);
      front(g, x + 0.07, 0.06, 0.32, 8, 1.8, 0xfff8e6);
    }
    box(g, -0.48, -0.35, 0.96, 0.7, 2.5, 0x9ccac6, 17);
    // Lampe am Gelenkarm
    const [lx, ly] = [isoX(0.36, -0.24), isoY(0.36, -0.24) - 19];
    g.moveTo(lx, ly).lineTo(lx + 4, ly - 28).lineTo(lx - 12, ly - 43).stroke({ width: 3, color: 0x5c5850, cap: 'round', join: 'round' });
    g.poly([lx - 27, ly - 34, lx - 9, ly - 38, lx - 11, ly - 47, lx - 19, ly - 46]).fill(0xf0e3c4).stroke({ width: 1.2, color: INK, join: 'round' });
    g.poly([lx - 27, ly - 34, lx - 9, ly - 38, lx - 6, ly - 12, lx - 36, ly - 10]).fill({ color: 0xfff1b8, alpha: 0.28 });
    // Glas mit Übernachtungsgast
    const [gx, gy] = [isoX(-0.3, 0.18), isoY(-0.3, 0.18) - 19];
    g.rect(gx - 5, gy - 12, 10, 12).fill({ color: 0xbfe3ea, alpha: 0.85 }).stroke({ width: 1, color: INK });
    drawDenture(g, gx, gy - 1.5, 0.42, 1);
  },
  sofa(g) {
    box(g, -0.32, -0.44, 0.66, 0.88, 6, 0x4a756f);
    box(g, -0.26, -0.36, 0.6, 0.72, 3.5, 0x78a69e, 6);
    box(g, -0.44, -0.46, 0.18, 0.92, 22, 0x4a756f);
    box(g, -0.24, -0.3, 0.08, 0.3, 10, 0xf2c230, 9);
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
    g.poly([-8, -13, 8, -13, 6, 2, -6, 2]).fill(0xc06a45);
    g.poly([1.5, -13, 8, -13, 6, 2, 1.5, 2]).fill(0x9f5334);
    g.roundRect(-9.5, -16, 19, 4.6, 1.5).fill(0xd07f58);
    g.ellipse(0, -15.6, 7.6, 1.8).fill(0x4a3222);
    for (const [x, y, tilt, c] of [[-12, -26, -0.75, 0x4a7442], [12, -27, 0.75, 0x44703e], [-7, -36, -0.35, 0x5f8d50], [8, -37, 0.4, 0x55804a], [0, -41, 0, 0x6d9a58], [-4, -26, -0.2, 0x6d9a58], [5, -26, 0.25, 0x5f8d50]]) {
      const [dx, dy] = [Math.sin(tilt), -Math.cos(tilt)];
      const [bx, by] = [x - dx * 11, y - dy * 11];
      const [ex, ey] = [x + dx * 11, y + dy * 11];
      g.moveTo(bx, by).quadraticCurveTo(x - dy * 8.5, y + dx * 8.5, ex, ey).quadraticCurveTo(x + dy * 8.5, y - dx * 8.5, bx, by).fill(c);
      g.moveTo(bx, by).lineTo(ex - dx * 3, ey - dy * 3).stroke({ width: 0.9, color: 0xcfe0a8, alpha: 0.6 });
    }
  },
};

/** Grundfläche für den Schlagschatten: x, y, Breite, Tiefe */
const FOOTPRINT: Partial<Record<FurnitureKind, [number, number, number, number]>> = {
  chair: [-0.3, -0.34, 0.6, 0.64], sofa: [-0.42, -0.44, 0.76, 0.88], plant: [-0.2, -0.2, 0.4, 0.4], clock: [-0.3, -0.28, 0.6, 0.56],
};
function shadow(g: Graphics, kind: FurnitureKind, x: number, y: number) {
  const [dx, dy, w, d] = FOOTPRINT[kind] ?? [-0.45, -0.34, 0.9, 0.68];
  const long = kind === 'chair' || kind === 'sofa' ? 0.16 : 0.3;
  for (const k of [1, 0.55]) {
    const s = long * k;
    face(g, [[x + dx, y + dy + d + 0.05 * k], [x + dx + w, y + dy + d + 0.05 * k], [x + dx + w + s, y + dy + d - 0.1], [x + dx + w + s, y + dy + 0.12], [x + dx + w, y + dy], [x + dx, y + dy]], { color: INK, alpha: 0.1 });
  }
}

/** Was rund ums Haus herumsteht, gezeichnet um den Nullpunkt */
const DECOR: Record<Decor, (g: Graphics, n: number) => void> = {
  tree(g, n) {
    const s = 1 + (n % 3) * 0.18;
    g.ellipse(8, 2, 24 * s, 9 * s).fill({ color: 0x33302b, alpha: 0.14 });
    g.poly([-3, -20, 3, -20, 5, 2, -5, 2]).fill(0x7a5a3c);
    g.poly([0.5, -20, 3, -20, 5, 2, 1, 2]).fill(0x5f442c);
    if (n % 4 === 3) {
      // Fichte
      for (const [y, w] of [[-14, 21], [-29, 17], [-44, 12]]) {
        g.poly([-w * s, y * s, w * s, y * s, 0, (y - 24) * s]).fill(0x3f7050);
        g.poly([-w * s, y * s, 0, (y - 24) * s, -w * 0.15 * s, y * s]).fill(0x528562);
      }
      return;
    }
    g.circle(0, -34 * s, 18 * s).circle(12 * s, -27 * s, 11 * s).fill(0x4f7a43);
    g.circle(-3 * s, -36 * s, 16 * s).circle(-10 * s, -27 * s, 11.5 * s).fill(0x5d8a4e);
    g.circle(-5 * s, -41 * s, 10 * s).circle(6 * s, -45 * s, 7 * s).fill(0x74a35e);
    g.circle(-8 * s, -44 * s, 4.5 * s).fill({ color: 0xb5d08a, alpha: 0.65 });
    if (n % 4 === 1) for (const [x, y] of [[-12, -30], [-3, -38], [7, -31], [2, -48], [12, -38]]) g.circle(x * s, y * s, 2.2).fill(0xd8402b);
  },
  hay(g, n) {
    g.ellipse(4, 3, 24, 9).fill({ color: 0x33302b, alpha: 0.14 });
    box(g, -0.42, -0.3, 0.84, 0.6, 15, 0xe0bd5a);
    if (n % 3) box(g, -0.3, -0.24, 0.6, 0.48, 13, 0xd4ae49, 15);
    front(g, -0.42, 0.84, 0.3, 6, 2, 0xa8432c);
  },
  car(g, n) {
    drawVehicle(g, 'car', [0xb5573c, 0x5b7fa6, 0xe9dfc6, 0x6f8a5e][n % 4]);
  },
  topiary(g) {
    g.ellipse(3, 3, 18, 7).fill({ color: 0x33302b, alpha: 0.14 });
    box(g, -0.24, -0.24, 0.48, 0.48, 10, 0xe9dfc6);
    g.circle(0, -21, 13).fill(0x3f7a55).circle(0, -40, 9.5).fill(0x478660).circle(0, -54, 6).fill(0x519269);
    g.circle(-4, -25, 4).circle(-3, -43, 3).fill({ color: 0xffffff, alpha: 0.18 });
  },
  // Aktentürme und Fahnen
  files(g, n) {
    if (n % 3 === 0) {
      g.ellipse(5, 2, 12, 5).fill({ color: 0x33302b, alpha: 0.14 });
      box(g, -0.16, -0.16, 0.32, 0.32, 6, 0xc9c0a8);
      g.rect(-1.5, -92, 3, 88).fill(0xb8b2a6).stroke({ width: 0.8, color: INK }).circle(0, -94, 3).fill(0xf2c230).stroke({ width: 0.8, color: INK });
      [0xc8452f, 0xfffaf0, 0xc8452f].forEach((c, i) => {
        const y = -90 + i * 9;
        g.moveTo(2, y).quadraticCurveTo(14, y - 5, 24, y).quadraticCurveTo(33, y + 4, 42, y).lineTo(42, y + 9).quadraticCurveTo(33, y + 13, 24, y + 9).quadraticCurveTo(14, y + 4, 2, y + 9).closePath().fill(c);
      });
      return;
    }
    g.ellipse(5, 3, 24, 9).fill({ color: 0x33302b, alpha: 0.14 });
    const colors = [0xc9a25e, 0xfffaf0, 0x7c9a86, 0xfffaf0, 0xb5573c, 0xf0e3c4, 0x5b7fa6];
    const high = 7 + (n * 5) % 9;
    for (let i = 0; i < high; i++) {
      const [dx, dy] = [(noise(n * 13 + i) - 0.5) * 0.12, (noise(n * 7 + i + 50) - 0.5) * 0.12];
      box(g, -0.3 + dx, -0.24 + dy, 0.6, 0.48, 5, colors[(i + n) % colors.length], i * 5);
    }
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
const DECOR_SPOTS = [[1, -4], [5, -3], [10, -5], [14, -3], [18, -5], [23, -3], [-4, 0], [-3, 4], [-5, 8], [-3, 12], [-4, 16], [1, 19.4], [5, 19.4], [18, 19.4], [22, 19.4]];

/** Straße reicht über den Bildrand hinaus */
const ROAD = { from: -46, length: W + 92 };

function plantDecor(decor: Decor, where: (y: number) => boolean): Graphics[] {
  return DECOR_SPOTS.flatMap(([x, y], n) => {
    if (!where(y)) return [];
    const d = new Graphics();
    DECOR[decor](d, n);
    d.position.set(isoX(x, y), isoY(x, y));
    d.zIndex = x + y;
    return [d];
  });
}

export function drawGround({ lawn, tiles, decor }: ClinicDef): Container {
  const g = new Graphics();
  // Wiese: Flecken, Büschel und Blumen
  const free = (x: number, y: number) => y < H - 3.4 && !(x > -1.4 && x < W + 0.8 && y > -3.6 && y < BUILD_H + 0.9) && !(x > ENTRANCE[0] - 1.4 && x < ENTRANCE[1] + 1.6 && y > BUILD_H - 1);
  for (let n = 0; n < 70; n++) {
    const [x, y] = [noise(n) * (W + 50) - 25, noise(n + 500) * (H + 26) - 26];
    g.ellipse(isoX(x, y), isoY(x, y), 60 + noise(n + 90) * 110, 24 + noise(n + 91) * 36).fill({ color: n % 2 ? 0xffffff : 0x2f4a24, alpha: 0.045 });
  }
  for (let n = 0; n < 420; n++) {
    const [x, y] = [noise(n * 3 + 1) * (W + 44) - 22, noise(n * 3 + 2) * (H + 20) - 20];
    if (!free(x, y)) continue;
    const [sx, sy] = [isoX(x, y), isoY(x, y)];
    if (n % 5) {
      g.moveTo(sx - 4, sy - 5).lineTo(sx - 1, sy).lineTo(sx, sy - 7).moveTo(sx + 1, sy).lineTo(sx + 5, sy - 5).stroke({ width: 1.5, color: shade(lawn, n % 2 ? 0.8 : 0.88), cap: 'round' });
    } else for (let i = 0; i < 3; i++) {
      const [fx, fy] = [sx + (i - 1) * 7, sy + (i % 2) * 5];
      g.moveTo(fx, fy).lineTo(fx, fy - 5).stroke({ width: 1, color: shade(lawn, 0.7) });
      g.circle(fx, fy - 6, 2.1).fill([0xfffaf0, 0xf2c230, 0xe07a9f, 0xb79ad0][n % 4]).circle(fx, fy - 6, 0.8).fill(0xd8902b);
    }
  }
  // Gehsteige und Straße
  for (const y of [H - 2.6, H + 2]) {
    quad(g, { x: ROAD.from, y, w: ROAD.length, h: 0.6 }).fill(0xc9c0a8);
    for (let x = ROAD.from; x < ROAD.from + ROAD.length; x += 1) line(g, x, y - 0.5, x, y + 0.1, { width: 1, color: 0xa89f88, alpha: 0.7 });
  }
  quad(g, { x: ROAD.from, y: H - 2, w: ROAD.length, h: 4 }).fill(0x6f706b);
  quad(g, { x: ROAD.from, y: H - 2, w: ROAD.length, h: 0.12 }).fill(0xe3dcc8);
  quad(g, { x: ROAD.from, y: H - 1.88, w: ROAD.length, h: 0.16 }).fill(0x565752);
  for (let n = 0; n < 46; n++) {
    const [x, y] = [ROAD.from + noise(n + 40) * ROAD.length, H - 1.6 + noise(n + 77) * 3];
    if (n % 9 === 0) g.ellipse(isoX(x, y), isoY(x, y), 13, 6.5).fill(0x5b5c57).stroke({ width: 1.5, color: 0x4a4b47 });
    else g.ellipse(isoX(x, y), isoY(x, y), 30 + noise(n) * 40, 7 + noise(n + 3) * 8).fill({ color: n % 2 ? 0x000000 : 0xffffff, alpha: 0.035 });
  }
  for (let x = ROAD.from; x < ROAD.from + ROAD.length; x += 3) quad(g, { x, y: H - 0.1, w: 1.4, h: 0.16 }).fill(0xe8dfc6);
  for (let i = 0; i < 7; i++) quad(g, { x: ENTRANCE[0] - 0.2, y: H - 1.72 + i * 0.53, w: 2.4, h: 0.3 }).fill(0xf0e9d8);
  // Zugang mit Platten
  quad(g, { x: ENTRANCE[0] - 0.3, y: BUILD_H, w: 2.6, h: H - BUILD_H - 2 }).fill(0xd9ccab);
  for (let i = 0; i < 6; i++) {
    const y = BUILD_H - 0.5 + i * 0.5;
    line(g, ENTRANCE[0] - 0.8, y, ENTRANCE[1] + 0.8, y, { width: 1.2, color: 0xb5a680 });
    for (let x = ENTRANCE[0] - 0.8 + (i % 2) * 0.43; x < ENTRANCE[1] + 0.8; x += 0.87) line(g, x, y, x, y + 0.5, { width: 1.2, color: 0xb5a680 });
  }
  for (const x of [ENTRANCE[0] - 0.86, ENTRANCE[1] + 0.8]) face(g, [[x, BUILD_H - 0.1], [x + 0.08, BUILD_H - 0.1], [x + 0.08, H - 2.6], [x, H - 2.6]], 0xb0a27f);

  // Fundament und Fliesen
  quad(g, { x: -0.35, y: -0.35, w: W + 0.85, h: BUILD_H + 0.85 }).fill(0x9b8e73);
  quad(g, { x: 0, y: 0, w: W, h: BUILD_H }).fill(tiles[0]);
  for (let y = 0; y < BUILD_H; y++) {
    for (let x = 0; x < W; x++) {
      if ((x + y) % 2 === 0) quad(g, { x, y, w: 1, h: 1 }).fill(tiles[1]);
      const n = noise(x * 31 + y * 57);
      if (n > 0.72) quad(g, { x, y, w: 1, h: 1 }).fill({ color: n > 0.86 ? 0xffffff : 0x6b5a38, alpha: 0.055 });
      if (n < 0.018) {
        // Sprung in der Fliese, Reparatur ist beantragt
        const [sx, sy, m] = [isoX(x, y), isoY(x, y), noise(x + y * 3) > 0.5 ? 1 : -1];
        g.moveTo(sx - 12 * m, sy - 3).lineTo(sx - 3 * m, sy + 1).lineTo(sx + 2 * m, sy - 3).lineTo(sx + 11 * m, sy + 3).moveTo(sx - 3 * m, sy + 1).lineTo(sx - 5 * m, sy + 6).stroke({ width: 1, color: shade(tiles[1], 0.78) });
      }
    }
  }
  const joint = { width: 0.8, color: shade(tiles[1], 0.86), alpha: 0.7 };
  for (let x = 1; x < W; x++) line(g, x - 0.5, -0.5, x - 0.5, BUILD_H - 0.5, joint);
  for (let y = 1; y < BUILD_H; y++) line(g, -0.5, y - 0.5, W - 0.5, y - 0.5, joint);
  quad(g, { x: ENTRANCE[0], y: BUILD_H - 1.05, w: 2, h: 0.95 }).fill(0x8f4230);
  quad(g, { x: ENTRANCE[0] + 0.08, y: BUILD_H - 0.97, w: 1.84, h: 0.79 }).fill(0xb5573c);
  for (let i = 0; i < 4; i++) quad(g, { x: ENTRANCE[0] + 0.08, y: BUILD_H - 0.9 + i * 0.19, w: 1.84, h: 0.05 }).fill(0xc96f52);

  const all = new Container();
  all.addChild(g);
  all.addChild(...plantDecor(decor, y => y < BUILD_H).sort((a, b) => a.zIndex - b.zIndex), outerWalls(tiles));
  const parked = new Graphics();
  drawVehicle(parked, 'ambulance', 0);
  parked.position.set(isoX(19, H - 1.7), isoY(19, H - 1.7));
  all.addChild(parked);
  return all;
}

const OUTER = 64;
/** Die beiden hinteren Außenwände mit Fenstern, samt Licht auf dem Boden */
function outerWalls(tiles: [number, number]): Graphics {
  const g = new Graphics();
  const plaster = mix(tiles[0], 0xffffff, 0.35);
  for (const along of ['x', 'y'] as const) {
    const length = along === 'x' ? W : BUILD_H;
    const at = (t: number, up: number, depth = 0): [number, number, number] => (along === 'x' ? [t - 0.5, -0.5 + depth, up] : [-0.5 + depth, t - 0.5, up]);
    const tone = shade(plaster, along === 'x' ? 0.97 : 0.87);
    const strip = (t0: number, t1: number, from: number, to: number, fill: number, alpha = 1) =>
      face(g, [at(t0, from), at(t1, from), at(t1, to), at(t0, to)], { color: fill, alpha });
    strip(0, length, 0, OUTER, tone);
    strip(0, length, 0, 20, mix(tone, 0x4f9a94, 0.3));
    strip(0, length, 20, 22, mix(tone, 0x1f5c57, 0.6));
    strip(0, length, 0, 4, shade(tone, 0.62));
    for (let t = 1; t + 1 < length; t += 3) {
      strip(t - 0.08, t + 1.08, 27, 56, shade(plaster, 0.72));
      strip(t, t + 1, 29, 54, 0xb9dbe2);
      strip(t, t + 1, 29, 36, 0x9cc29a);
      face(g, [at(t + 0.12, 29), at(t + 0.3, 29), at(t + 0.62, 54), at(t + 0.44, 54)], { color: 0xffffff, alpha: 0.4 });
      strip(t + 0.47, t + 0.53, 29, 54, 0xfffaf0);
      strip(t, t + 1, 44, 45.5, 0xfffaf0);
      face(g, [at(t - 0.1, 28), at(t + 1.1, 28), at(t + 1.1, 28, 0.12), at(t - 0.1, 28, 0.12)], 0xfffaf0);
      // Sonnenflecken
      if (along === 'x') for (const [a, b] of [[0.05, 0.45], [0.55, 0.95]]) face(g, [at(t + a, 0, 0.5), at(t + b, 0, 0.5), at(t + b + 0.7, 0, 2.3), at(t + a + 0.7, 0, 2.3)], { color: 0xfffbe0, alpha: 0.3 });
    }
    face(g, [at(0, 0), at(length, 0), at(length, 0, 0.3), at(0, 0, 0.3)], { color: INK, alpha: 0.08 });
    // Mauerkrone
    face(g, [at(along === 'x' ? -0.3 : 0, OUTER), at(length, OUTER), at(length, OUTER, -0.3), at(-0.3, OUTER, -0.3)], mix(plaster, 0xffffff, 0.5));
    strip(0, length, OUTER - 3, OUTER, shade(plaster, 0.78));
  }
  return g;
}

/** Tafel am Zugang mit dem Namen des Hauses */
function clinicBoard(name: string): Container {
  const c = new Container();
  const title = name === 'Freies Spiel' ? 'Kassa oder Privat?' : name;
  const text = new Text({
    text: title.replace(' ', '\n'), resolution: 4,
    style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 15, lineHeight: 16, fill: 0xfff8e6 },
  });
  const [w, h] = [text.width + 34, text.height + 10];
  const g = new Graphics();
  for (const x of [8, w - 11]) g.rect(x, h - 2, 3.5, 20).fill(0x5c5850);
  g.roundRect(0, 0, w, h, 3).fill(0x1f5c57).stroke({ width: 2, color: 0xfff8e6 });
  g.rect(13, h / 2 - 9, 5, 18).rect(6.5, h / 2 - 2.5, 18, 5).fill(0xf2c230);
  text.position.set(29, 5);
  c.addChild(g, text);
  c.setFromMatrix(new Matrix(1, 0.5, 0, 1, isoX(10.3, BUILD_H + 1.3) - w, isoY(10.3, BUILD_H + 1.3) - w / 2 - h - 16));
  c.zIndex = 9 + BUILD_H + 1.3;
  return c;
}

/** Wahlplakat der Liste, die gerade regiert */
export function electionPoster(law: Law): Container | null {
  if (law === 'none') return null;
  const { slogan, party, color } = REFORMS[law];
  const c = new Container();
  const style = { fontFamily: 'Barlow Condensed', fontWeight: '600' as const };
  const big = new Text({ text: slogan, resolution: 4, style: { ...style, fontSize: 13, lineHeight: 14, fill: 0xfff8e6 } });
  const small = new Text({ text: party, resolution: 4, style: { ...style, fontSize: 7.5, fill: 0x33302b } });
  const w = Math.max(big.width, small.width - 26, 62) + 40;
  const g = new Graphics();
  for (const x of [7, w - 10]) g.rect(x, 48, 3, 20).fill(0x7a5a3c);
  g.rect(0, 0, w, 50).fill(color).stroke({ width: 1.5, color: INK }).rect(0.8, 37, w - 1.6, 12.2).fill(0xfff8e6);
  // lächelt, solange der Kleber hält
  g.moveTo(6, 37).quadraticCurveTo(7, 27, 17, 27).quadraticCurveTo(27, 27, 28, 37).closePath().fill(0x33404a);
  g.poly([14, 27, 20, 27, 17, 34]).fill(0xfff8e6);
  g.circle(17, 17, 9).fill(0xf0c7a0).stroke({ width: 1.2, color: INK });
  g.moveTo(8, 15).quadraticCurveTo(9, 6, 17, 6.5).quadraticCurveTo(26, 6, 26, 15).quadraticCurveTo(20, 11, 8, 15).fill(0x5b3a29);
  g.circle(14, 16, 1.1).circle(20, 16, 1.1).fill(INK);
  g.moveTo(12, 20).quadraticCurveTo(17, 21, 22, 20).quadraticCurveTo(20, 24.5, 17, 24.5).quadraticCurveTo(14, 24.5, 12, 20).fill(0xffffff).stroke({ width: 0.8, color: INK });
  big.position.set(33, 4);
  small.position.set(6, 38.5);
  c.addChild(g, big, small);
  const [x, y] = [17.4, BUILD_H + 1.2];
  c.setFromMatrix(new Matrix(1, 0.5, 0, 1, isoX(x, y), isoY(x, y) - 68));
  c.zIndex = x + 1 + y;
  return c;
}

/** Was vor den Figuren stehen kann: Brüstung mit Hecke, Portal, Tafel, Laternen und Bäume am Gehsteig. Hängt nur an der Klinik. */
export function drawFixtures({ tiles, decor, name }: ClinicDef): Container[] {
  const made: Container[] = [...plantDecor(decor, y => y >= BUILD_H), clinicBoard(name)];
  const add = (z: number) => {
    const g = new Graphics();
    g.zIndex = z;
    made.push(g);
    return g;
  };
  const plaster = mix(tiles[0], 0xffffff, 0.35);
  const [ey, ex] = [BUILD_H - 0.36, W - 0.36];
  const hedge = (g: Graphics, x: number, y: number, n: number) => {
    const [sx, sy] = [isoX(x, y), isoY(x, y)];
    g.ellipse(sx, sy - 5, 12, 8.5).fill(0x44703e).ellipse(sx - 2, sy - 7.5, 9, 5.5).fill(0x5d8a4e);
    if (noise(n) > 0.45) g.circle(sx - 5, sy - 7, 1.9).circle(sx + 4, sy - 5, 1.9).fill([0xe07a9f, 0xfffaf0, 0xf2c230][n % 3]);
  };
  for (let x = 0; x < W; x++) {
    if (ENTRANCE.includes(x)) continue;
    const g = add(x + ey + 0.1);
    face(g, [[x - 0.5, ey], [x + 0.5, ey], [x + 0.5, ey, 12], [x - 0.5, ey, 12]], shade(plaster, 0.86));
    face(g, [[x - 0.5, ey, 12], [x + 0.5, ey, 12], [x + 0.5, ey - 0.16, 12], [x - 0.5, ey - 0.16, 12]], mix(plaster, 0xffffff, 0.5));
    for (const k of [-0.32, 0, 0.32]) hedge(g, x + k, ey + 0.24, x * 7 + Math.round(k * 3));
  }
  for (let y = 0; y < BUILD_H; y++) {
    const g = add(ex + y + 0.1);
    face(g, [[ex, y - 0.5], [ex, y + 0.5], [ex, y + 0.5, 12], [ex, y - 0.5, 12]], shade(plaster, 0.7));
    face(g, [[ex, y - 0.5, 12], [ex, y + 0.5, 12], [ex - 0.16, y + 0.5, 12], [ex - 0.16, y - 0.5, 12]], mix(plaster, 0xffffff, 0.5));
    for (const k of [-0.32, 0, 0.32]) hedge(g, ex + 0.24, y + k, y * 11 + Math.round(k * 3));
  }
  // Portal: hoch genug, dass niemand dahinter verschwindet
  const [x0, x1] = [ENTRANCE[0] - 0.5, ENTRANCE[1] + 0.5];
  for (const x of [x0 - 0.1, x1 - 0.1]) box(add(x + ey + 0.2), x, ey - 0.12, 0.2, 0.2, 62, plaster);
  const beam = add(W + BUILD_H);
  box(beam, x0 - 0.2, ey - 0.16, 2.4, 0.3, 15, 0x1f5c57, 62);
  const label = new Container();
  const text = new Text({ text: 'EINGANG', resolution: 4, style: { fontFamily: 'Barlow Condensed', fontWeight: '600', fontSize: 12, letterSpacing: 1.2, fill: 0xfff8e6 } });
  label.addChild(new Graphics().rect(0, 2.5, 3.4, 10).rect(-3.3, 5.8, 10, 3.4).fill(0xf2c230), text);
  text.position.set(13, 0);
  label.setFromMatrix(new Matrix(1, 0.5, 0, 1, isoX(x0 - 0.2, ey + 0.14) + 9, isoY(x0 - 0.2, ey + 0.14) - 72));
  label.zIndex = W + BUILD_H + 1;
  made.push(label);
  // Laternen und Bank am Zugang
  for (const x of [x0 - 0.75, x1 + 0.75]) {
    const g = add(x + BUILD_H + 1.6);
    const [sx, sy] = [isoX(x, BUILD_H + 1.6), isoY(x, BUILD_H + 1.6)];
    g.ellipse(sx + 5, sy, 10, 4).fill({ color: INK, alpha: 0.14 });
    g.rect(sx - 4, sy - 4, 8, 5).rect(sx - 1.6, sy - 58, 3.2, 56).fill(0x3d4a4a);
    g.circle(sx, sy - 63, 12).fill({ color: 0xfff1b8, alpha: 0.28 }).circle(sx, sy - 63, 6.5).fill(0xfff3c8).stroke({ width: 1.4, color: 0x3d4a4a });
  }
  const bench = add(x1 + 2.4 + BUILD_H + 1);
  box(bench, x1 + 1.5, BUILD_H + 0.9, 0.08, 0.34, 7, 0x3d4a4a);
  box(bench, x1 + 2.7, BUILD_H + 0.9, 0.08, 0.34, 7, 0x3d4a4a);
  box(bench, x1 + 1.4, BUILD_H + 0.85, 1.5, 0.4, 3, 0xb07a4a, 7);
  box(bench, x1 + 1.4, BUILD_H + 0.8, 1.5, 0.07, 9, 0xb07a4a, 13);
  return made;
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
    if (def.open) {
      // Teppich mit Bordüre
      quad(f, r).fill({ color: def.color, alpha: 0.42 }).stroke({ width: 2.5, color: shade(def.color, 0.75), alpha: 0.8 });
      quad(f, { x: r.x + 0.13, y: r.y + 0.13, w: r.w - 0.26, h: r.h - 0.26 }).stroke({ width: 1.5, color: 0xfffaf0, alpha: 0.7 });
    } else drawFloor(f, room, def.color);
    if (door) {
      quad(f, { x: door.x + 0.18, y: door.y + 0.18, w: 0.64, h: 0.64 }).fill(shade(def.color, 0.55));
      quad(f, { x: door.x + 0.25, y: door.y + 0.25, w: 0.5, h: 0.5 }).stroke({ width: 1.4, color: mix(def.color, 0xffffff, 0.5) });
    }
    for (const item of room.layout.furniture) shadow(f, item.kind, item.x, item.y);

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
    wallArt(room).forEach(add);
    add(roomSign(room));
    const patient = portrait(room.type);
    if (patient) add(emblem(room, patient));
  }
  return made;
}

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
