import type { Graphics } from 'pixi.js';
import type { LitterKind } from '../sim/content';
import { box, front, INK, isoX, isoY } from './iso';

/** Kleinkram: Müll, Mülleimer, Wischwarnung und Fahrzeuge. Alles um den Nullpunkt gezeichnet. */

const stain = (g: Graphics, color: number, rx = 8, ry = 4) => g.ellipse(0, 1, rx, ry).fill({ color, alpha: 0.22 });

export const LITTER: Record<LitterKind, (g: Graphics) => void> = {
  // umgekippter Kaffeebecher samt Pfütze
  cup(g) {
    g.ellipse(6, 2, 8, 3.6).fill({ color: 0x7a4a2c, alpha: 0.55 });
    g.poly([-7, -4, 3, -6, 3, 2, -7, 1]).fill(0xfffaf0).stroke({ width: 1, color: INK, join: 'round' });
    g.poly([-4.5, -4.5, 0, -5.4, 0, 1.6, -4.5, 1.2]).fill(0xb5573c);
    g.ellipse(3, -2, 1.8, 4).fill(0xe6dcc4).stroke({ width: 1, color: INK });
  },
  paper(g) {
    stain(g, INK, 6, 3);
    g.poly([-5, 0, -4, -5, 0, -7, 5, -5, 5, 0, 1, 2]).fill(0xfffaf0).stroke({ width: 1, color: INK, join: 'round' });
    g.moveTo(-3, -3).lineTo(0, -1).lineTo(3, -4).moveTo(0, -1).lineTo(1, 1).stroke({ width: 0.8, color: 0xa79d86 });
  },
  tissue(g) {
    stain(g, 0x7fa06a, 7, 3);
    g.poly([-7, 0, -4, -4, -1, -2, 1, -6, 4, -3, 7, -2, 4, 2, -2, 2]).fill(0xeaf2f0).stroke({ width: 1, color: INK, join: 'round' });
    g.circle(1, -1, 1.5).fill(0xa8bf6a);
  },
  can(g) {
    g.ellipse(-7, 2, 5, 2.2).fill({ color: 0xe0a83c, alpha: 0.5 });
    g.roundRect(-5, -6, 11, 6.5, 2).fill(0xc8452f).stroke({ width: 1, color: INK });
    g.rect(-1.5, -5.5, 2.5, 5.5).fill(0xfff8e6);
    g.ellipse(-5, -2.8, 1.6, 3.2).fill(0xc9ccc8).stroke({ width: 0.9, color: INK });
  },
  flyer(g) {
    stain(g, INK, 9, 4);
    g.poly([-9, 0, 0, -4.5, 9, 0, 0, 4.5]).fill(0xf6e27a).stroke({ width: 1, color: INK, join: 'round' });
    g.moveTo(-4, 0).lineTo(1, -2.5).moveTo(-1.5, 1.3).lineTo(3.5, -1.2).stroke({ width: 1, color: 0xa8432c });
  },
  banana(g) {
    stain(g, 0xb08a1c, 8, 3.5);
    for (const p of [[-9, 1, -4, -1], [9, 1, 4, -1], [-3, 4, -1, 1], [5, 4.5, 3, 1]]) {
      g.moveTo(0, -7).quadraticCurveTo(p[2], p[3] - 4, p[0], p[1]).stroke({ width: 4.4, color: INK, cap: 'round' });
    }
    for (const p of [[-9, 1, -4, -1], [9, 1, 4, -1], [-3, 4, -1, 1], [5, 4.5, 3, 1]]) {
      g.moveTo(0, -7).quadraticCurveTo(p[2], p[3] - 4, p[0], p[1]).stroke({ width: 2.8, color: 0xf2c230, cap: 'round' });
    }
    g.rect(-1.2, -10, 2.4, 3).fill(0x6b4a1c);
  },
  denture(g) {
    stain(g, 0x7fb4c4, 10, 4);
    drawDenture(g, 0, 0, 1, 3);
  },
};

