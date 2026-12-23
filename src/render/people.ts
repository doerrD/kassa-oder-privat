import { Rectangle, Texture } from 'pixi.js';
import { DISEASE_IDS, type DiseaseId, type Role } from '../sim/content';
import type { Visitor } from '../sim/simulation';

/** Alle Figuren werden beim Start in einen gemeinsamen Atlas gemalt. So bleibt auch eine volle Klinik schnell. */
export const POSES = ['stand', 'walkA', 'walkB', 'sit', 'blink', 'sitBlink'] as const;
/** nur mit Besen */
const SWEEPING = ['sweepA', 'sweepB'] as const;
export type Pose = (typeof POSES)[number] | (typeof SWEEPING)[number];
export const CELL_W = 48;
export const CELL_H = 72;
/** Fußpunkt der Figur in der Zelle */
export const FOOT_Y = 64;
const SCALE = 3;
const COLS = 28;
/** Köpfe, die einzeln gezeichnet und verformt werden: prall, erschrocken und normal */
export type Face = 'proud' | 'shock' | 'plain';
/** Unterkante eines einzelnen Kopfs in seiner Zelle */
export const NECK_Y = 58;
/** Halsansatz der Figur über dem Fußpunkt */
export const NECK_UP = FOOT_Y - 32;
/** Ausschnitt der Zelle für Porträts */
const PORTRAIT = 44;

type Ctx = CanvasRenderingContext2D;
interface Look {
  skin: string;
  hair: string;
  hairStyle: number;
  top: string;
  legs: string;
  disease?: DiseaseId;
  isPrivate?: boolean;
  role?: Role;
  suit?: boolean;
  visitor?: Visitor['role'];
  headless?: boolean;
  /** Muster des Oberteils */
  pattern?: number;
}

const INK = '#33302b';
const SKINS = ['#f0c7a0', '#a8714b', '#e2a97c', '#6f4a35'];
const HAIRS = ['#5b3a29', '#24211f', '#c9762e', '#b9b4aa'];
const TOPS = ['#c96f4a', '#6d8f5a', '#7c6ba0', '#d3a13b'];
const LEGS = ['#4d5568', '#6b5444', '#3f5c5a', '#54485f'];

