import { BALANCE, type DiseaseId, type Role } from './content';
import { REFORM_IDS, REFORMS, type Law } from './reforms';

/** Die Kliniken der Kampagne in Reihenfolge; 'free' ist das freie Spiel. Neue Kliniken hier ergänzen. */
export const CAMPAIGN = ['kurpark', 'land', 'bezirk', 'schloss', 'landes', 'ministerium'] as const;
export type CampaignId = (typeof CAMPAIGN)[number];
export type ClinicId = CampaignId | 'free';

/** cured: Geheilte, kassa: auf Kassa Geheilte, clean: Prüfbesuche ohne Beanstandung, reforms: Quartale unter einer Reform */
export type GoalKind = 'cured' | 'kassa' | 'money' | 'reputation' | 'clean' | 'reforms';
export type Decor = 'tree' | 'hay' | 'car' | 'topiary' | 'crane' | 'files';

export interface ClinicDef {
  name: string;
  /** Kurzfassung für die Auswahl */
  teaser: string;
  /** Dienstanweisung vor dem ersten Tag */
  briefing: string;
  /** was hier anders ist als anderswo */
  twist: string;
  /** Abschied nach erreichtem Ziel */
  farewell: string;
  /** Alle Ziele müssen gleichzeitig erfüllt sein */
  goals: Partial<Record<GoalKind, number>>;
  /** bis zu diesem Tag gibt es Gold beziehungsweise Silber, danach Blech */
  gold: number;
  silver: number;
  /** abweichende Werte gegenüber BALANCE */
  balance: Partial<typeof BALANCE>;
  /** Tag, ab dem eine Krankheit auftritt; was fehlt, kommt hier nie vor. Ohne Angabe gilt der übliche Kalender. */
  diseases?: Partial<Record<DiseaseId, number>>;
  /** was schon steht: nichts, eine kleine Ordination oder ein ganzes Spital samt Team */
  takeover: 'nothing' | 'practice' | 'hospital';
  /** Nachwuchsmangel: nur diese Bewerbungen, und neue erst nach so vielen Tagen */
  shortage?: { roles: Role[]; days: number };
  /** Hier wird regiert: gewählt wird schon bei der Eröffnung, und die eigene Liste gewinnt immer */
  ministry?: boolean;
  /** Durchsagen, die es nur hier gibt */
  lines: string[];
  lawn: number;
  tiles: [number, number];
  decor: Decor;
}

