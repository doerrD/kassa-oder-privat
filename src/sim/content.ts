/** Alle Spielinhalte und Balancing-Werte. Wer Witze oder Preise ändern will, ist hier richtig. */

export type RoomType = 'reception' | 'waiting' | 'gp' | 'caffeine' | 'unformat' | 'antenna' | 'ego' | 'studio' | 'deadline' | 'lostfound' | 'teeth' | 'lounge';
export type Role = 'doctor' | 'nurse' | 'receptionist' | 'janitor';
export type DiseaseId = 'montagitis' | 'tabellenblick' | 'funkloch' | 'egoblaehung' | 'ohrwurm' | 'aufschieberitis' | 'passwortschwund' | 'bissverlust';

export interface RoomDef {
  name: string;
  sign: string;
  description: string;
  /** Grundpreis bei Mindestgröße */
  cost: number;
  /** Aufpreis je Feld über der Mindestgröße */
  costPerTile: number;
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
  /** offene Bereiche haben weder Wände noch Tür */
  open: boolean;
  role: Role | null;
  /** Behandlungsdauer in Spielsekunden */
  duration: number;
  color: number;
  /** was die Verrechnung hier bedeutet, falls mehr als nur Geld */
  modeNotes?: Record<RoomMode, string>;
}

export const ROOMS: Record<RoomType, RoomDef> = {
  reception: {
    name: 'Empfang', sign: 'EMPFANG',
    description: 'Hier wird gefragt, ob man einen Termin hat. Man hat nie einen.',
    cost: 2000, costPerTile: 0, minW: 2, minH: 3, maxW: 2, maxH: 3,
    open: true, role: 'receptionist', duration: 2.5, color: 0xe0a83c,
  },
  waiting: {
    name: 'Wartebereich', sign: 'WARTEN',
    description: 'Sitzen macht geduldiger. Die Zeitschriften sind von 2009.',
    cost: 600, costPerTile: 100, minW: 2, minH: 2, maxW: 8, maxH: 6,
    open: true, role: null, duration: 0, color: 0x9bb07a,
  },
  gp: {
    name: 'Sprechzimmer', sign: 'SPRECHZIMMER',
    description: 'Diagnose durch Hinschauen, Nicken und ein besorgtes „Hm“.',
    cost: 5000, costPerTile: 200, minW: 3, minH: 3, maxW: 6, maxH: 6,
    open: false, role: 'doctor', duration: 5, color: 0x4f9a94,
  },
  caffeine: {
    name: 'Koffeinzapfsäule', sign: 'ZAPFSÄULE',
    description: 'Behandelt Montagitis. Super, Super Plus oder entkoffeiniert (nur für Notfälle).',
    cost: 7000, costPerTile: 250, minW: 3, minH: 3, maxW: 6, maxH: 6,
    open: false, role: 'nurse', duration: 5, color: 0xb5573c,
  },
  unformat: {
    name: 'Entformatierung', sign: 'ENTFORMATIERUNG',
    description: 'Behandelt Tabellenblick. Löst verbundene Zellen schmerzarm.',
    cost: 9000, costPerTile: 250, minW: 4, minH: 3, maxW: 7, maxH: 6,
    open: false, role: 'doctor', duration: 7, color: 0x5b7fa6,
  },
  antenna: {
    name: 'Antennenwerkstatt', sign: 'ANTENNEN',
    description: 'Behandelt Morbus Funkloch. „Jetzt? … Und jetzt? … Nicht bewegen!“',
    cost: 8000, costPerTile: 250, minW: 3, minH: 4, maxW: 6, maxH: 7,
    open: false, role: 'nurse', duration: 6, color: 0x8a6a9c,
  },
  ego: {
    name: 'Kränkungskammer', sign: 'KRÄNKUNG',
    description: 'Behandelt Egoblähung. Eine spitze Bemerkung, ein Knall, dann wird mit Komplimenten auf Normalgröße aufgepumpt.',
    cost: 7500, costPerTile: 250, minW: 3, minH: 3, maxW: 6, maxH: 6,
    open: false, role: 'doctor', duration: 8, color: 0xc4663a,
  },
  studio: {
    name: 'Entwurmungsstudio', sign: 'TONSTUDIO',
    description: 'Behandelt Chronischen Ohrwurm. Ein noch schlechteres Lied lockt ihn heraus.',
    cost: 7500, costPerTile: 250, minW: 3, minH: 3, maxW: 6, maxH: 6,
    open: false, role: 'nurse', duration: 6, color: 0xb95f7c,
  },
  deadline: {
    name: 'Fristenzimmer', sign: 'LETZTE FRIST',
    description: 'Behandelt Aufschieberitis. Die Uhr geht vor, die Mahnungen sind echt.',
    cost: 8000, costPerTile: 250, minW: 3, minH: 3, maxW: 6, maxH: 6,
    open: false, role: 'doctor', duration: 6, color: 0x7f8a3e,
  },
  lostfound: {
    name: 'Erinnerungsfundbüro', sign: 'FUNDBÜRO',
    description: 'Behandelt Passwortschwund. „Ihre Kindheit liegt in Fach 12, der PIN klebt darunter.“',
    cost: 7000, costPerTile: 250, minW: 4, minH: 3, maxW: 7, maxH: 6,
    open: false, role: 'nurse', duration: 6, color: 0x7b7168,
  },
  teeth: {
    name: 'Beißerei', sign: 'BEISSEREI',
    description: 'Behandelt Bissverlust. Auf Kassa gibt es Zähne zum Herausnehmen, privat welche zum Behalten.',
    cost: 7500, costPerTile: 250, minW: 4, minH: 3, maxW: 7, maxH: 6,
    open: false, role: 'doctor', duration: 7, color: 0xcf7f86,
    modeNotes: {
      kassa: 'Herausnehmbarer Zahnersatz. Braucht einen Stempel und hält bis zum ersten Niesen.',
      wahl: 'Festsitzender Zahnersatz. Hält ewig, die Ratenzahlung auch. Viele drehen beim Blick auf die Preisliste um.',
    },
  },
  lounge: {
    name: 'Pausenraum', sign: 'PAUSE',
    description: 'Hier erholt sich das Personal. Im Kühlschrank steht ein Joghurt mit drei Namen darauf.',
    cost: 3000, costPerTile: 200, minW: 3, minH: 3, maxW: 7, maxH: 6,
    open: false, role: null, duration: 0, color: 0xc08a4a,
  },
};