function pill(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function outlined(c: Ctx, fill: string, width = 1.2) {
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = width;
  c.stroke();
}

function drawPerson(c: Ctx, look: Look, pose: Pose) {
  const sit = pose === 'sit' || pose === 'sitBlink';
  const sweeping = pose === 'sweepA' || pose === 'sweepB';
  const drop = sit ? 3 : pose === 'walkA' || pose === 'walkB' ? -1 : 0;
  c.lineJoin = 'round';
  c.lineCap = 'round';

  c.beginPath();
  c.ellipse(24, FOOT_Y, 12, 4.5, 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(40,34,28,.22)';
  c.fill();

  // Beine
  const swing = pose === 'walkA' ? 3.5 : pose === 'walkB' ? -3.5 : 0;
  for (const [x, dx] of [[20, -swing], [28, swing]]) {
    c.beginPath();
    c.moveTo(x, 50 + drop);
    if (sit) { c.lineTo(x + 5, 54); c.lineTo(x + 5, 62); }
    else c.lineTo(x + dx, 62);
    c.strokeStyle = look.legs;
    c.lineWidth = 5;
    c.stroke();
    // hinteres Bein und Beininnenseite liegen im Schatten
    c.strokeStyle = 'rgba(40,34,28,.16)';
    c.lineWidth = x === 28 ? 5 : 1.5;
    c.stroke();
    pill(c, x + (sit ? 5 : dx) - 2.5, 61, 7.4, 4, 2, INK);
    pill(c, x + (sit ? 5 : dx) + 1.4, 61.7, 2.2, 1.1, .5, 'rgba(255,255,255,.35)');
  }

  c.save();
  c.translate(0, drop);

  // Rumpf, unten breiter
  c.beginPath();
  c.moveTo(18, 32);
  c.quadraticCurveTo(24, 29, 30, 32);
  c.quadraticCurveTo(36, 44, 34, 53);
  c.quadraticCurveTo(24, 57, 14, 53);
  c.quadraticCurveTo(12, 44, 18, 32);
  c.closePath();
  outlined(c, look.top);
  drawClothes(c, look);

  // Arme
  c.strokeStyle = INK;
  for (const [x1, x2] of [[17, sweeping ? 26 : 12.5 - swing / 2], [31, 35.5 + swing / 2]]) {
    c.beginPath();
    c.moveTo(x1, 36);
    c.quadraticCurveTo(x2, 40, x2, 46);
    c.lineWidth = 5.4;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = look.top;
    c.stroke();
    c.beginPath();
    c.arc(x2, 47.5, 2.4, 0, Math.PI * 2);
    c.fillStyle = look.skin;
    c.fill();
  }

  if (look.role === 'doctor') {
    c.beginPath();
    c.moveTo(24, 33); c.lineTo(24, 54);
    c.strokeStyle = '#b9b2a2'; c.lineWidth = 1; c.stroke();
    // Kragen und Brusttasche mit Kugelschreibern
    c.beginPath(); c.moveTo(20, 31.5); c.lineTo(24, 38); c.lineTo(21, 40); c.closePath(); c.moveTo(28, 31.5); c.lineTo(24, 38); c.lineTo(27, 40); c.closePath();
    outlined(c, '#ffffff', .8);
    c.strokeStyle = '#b9b2a2'; c.lineWidth = 1; c.strokeRect(15.5, 43, 5, 5);
    pill(c, 16.6, 41, 1, 3.4, .4, '#a8432c'); pill(c, 18.4, 41, 1, 3.4, .4, '#44678c');
    c.beginPath();
    c.moveTo(20, 32); c.quadraticCurveTo(21, 43, 27, 42);
    c.strokeStyle = '#2f6f6a'; c.lineWidth = 1.6; c.stroke();
    c.beginPath(); c.arc(28, 42, 2, 0, 7); c.fillStyle = '#2f6f6a'; c.fill();
  } else if (look.role === 'nurse') {
    pill(c, 26, 38, 6, 5, 1, '#f5efdf');
    pill(c, 27, 36, 1.4, 4, .5, '#b5573c');
  } else if (look.isPrivate) {
    c.beginPath();
    c.moveTo(24, 34); c.lineTo(18, 31); c.lineTo(18, 37); c.closePath();
    c.moveTo(24, 34); c.lineTo(30, 31); c.lineTo(30, 37); c.closePath();
    outlined(c, '#f2c230', 1);
  }
  if (look.suit) {
    c.beginPath(); c.moveTo(20, 31); c.lineTo(24, 41); c.lineTo(28, 31); c.closePath(); c.fillStyle = '#f7f3e8'; c.fill();
    c.beginPath(); c.moveTo(24, 32); c.lineTo(25.8, 40); c.lineTo(24, 43); c.lineTo(22.2, 40); c.closePath(); c.fillStyle = '#a8432c'; c.fill();
    pill(c, 30, 47, 14, 10, 1.5, '#7a4a2c');
    pill(c, 34.5, 45, 5, 2.5, 1, INK);
    pill(c, 36, 50.5, 2.4, 2.4, .5, '#f2c230');
  }
  if (look.visitor) drawVisitor(c, look.visitor);
  if (look.disease === 'aufschieberitis') {
    // lauter Erinnerungszettel
    for (const [x, y, a] of [[15, 47, -0.15], [27, 48, 0.12], [10, 41, 0.2], [32, 39, -0.2]]) note(c, x + 3.5, y + 1.5, a);
    // Wecker um den Hals
    c.beginPath(); c.moveTo(18, 32); c.lineTo(24, 39); c.lineTo(30, 32); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
    for (const x of [19.5, 28.5]) { c.beginPath(); c.arc(x, 35.5, 2.6, 0, 7); outlined(c, '#d8402b', 1); }
    c.beginPath(); c.arc(24, 41, 6.6, 0, 7); outlined(c, '#fffaf0', 1.8);
    c.beginPath(); c.moveTo(24, 41); c.lineTo(24, 36.8); c.moveTo(24, 41); c.lineTo(21, 39.4); c.strokeStyle = '#d8402b'; c.lineWidth = 1.4; c.stroke();
  }
  if (look.disease === 'montagitis') {
    pill(c, 17, 41, 14, 8, 2, INK);
    pill(c, 31, 43.5, 1.8, 3, .6, INK);
    pill(c, 18.5, 42.5, 11, 5, 1, '#efe7d2');
    pill(c, 18.5, 42.5, 2.6, 5, 1, '#d8402b');
  }

  if (!look.headless) {
    c.save();
    c.translate(24, 21);
    drawHead(c, look, pose === 'blink' || pose === 'sitBlink');
    c.restore();
  }
  if (look.role === 'janitor' && !sit) drawBroom(c, pose);
  c.restore();
}

/** Schärpe und Riesenschere, Kamera oder Jubelschild */
function drawVisitor(c: Ctx, role: Visitor['role']) {
  if (role !== 'photographer') {
    c.beginPath(); c.moveTo(20, 31); c.lineTo(24, 42); c.lineTo(28, 31); c.closePath(); c.fillStyle = '#f7f3e8'; c.fill();
    c.beginPath(); c.moveTo(24, 32.5); c.lineTo(25.6, 39); c.lineTo(24, 42); c.lineTo(22.4, 39); c.closePath(); c.fillStyle = role === 'minister' ? '#a8432c' : '#5b7fa6'; c.fill();
  }
  if (role === 'minister') {
    for (const [width, color] of [[7.4, INK], [6, '#c8452f'], [2, '#fffaf0']] as const) {
      c.beginPath(); c.moveTo(17.5, 34); c.lineTo(32, 52); c.lineWidth = width; c.strokeStyle = color; c.lineCap = 'butt'; c.stroke();
    }
    c.lineCap = 'round';
    c.save();
    c.translate(36, 46);
    c.rotate(0.5);
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 4.4, -17); c.lineTo(s * 0.4, -14); c.closePath(); outlined(c, '#dfe4e6', 1);
      c.beginPath(); c.arc(s * 3.3, 5, 3, 0, 7); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = '#f2c230'; c.lineWidth = 1.8; c.stroke();
    }
    c.restore();
  } else if (role === 'photographer') {
    c.beginPath(); c.moveTo(18, 32); c.lineTo(24, 41); c.lineTo(30, 32); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
    pill(c, 16.5, 39.5, 15, 10.5, 2, INK); pill(c, 20, 37, 6, 4, 1, INK); pill(c, 28, 36, 4, 4.5, .8, '#fff1b8');
    c.beginPath(); c.arc(24, 45, 4.2, 0, 7); outlined(c, '#8fb6c4', 1.6);
    c.beginPath(); c.arc(22.8, 43.8, 1.2, 0, 7); c.fillStyle = '#ffffff'; c.fill();
  } else {
    // liest sich auch gespiegelt richtig
    c.beginPath(); c.moveTo(36, 48); c.lineTo(39, 14); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    c.beginPath(); c.roundRect(29, 2, 18, 13, 2); outlined(c, '#fffaf0', 1.3);
    c.fillStyle = '#a8432c'; c.font = '600 10px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OHO', 38, 9);
  }
}