export const CLINICS: Record<ClinicId, ClinicDef> = {
  free: {
    name: 'Freies Spiel', teaser: '', briefing: '', twist: '', farewell: '',
    goals: { cured: 40, money: 60000 }, gold: 0, silver: 0,
    balance: {}, takeover: 'nothing', lines: [],
    lawn: 0x8fae72, tiles: [0xefe4c9, 0xe6d9b9], decor: 'tree',
  },
  kurpark: {
    name: 'Kurambulanz Bad Hustenbrunn',
    teaser: 'Gute Luft, kleine Sorgen. Ideal zum Einarbeiten.',
    briefing: 'Das Haus ist leer, der Kurpark gepflegt. Die Gäste kommen seit vierzig Jahren wegen der Luft und husten seither.',
    twist: 'Nur die ersten Krankheiten sind unterwegs. Bau in Ruhe auf und schau, wer wohin geht.',
    farewell: 'Der Kurdirektor weint vor Rührung in den Heilwasserbrunnen. Das Wasser wirkt dadurch erstmals.',
    goals: { cured: 20, reputation: 55, money: 12000 }, gold: 9, silver: 14,
    balance: { startMoney: 52000 },
    diseases: { montagitis: 1, tabellenblick: 1, funkloch: 1, egoblaehung: 4 },
    takeover: 'nothing',
    lines: [
      'Das Kurkonzert beginnt um 15 Uhr. Ohrstöpsel gibt es auf Rezept.',
      'Bitte trinken Sie das Heilwasser nur unter Aufsicht. Es trinkt sonst zurück.',
      'Der Luftkurort bittet, die Luft beim Verlassen dazulassen.',
    ],
    lawn: 0x8fbd78, tiles: [0xf2e8cf, 0xe4dfc0], decor: 'tree',
  },
  land: {
    name: 'Landordination Oberjammertal',
    teaser: 'Drei Dörfer, eine Ordination, kein Nachwuchs.',
    briefing: 'Der alte Landarzt ist mit 81 in den vorgezogenen Ruhestand gegangen. Die Stelle war elf Jahre ausgeschrieben. Beworben hat sich ein Traktor.',
    twist: 'Es melden sich nur wenige Leute, und neue Bewerbungen kommen nur jeden zweiten Tag. Wer kündigt, fehlt also wirklich.',
    farewell: 'Der Bürgermeister benennt den Kreisverkehr nach dir. Es ist der einzige, darum hat die Sitzung lang gedauert.',
    goals: { cured: 40, reputation: 65, money: 32000 }, gold: 12, silver: 16,
    balance: { startMoney: 32000 },
    diseases: { montagitis: 1, funkloch: 1, ohrwurm: 4, aufschieberitis: 8 },
    takeover: 'practice',
    shortage: { roles: ['receptionist', 'doctor', 'nurse', 'janitor'], days: 2 },
    lines: [
      'Der Traktor vor dem Eingang möge bitte weggefahren werden. Er hat keinen Termin.',
      'Das Eierkörberl am Empfang ist keine gültige Versicherung. Es wurde trotzdem angenommen.',
      'Die Vertretung für die Vertretung sucht eine Vertretung.',
      'Der nächste Facharzt ist nur 74 Kilometer entfernt. Der übernächste ist im Urlaub.',
    ],
    lawn: 0xa3b565, tiles: [0xe9d6b0, 0xdcc698], decor: 'hay',
  },
  bezirk: {
    name: 'Bezirksspital Wartering',
    teaser: 'Volles Haus, leerer Topf. Das Kontingent ist ein Gerücht.',
    briefing: 'Du übernimmst ein laufendes Spital samt Team. Die Zuschusskassa hat das Kontingent gekürzt, damit sich die Wartezeit mehr lohnt.',
    twist: 'Pro Quartal gibt es nur für wenige Behandlungen den vollen Kassentarif. Trotzdem zählen fürs Ziel nur Leute, die auf Kassa geheilt wurden.',
    farewell: 'Die Zuschusskassa gratuliert zur Kosteneffizienz und kürzt zur Belohnung das nächste Kontingent.',
    goals: { kassa: 40, money: 28000 }, gold: 13, silver: 18,
    balance: { startMoney: 27000, kassaFull: 10, kassaHalf: 18, kassaPerField: 4 },
    takeover: 'hospital',
    lines: [
      'Das Spital bittet, Erkrankungen auf den Quartalsbeginn zu verlegen.',
      'Der Parkplatz ist voll. Der Parkplatz für die Wartenden auf den Parkplatz ebenso.',
      'Aus Spargründen husten Sie bitte beidseitig.',
    ],
    lawn: 0x93a583, tiles: [0xe3e3d6, 0xd3d6ca], decor: 'car',
  },
  schloss: {
    name: 'Privatklinik Schloss Goldzahn',
    teaser: 'Fast alle sind zusatzversichert. Fast alle erwähnen es auch.',
    briefing: 'Marmor, Kronleuchter, Parkservice. Die Kundschaft wartet nicht, sie lässt warten. Dein Vorgänger hat einmal „Moment bitte“ gesagt.',
    twist: 'Vier von fünf sind zusatzversichert und zahlen gut. Dafür ist die Geduld kurz, und Egoblähung gibt es vom ersten Tag an.',
    farewell: 'Das Schloss widmet dir ein Porträt in Öl. Es hängt im Gang zur Garderobe, hinter der Garderobe.',
    goals: { reputation: 85, money: 100000 }, gold: 13, silver: 17,
    balance: { startMoney: 60000, startReputation: 35, privateShare: 0.8, privateFactor: 2, drainStanding: 1.7, drainSeated: 0.9 },
    diseases: { egoblaehung: 1, montagitis: 1, passwortschwund: 3, bissverlust: 5, ohrwurm: 6, aufschieberitis: 9 },
    takeover: 'nothing',
    lines: [
      'Der Champagner im Wartebereich ist alkoholfrei, champagnerfrei und kostet extra.',
      'Bitte stellen Sie Ihre Zweitjacht nicht in der Rettungszufahrt ab.',
      'Die Suite „Kaiserblick“ ist frei geworden. Zufällig. Für Sie.',
      'Das Personal wird gebeten, unauffälliger zu knicksen.',
    ],
    lawn: 0x7fb08a, tiles: [0xf6f0e4, 0xd9cfd6], decor: 'topiary',
  },
  landes: {
    name: 'Landesklinikum Nabelstadt',
    teaser: 'Alles auf einmal, und die Kassa sitzt im Haus gegenüber.',
    briefing: 'Neunzehn Jahre Planung, dreimal eröffnet, nie aufgesperrt. Jetzt soll es wirklich losgehen. Das Band zum Durchschneiden wurde noch nicht bewilligt.',
    twist: 'Alle Krankheiten treten schon in der ersten Woche auf, und Prüfbesuche kommen etwa doppelt so oft. Mindestens einer muss ohne Beanstandung enden.',
    farewell: 'Du wirst ins Ministerium berufen. Dort wartet ein Schreibtisch, darauf ein Formular, darunter dein Vorgänger.',
    goals: { cured: 60, money: 60000, clean: 1 }, gold: 19, silver: 24,
    balance: { startMoney: 82000, attentionPerSecond: 0.45 },
    diseases: { montagitis: 1, tabellenblick: 1, funkloch: 1, egoblaehung: 2, ohrwurm: 3, aufschieberitis: 5, bissverlust: 6, passwortschwund: 7 },
    takeover: 'nothing',
    lines: [
      'Die Eröffnung des Westflügels verschiebt sich, bis es einen Westflügel gibt.',
      'Das Leitsystem wurde erneuert. Folgen Sie der blauen Linie, bis sie aufgibt.',
      'Die Baukommission tagt heute. Und morgen. Eigentlich immer.',
    ],
    lawn: 0x9a9f84, tiles: [0xe6e0d2, 0xcfd9d8], decor: 'crane',
  },
  ministerium: {
    name: 'Ministerium für Gesundheit und Wartung',
    teaser: 'Jetzt machst du die Reformen. Und liegst darunter.',
    briefing: 'Weil im Ministerium alle krank sind, wurde im Festsaal eine Ambulanz eingerichtet. Dein Vorgänger hat sie noch geplant, unter dem Schreibtisch.',
    twist: 'Quartale dauern hier nur drei Tage, und jedes bringt eine neue Reform. Es gilt immer, was du versprichst. Ausreden auf die andere Partei entfallen.',
    farewell: 'Du hast deine eigenen Reformen überlebt. Das ist in der Geschichte des Hauses noch nie vorgekommen und wird daher geprüft.',
    goals: { reforms: 6, cured: 100, reputation: 80, money: 60000 }, gold: 20, silver: 24,
    balance: { startMoney: 34000, quarterDays: 3, kassaFull: 10, kassaHalf: 17, kassaPerField: 4, transferBeds: 1, ministerDay: 5 },
    diseases: { montagitis: 1, tabellenblick: 1, funkloch: 1, aufschieberitis: 3, egoblaehung: 6, passwortschwund: 8, bissverlust: 11 },
    takeover: 'hospital',
    ministry: true,
    lines: [
      'Die Arbeitsgruppe zur Verkürzung von Sitzungen tagt heute ganztägig.',
      'Der Akt ist unterwegs. Er war schon in Ihrem Zimmer, Sie waren in Karenz.',
      'Das Büro für Bürokratieabbau sucht vierzig neue Mitarbeitende.',
      'Bitte sprechen Sie leiser. Im dritten Stock wird noch auf die Reform von 1987 gewartet.',
      'Zuständig ist Zimmer 114. Zimmer 114 ist eine Tür.',
    ],
    lawn: 0x86a886, tiles: [0xefe6dc, 0xdccfc6], decor: 'files',
  },
};