export const ROOM_ORDER: RoomType[] = ['reception', 'waiting', 'gp', 'caffeine', 'unformat', 'antenna', 'ego', 'studio', 'deadline', 'lostfound', 'teeth', 'lounge'];

export interface DiseaseDef {
  name: string;
  symptom: string;
  room: RoomType;
  /** Kassa verlangt vor der Behandlung eine Bewilligung */
  approval?: boolean;
  fee: number;
  /** ab diesem Tag kommen Betroffene in die Klinik */
  fromDay: number;
  /** Durchsage am Vortag */
  news?: string;
  cured: string;
  failed: string;
  /** Gedanke bei Bewilligung und eigene Ablehnungsgründe */
  granted?: string;
  rejections?: string[];
}

export const DISEASES: Record<DiseaseId, DiseaseDef> = {
  montagitis: {
    name: 'Akute Montagitis',
    symptom: 'Ist nur zu 20 % geladen, auch mittwochs.',
    room: 'caffeine', fee: 420, fromDay: 1,
    cured: 'Voll geladen. Redet jetzt ohne Punkt und Komma.',
    failed: 'Weiterhin im Energiesparmodus.',
  },
  tabellenblick: {
    name: 'Tabellenblick',
    symptom: 'Viereckige Augen. Sortiert Mitmenschen alphabetisch.',
    room: 'unformat', approval: true, fee: 640, fromDay: 1,
    cured: 'Sieht wieder rund. Vermisst die Rahmenlinien.',
    failed: 'Zeigt statt Gefühlen nur noch #BEZUG!',
  },
  funkloch: {
    name: 'Morbus Funkloch',
    symptom: 'Spricht nur in Satzfet… und hört nur jedes zwei…',
    room: 'antenna', fee: 560, fromDay: 1,
    cured: 'Voller Empfang. Hört jetzt auch die Nachbarn.',
    failed: 'Empfängt nur noch Verkehrsfunk.',
  },
  egoblaehung: {
    name: 'Egoblähung',
    symptom: 'Der Kopf ist voll mit sich selbst. Drängt sich in jeder Schlange vor.',
    room: 'ego', fee: 650, fromDay: 3,
    news: 'Neu im Umlauf: Egoblähung. Man erkennt Betroffene am Kopf. Sie erwarten das auch. Abhilfe schafft eine Kränkungskammer.',
    cured: 'Passt wieder durch jede Tür. Grüßt sogar zuerst.',
    failed: 'Beim Aufpumpen gingen die Komplimente aus. Trägt jetzt Kinderhüte.',
  },
  ohrwurm: {
    name: 'Chronischer Ohrwurm',
    symptom: 'Summt ununterbrochen. Wer daneben wartet, verliert schneller die Geduld.',
    room: 'studio', fee: 680, fromDay: 4,
    news: 'Neu im Umlauf: Chronischer Ohrwurm. Ein Entwurmungsstudio hilft. Ohrstöpsel helfen nur den anderen.',
    cured: 'Endlich Stille im Kopf. Man hört jetzt die Heizung.',
    failed: 'Der Wurm kennt nun auch die zweite Strophe.',
  },
  aufschieberitis: {
    name: 'Aufschieberitis',
    symptom: 'Kommt beim Aufruf gern später dran. Morgen passt es besser.',
    room: 'deadline', fee: 860, fromDay: 8,
    news: 'Neu im Umlauf: Aufschieberitis. Das Fristenzimmer sollte man bald bauen. Oder nächste Woche.',
    cured: 'Hat alles erledigt. Weiß jetzt nicht, wohin mit dem Nachmittag.',
    failed: 'Will sich die Behandlung noch einmal überlegen.',
  },
  passwortschwund: {
    name: 'Passwortschwund',
    symptom: 'Hat alles vergessen, auch den eigenen Namen. Die Anmeldung dauert doppelt so lang.',
    room: 'lostfound', fee: 780, fromDay: 12,
    news: 'Neu im Umlauf: Passwortschwund. Betroffene mögen sich bitte im Erinnerungsfundbüro melden, falls es ihnen einfällt.',
    cured: 'Weiß wieder alles. Auch das, was peinlich war.',
    failed: 'Zu viele Fehlversuche. Für 24 Stunden gesperrt.',
  },
  bissverlust: {
    name: 'Bissverlust',
    symptom: 'Hat sich an der Bürokratie die Zähne ausgebissen. Ist seither schwer zu verstehen.',
    room: 'teeth', approval: true, fee: 780, fromDay: 14,
    news: 'Neu im Umlauf: Bissverlust. Zuständig ist die Beißerei. Festsitzende Zähne gelten als Luxus, bitte beißen Sie bis dahin locker.',
    cured: 'Festsitzend! Das Lächeln leuchtet. Der Kontoauszug weniger.',
    failed: 'Der Abdruck wurde vertauscht. Lächelt jetzt wie jemand anderer.',
    granted: 'Bewilligt, abzüglich 30 Prozent Selbstbehalt. Ich nehme also 19 von 28 Zähnen.',
    rejections: [
      'Abgelehnt: Festsitzende Zähne sind Luxus. Lockere auch, aber weniger.',
      'Abgelehnt. Ich soll nachweisen, dass ich vorher schon Zähne hatte.',
      'Abgelehnt: Laut Gutachten ist Suppe eine vollwertige Mahlzeit.',
    ],
  },
};
export const DISEASE_IDS = Object.keys(DISEASES) as DiseaseId[];