/** Schatten, Muster und Knöpfe; der Umriss des Rumpfs ist noch der aktuelle Pfad */
function drawClothes(c: Ctx, look: Look) {
  c.save();
  c.clip();
  if (look.pattern === 1) {
    c.fillStyle = 'rgba(255,250,240,.5)';
    for (const y of [37, 42.5, 48]) c.fillRect(10, y, 28, 2.4);
  } else if (look.pattern === 2) {
    c.fillStyle = 'rgba(40,34,28,.2)';
    for (const x of [16, 22, 28, 34]) c.fillRect(x, 28, 1.6, 30);
    for (const y of [36, 42, 48]) c.fillRect(10, y, 28, 1.6);
  } else if (look.pattern === 3) {
    c.fillStyle = 'rgba(255,250,240,.55)';
    for (const [x, y] of [[17, 38], [24, 42], [31, 38], [18, 47], [29, 48], [24, 52]]) { c.beginPath(); c.arc(x, y, 1.3, 0, 7); c.fill(); }
  }
  if (look.role === 'janitor') {
    // Latzhose mit Schlüsselbund
    c.fillStyle = look.legs;
    c.beginPath(); c.roundRect(18, 39, 12, 20, 2); c.rect(10, 48, 28, 10); c.fill();
    c.fillRect(18, 30, 2.6, 10); c.fillRect(27.4, 30, 2.6, 10);
    c.fillStyle = '#f2c230';
    for (const x of [19.3, 28.7]) { c.beginPath(); c.arc(x, 40.5, 1.1, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(40,34,28,.45)'; c.lineWidth = .9; c.strokeRect(21, 42.5, 6, 4.5);
  }
  c.fillStyle = 'rgba(40,34,28,.13)';
  c.beginPath(); c.moveTo(28, 28); c.quadraticCurveTo(33, 44, 28, 58); c.lineTo(40, 58); c.lineTo(40, 28); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,.16)';
  c.beginPath(); c.ellipse(18, 40, 2.4, 7, .15, 0, 7); c.fill();
  c.restore();
}

function drawBroom(c: Ctx, pose: Pose) {
  const [x1, y1, x2, y2] = pose === 'sweepA' ? [25, 30, 41, 58] : pose === 'sweepB' ? [33, 28, 31, 60] : pose === 'stand' || pose === 'blink' ? [37, 22, 38, 58] : [28, 24, 43, 53];
  c.lineCap = 'round';
  for (const [width, color] of [[3.6, INK], [2, '#c99667']] as const) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = width; c.strokeStyle = color; c.stroke();
  }
  c.save();
  c.translate(x2, y2);
  c.rotate(Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2);
  c.beginPath(); c.moveTo(-3, -1); c.lineTo(3, -1); c.lineTo(5, 6.5); c.lineTo(-5, 6.5); c.closePath();
  outlined(c, '#e0bd5a', 1.1);
  c.strokeStyle = '#a8842c'; c.lineWidth = .8;
  for (const x of [-2, 0, 2]) { c.beginPath(); c.moveTo(x * .7, 1); c.lineTo(x * 1.3, 6); c.stroke(); }
  pill(c, -3.4, -2, 6.8, 2.6, 1, '#a8432c');
  c.restore();
  // die Hand am Stiel
  const k = .55;
  c.beginPath(); c.arc(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, 2.5, 0, 7); outlined(c, '#e2a97c', .9);
}

