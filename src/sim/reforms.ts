import type { BALANCE } from './content';

/** Nach jedem Quartal wird gewählt. Das Versprechen gilt ein Quartal lang, dann erinnert sich niemand mehr daran. */
export const REFORM_IDS = ['fusion', 'garantie', 'gebuehr', 'gratis', 'offensive', 'bonus', 'digital'] as const;
export type ReformId = (typeof REFORM_IDS)[number];
export type Law = ReformId | 'none';

export interface ReformDef {
  name: string;
  /** frei erfunden, Ähnlichkeiten wären ein Zufall mit Ansage */
  party: string;
  /** auf dem Wahlplakat, höchstens zwei kurze Zeilen */
  slogan: string;
  color: number;
  promise: string;
  /** was es im Spiel wirklich bewirkt */
  effect: string;
  /** was ein Quartal später daraus wurde */
  fate: string;
  /** Gedanke neu Ankommender */
  thought: string;
  /** Zeile im Quartalsbericht, wenn die Reform Geld bewegt */
  ledger?: string;
  /** abweichende Spielwerte, ausgehend von denen der Klinik */
  change: (b: typeof BALANCE) => Partial<typeof BALANCE>;
}

export const REFORMS: Record<ReformId, ReformDef> = {
  fusion: {
    name: 'Große Kassenfusion', party: 'Partei der Großen Zahlen', slogan: 'Aus neun\nmach eins!', color: 0x44678c,
    promise: 'Aus neun Kassen wird eine. Das spart eine Milliarde, man muss sie nur noch finden.',
    effect: 'Bewilligungen dauern um die Hälfte länger. Dafür prüft die Kassa kaum, sie sucht noch ihr Büro.',
    fate: 'Die Milliarde wurde nicht gefunden. Gefunden wurden neun Direktionen und eine zehnte, die sie koordiniert.',
    thought: 'Ich bin jetzt bei der neuen Kassa. Sie weiß es noch nicht.',
    ledger: 'Einsparung durch die Kassenfusion',
    change: b => ({ approvalMin: b.approvalMin * 1.5, approvalMax: b.approvalMax * 1.5, attentionPerSecond: b.attentionPerSecond * 0.5, reformCost: 215 }),
  },
  garantie: {
    name: 'Termingarantie', party: 'Liste Demnächst', slogan: 'Ihr Termin.\nGarantiert bald.', color: 0x4c9a68,
    promise: 'Jeder bekommt in 14 Tagen einen Termin. Welche 14 Tage, wird verhandelt.',
    effect: 'Alle warten geduldiger. Wer trotzdem wütend geht, kostet doppelt so viel Ruf.',
    fate: 'Die Garantie ist abgelaufen. Für die Reklamation braucht es einen Termin.',
    thought: 'Mein Termin ist garantiert. Nur das Datum nicht.',
    change: b => ({ drainStanding: b.drainStanding * 0.8, drainSeated: b.drainSeated * 0.8, angryReputation: b.angryReputation * 2 }),
  },
  gebuehr: {
    name: 'Ambulanzgebühr', party: 'Bündnis Selber Schuld', slogan: 'Krank?\nDas kostet!', color: 0x8f4230,
    promise: 'Wer krank ist, soll es sich vorher gut überlegen. Das entlastet alle, besonders die Geldbörsen.',
    effect: 'Du bekommst 35 € je Anmeldung auf Kassa. Es kommen weniger Leute, und sie sind schon beim Eintreten grantig.',
    fate: 'Die Gebühr wurde wieder abgeschafft. Das Einheben hat mehr gekostet, als die Leute krank waren.',
    thought: '35 Euro Eintritt! Gibt es wenigstens eine Vorgruppe?',
    ledger: 'Eingehobene Ambulanzgebühren',
    change: b => ({ receptionFee: 35, startPatience: b.startPatience * 0.88, arrivals: b.arrivals * 0.9 }),
  },
  gratis: {
    name: 'Vorsorge für alle', party: 'Alles für Alle, außer Montag', slogan: 'Gesund?\nDas prüfen wir!', color: 0xc97a4a,
    promise: 'Alle sollen zur Untersuchung gehen. Alle gleichzeitig, das ist gerechter.',
    effect: 'Es kommt ein Viertel mehr Leute. Für jede Diagnose gibt es 30 % mehr.',
    fate: 'Die Vorsorge war ein Erfolg. Alle wissen jetzt, was ihnen fehlt: ein Behandlungstermin.',
    thought: 'Mir fehlt nichts. Ich bin wegen des Plakats da.',
    change: b => ({ arrivals: b.arrivals * 1.25, diagnosisFee: Math.round(b.diagnosisFee * 1.3) }),
  },
  offensive: {
    name: 'Kontingentoffensive', party: 'Union der Unzuständigen', slogan: 'Mehr vom\nWenigen!', color: 0x7c6188,
    promise: 'Mehr Behandlungen zum vollen Tarif. Das Geld dafür kommt von woanders, dort weiß man es noch nicht.',
    effect: 'Acht Behandlungen mehr zum vollen Kassentarif. Dafür schaut die Kassa genauer hin.',
    fate: 'Das zusätzliche Geld war ein Tippfehler. Er wurde offensiv korrigiert.',
    thought: 'Es soll wieder Geld geben. Ich setze mich lieber in die erste Reihe.',
    change: b => ({ kassaFull: b.kassaFull + 8, kassaHalf: b.kassaHalf + 8, attentionPerSecond: b.attentionPerSecond * 1.6 }),
  },
  bonus: {
    name: 'Pflegebonus', party: 'Die Klatschenden', slogan: 'Wir klatschen.\nSie arbeiten.', color: 0xb95f7c,
    promise: 'Das Personal bekommt endlich mehr Geld. Vom Ministerium angekündigt, von der Klinik bezahlt.',
    effect: 'Das Team ermüdet langsamer. Alle Gehälter steigen um 10 %.',
    fate: 'Der Bonus wurde nach Steuern in Form eines Kugelschreibers ausbezahlt.',
    thought: 'Am Balkon haben sie geklatscht. Hier drinnen hört man davon nichts.',
    change: b => ({ drainWorking: b.drainWorking * 0.7, salaryFactor: b.salaryFactor * 1.1 }),
  },
  digital: {
    name: 'Digitalisierungsoffensive', party: 'Faxpartei 4.0', slogan: 'Das Fax\nkann jetzt App!', color: 0x2f6f6a,
    promise: 'Alles wird digital. Bitte bringen Sie dazu alle Unterlagen ausgedruckt mit.',
    effect: 'Bewilligungen gehen doppelt so schnell. Die Anmeldung dauert um die Hälfte länger, das System startet neu.',
    fate: 'Die App wurde eingestellt. Der Quellcode liegt zur sicheren Verwahrung als Fax vor.',
    thought: 'Ich habe die App geladen. Sie hat mich zum Schalter geschickt.',
    change: b => ({ approvalMin: b.approvalMin * 0.5, approvalMax: b.approvalMax * 0.5, receptionFactor: b.receptionFactor * 1.5 }),
  },
};

/** So oft gewinnt die Liste, die man selbst gewählt hat */
export const VOTE_WINS = 0.7;