export const ROLES: Record<Role, { name: string; salary: number; task: string }> = {
  receptionist: { name: 'Empfangskraft', salary: 220, task: 'Empfang' },
  doctor: { name: 'Arzt/Ärztin', salary: 560, task: 'Sprechzimmer, Entformatierung, Kränkung, Fristen, Beißerei' },
  nurse: { name: 'Pflegekraft', salary: 340, task: 'Zapfsäule, Antennen, Tonstudio, Fundbüro' },
  janitor: { name: 'Hausmeister/in', salary: 140, task: 'Kehren, Mülleimer leeren, Schimpfen' },
};

export interface Trait { text: string; skill: number; speed: number }

export const TRAITS: Record<Role, Trait[]> = {
  doctor: [
    { text: 'Kann kein Blut sehen. Behandelt mit geschlossenen Augen.', skill: -0.1, speed: 1.2 },
    { text: 'Handschrift wurde als eigene Fremdsprache anerkannt.', skill: 0.1, speed: 0.95 },
    { text: 'Spielte zwölf Staffeln lang im Fernsehen einen Chefarzt.', skill: -0.2, speed: 1.35 },
    { text: 'Holt grundsätzlich eine Zweitmeinung ein. Bei sich selbst.', skill: 0.2, speed: 0.75 },
    { text: 'Hat um 15 Uhr Wahlarztordination und um 16 Uhr Golf.', skill: 0, speed: 1.25 },
    { text: 'Sagt „interessant“, wenn es schlimm ist.', skill: 0.1, speed: 1 },
  ],
  nurse: [
    { text: 'Kennt jeden beim Vornamen und jedes Gerücht dazu.', skill: 0.05, speed: 0.9 },
    { text: 'Hat drei Klinikleitungen überlebt und plant die vierte.', skill: 0.2, speed: 1 },
    { text: 'Fragt „Na, wie geht’s UNS denn heute?“ und meint es so.', skill: 0, speed: 1.1 },
    { text: 'Trägt lautlose Schuhe. Taucht einfach auf.', skill: 0, speed: 1.3 },
    { text: 'Klebt auf alles ein Pflaster. Auch auf die Zapfsäule.', skill: -0.1, speed: 1.2 },
  ],
  receptionist: [
    { text: 'Beginnt jeden Satz mit „Haben Sie einen Termin?“', skill: 0, speed: 0.8 },
    { text: 'Tippt mit zwei Fingern, aber mit welcher Wut!', skill: 0, speed: 1.25 },
    { text: 'Kann mit einer Augenbraue eine Schlange auflösen.', skill: 0, speed: 1.4 },
    { text: 'Besitzt siebzehn Stempel und benutzt alle.', skill: 0, speed: 0.9 },
  ],
  janitor: [
    { text: 'War schon da, bevor es das Gebäude gab.', skill: 0, speed: 0.85 },
    { text: 'Besitzt 140 Schlüssel. Keiner passt, alle klimpern.', skill: 0, speed: 1 },
    { text: 'Weiß genau, wer das war. Sagt es aber nur dem Besen.', skill: 0, speed: 1.1 },
    { text: 'Kehrt streng nach Vorschrift. Die Vorschrift ist selbst geschrieben.', skill: 0, speed: 0.95 },
    { text: 'Hasst Schmutz persönlich. Der Schmutz weiß davon.', skill: 0, speed: 1.3 },
  ],
};

