import type { FillInput, Graphics, StrokeInput } from 'pixi.js';
import type { Rect } from '../sim/grid';

export const HALF_W = 32;
export const HALF_H = 16;
export const INK = 0x33302b;
export const isoX = (x: number, y: number) => (x - y) * HALF_W;
export const isoY = (x: number, y: number) => (x + y) * HALF_H;

/** Vieleck aus Punkten [x, y, Höhe in Pixeln] */
export function face(g: Graphics, points: [number, number, number?][], fill: FillInput): Graphics {
  return g.poly(points.flatMap(([x, y, up = 0]) => [isoX(x, y), isoY(x, y) - up])).fill(fill);
}

export function quad(g: Graphics, r: Rect): Graphics {
  const [x0, y0, x1, y1] = [r.x - 0.5, r.y - 0.5, r.x + r.w - 0.5, r.y + r.h - 0.5];
  return g.poly([isoX(x0, y0), isoY(x0, y0), isoX(x1, y0), isoY(x1, y0), isoX(x1, y1), isoY(x1, y1), isoX(x0, y1), isoY(x0, y1)]);
}

export function line(g: Graphics, x0: number, y0: number, x1: number, y1: number, stroke: StrokeInput) {
  g.moveTo(isoX(x0, y0), isoY(x0, y0)).lineTo(isoX(x1, y1), isoY(x1, y1)).stroke(stroke);
}

export function shade(color: number, f: number): number {
  const ch = (s: number) => Math.max(0, Math.min(255, Math.round(((color >> s) & 255) * f)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** k = 0 ergibt a, k = 1 ergibt b */
export function mix(a: number, b: number, k: number): number {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Quader auf Feldkoordinaten; z ist die Höhe der Unterkante in Pixeln */
export function box(g: Graphics, x: number, y: number, w: number, d: number, h: number, color: number, z = 0) {
  const [x1, y1, t] = [x + w, y + d, z + h];
  face(g, [[x, y1, z], [x1, y1, z], [x1, y1, t], [x, y1, t]], shade(color, 0.86));
  face(g, [[x1, y, z], [x1, y1, z], [x1, y1, t], [x1, y, t]], shade(color, 0.7));
  face(g, [[x, y, t], [x1, y, t], [x1, y1, t], [x, y1, t]], color);
  // Licht auf den vorderen Kanten
  if (w > 0.2 && d > 0.2) {
    g.moveTo(isoX(x, y1), isoY(x, y1) - t).lineTo(isoX(x1, y1), isoY(x1, y1) - t).lineTo(isoX(x1, y), isoY(x1, y) - t)
      .stroke({ width: 1, color: 0xffffff, alpha: 0.32, join: 'round' });
  }
}

/** Fläche an der Vorderseite (Blick nach links unten) eines Quaders */
export function front(g: Graphics, x: number, w: number, y: number, z: number, h: number, color: number) {
  face(g, [[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]], color);
}

/** Immer gleicher „Zufall“ zwischen 0 und 1, damit die Wiese nicht bei jedem Laden anders wächst */
export const noise = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
