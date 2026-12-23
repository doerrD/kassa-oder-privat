import { Rectangle, Texture } from 'pixi.js';
import { DISEASE_IDS, type DiseaseId, type Role } from '../sim/content';

/** Alle Figuren werden beim Start in einen gemeinsamen Atlas gemalt. So bleibt auch eine volle Klinik schnell. */
export const POSES = ['stand', 'walkA', 'walkB', 'sit'] as const;
export type Pose = (typeof POSES)[number];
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
  headless?: boolean;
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
  const sit = pose === 'sit';
  const drop = sit ? 3 : pose === 'stand' ? 0 : -1;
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
    c.strokeStyle = look.role ? '#e9e4d8' : look.legs;
    c.lineWidth = 5;
    c.stroke();
    pill(c, x + (sit ? 5 : dx) - 2.5, 61, 7, 4, 2, INK);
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

  // Arme
  c.strokeStyle = INK;
  for (const [x1, x2] of [[17, 12.5 - swing / 2], [31, 35.5 + swing / 2]]) {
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
    c.translate(24, 21);
    drawHead(c, look);
  }
  c.restore();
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
function drawHead(c: Ctx, look: Look) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.save();
  const tired = look.disease === 'montagitis';
  if (tired) { c.translate(0, 3); c.rotate(0.2); }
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
    drawHair(c, look);
  }
  drawFace(c, look);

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

function drawFace(c: Ctx, look: Look) {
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
      c.beginPath(); c.arc(x, 0, 1.7, 0, 7); c.fillStyle = INK; c.fill();
      if (tired) {
        pill(c, x - 3, -3, 6, 3, 1, mix(look.skin));
        c.beginPath(); c.moveTo(x - 2.6, 0); c.lineTo(x + 2.6, 0); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
      }
    }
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
      const base = { skin: SKINS[v], hair: HAIRS[(v * 3 + 1) % 4], hairStyle: v, top: TOPS[v], legs: LEGS[v] };
      for (const disease of [...DISEASE_IDS, undefined]) {
        for (const isPrivate of [false, true]) {
          looks.push([PeopleAtlas.patientKey(disease, isPrivate, v), { ...base, disease, isPrivate, headless: disease === 'egoblaehung' }]);
        }
      }
    }
    const coats: Record<Role, string> = { doctor: '#f7f3e8', nurse: '#5fa8a0', receptionist: '#dba53a' };
    for (const role of Object.keys(coats) as Role[]) {
      for (let v = 0; v < 3; v++) {
        looks.push([`${role}-${v}`, { skin: SKINS[(v + 1) % 4], hair: HAIRS[v], hairStyle: (v + 1) % 4, top: coats[role], legs: '#e9e4d8', role }]);
      }
    }
    looks.push(['inspector-0', { skin: SKINS[0], hair: HAIRS[3], hairStyle: 3, top: '#59606b', legs: '#454b55', suit: true }]);
    const canvas = document.createElement('canvas');
    const heads = looks.filter(([key]) => key.startsWith('p-ok-0')).flatMap(([, look], v) =>
      (['proud', 'shock', 'plain'] as Face[]).map(face => ({ face, look, v })));
    const rows = Math.ceil((looks.length * POSES.length + heads.length) / COLS);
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
    for (const [key, look] of looks) for (const pose of POSES) cell(`${key}-${pose}`, () => drawPerson(c, look, pose));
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