export const FIRST_NAMES = ['Gerti', 'Horst', 'Ayla', 'Bruno', 'Trude', 'Kemal', 'Resi', 'Egon', 'Mila', 'Poldi', 'Jasna', 'Ferdl', 'Hedi', 'Otto', 'Lien', 'Wastl', 'Roswitha', 'Tariq', 'Uschi', 'Anton'];
export const LAST_NAMES = ['Zwiebler', 'Quastenberg', 'Schnackl', 'Murmler', 'Kratzfuß', 'Pfützner', 'Wackerl', 'Dosenthal', 'Brummeier', 'Nudlinger', 'Flusinger', 'Knautsch', 'Hopfgartner', 'Tupfer', 'Grantig', 'Socke', 'Möhrlein', 'Klemmbrett'];

/** Durchsagen, die einfach so kommen */
export const IDLE_ANNOUNCEMENTS = [
  'Der Patient mit der Nummer 47 wird gebeten, nicht mehr zu leuchten.',
  'Wir bitten um Ruhe. Auf der Station wird gerade gehofft.',
  'Der Aufzug ist wieder in Betrieb. Wir haben zwar keinen, aber er ist in Betrieb.',
  'Wer sein Gebiss vermisst: Es wurde beim Mittagessen gesehen.',
  'Bitte füttern Sie die Assistenzärzte nicht. Sie gewöhnen sich daran.',
  'Das Formular zur Beantragung von Formularen ist derzeit vergriffen.',
  'Das blaue Auto auf dem Notarztparkplatz ist jetzt ein flaches Auto.',
  'Die Klinikleitung dankt für Ihre Geduld und berechnet sie separat.',
  'Eine Durchsage für das Personal: Der Pudding ist abgezählt. Wir wissen es.',
  'Heute in der Kantine: Suppe von gestern, frisch von heute.',
  'Der Vortrag „Pünktlichkeit im Gesundheitswesen“ verschiebt sich um drei Stunden.',
  'Bitte husten Sie nur in den dafür vorgesehenen Bereichen.',
  'Ihre Wartezeit beträgt voraussichtlich.',
  'Ihre Bewilligung ist eingelangt. Bitte bringen Sie den Patienten von damals.',
  'Das Kontingent für dieses Quartal ist begrenzt. Unser Verständnis ebenso.',
  'Der nächste freie Kassentermin ist im Herbst. Welcher Herbst, wird noch geklärt.',
  'Es wurde zufällig ein Termin frei. Zufälle werden gesondert verrechnet.',
  'Befunde schicken wir gern digital. Das Faxgerät wärmt gerade auf.',
  'Der Herr Primar macht jetzt Visite. Bitte liegen Sie ordentlich.',
  'Für die Überweisung zur Überweisungsstelle benötigen Sie eine Überweisung.',
  'Die Allgemeine Zuschusskassa dankt für Ihre Gesundheit und bittet, dabei zu bleiben.',
  'Im Pausenraum wurde ein Joghurt geöffnet. Es gibt Verdächtige und einen Löffel.',
  'Der Dienstplan für nächste Woche hängt aus. Bitte weinen Sie nicht darauf, die Tinte verläuft.',
  'Die Kassa übernimmt Ihre Zähne. Sie bekommen sie leihweise zurück.',
  'Zahnersatz bitte nur im dafür vorgesehenen Glas abgeben. Das Glas ist selbst mitzubringen.',
  'Gefunden wurde ein linker Schuh. Der rechte möge sich bitte melden.',
];