export const balanceOf = Object.fromEntries(
  Object.entries(CLINICS).map(([id, c]) => [id, { ...BALANCE, ...c.balance }]),
) as Record<ClinicId, typeof BALANCE>;

/** Spielwerte je Klinik unter der geltenden Reform */
export const lawsOf = Object.fromEntries(Object.entries(balanceOf).map(([id, b]) => [
  id, Object.fromEntries([['none', b], ...REFORM_IDS.map(r => [r, { ...b, ...REFORMS[r].change(b) }])]),
])) as Record<ClinicId, Record<Law, typeof BALANCE>>;

export type Grade = 1 | 2 | 3;
export const GRADES: Record<Grade, string> = { 3: 'Goldenes Stethoskop', 2: 'Silbernes Stethoskop', 1: 'Blechernes Stethoskop' };
export const gradeFor = (id: CampaignId, day: number): Grade => (day <= CLINICS[id].gold ? 3 : day <= CLINICS[id].silver ? 2 : 1);

/** Bester Tag je geschaffter Klinik */
export type Progress = Partial<Record<CampaignId, number>>;
/** Die erste Klinik ist immer offen, jede weitere nach der davor */
export const isUnlocked = (id: CampaignId, progress: Progress) => {
  const n = CAMPAIGN.indexOf(id);
  return n === 0 || !!progress[CAMPAIGN[n - 1]] || !!progress[id];
};