/** Gebiss von vorn, Unterkante bei y; gap: wie weit es offen steht */
export function drawDenture(g: Graphics, x: number, y: number, size: number, gap: number) {
  const s = size;
  const jaw = (top: number, up: boolean) => {
    const gum = up ? [9, 9, 2, 2] : [2, 2, 7, 7];
    const [t, h] = [top, 6.5 * s];
    // Gaumen als Bogen, davor die Zahnreihe
    g.moveTo(x - 9 * s, up ? t + h : t).lineTo(x - 9 * s, up ? t + gum[0] * 0.4 * s : t + h * 0.5)
      .quadraticCurveTo(x - 8 * s, up ? t : t + h, x, up ? t - 1 * s : t + h + 0.5 * s)
      .quadraticCurveTo(x + 8 * s, up ? t : t + h, x + 9 * s, up ? t + gum[0] * 0.4 * s : t + h * 0.5)
      .lineTo(x + 9 * s, up ? t + h : t).closePath().fill(0xe58a93).stroke({ width: 1.1 * Math.sqrt(s), color: INK, join: 'round' });
    for (let i = 0; i < 6; i++) {
      g.roundRect(x + (-8.1 + i * 2.75) * s, up ? t + h - 3.6 * s : t - 0.2 * s, 2.5 * s, 3.8 * s, 0.8 * s).fill(0xfffdf4).stroke({ width: 0.5 * Math.sqrt(s), color: INK, alpha: 0.75 });
    }
  };
  jaw(y - 6.5 * s, false);
  jaw(y - 13 * s - gap * s, true);
}

/** level: 0 leer, 1 halb voll, 2 bald voll, 3 übervoll */
export function drawBin(g: Graphics, level: number) {
  g.ellipse(3, 1, 13, 5.5).fill({ color: INK, alpha: 0.16 });
  if (level >= 2) {
    g.poly([-7, -21, -5, -29, 0, -26, 2, -31, 7, -27, 8, -21]).fill(0xfffaf0).stroke({ width: 1, color: INK, join: 'round' });
    g.roundRect(-8, -27, 5, 7, 1).fill(0xb5573c).stroke({ width: 1, color: INK });
  }
  g.poly([-9.5, -21, 9.5, -21, 7.5, 0, -7.5, 0]).fill(0x5d8a4a).stroke({ width: 1.3, color: INK, join: 'round' });
  g.poly([2.5, -21, 9.5, -21, 7.5, 0, 2, 0]).fill({ color: INK, alpha: 0.16 });
  for (const x of [-5.5, -1.5, 2.5, 6]) g.moveTo(x, -15).lineTo(x * 0.85, -3).stroke({ width: 1, color: 0x3f6335 });
  g.ellipse(0, -21, 9.5, 3.8).fill(level ? 0xd9cdb0 : 0x33402c).stroke({ width: 1.5, color: INK });
  if (level) g.circle(-4, -21.5, 2.4).fill(0xfffaf0).circle(3, -20.5, 2.6).fill(0xf6e27a).circle(0, -22.5, 2).fill(0xc8452f);
  if (level === 3) {
    g.poly([-3, -26, 0, -36, 5, -33, 6, -25]).fill(0xeaf2f0).stroke({ width: 1, color: INK, join: 'round' });
    g.moveTo(-6, -29).quadraticCurveTo(-13, -27, -12, -19).stroke({ width: 4.2, color: INK, cap: 'round' });
    g.moveTo(-6, -29).quadraticCurveTo(-13, -27, -12, -19).stroke({ width: 2.6, color: 0xf2c230, cap: 'round' });
  }
}