/** Erinnerungszettel */
function note(c: Ctx, x: number, y: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath(); c.rect(-3.8, -3.8, 7.6, 7.6);
  outlined(c, '#f6e27a', 0.8);
  c.fillStyle = INK; c.fillRect(-2.2, -1.6, 4.4, 0.9); c.fillRect(-2.2, 0.6, 3, 0.9);
  c.restore();
}

/** Der Ballonkopf in Prallgröße, Unterkante bei NECK_Y */
function drawBalloon(c: Ctx, look: Look, shock: boolean) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.save();
  c.translate(24, 36);
  c.beginPath();
  c.moveTo(-4, 22);
  c.bezierCurveTo(-30, 14, -27, -24, 0, -24);
  c.bezierCurveTo(27, -24, 30, 14, 4, 22);
  c.closePath();
  outlined(c, look.skin, 1.3);
  // gespannte Haut glänzt
  c.save();
  c.translate(-11, -12); c.rotate(-0.7);
  c.beginPath(); c.ellipse(0, 0, 5.5, 2.6, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill();
  c.restore();
  // viel Kopf, wenig Frisur
  c.fillStyle = look.hair;
  c.beginPath();
  if (look.hairStyle === 3) c.roundRect(-22, -2, 5, 9, 2.5), c.roundRect(17, -2, 5, 9, 2.5);
  else if (look.hairStyle === 2) for (const x of [-5, 0, 5]) { c.moveTo(x + 4, -23); c.arc(x, -23, 4, 0, 7); }
  else { c.moveTo(-9, -21.5); c.quadraticCurveTo(-2, -31, 9, -22.5); c.quadraticCurveTo(0, -20, -9, -21.5); }
  c.fill();
  if (look.hairStyle === 1) { c.beginPath(); c.roundRect(-22, -4, 4.5, 15, 2.2); c.roundRect(17.5, -4, 4.5, 15, 2.2); c.fill(); }
  c.strokeStyle = INK;
  c.lineWidth = 1.7;
  if (shock) {
    for (const x of [-3, 9]) {
      c.beginPath(); c.arc(x, -2, 4.4, 0, 7); outlined(c, '#ffffff', 1.2);
      c.beginPath(); c.arc(x + 0.6, -2, 1.5, 0, 7); c.fillStyle = INK; c.fill();
    }
    c.beginPath(); c.ellipse(3, 10, 3, 4, 0, 0, 7); c.fillStyle = INK; c.fill();
  } else {
    // zufrieden geschlossene Augen, hohe Brauen, breites Lächeln
    c.beginPath();
    for (const x of [-4, 9]) {
      c.moveTo(x - 3.5, -1); c.quadraticCurveTo(x, 2.5, x + 3.5, -1);
      c.moveTo(x - 3.5, -8); c.quadraticCurveTo(x, -11.5, x + 3.5, -8);
    }
    c.moveTo(-6, 7); c.quadraticCurveTo(3, 15, 12, 6);
    c.stroke();
    c.fillStyle = 'rgba(216,64,43,.28)';
    for (const x of [-10, 15]) { c.beginPath(); c.arc(x, 5, 3.5, 0, 7); c.fill(); }
  }
  c.restore();
}