/** Letzte Worte der Geister. Die Pointe trifft immer das System, nie die Verstorbenen. */
export const DEATH_QUIPS = [
  'Jetzt wäre ich drangekommen.',
  'Oben gibt es auch Nummern?',
  'Endlich ein Termin.',
  'Meine E-Card gilt hier nicht.',
  'Hoffentlich ist das auf Kassa.',
];
export const DEATH_QUIPS_PRIVATE = [
  'Ich hatte Einzelwolke gebucht.',
  'Gibt es hier einen Primar?',
  'Das melde ich der Versicherung.',
  'Wo ist der Eingang für Private?',
];
/** {n}: Nummer der verstorbenen Person, {next}: die nächste */
export const DEATH_ANNOUNCEMENTS = [
  'Nummer {n}, bitte. Nummer {n}? … Nummer {next}.',
  'Nummer {n} hat die Klinik auf dem Dienstweg nach oben verlassen.',
  'Die Kontrolluntersuchung von Nummer {n} entfällt. Die Absage hätte 24 Stunden vorher erfolgen müssen.',
];

/** Herausnehmbarer Zahnersatz und sein Eigenleben */
export const DENTURE_QUIPS = {
  cured: 'Bissfest, auf Abruf. Bitte vor dem Niesen festhalten.',
  gone: 'Meine Zähne! Die waren bewilligt!',
  found: 'Gefunden! Kurz abgewischt. Drei-Sekunden-Regel, großzügig ausgelegt.',
  lost: 'Meine Zähne sind im Müll. Einen neuen Antrag darf ich in sechs Jahren stellen.',
  janitor: 'Da lacht mich was an!',
};
/** So klingt es ohne Zähne */
export const lisp = (text: string) => text.replace(/Sch|S|Z/g, 'F').replace(/sch|s|ß|z/g, 'f');

/** Ablauf in der Kränkungskammer, als Anteil der Behandlungsdauer */
export const EGO_POP = 0.35;
export const EGO_PUMP = 0.5;
export const EGO_DONE = 0.92;
export const EGO_PUMPS = 4;
export const EGO_STEPS: { at: number; cue: 'pop' | 'pump' | 'plop' }[] = [
  { at: EGO_POP, cue: 'pop' },
  ...Array.from({ length: EGO_PUMPS }, (_, i) => ({ at: EGO_PUMP + ((EGO_DONE - EGO_PUMP) * i) / EGO_PUMPS, cue: 'pump' as const })),
  { at: EGO_DONE, cue: 'plop' },
];
/** Spitze Bemerkungen: lassen jedes Ego platzen */
export const EGO_REMARKS = [
  'Und Sie sind?', 'Nie gehört.', 'Mutige Frisur.', 'Davon kann man leben?', 'Ihr Bruder war netter.',
  'Am Telefon klangen Sie größer.', 'Der Termin war für jemand Wichtigen.', 'Mama hat angerufen.',
];
/** Komplimente zum Aufpumpen, sparsam dosiert */
export const EGO_COMPLIMENTS = ['Schöne Schuhe!', 'Gut geparkt!', 'Sie atmen toll!', 'Pünktlich wie selten!', 'Nettes Ohr. Das linke.', 'Ordentlich gesessen!'];

/** Was so auf dem Boden landet; Bananenschalen sind rutschig */
export const LITTER_KINDS = ['cup', 'paper', 'tissue', 'can', 'flyer', 'banana'] as const;
/** denture wird nicht weggeworfen, sondern verloren */
export type LitterKind = (typeof LITTER_KINDS)[number] | 'denture';
/** Ausrufe beim Kehren und auf frisch gewischtem Boden */
export const JANITOR_GRUMBLES = ['Schon wieder!', 'Bin ich hier der Butler?', 'Na servus.', 'Wer war das?', 'Daheim auch so?', 'Grad war’s sauber!', 'Des merk i mir.'];
export const JANITOR_WET = ['Frisch gewischt!', 'Heast, da is nass!', 'Füße hoch!', 'Außen herum!'];
/** Gedanken beim Abstützen auf dem Besen */
export const JANITOR_RESTS = [
  'Der Besen muss auch einmal stehen.',
  'Ich lasse den Schmutz kurz wirken.',
  'Das ist keine Pause. Das ist Bodenbeobachtung.',
  'Laut Kollektivvertrag darf ich hier lehnen.',
];
/** Befund zum Boden: gilt ab so vielen herumliegenden Stück */
export const CLEANLINESS: { from: number; text: string }[] = [
  { from: 0, text: 'Man könnte vom Boden essen. Jemand tut es.' },
  { from: 1, text: 'Ein paar Spuren menschlichen Lebens.' },
  { from: 7, text: 'Es knirscht beim Gehen. Die Wartenden werden ungeduldiger.' },
  { from: 14, text: 'Der Boden hat eine eigene Diagnose. Der Ruf leidet mit.' },
];