/** Absperrband zum Durchschneiden, um die Feldmitte gezeichnet */
export function drawRibbon(g: Graphics, cut: boolean) {
  const [ax, ay, bx, by] = [isoX(-0.85, 0.42), isoY(-0.85, 0.42), isoX(0.85, 0.42), isoY(0.85, 0.42)];
  for (const [x, y] of [[ax, ay], [bx, by]]) {
    g.ellipse(x, y, 7, 3).fill(0x5c5850);
    g.rect(x - 1.6, y - 25, 3.2, 25).fill(0xd8a23a).stroke({ width: 0.9, color: INK });
    g.circle(x, y - 26, 3).fill(0xf2c230).stroke({ width: 0.9, color: INK });
  }
  const [mx, my] = [(ax + bx) / 2, (ay + by) / 2 - 15];
  for (const [width, color] of [[7, INK], [5, 0xc8452f]]) {
    if (cut) g.moveTo(ax, ay - 21).quadraticCurveTo(ax + 7, ay - 14, ax + 5, ay - 1).moveTo(bx, by - 21).quadraticCurveTo(bx - 7, by - 14, bx - 5, by - 1);
    else g.moveTo(ax, ay - 21).quadraticCurveTo(mx, my + 3, bx, by - 21);
    g.stroke({ width, color, cap: 'round' });
  }
  if (cut) return;
  for (const s of [-1, 1]) g.poly([mx, my - 2, mx + s * 11, my - 9, mx + s * 11, my + 4]).fill(0xe0604a).stroke({ width: 1, color: INK, join: 'round' });
  g.circle(mx, my - 2, 3).fill(0xc8452f).stroke({ width: 1, color: INK });
}

/** Geborgtes Bett, noch mit Masche und Preisschild */
export function drawBed(g: Graphics) {
  g.ellipse(4, 3, 34, 14).fill({ color: INK, alpha: 0.13 });
  for (const [x, y] of [[-0.42, 0.24], [0.36, 0.24], [0.36, -0.28]]) box(g, x, y, 0.06, 0.06, 9, 0x5c5850);
  box(g, -0.46, -0.3, 0.92, 0.6, 4, 0xb8c4c6, 9);
  box(g, -0.44, -0.28, 0.88, 0.56, 6, 0xfffaf0, 13);
  box(g, -0.12, -0.29, 0.57, 0.58, 2, 0x7fb4c4, 18);
  box(g, -0.4, -0.2, 0.22, 0.4, 3, 0xffffff, 19);
  box(g, -0.5, -0.3, 0.05, 0.6, 24, 0x9aa8aa, 9);
  const [x, y] = [isoX(0.2, 0.3), isoY(0.2, 0.3) - 15];
  g.moveTo(x, y - 4).lineTo(x + 3, y + 2).stroke({ width: 1, color: INK });
  g.roundRect(x - 5, y + 2, 17, 9, 1.5).fill(0xf6e27a).stroke({ width: 1, color: INK });
  for (const k of [0, 1, 2]) g.rect(x - 2 + k * 4, y + 5, 2.6, 3).fill(0xa8432c);
}

/** Gelber Aufsteller „Achtung, nass“ */
export function drawWetSign(g: Graphics) {
  g.ellipse(2, 0, 10, 4).fill({ color: INK, alpha: 0.16 });
  g.poly([3, -21, 10, -3, 5, -1, -1, -21]).fill(0xb58a14).stroke({ width: 1.1, color: INK, join: 'round' });
  g.poly([-4, -22, 3, -22, 6, 0, -8, 0]).fill(0xf2c230).stroke({ width: 1.2, color: INK, join: 'round' });
  // rutschendes Männchen
  g.circle(-1.5, -16, 1.7).fill(INK);
  g.moveTo(-1.5, -13.5).lineTo(0.5, -9).lineTo(3, -5).moveTo(0.5, -9).lineTo(-4, -5.5).moveTo(-1, -12).lineTo(2.5, -13).stroke({ width: 1.4, color: INK, cap: 'round' });
}

const wheel = (g: Graphics, x: number, y: number) =>
  g.ellipse(isoX(x, y), isoY(x, y) - 4, 4.6, 5.4).fill(0x2b2925).ellipse(isoX(x, y) - 0.6, isoY(x, y) - 4, 2.2, 2.7).fill(0xb8b2a6);

export type Vehicle = 'car' | 'ambulance' | 'tractor';