/** Kopf: weiches Rechteck, leicht nach vorn geneigt; Ursprung ist die Kopfmitte */
function drawHead(c: Ctx, look: Look, blink = false) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.save();
  const tired = look.disease === 'montagitis';
  if (tired) { c.translate(0, 3); c.rotate(0.2); }
  if (look.disease !== 'tabellenblick') { c.beginPath(); c.arc(-10.5, 1.5, 3, 0, 7); outlined(c, tired ? mix(look.skin) : look.skin); }
  c.beginPath();
  if (look.disease === 'tabellenblick') c.rect(-14, -13, 28, 24);
  else c.roundRect(-11, -11, 22, 22, [10, 10, 9, 9]);
  outlined(c, tired ? mix(look.skin) : look.skin);

  if (look.disease === 'tabellenblick') {
    // der ganze Kopf ist ein Tabellenblatt
    c.fillStyle = '#4c9a68'; c.fillRect(-13.4, -12.4, 26.8, 5); c.fillRect(-13.4, -12.4, 4.5, 22.8);
    c.strokeStyle = 'rgba(46,122,77,.75)'; c.lineWidth = 0.9;
    c.beginPath();
    for (const x of [-9, -1.5, 6]) { c.moveTo(x, -12.4); c.lineTo(x, 10.4); }
    for (const y of [-7.4, -1.5, 4.5]) { c.moveTo(-13.4, y); c.lineTo(13.4, y); }
    c.stroke();
    c.beginPath(); c.rect(-14, -13, 28, 24); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
  } else {
    // Rundung: Schatten am Kinn, rote Backen
    c.save();
    c.beginPath(); c.roundRect(-10.4, -10.4, 20.8, 20.8, [9.5, 9.5, 8.5, 8.5]); c.clip();
    c.fillStyle = 'rgba(40,34,28,.11)';
    c.beginPath(); c.rect(-12, -12, 24, 24); c.ellipse(-1.5, -3, 12, 12.5, 0, 0, 7, true); c.fill();
    if (!tired) {
      c.fillStyle = 'rgba(216,64,43,.2)';
      for (const x of [-4.5, 9]) { c.beginPath(); c.arc(x, 4, 2.4, 0, 7); c.fill(); }
    }
    c.restore();
    drawHair(c, look);
  }
  drawFace(c, look, blink);

  if (look.disease === 'montagitis') {
    // Schlafmütze mit Bommel
    c.beginPath();
    c.moveTo(-12.5, -5); c.quadraticCurveTo(-8, -20, 6, -17); c.quadraticCurveTo(19, -14, 18, -1);
    c.quadraticCurveTo(14, -7, 12.5, -5); c.closePath();
    outlined(c, '#5b7fa6');
    c.beginPath(); c.moveTo(-7, -13); c.quadraticCurveTo(2, -12, 9, -15.5); c.strokeStyle = '#c9d8e6'; c.lineWidth = 2.2; c.stroke();
    c.beginPath(); c.roundRect(-13.5, -8, 27, 5, 2.5); outlined(c, '#f0e3c4', 1);
    c.beginPath(); c.arc(18, 1, 3.2, 0, 7); outlined(c, '#f0e3c4', 1);
  }
  if (look.disease === 'ohrwurm') {
    // liegt von Ohr zu Ohr über dem Kopf, als wäre er ein Kopfhörer
    c.beginPath(); c.moveTo(-11, 5); c.bezierCurveTo(-21, -3, -12, -17, 0, -16); c.bezierCurveTo(13, -17, 20, -7, 14.5, 1);
    c.lineWidth = 7.6; c.strokeStyle = INK; c.stroke();
    c.lineWidth = 5.2; c.strokeStyle = '#e07a9f'; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = '#a34f70';
    c.beginPath();
    for (const [x1, y1, x2, y2] of [[-17.5, -3, -12.7, -2], [-14.5, -11, -10.8, -8], [-7, -17, -5.6, -12.6], [2, -18, 1.8, -13.5], [10, -15.6, 7.8, -11.8], [16.6, -9, 12.6, -7]]) { c.moveTo(x1, y1); c.lineTo(x2, y2); }
    c.stroke();
    c.beginPath(); c.arc(14.5, 2, 4.4, 0, 7); outlined(c, '#e07a9f', 1.2);
    c.beginPath(); c.arc(13, 1.4, 0.9, 0, 7); c.arc(16, 1.4, 0.9, 0, 7); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(14.5, 3.6, 1.2, 0, 7); c.fill();
  }
  if (look.disease === 'aufschieberitis') {
    note(c, -7, -7, -0.25);
    note(c, 9.5, -9, 0.3);
    note(c, -10, 5, 0.12);
  }
  if (look.disease === 'passwortschwund') {
    // leeres Eingabefeld quer über der Stirn
    c.beginPath(); c.roundRect(-17, -14, 34, 10, 2);
    outlined(c, '#fffaf0', 1.4);
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-11.5 + i * 5.5, -9, 1.8, 0, 7); c.fillStyle = INK; c.fill(); }
    c.fillStyle = '#d8402b'; c.fillRect(10, -12.2, 1.6, 6.4);
  }
  if (look.disease === 'bissverlust') {
    // Tuch um Kinn und Kopf, oben verknotet, dazu eine dicke Backe
    c.beginPath(); c.arc(-6.5, 5.5, 5, 0, 7); outlined(c, look.skin, 1.2);
    c.beginPath(); c.arc(-4.5, 5, 4.4, 0, 7); c.fillStyle = look.skin; c.fill();
    c.fillStyle = 'rgba(216,64,43,.35)'; c.beginPath(); c.arc(-6.5, 5.5, 2.6, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-6, -13.5); c.lineTo(-1.5, -13.5); c.quadraticCurveTo(-7, -3, -3.6, 12.4); c.lineTo(-8, 11.4); c.quadraticCurveTo(-11, -3, -6, -13.5); c.closePath();
    outlined(c, '#fffaf0', 1.1);
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(-3.8, -14); c.quadraticCurveTo(-3.8 + s * 6, -24, -3.8 + s * 10, -17); c.quadraticCurveTo(-3.8 + s * 8, -12.5, -3.8, -14); c.closePath();
      outlined(c, '#fffaf0', 1.1);
    }
    c.beginPath(); c.arc(-3.8, -14, 2.1, 0, 7); outlined(c, '#c9d8e6', 1);
  }
  if (look.disease === 'funkloch') {
    // Zimmerantenne, gut gemeint
    c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -11); c.lineTo(-15, -18); c.moveTo(0, -11); c.lineTo(8, -14); c.lineTo(10, -19); c.lineTo(17, -17); c.stroke();
    c.beginPath(); c.ellipse(0, -11.5, 6, 3.4, 0, 0, 7); outlined(c, '#8a6a9c', 1.2);
    for (const [x, y] of [[-15.5, -18], [17.5, -17]]) { c.beginPath(); c.arc(x, y, 2.5, 0, 7); outlined(c, '#d8402b', 1); }
  }
  if (look.suit) {
    c.strokeStyle = INK;
    c.lineWidth = 1.1;
    for (const x of [-1, 7]) { c.beginPath(); c.arc(x, 0, 3.4, 0, 7); c.stroke(); }
  }
  if (look.role === 'receptionist') {
    c.beginPath(); c.arc(0, -1, 11.5, Math.PI * 1.05, Math.PI * 1.95);
    c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    pill(c, -13, -3, 4, 7, 2, INK);
    c.beginPath(); c.moveTo(-11, 4); c.quadraticCurveTo(-6, 9, 0, 8); c.lineWidth = 1.2; c.stroke();
  }
  if (look.role === 'nurse') {
    c.beginPath(); c.moveTo(-8, -9); c.lineTo(-6, -16); c.quadraticCurveTo(1, -18.5, 8, -16); c.lineTo(10, -9); c.quadraticCurveTo(1, -12, -8, -9); c.closePath();
    outlined(c, '#fffaf0', 1.1);
    pill(c, .2, -16, 1.8, 5, .3, '#c8452f'); pill(c, -1.4, -14.4, 5, 1.8, .3, '#c8452f');
  }
  if (look.role === 'doctor') {
    // Stirnspiegel
    c.beginPath(); c.moveTo(-11, -5); c.quadraticCurveTo(0, -9, 11, -5); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
    c.beginPath(); c.arc(4, -8.5, 3.9, 0, 7); outlined(c, '#dfe8ea', 1.1);
    c.beginPath(); c.arc(4, -8.5, 1.1, 0, 7); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(4, -8.5, 2.6, 3.4, 4.6); c.strokeStyle = '#ffffff'; c.lineWidth = 1; c.stroke();
  }
  if (look.role === 'janitor') {
    // Kappe und ein Schnauzer, der alles gesehen hat
    c.beginPath(); c.moveTo(-12, -5); c.quadraticCurveTo(-12, -16, 0, -16); c.quadraticCurveTo(11.5, -16, 12, -6); c.closePath();
    outlined(c, '#3f5f80', 1.2);
    c.beginPath(); c.moveTo(1, -6.5); c.quadraticCurveTo(12, -9, 18, -4.5); c.quadraticCurveTo(10, -4, 1, -4.5); c.closePath();
    outlined(c, '#2f4a66', 1.1);
    c.beginPath(); c.moveTo(3, 3.4); c.quadraticCurveTo(-1.5, 3.6, -3.5, 7.2); c.quadraticCurveTo(0, 8, 3, 6); c.quadraticCurveTo(6.5, 8, 9.6, 7); c.quadraticCurveTo(8, 3.4, 3, 3.4); c.closePath();
    outlined(c, look.hair, .8);
  }
  c.restore();
}