export type Urgency = 1 | 2 | 3;
export const URGENCY: Record<Urgency, { name: string; note: string; color: number }> = {
  1: { name: 'Kann warten', note: 'Sagt der Triagebogen. Die Person sagt etwas anderes.', color: 0x4c9a68 },
  2: { name: 'Sollte nicht ewig warten', note: '„Ewig“ ist im Formular nicht näher definiert.', color: 0xf2c230 },
  3: { name: 'Dringend', note: 'Bitte nicht erst nach der Jause.', color: 0xd8402b },
};

export type QueueOrder = 'arrival' | 'urgency' | 'wallet';
export const QUEUE_ORDERS: Record<QueueOrder, { name: string; note: string }> = {
  arrival: { name: 'Nach Ankunft', note: 'Wer zuerst kommt, wartet zuerst.' },
  urgency: { name: 'Nach Dringlichkeit', note: 'Medizinisch sinnvoll. Leichte Fälle warten dafür länger.' },
  wallet: { name: 'Nach Geldbörsel', note: 'Zusatzversicherte zuerst. „Es ist zufällig etwas frei geworden.“ Kostet Ruf.' },
};

export type RoomMode = 'kassa' | 'wahl';
export const ROOM_MODES: Record<RoomMode, { name: string; note: string }> = {
  kassa: { name: 'Kassa', note: 'Alle kommen dran. Die Kassa zahlt, solange das Kontingent reicht.' },
  wahl: { name: 'Wahlarzt', note: 'Höheres Honorar, kein Limit. Viele drehen beim Blick auf die Preisliste um.' },
};

export type ApprovalRule = 'wait' | 'urgent' | 'risk';
export const APPROVAL_RULES: Record<ApprovalRule, { name: string; note: string }> = {
  wait: { name: 'Abwarten', note: 'Korrekt. Dauert.' },
  urgent: { name: 'Nur Dringende sofort behandeln', note: 'Ohne Stempel, aber mit Gewissen.' },
  risk: { name: 'Alle auf eigenes Risiko', note: 'Bei jeder zweiten Behandlung zahlt die Kassa nichts.' },
};

export const REJECTIONS = [
  'Abgelehnt, weil Feld 7b leer war. Es gibt kein Feld 7b.',
  'Abgelehnt: Der Antrag war mit blauem Kugelschreiber zu blau ausgefüllt.',
  'Abgelehnt, weil ich laut Akte schon gesund bin. Seit 1998.',
  'Abgelehnt: Das Formular stimmt, aber die Farbe des Durchschlags nicht.',
  'Abgelehnt. Die Begründung wird mir auf Antrag zugeschickt.',
];

export type BreakRule = 'early' | 'late' | 'never';
/** below: ab dieser Energie wird Pause gemacht */
export const BREAK_RULES: Record<BreakRule, { name: string; note: string; below: number }> = {
  early: { name: 'Rechtzeitig', note: 'Ausgeruht und gründlich, dafür öfter weg.', below: 50 },
  late: { name: 'Wenn es sein muss', note: 'Pause gibt es, sobald jemand gegen die Wand lehnt.', below: 25 },
  never: { name: 'Keine Pausen', note: 'Mehr Dienst, mehr Fehler, bald mehr offene Stellen.', below: -1 },
};

export const RESIGNATIONS = [
  'hat gekündigt. Als Grund steht im Formular nur „ja“.',
  'hat gekündigt und die Topfpflanze mitgenommen. Sie wollte auch weg.',
  'hat gekündigt. Der neue Beruf ist weniger stressig: Löwendompteur.',
  'hat gekündigt. Zum Abschied gab es einen Obstkorb. Er wurde abgelehnt.',
];

export type Finding = 'tired' | 'wallet' | 'coincidence' | 'urgent' | 'crowd' | 'risk' | 'cake' | 'dirty' | 'death';
export const FINDINGS: Record<Finding, string> = {
  tired: 'Eine Fachkraft schläft im Stehen. Sie wurde für eine Garderobe gehalten.',
  wallet: 'Die Reihung erfolgt nach Geldbörsel. Auf Nachfrage hieß es, das sei Zufall.',
  coincidence: 'Laut Akten wurde auffällig oft „zufällig etwas frei“.',
  urgent: 'Ein dringender Fall wartet so lange, dass er das Prüfteam mit Vornamen begrüßt.',
  crowd: 'Es fehlen Sessel. Die Wartenden bezeichnen das Stehen als Therapie.',
  risk: 'Behandlungen ohne Bewilligung. Dass die Leute gesund sind, tut nichts zur Sache.',
  cake: 'Versuchte Beeinflussung durch eine Topfengolatsche. Sie war ausgezeichnet.',
  dirty: 'Am Boden lag so viel, dass der Prüfbericht zuerst für Müll gehalten und dann dazugelegt wurde.',
  death: 'Jemand ist beim Warten verstorben. Beanstandet wird, dass die Wartenummer nicht zurückgegeben wurde.',
};