/** Fährt nach rechts unten */
export function drawVehicle(g: Graphics, kind: Vehicle, color: number) {
  g.ellipse(6, 5, 48, 17).fill({ color: INK, alpha: 0.18 });
  if (kind === 'tractor') {
    box(g, -0.7, -0.3, 1.3, 0.6, 14, 0xb5453a, 7);
    box(g, -0.7, -0.32, 0.6, 0.64, 20, 0xbfd6d4, 21);
    box(g, -0.75, -0.36, 0.7, 0.72, 3, 0x8f342c, 41);
    g.rect(isoX(0.35, 0) - 1.5, isoY(0.35, 0) - 38, 3, 18).fill(INK);
    const [x, y] = [isoX(-0.42, 0.36), isoY(-0.42, 0.36) - 10];
    g.ellipse(x, y, 11.5, 13).fill(0x2b2925).ellipse(x - 1, y, 5.5, 6.5).fill(0xf2c230);
    wheel(g, 0.42, 0.36);
    return;
  }
  box(g, -0.78, -0.4, 1.56, 0.8, 3, 0x33302b, 3);
  if (kind === 'ambulance') {
    box(g, -0.85, -0.44, 1.2, 0.88, 26, 0xfaf5e8, 6);
    box(g, 0.35, -0.42, 0.5, 0.84, 12, 0xfaf5e8, 6);
    box(g, 0.35, -0.38, 0.28, 0.76, 10, 0xbfd6d4, 18);
    front(g, -0.85, 1.7, 0.44, 11, 4, 0xc8452f);
    front(g, -0.4, 0.09, 0.44, 18, 11, 0xc8452f);
    front(g, -0.5, 0.29, 0.44, 22, 4, 0xc8452f);
    box(g, 0.05, -0.18, 0.16, 0.36, 4, 0x4f8fc4, 32);
  } else {
    box(g, -0.82, -0.44, 1.64, 0.88, 10, color, 5);
    box(g, -0.46, -0.38, 0.85, 0.76, 9, 0xa9c8c8, 15);
    front(g, -0.06, 0.06, 0.38, 15, 9, color);
    box(g, -0.42, -0.36, 0.77, 0.72, 2, color, 24);
    front(g, -0.82, 1.64, 0.44, 8, 1.2, 0xfff8e6);
  }
  for (const x of [-0.48, 0.48]) wheel(g, x, 0.44);
  for (const y of [-0.28, 0.28]) g.ellipse(isoX(0.84, y), isoY(0.84, y) - 11, 2.4, 3).fill(0xfff1b8);
}

/** Geist mit Wartenummer, Ursprung unten in der Mitte; Zusatzversicherte reisen auf der eigenen Wolke */
export function drawGhost(g: Graphics, isPrivate: boolean) {
  if (isPrivate) {
    const puffs = [[-15, 0, 7], [-6, 3, 8], [5, 3, 8], [15, 0, 7]];
    for (const [x, y, r] of puffs) g.circle(x, y, r + 1.4).fill(INK);
    for (const [x, y, r] of puffs) g.circle(x, y, r).fill(0xffffff);
  }
  g.moveTo(-11, -2).lineTo(-11, -26).bezierCurveTo(-11, -43, 11, -43, 11, -26).lineTo(11, -2)
    .quadraticCurveTo(7.5, -8, 4, -2).quadraticCurveTo(0, 4, -4, -2).quadraticCurveTo(-7.5, -8, -11, -2).closePath()
    .fill(0xf4f8fa).stroke({ width: 1.4, color: INK, join: 'round' });
  // zufrieden geschlossene Augen und ein kleines Lächeln
  g.moveTo(-5, -26).quadraticCurveTo(-3, -23.5, -1, -26).moveTo(4, -26).quadraticCurveTo(6, -23.5, 8, -26)
    .moveTo(-1, -20).quadraticCurveTo(1.5, -17.5, 4, -20).stroke({ width: 1.4, color: INK, cap: 'round' });
  for (const [width, color] of [[3.6, INK], [1.8, 0xf2c230]]) g.ellipse(0, -44, 8, 2.6).stroke({ width, color });
  if (isPrivate) g.poly([1, -13, -5, -16, -5, -10]).poly([1, -13, 7, -16, 7, -10]).fill(0xf2c230).stroke({ width: 1, color: INK, join: 'round' });
  // der Zettel, um den es die ganze Zeit ging
  g.rect(10.5, -22, 13, 13).fill(0xfffaf0).stroke({ width: 1.2, color: INK });
  g.circle(11, -15, 2.4).fill(0xf4f8fa).stroke({ width: 1.2, color: INK });
}