/** blasser, für müde Patienten */
const mix = (skin: string) => {
  const n = parseInt(skin.slice(1), 16);
  const ch = (shift: number, to: number) => Math.round(((n >> shift) & 255) * 0.62 + to * 0.38);
  return `rgb(${ch(16, 150)},${ch(8, 165)},${ch(0, 185)})`;
};

function drawHair(c: Ctx, look: Look) {
  c.fillStyle = look.hair;
  c.beginPath();
  if (look.hairStyle === 0) {
    c.roundRect(-11.5, -12.5, 23, 8, [9, 9, 3, 3]);
  } else if (look.hairStyle === 1) {
    c.roundRect(-12, -12.5, 24, 7, [9, 9, 2, 2]);
    c.roundRect(-13, -8, 5, 17, 2.5);
    c.roundRect(9.5, -8, 3.5, 13, 2);
  } else if (look.hairStyle === 2) {
    for (const x of [-9, -4, 1, 6, 10]) { c.moveTo(x + 4, -9); c.arc(x, -9, 4.4, 0, 7); }
  } else {
    c.roundRect(-12.5, -4, 4, 8, 2);
    c.roundRect(9, -4, 3.5, 7, 2);
  }
  c.fill();
}

function drawFace(c: Ctx, look: Look, blink: boolean) {
  if (look.disease === 'tabellenblick') {
    for (const x of [-5.5, 3.5]) {
      pill(c, x, -5, 8, 8, .5, '#eaf4e4');
      c.strokeStyle = '#2e7a4d';
      c.lineWidth = 1;
      c.strokeRect(x, -5, 8, 8);
      c.beginPath();
      c.moveTo(x + 4, -5); c.lineTo(x + 4, 3); c.moveTo(x, -1); c.lineTo(x + 8, -1);
      c.stroke();
      c.fillStyle = '#2e7a4d';
      c.fillRect(x + 4, -1, 4, 4);
    }
  } else {
    const tired = look.disease === 'montagitis';
    for (const x of [-1, 7]) {
      if (blink && !tired) {
        c.beginPath(); c.moveTo(x - 1.9, .4); c.quadraticCurveTo(x, 1.6, x + 1.9, .4); c.strokeStyle = INK; c.lineWidth = 1.3; c.stroke();
        continue;
      }
      c.beginPath(); c.arc(x, 0, 1.8, 0, 7); c.fillStyle = INK; c.fill();
      c.beginPath(); c.arc(x + .6, -.7, .6, 0, 7); c.fillStyle = '#ffffff'; c.fill();
      if (tired) {
        pill(c, x - 3, -3, 6, 3, 1, mix(look.skin));
        c.beginPath(); c.moveTo(x - 2.6, 0); c.lineTo(x + 2.6, 0); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
      }
    }
  }
  if (look.role === 'janitor') {
    // Brauen im Dauerprotest
    c.beginPath(); c.moveTo(-3.6, -3.6); c.lineTo(1, -2); c.moveTo(9.4, -3.6); c.lineTo(5, -2); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
    return;
  }
  if (look.disease === 'bissverlust') {
    // offener Mund mit dem letzten verbliebenen Zahn
    c.beginPath(); c.ellipse(4, 6.3, 4, 2.9, 0, 0, 7); outlined(c, '#6e2a2a', 1);
    pill(c, 4.6, 3.8, 2, 2.6, .5, '#fffdf4');
    return;
  }
  if (look.visitor === 'minister') {
    // Wahlplakatlächeln
    c.beginPath(); c.moveTo(-2.5, 4); c.quadraticCurveTo(3, 5.2, 8.6, 4); c.quadraticCurveTo(7, 9.4, 3, 9.4); c.quadraticCurveTo(-1, 9.4, -2.5, 4); c.closePath();
    outlined(c, '#ffffff', 1.1);
    return;
  }
  c.beginPath();
  if (look.disease === 'funkloch') {
    c.setLineDash([1.6, 2]); c.moveTo(-1, 6.5); c.lineTo(8, 6.5);
  } else if (look.disease) {
    c.moveTo(0, 7.5); c.quadraticCurveTo(3, 5, 6.5, 7.5);
  } else {
    c.moveTo(-.5, 5); c.quadraticCurveTo(3, 8.5, 6.5, 5);
  }
  c.strokeStyle = INK;
  c.lineWidth = 1.4;
  c.stroke();
  c.setLineDash([]);
}