// ---------- Ministerbesuch ----------
export type MinisterPlan = 'real' | 'hide' | 'borrow';
export const MINISTER_PLANS: Record<MinisterPlan, { name: string; note: string }> = {
  real: { name: 'Alles zeigen, wie es ist', note: 'Mutig. Das Foto zeigt Müll, Stehende und schlafendes Personal, falls vorhanden.' },
  hide: { name: 'Wartende verstecken', note: 'Alle Wartenden stellen sich hinten ins Eck. Das kostet Geduld und fliegt manchmal auf.' },
  borrow: { name: 'Betten ausborgen', note: 'Zwei fabrikneue Betten fürs Foto. Sieht immer gut aus, macht aber die Kassa neugierig.' },
};
/** Festrede, ein Satz nach dem anderen */
export const MINISTER_SPEECH = [
  'Wir haben kein Problem, wir haben Potenzial.',
  'Die Wartezeit wird halbiert. Bis 2040.',
  'Niemand wartet. Man verweilt.',
  'Es gibt genug Ärzte. Nur nicht hier.',
  'Dafür bilden wir eine Arbeitsgruppe.',
  'Zuständig sind die Länder.',
  'Die Länder sagen, der Bund.',
  'Das sparen wir in der Verwaltung ein.',
  'Eine Milliarde für die Patienten! Gefühlt.',
  'Geld ist da. Es ist nur woanders.',
];
export type PhotoOutcome = 'shiny' | 'meh' | 'disaster' | 'empty' | 'exposed' | 'staged' | 'slipped';
/** {room}: was feierlich eröffnet wurde, obwohl es längst in Betrieb ist */
export const PHOTOS: Record<PhotoOutcome, { headline: string; text: string; reputation: number }> = {
  shiny: { headline: 'Es geht ja doch!', text: 'Feierliche Eröffnung von „{room}“. Dass der Raum längst in Betrieb ist, wurde als Zeichen großer Effizienz gewertet.', reputation: 6 },
  meh: { headline: 'Band durchgeschnitten', text: 'Eröffnet wurde „{room}“. Im Hintergrund ist etwas zu sehen, das die Pressestelle als „Leben“ bezeichnet.', reputation: 1 },
  disaster: { headline: '„Das gehört so“', text: 'Das Foto vor „{room}“ zeigt mehr, als es sollte. Das Ministerium spricht von einem ungünstigen Blickwinkel auf das Gesundheitssystem.', reputation: -4 },
  empty: { headline: 'Null Wartende!', text: 'Vor „{room}“ war weit und breit niemand krank. Das Ministerium erklärt die Wartezeiten für abgeschafft.', reputation: 5 },
  exposed: { headline: 'Wartende hinter Topfpflanze entdeckt', text: 'Bei der Eröffnung von „{room}“ hustete die Zimmerpflanze. Zwölf Mal. In verschiedenen Tonlagen.', reputation: -6 },
  staged: { headline: 'Neue Betten für alle!', text: 'Vor „{room}“ glänzen zwei fabrikneue Betten. Um 17 Uhr glänzen sie im nächsten Spital.', reputation: 7 },
  slipped: { headline: 'Ministerium stürzt über Banane', text: 'Auf dem Weg zu „{room}“ ging es überraschend abwärts. Das Video wurde öfter gesehen als alle Reformen zusammen. Die Klinik gilt nun als bürgernah.', reputation: 4 },
};
export const HIDING_THOUGHT = 'Ich stehe hinten im Eck und bin eine Topfpflanze. Für die Gesundheitsreform.';