export class PeopleAtlas {
  private readonly textures = new Map<string, Texture>();
  /** Kopfbild je Krankheit, für Raumschilder und Menüs */
  readonly portraits = {} as Record<DiseaseId, { texture: Texture; url: string }>;

  constructor() {
    const looks: [string, Look][] = [];
    for (let v = 0; v < 4; v++) {
      const base = { skin: SKINS[v], hair: HAIRS[(v * 3 + 1) % 4], hairStyle: v, top: TOPS[v], legs: LEGS[v], pattern: v };
      for (const disease of [...DISEASE_IDS, undefined]) {
        for (const isPrivate of [false, true]) {
          looks.push([PeopleAtlas.patientKey(disease, isPrivate, v), { ...base, disease, isPrivate, headless: disease === 'egoblaehung' }]);
        }
      }
    }
    const coats: Record<Role, string> = { doctor: '#f7f3e8', nurse: '#5fa8a0', receptionist: '#dba53a', janitor: '#c97a4a' };
    for (const role of Object.keys(coats) as Role[]) {
      for (let v = 0; v < 3; v++) {
        looks.push([`${role}-${v}`, { skin: SKINS[(v + 1) % 4], hair: HAIRS[v], hairStyle: (v + 1) % 4, top: coats[role], legs: role === 'janitor' ? '#4a6f94' : '#e9e4d8', pattern: role === 'janitor' ? 2 : 0, role }]);
      }
    }
    looks.push(['inspector-0', { skin: SKINS[0], hair: HAIRS[3], hairStyle: 3, top: '#59606b', legs: '#454b55', suit: true }]);
    looks.push(['visitor-minister', { skin: SKINS[0], hair: HAIRS[0], hairStyle: 0, top: '#2f4a66', legs: '#263a50', visitor: 'minister' }]);
    looks.push(['visitor-photographer', { skin: SKINS[1], hair: HAIRS[1], hairStyle: 2, top: '#a08a5c', legs: '#4d5568', visitor: 'photographer' }]);
    looks.push(['visitor-aide', { skin: SKINS[2], hair: HAIRS[2], hairStyle: 1, top: '#6a655c', legs: '#4d4a44', visitor: 'aide' }]);
    const canvas = document.createElement('canvas');
    const heads = looks.filter(([key]) => key.startsWith('p-ok-0')).flatMap(([, look], v) =>
      (['proud', 'shock', 'plain'] as Face[]).map(face => ({ face, look, v })));
    const posesOf = (look: Look): readonly Pose[] => (look.role === 'janitor' ? [...POSES, ...SWEEPING] : POSES);
    // Bilder, die gleich aussähen oder nie vorkommen, teilen sich eine Zelle. Sonst sprengt der Atlas 4096 Pixel, mehr können manche Handys nicht.
    const twinOf = (look: Look, pose: Pose): Pose | null => {
      if (look.headless) return pose === 'blink' ? 'stand' : pose === 'sitBlink' ? 'sit' : null;
      // im Pausenraum fällt ein fehlendes Blinzeln nicht auf
      if (look.role) return pose === 'sitBlink' ? 'sit' : null;
      if (look.disease) return null;
      return pose === 'sit' ? 'stand' : pose === 'sitBlink' ? 'blink' : null;
    };
    const rows = Math.ceil((looks.reduce((sum, [, look]) => sum + posesOf(look).filter(p => !twinOf(look, p)).length, 0) + heads.length) / COLS);
    canvas.width = COLS * CELL_W * SCALE;
    canvas.height = rows * CELL_H * SCALE;
    const c = canvas.getContext('2d')!;
    const sheet = Texture.from(canvas);
    sheet.source.autoGenerateMipmaps = true;
    let n = 0;
    const spots = new Map<string, { x: number; y: number }>();
    const cell = (key: string, draw: () => void) => {
      const x = (n % COLS) * CELL_W * SCALE;
      const y = ((n / COLS) | 0) * CELL_H * SCALE;
      n++;
      c.setTransform(SCALE, 0, 0, SCALE, x, y);
      draw();
      this.textures.set(key, new Texture({ source: sheet.source, frame: new Rectangle(x, y, CELL_W * SCALE, CELL_H * SCALE) }));
      spots.set(key, { x, y });
    };
    for (const [key, look] of looks) for (const pose of posesOf(look)) if (!twinOf(look, pose)) cell(`${key}-${pose}`, () => drawPerson(c, look, pose));
    for (const [key, look] of looks) for (const pose of posesOf(look)) {
      const twin = twinOf(look, pose);
      if (twin) this.textures.set(`${key}-${pose}`, this.textures.get(`${key}-${twin}`)!);
    }
    for (const { face, look, v } of heads) {
      cell(`head-${face}-${v}`, () => {
        if (face !== 'plain') return drawBalloon(c, look, face === 'shock');
        c.translate(24, NECK_Y - 11);
        drawHead(c, look);
      });
    }
    DISEASE_IDS.forEach((id, i) => {
      const ego = id === 'egoblaehung';
      const { x, y } = spots.get(ego ? 'head-proud-0' : `${PeopleAtlas.patientKey(id, false, i % 4)}-stand`)!;
      const size = (ego ? CELL_W : PORTRAIT) * SCALE;
      const frame = new Rectangle(x + (CELL_W * SCALE - size) / 2, y + (ego ? 11 * SCALE : 0), size, size);
      const small = document.createElement('canvas');
      small.width = small.height = 96;
      small.getContext('2d')!.drawImage(canvas, frame.x, frame.y, size, size, 0, 0, 96, 96);
      this.portraits[id] = { texture: new Texture({ source: sheet.source, frame }), url: small.toDataURL() };
    });
    sheet.source.update();
  }

  head(face: Face, look: number): Texture {
    return this.textures.get(`head-${face}-${look}`)!;
  }

  static patientKey(disease: DiseaseId | undefined, isPrivate: boolean, look: number) {
    return `p-${disease ?? 'ok'}-${isPrivate ? 1 : 0}-${look}`;
  }

  get(key: string, pose: Pose): Texture {
    return this.textures.get(`${key}-${pose}`)!;
  }
}