export const BALANCE = {
  /** Bearbeitungszeit eines Antrags in Sekunden */
  approvalMin: 15,
  approvalMax: 35,
  approvalChance: 0.75,
  /** Wahrscheinlichkeit, dass nochmals Faxen hilft */
  faxChance: 0.5,
  faxCooldown: 10,
  /** Wahrscheinlichkeit, dass die Kassa trotz fehlender Bewilligung zahlt */
  riskPaid: 0.5,
  /** Aufmerksamkeit der Kassa (Prüfbesuch bei 100) */
  attentionPerSecond: 0.2,
  attentionPerSkip: 5,
  attentionPerRisk: 8,
  visitNotice: 20,
  finePerFinding: 600,
  finePerRisk: 200,
  cleanBonus: 1500,
  cakeCost: 80,
  /** Tage pro Quartal. Die Zeit vergeht im Gesundheitswesen eben anders. */
  quarterDays: 5,
  /** Behandlungen auf Kassa je Quartal, die voll bezahlt werden */
  kassaFull: 15,
  /** bis zu dieser Zahl gibt es den halben Tarif, danach einen Händedruck */
  kassaHalf: 25,
  /** zusätzliches Kontingent je Fachgebiet über das dritte hinaus */
  kassaPerField: 6,
  wahlFactor: 1.8,
  /** Anteil des Kassentarifs, den Patienten vom Wahlarzthonorar zurückbekommen */
  wahlRefund: 0.8,
  /** Anteil der Kassenpatienten, die sich den Wahlarzt leisten */
  wahlWilling: 0.4,
  /** Wartesekunden, bis sich der Zustand je Dringlichkeit verschlechtert */
  declineAfter: { 1: 90, 2: 75, 3: 65 } as Record<Urgency, number>,
  /** so viele dringende Fälle nimmt das Nachbarspital je Quartal, danach wird gestorben */
  transferBeds: 2,
  deathReputation: 6,
  attentionPerDeath: 20,
  /** Sekunden vom Umkippen, bis der Geist oben ist */
  dyingTime: 6,
  startMoney: 48000,
  /** Energie des Personals (0 bis 100), Veränderung pro Sekunde */
  drainWorking: 0.7,
  restIdle: 0.3,
  restLounge: 6,
  /** darunter leiden Tempo und Können */
  tiredBelow: 40,
  /** darunter wächst der Frust; nach so vielen Arbeitssekunden wird gekündigt */
  exhaustedBelow: 12,
  quitAfter: 55,
  startReputation: 50,
  dayLength: 60,
  diagnosisFee: 130,
  privateFactor: 2.5,
  privateShare: 0.22,
  refund: 0.5,
  roomUpkeep: 20,
  bankruptAt: -15000,
  /** Geduldsverlust pro Spielsekunde (von 100) */
  drainStanding: 0.92,
  drainSeated: 0.5,
  walkSpeed: 2.6,
  /** Ohrwurm: Reichweite in Feldern und Geduldsverlust für Umstehende */
  humRange: 2,
  humFactor: 1.6,
  /** Egoblähung: Geduldsverlust aller, die beim Vordrängen überholt werden */
  pushPatience: 5,
  /** Aufschieberitis: Chance, den Aufruf zu vertagen, wie oft und wie lange */
  postponeChance: 0.6,
  postponeMax: 2,
  postponeFor: 9,
  /** Passwortschwund: Anmeldedauer am Empfang */
  forgetfulFactor: 2,
  /** Herausnehmbare Zähne: Chance, sie auf dem Heimweg auszuniesen, und Sekunden, bis man sie sieht */
  sneezeChance: 0.6,
  toothSearch: 5,
  toothReputation: 1,
  /** Stellschrauben, an denen nur Reformen drehen: Andrang, Laune beim Eintreten, Ruf je wütendem Abgang, Anmeldung, Gehälter */
  arrivals: 1,
  startPatience: 100,
  angryReputation: 1.5,
  receptionFactor: 1,
  receptionFee: 0,
  salaryFactor: 1,
  reformCost: 0,
  /** Ministerbesuch: an welchem Tag jedes zweiten Quartals, Vorwarnung und Dauer der Festrede in Sekunden */
  ministerEvery: 10,
  ministerDay: 8,
  ministerNotice: 25,
  speechTime: 14,
  speechLine: 3.5,
  bedRental: 2500,
  attentionPerBeds: 25,
  hidePatience: 10,
  hideExposed: 0.3,
  /** Müll: Wartesekunden, bis jemand etwas loswerden will */
  trashMin: 14,
  trashMax: 42,
  /** wie weit jemand für einen Mülleimer wirft, wie oft es danebengeht, wie viel hineinpasst */
  binRange: 4.5,
  binMiss: 0.12,
  binSize: 10,
  binCost: 120,
  /** ab dieser Füllung wird der Mülleimer geleert */
  binEmptyFrom: 7,
  /** mehr bleibt nicht liegen */
  litterMax: 60,
  /** Reichweite und Geduldsverlust je Stück für Wartende, höchstens viermal */
  litterRange: 2.5,
  litterDrain: 0.1,
  /** darüber leidet der Ruf (pro Sekunde und Stück) */
  litterTolerated: 13,
  litterReputation: 0.002,
  /** so viel fällt bei einem Prüfbesuch auf */
  litterFinding: 7,
  slipChance: 0.6,
  slipPatience: 8,
  /** Sekunden je Stück und je Mülleimer */
  sweepTime: 2,
  emptyTime: 2.2,
  wetChance: 0.35,
  wetFor: 9,
  /** Chance, sich nach getaner Arbeit auf den Besen zu stützen */
  leanChance: 0.3,
};
