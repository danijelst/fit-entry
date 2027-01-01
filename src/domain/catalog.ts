import type { BodyPart, Exercise, Targets, Unit } from './types';

export const BODY_PARTS: { key: BodyPart; label: string; short?: string }[] = [
  { key: 'neckMuscles', label: 'Hals' },
  { key: 'upperTraps', label: 'Oberer Trapez', short: 'Trapez' },
  { key: 'frontDelt', label: 'Vordere Schulter', short: 'Vorn' },
  { key: 'sideDelt', label: 'Seitliche Schulter', short: 'Seite' },
  { key: 'rearDelt', label: 'Hintere Schulter', short: 'Hinten' },
  { key: 'upperChest', label: 'Obere Brust', short: 'Oben' },
  { key: 'midChest', label: 'Mittlere Brust', short: 'Mitte' },
  { key: 'lowerChest', label: 'Untere Brust', short: 'Unten' },
  { key: 'midBack', label: 'Mittlerer Rücken', short: 'Mitte' },
  { key: 'lats', label: 'Lat' },
  { key: 'lowerBack', label: 'Unterer Rücken', short: 'Unten' },
  { key: 'biceps', label: 'Bizeps' },
  { key: 'brachialis', label: 'Brachialis' },
  { key: 'tricepsLong', label: 'Langer Trizepskopf', short: 'Lang' },
  { key: 'tricepsLateral', label: 'Seitlicher Trizepskopf', short: 'Seite' },
  { key: 'forearmInner', label: 'Unterarm innen', short: 'Innen' },
  { key: 'forearmOuter', label: 'Unterarm außen', short: 'Außen' },
  { key: 'upperAbs', label: 'Oberer Bauch', short: 'Oben' },
  { key: 'lowerAbs', label: 'Unterer Bauch', short: 'Unten' },
  { key: 'obliques', label: 'Seitlicher Bauch', short: 'Seite' },
  { key: 'gluteMax', label: 'Großer Gesäßmuskel', short: 'Groß' },
  { key: 'gluteSide', label: 'Seitliches Gesäß', short: 'Seite' },
  { key: 'rectusFemoris', label: 'Mittlerer Oberschenkel', short: 'Mitte' },
  { key: 'vasti', label: 'Seitlicher Oberschenkel', short: 'Seite' },
  { key: 'adductors', label: 'Innenschenkel' },
  { key: 'hamstrings', label: 'Oberschenkel hinten' },
  { key: 'upperCalf', label: 'Obere Wade', short: 'Oben' },
  { key: 'lowerCalf', label: 'Untere Wade', short: 'Unten' },
];
const LABEL = Object.fromEntries(BODY_PARTS.map((b) => [b.key, b.label])) as Record<BodyPart, string>;
/** Name of a part where its group is already clear. */
export const shortName = (part: BodyPart) => BODY_PARTS.find((b) => b.key === part)?.short ?? LABEL[part];

/** Body parts with a common name. */
export const PART_GROUPS: { label: string; parts: BodyPart[] }[] = [
  { label: 'Nacken', parts: ['neckMuscles', 'upperTraps'] },
  { label: 'Schultern', parts: ['frontDelt', 'sideDelt', 'rearDelt'] },
  { label: 'Brust', parts: ['upperChest', 'midChest', 'lowerChest'] },
  { label: 'Rücken', parts: ['midBack', 'lats', 'lowerBack'] },
  { label: 'Oberarm vorn', parts: ['biceps', 'brachialis'] },
  { label: 'Trizeps', parts: ['tricepsLong', 'tricepsLateral'] },
  { label: 'Unterarme', parts: ['forearmInner', 'forearmOuter'] },
  { label: 'Bauch', parts: ['upperAbs', 'lowerAbs', 'obliques'] },
  { label: 'Gesäß', parts: ['gluteMax', 'gluteSide'] },
  { label: 'Oberschenkel vorn', parts: ['rectusFemoris', 'vasti'] },
  { label: 'Waden', parts: ['upperCalf', 'lowerCalf'] },
];
export const groupOf = (part: BodyPart) => PART_GROUPS.find((g) => g.parts.includes(part));

/** What own exercises were stored with before their parts were told apart. */
export const FORMER_PARTS: Record<string, BodyPart[]> = {
  neck: ['neckMuscles', 'upperTraps'], shoulders: ['frontDelt', 'sideDelt', 'rearDelt'], chest: ['upperChest', 'midChest', 'lowerChest'],
  back: ['midBack', 'lats'], triceps: ['tricepsLong', 'tricepsLateral'], abs: ['upperAbs', 'lowerAbs', 'obliques'],
  glutes: ['gluteMax', 'gluteSide'], quads: ['rectusFemoris', 'vasti'], calves: ['upperCalf', 'lowerCalf'],
};

/** German names. All parts of a group together read as the group. */
export function partNames(parts: BodyPart[]): string {
  const names = parts.map((p) => {
    const group = groupOf(p);
    return group?.parts.every((g) => parts.includes(g)) ? group.label : LABEL[p];
  });
  return [...new Set(names)].join(', ');
}

export const DEFAULT_REST = 75;
const LONG_REST = 150;

export interface CatalogEntry {
  name: string;
  /** Trained most. */
  main: BodyPart[];
  /** Helps along. */
  also: BodyPart[];
  targets: Targets;
  cue: string;
  unit: Unit;
  restSeconds: number;
  /** Needs no equipment: only the floor, a wall, or furniture such as a chair or a table. */
  free: boolean;
  /** Takes long practice. An automatic plan only has it when the user did it before. */
  skill: boolean;
}
const entry = (
  name: string, main: BodyPart[], also: BodyPart[], sets: number, min: number, max: number, cue: string,
  { unit = 'reps', restSeconds = DEFAULT_REST, free = false, skill = false }: { unit?: Unit; restSeconds?: number; free?: boolean; skill?: boolean } = {},
): CatalogEntry => ({ name, main, also, targets: { sets, min, max }, cue, unit, restSeconds, free, skill });
const long = { restSeconds: LONG_REST };
const seconds = { unit: 'seconds' as const };
const free = { free: true };
const skill = { skill: true };

/**
 * Exercises the app knows. The key is the permanent exercise ID and the key of the drawing: never change or reuse one.
 * A1 to B7 are the plan the web app started with.
 */
export const CATALOG: Record<string, CatalogEntry> = {
  A1: entry('Kniebeuge', ['vasti', 'gluteMax'], ['rectusFemoris', 'adductors', 'hamstrings', 'lowerBack'], 3, 6, 10, 'Füße schulterbreit, Rücken gerade, Knie in Richtung Fußspitzen.', long),
  A2: entry('Bankdrücken', ['midChest'], ['upperChest', 'lowerChest', 'tricepsLateral', 'frontDelt'], 3, 6, 10, 'Schulterblätter zusammen, Füße fest am Boden, mit Sicherung trainieren.', long),
  A3: entry('Rudern am Kabel', ['lats'], ['midBack', 'biceps'], 3, 8, 12, 'Aufrecht sitzen, Griff zum Bauch ziehen, Ellbogen nah am Körper.'),
  A4: entry('Beinbeuger', ['hamstrings'], ['upperCalf'], 3, 10, 12, 'Hüfte bleibt auf der Bank, Fersen kontrolliert Richtung Gesäß.'),
  A5: entry('Seitheben', ['sideDelt'], ['rearDelt', 'frontDelt'], 2, 12, 15, 'Arme leicht gebeugt bis auf Schulterhöhe heben, ohne Schwung.'),
  A6: entry('Plank', ['upperAbs', 'lowerAbs'], ['obliques', 'lowerBack'], 3, 30, 60, 'Körper in einer Linie halten, Bauch und Gesäß anspannen.', { ...seconds, ...free }),
  A7: entry('Rückenstrecken (Hyperextension)', ['lowerBack'], ['gluteMax', 'hamstrings'], 2, 10, 15, 'Aus der Hüfte beugen und bis zur Körperlinie heben, nicht überstrecken.'),
  B1: entry('Rumänisches Kreuzheben', ['hamstrings', 'gluteMax'], ['lowerBack'], 3, 8, 10, 'Hüfte nach hinten, Knie leicht gebeugt, Rücken gerade, Stange nah am Bein.', long),
  B2: entry('Schulterdrücken', ['frontDelt'], ['sideDelt', 'tricepsLong', 'tricepsLateral'], 3, 8, 10, 'Rumpf anspannen, Gewichte über den Kopf drücken, kein Hohlkreuz.', long),
  B3: entry('Latzug oder Klimmzüge', ['lats'], ['midBack', 'biceps'], 3, 8, 12, 'Stange zur oberen Brust ziehen, Schultern nach unten.'),
  B4: entry('Beinpresse', ['vasti', 'gluteMax'], ['rectusFemoris', 'hamstrings'], 3, 10, 12, 'Unterer Rücken bleibt am Polster, Knie nicht ruckartig durchstrecken.', long),
  B5: entry('Schrägbankdrücken', ['upperChest'], ['midChest', 'frontDelt', 'tricepsLateral'], 3, 8, 12, 'Bank leicht schräg, Gewichte kontrolliert zur oberen Brust senken.'),
  B6: entry('Kurzhantelrudern', ['lats'], ['midBack', 'biceps'], 2, 10, 12, 'Auf der Bank abstützen, Rücken gerade, Hantel Richtung Hüfte ziehen.'),
  B7: entry('Beinheben', ['lowerAbs'], [], 2, 10, 15, 'Unteren Rücken am Boden halten, Beine langsam heben und senken.', free),

  dumbbellBenchPress: entry('Kurzhantel-Bankdrücken', ['midChest'], ['upperChest', 'lowerChest', 'tricepsLateral', 'frontDelt'], 3, 8, 12, 'Hanteln neben der Brust senken, Handgelenke gerade halten.', long),
  butterfly: entry('Butterfly', ['midChest'], ['frontDelt'], 3, 10, 15, 'Rücken am Polster, Arme vor der Brust zusammenführen, langsam öffnen.'),
  pushUp: entry('Liegestütze', ['midChest'], ['lowerChest', 'tricepsLateral', 'frontDelt', 'upperAbs', 'lowerAbs'], 3, 8, 15, 'Körper in einer Linie halten, Brust bis knapp über den Boden senken.', free),
  dips: entry('Dips', ['lowerChest', 'tricepsLateral'], ['midChest', 'tricepsLong', 'frontDelt'], 3, 6, 12, 'Oberkörper leicht vorbeugen, nur so tief gehen, wie es die Schultern erlauben.', long),
  declinePushUp: entry('Liegestütze mit erhöhten Füßen', ['upperChest'], ['midChest', 'frontDelt', 'tricepsLateral'], 3, 6, 12, 'Füße auf eine Bank oder einen Stuhl, Körper in einer Linie, Brust langsam zum Boden senken.', free),
  lowToHighFly: entry('Kabelzug von unten nach oben', ['upperChest'], ['frontDelt'], 3, 10, 15, 'Arme leicht gebeugt, Griffe von unten bis auf Schulterhöhe vor den Körper führen.'),
  declineBenchPress: entry('Negativ-Bankdrücken', ['lowerChest'], ['midChest', 'tricepsLateral'], 3, 8, 10, 'Beine fest einhaken, Stange zur unteren Brust senken, mit Sicherung trainieren.', long),
  inclinePushUp: entry('Liegestütze mit erhöhten Händen', ['lowerChest'], ['midChest', 'tricepsLateral'], 3, 10, 20, 'Hände auf eine Bank oder einen stabilen Tisch, Körper in einer Linie, Brust zur Kante senken.', free),
  highToLowFly: entry('Kabelzug von oben nach unten', ['lowerChest'], ['midChest'], 3, 10, 15, 'Leicht vorbeugen, Griffe von oben vor die Hüfte führen, Arme leicht gebeugt.'),
  shrug: entry('Schulterheben (Shrugs)', ['upperTraps'], ['forearmInner'], 3, 10, 15, 'Schultern gerade nach oben ziehen, oben kurz halten, nicht kreisen.'),
  uprightRow: entry('Aufrechtes Rudern', ['upperTraps', 'sideDelt'], ['biceps'], 3, 10, 12, 'Breiter greifen, Ellbogen nur bis auf Schulterhöhe heben.'),
  neckCurl: entry('Nackenbeugen im Liegen', ['neckMuscles'], [], 2, 12, 20, 'Kopf über der Bankkante, Kinn langsam zur Brust, ohne Zusatzgewicht beginnen.'),
  neckExtension: entry('Nackenstrecken im Liegen', ['neckMuscles'], ['upperTraps'], 2, 12, 20, 'Bauchlage, Kopf über der Bankkante, langsam bis zur Körperlinie heben.'),
  pullUp: entry('Klimmzüge', ['lats'], ['midBack', 'biceps'], 3, 5, 10, 'Schultern zuerst nach unten ziehen, ohne Schwung bis das Kinn über der Stange ist.', long),
  barbellRow: entry('Langhantelrudern', ['midBack'], ['lats', 'rearDelt', 'biceps', 'lowerBack'], 3, 8, 10, 'Oberkörper vorgebeugt und still halten, Stange zum Bauch ziehen.', long),
  deadlift: entry('Kreuzheben', ['lowerBack', 'gluteMax', 'hamstrings'], ['lats', 'midBack', 'vasti', 'upperTraps', 'forearmInner'], 3, 5, 8, 'Stange nah am Körper, Rücken gerade, aus den Beinen heben.', long),
  superman: entry('Rückenheben am Boden', ['lowerBack'], ['gluteMax', 'rearDelt'], 3, 10, 15, 'Arme und Beine nur wenig vom Boden lösen, Blick nach unten.', free),
  frontRaise: entry('Frontheben', ['frontDelt'], ['sideDelt'], 3, 10, 15, 'Arme fast gestreckt bis auf Schulterhöhe heben, ohne Schwung.'),
  facePull: entry('Face Pulls', ['rearDelt', 'midBack'], ['upperTraps'], 3, 12, 15, 'Seil in Richtung Gesicht ziehen, Ellbogen hoch, Schulterblätter zusammen.'),
  reverseFly: entry('Reverse Flys', ['rearDelt', 'midBack'], [], 3, 12, 15, 'Vorgebeugt bleiben, Arme leicht gebeugt zur Seite heben.'),
  barbellCurl: entry('Langhantel-Curls', ['biceps'], ['brachialis'], 3, 8, 12, 'Ellbogen bleiben am Körper, Oberkörper schwingt nicht mit.'),
  dumbbellCurl: entry('Kurzhantel-Curls im Sitzen', ['biceps'], ['brachialis'], 3, 8, 12, 'Aufrecht sitzen, Ellbogen still halten, langsam absenken.'),
  cableCurl: entry('Curls am Kabel', ['biceps'], ['brachialis'], 3, 10, 15, 'Ellbogen am Körper, Spannung auch unten halten.'),
  tricepsPushdown: entry('Trizepsdrücken am Kabel', ['tricepsLateral'], ['tricepsLong'], 3, 10, 15, 'Oberarme bleiben am Körper, Arme unten ganz strecken.'),
  overheadTriceps: entry('Trizepsdrücken über Kopf', ['tricepsLong'], ['tricepsLateral'], 3, 10, 12, 'Ellbogen zeigen nach vorn und oben, Gewicht hinter dem Kopf senken.'),
  closeGripBenchPress: entry('Enges Bankdrücken', ['tricepsLateral'], ['tricepsLong', 'midChest', 'frontDelt'], 3, 8, 10, 'Griff etwa schulterbreit, Ellbogen nah am Körper führen.', long),
  crunch: entry('Crunches', ['upperAbs'], [], 3, 12, 20, 'Schultern vom Boden lösen, unterer Rücken bleibt liegen, nicht am Kopf ziehen.', free),
  cableCrunch: entry('Crunches am Kabel', ['upperAbs'], ['obliques'], 3, 10, 15, 'Knien, Hüfte still halten, Oberkörper einrollen, nicht mit den Armen ziehen.'),
  bicycleCrunch: entry('Fahrrad-Crunches', ['obliques', 'upperAbs'], ['lowerAbs'], 3, 12, 20, 'Ellbogen zum gegenüberliegenden Knie drehen, langsam wechseln.', free),
  sideBend: entry('Seitbeugen mit Hantel', ['obliques'], [], 3, 12, 15, 'Hantel nur in einer Hand, gerade zur Seite neigen, beide Seiten nacheinander.'),
  sidePlank: entry('Seitstütz', ['obliques'], ['sideDelt', 'gluteSide'], 2, 20, 45, 'Ellbogen unter der Schulter, Hüfte oben halten, beide Seiten nacheinander.', { ...seconds, ...free }),
  hangingKneeRaise: entry('Knieheben im Hang', ['lowerAbs'], ['obliques'], 3, 8, 15, 'Ohne Schwung die Knie bis auf Hüfthöhe heben, Becken einrollen.'),
  hipThrust: entry('Hip Thrust', ['gluteMax'], ['hamstrings', 'vasti'], 3, 8, 12, 'Schulterblätter auf der Bank, Hüfte strecken, oben kurz halten.', long),
  gluteBridge: entry('Beckenheben', ['gluteMax'], ['hamstrings'], 3, 12, 20, 'Fersen in den Boden drücken, Hüfte heben, bis der Körper eine Linie bildet.', free),
  lunge: entry('Ausfallschritte', ['vasti', 'gluteMax'], ['hamstrings', 'gluteSide'], 3, 8, 12, 'Großer Schritt, hinteres Knie Richtung Boden, Wiederholungen je Bein.'),
  bulgarianSplitSquat: entry('Bulgarische Kniebeuge', ['vasti', 'gluteMax'], ['hamstrings', 'gluteSide'], 3, 8, 12, 'Hinterer Fuß auf der Bank, senkrecht absenken, Wiederholungen je Bein.'),
  gobletSquat: entry('Goblet-Kniebeuge', ['vasti', 'gluteMax'], ['rectusFemoris', 'adductors', 'upperAbs', 'lowerAbs'], 3, 10, 15, 'Gewicht vor der Brust halten, Oberkörper aufrecht, tief in die Hocke.'),
  legExtension: entry('Beinstrecker', ['rectusFemoris'], ['vasti'], 3, 10, 15, 'Rücken am Polster, Beine strecken, langsam absenken.'),
  standingCalfRaise: entry('Wadenheben im Stehen', ['upperCalf'], ['lowerCalf'], 3, 10, 15, 'Ferse tief absenken, dann hoch auf die Zehenspitzen, oben kurz halten.'),
  seatedCalfRaise: entry('Wadenheben im Sitzen', ['lowerCalf'], [], 3, 12, 20, 'Gewicht auf den Knien, volle Bewegung ohne Wippen.'),
  calfPress: entry('Wadendrücken an der Beinpresse', ['upperCalf'], ['lowerCalf'], 3, 10, 15, 'Fußballen auf der Plattform, Knie fast gestreckt, nur aus dem Fußgelenk drücken.'),

  // Added for the parts within a group. Sources: https://claude.ai/artifact/1wbeGHtbQJHydT4RCQzkDo
  arnoldPress: entry('Arnold-Drücken', ['frontDelt'], ['sideDelt', 'tricepsLong', 'tricepsLateral'], 3, 8, 12, 'Handflächen anfangs zum Gesicht, beim Drücken nach vorn drehen.'),
  cableLateralRaise: entry('Seitheben am Kabel', ['sideDelt'], [], 3, 12, 15, 'Kabel unten, Arm bis auf Schulterhöhe heben.'),
  cableReverseFly: entry('Reverse Flys am Kabel', ['rearDelt'], ['midBack'], 3, 12, 15, 'Kabel oben, Arme nach hinten unten ziehen, Handflächen zueinander.'),
  straightArmPulldown: entry('Latzug mit gestreckten Armen', ['lats'], ['tricepsLong'], 3, 10, 15, 'Arme fast gestreckt, Stange zur Hüfte ziehen.'),
  inclineRow: entry('Rudern auf der Schrägbank', ['midBack'], ['rearDelt', 'biceps'], 3, 8, 12, 'Brust am Polster, Ellbogen nach außen, Schulterblätter zusammen.'),
  yRaise: entry('Y-Heben', ['midBack'], ['rearDelt'], 2, 12, 15, 'Bäuchlings auf der Schrägbank, Arme als Y heben, leichtes Gewicht.'),
  farmersWalk: entry('Farmer’s Walk', ['upperTraps', 'forearmInner'], ['obliques'], 3, 30, 45, 'Schwere Hanteln tragen, aufrecht gehen, Schultern nicht hängen lassen.', seconds),
  sideNeckRaise: entry('Seitliches Kopfheben', ['neckMuscles'], [], 2, 12, 20, 'Seitenlage, Kopf langsam heben, ohne Zusatzgewicht beginnen.', free),
  inclineCurl: entry('Schrägbank-Curls', ['biceps'], [], 3, 8, 12, 'Arme hängen hinter dem Körper, Ellbogen still halten.'),
  preacherCurl: entry('Scott-Curls', ['biceps'], ['brachialis'], 3, 8, 12, 'Oberarme auf dem Polster, unten nicht ruckartig strecken.'),
  hammerCurl: entry('Hammer-Curls', ['brachialis'], ['biceps', 'forearmOuter'], 3, 8, 12, 'Daumen zeigen nach oben, Ellbogen am Körper.'),
  ropeHammerCurl: entry('Hammer-Curls am Seil', ['brachialis'], ['biceps', 'forearmOuter'], 3, 10, 15, 'Seil neutral greifen, Oberarme still.'),
  reverseCurl: entry('Reverse Curls', ['brachialis', 'forearmOuter'], ['biceps'], 3, 10, 12, 'Handrücken nach oben, Handgelenke gerade.'),
  cableOverheadTriceps: entry('Überkopfdrücken am Kabel', ['tricepsLong'], ['tricepsLateral'], 3, 10, 12, 'Kabel hinter dem Kopf, Ellbogen nach vorn, tief dehnen.'),
  skullCrusher: entry('Stirndrücken', ['tricepsLong'], ['tricepsLateral'], 3, 8, 12, 'Im Liegen bis hinter den Kopf senken, Oberarme still.'),
  cableKickback: entry('Beinstrecken nach hinten am Kabel', ['gluteMax'], ['hamstrings'], 3, 10, 15, 'Leicht vorbeugen, Bein aus der Hüfte strecken, kein Hohlkreuz.'),
  hipAbduction: entry('Abduktionsmaschine', ['gluteSide'], [], 3, 12, 20, 'Knie nach außen drücken, langsam zurück.'),
  cableHipAbduction: entry('Abspreizen am Kabel', ['gluteSide'], [], 3, 12, 15, 'Bein zur Seite führen, Oberkörper bleibt gerade.'),
  sideLegRaise: entry('Seitliches Beinheben', ['gluteSide'], [], 3, 12, 20, 'Seitenlage, Fuß gerade, Bein leicht nach hinten heben.', free),
  reclinedLegExtension: entry('Beinstrecker zurückgelehnt', ['rectusFemoris'], ['vasti'], 3, 10, 15, 'Lehne nach hinten stellen, Hüfte weit offen halten.'),
  reverseNordic: entry('Reverse Nordic', ['rectusFemoris'], ['vasti'], 3, 6, 12, 'Knien, Hüfte gestreckt, langsam nach hinten lehnen.', free),
  seatedLegCurl: entry('Beinbeuger im Sitzen', ['hamstrings'], ['upperCalf'], 3, 10, 12, 'Oberschenkel fixieren, Fersen nach unten ziehen, langsam zurück.'),
  hipAdduction: entry('Adduktionsmaschine', ['adductors'], [], 3, 10, 15, 'Beine langsam öffnen, ohne Schwung schließen.'),
  copenhagenPlank: entry('Copenhagen-Adduktion', ['adductors'], ['obliques'], 2, 6, 10, 'Seitstütz, oberes Bein auf einer Bank oder einem Stuhl, mit gebeugtem Knie beginnen.', free),
  cableHipAdduction: entry('Heranziehen am Kabel', ['adductors'], [], 3, 12, 15, 'Bein vor das Standbein ziehen, Oberkörper gerade.'),
  sumoSquat: entry('Sumo-Kniebeuge', ['adductors'], ['gluteMax', 'rectusFemoris', 'vasti'], 3, 8, 12, 'Breiter Stand, Fußspitzen außen, tief senken.'),
  singleLegCalfRaise: entry('Einbeiniges Wadenheben', ['upperCalf'], ['lowerCalf'], 3, 10, 15, 'Auf einer Stufe, Knie gestreckt, Ferse tief senken.', free),
  wallSitCalfRaise: entry('Wadenheben im Wandsitz', ['lowerCalf'], ['vasti'], 3, 12, 20, 'Rücken an der Wand, Knie gebeugt, Fersen heben.', free),
  bentKneeCalfRaise: entry('Wadenheben mit gebeugten Knien', ['lowerCalf'], [], 3, 12, 20, 'Im Stehen, Knie durchgehend leicht gebeugt.'),
  wristCurl: entry('Handgelenk-Curls', ['forearmInner'], [], 2, 12, 20, 'Unterarm aufgelegt, Handfläche oben, nur das Handgelenk bewegt sich.'),
  cableWristCurl: entry('Handgelenk-Curls am Kabel', ['forearmInner'], [], 2, 12, 20, 'Arm hängt neben dem Körper, Hand einrollen.'),
  reverseWristCurl: entry('Umgekehrte Handgelenk-Curls', ['forearmOuter'], [], 2, 12, 20, 'Unterarm aufgelegt, Handrücken oben, leichtes Gewicht.'),
  cableReverseWristCurl: entry('Umgekehrte Handgelenk-Curls am Kabel', ['forearmOuter'], [], 2, 12, 20, 'Handrücken oben, Unterarm still halten.'),

  // Calisthenics without equipment, the easier ones first
  bodyweightSquat: entry('Kniebeuge ohne Gewicht', ['vasti', 'gluteMax'], ['rectusFemoris', 'adductors', 'hamstrings'], 3, 15, 25, 'Arme nach vorn, Fersen bleiben am Boden, so tief wie möglich.', free),
  reverseLunge: entry('Ausfallschritte rückwärts', ['vasti', 'gluteMax'], ['hamstrings', 'gluteSide'], 3, 10, 15, 'Schritt nach hinten, vorderer Fuß bleibt fest, Wiederholungen je Bein.', free),
  wallSit: entry('Wandsitz', ['vasti'], ['rectusFemoris', 'gluteMax'], 3, 30, 60, 'Rücken an der Wand, Knie im rechten Winkel, Hände nicht abstützen.', { ...seconds, ...free }),
  pistolSquat: entry('Pistol Squat', ['vasti', 'gluteMax'], ['rectusFemoris', 'gluteSide'], 3, 3, 8, 'Auf einem Bein senken, das andere nach vorn strecken. Zum Üben an einem Türrahmen festhalten.', { ...long, ...free, ...skill }),
  singleLegGluteBridge: entry('Einbeiniges Beckenheben', ['gluteMax', 'hamstrings'], ['gluteSide'], 3, 8, 15, 'Ein Bein strecken, Becken gerade halten, Wiederholungen je Bein.', free),
  nordicCurl: entry('Nordic Curls', ['hamstrings'], ['gluteMax'], 3, 3, 8, 'Füße unter dem Sofa oder von jemandem halten lassen, langsam nach vorn senken, mit den Händen abfangen.', { ...long, ...free, ...skill }),
  diamondPushUp: entry('Diamant-Liegestütze', ['tricepsLateral'], ['tricepsLong', 'midChest', 'frontDelt'], 3, 6, 12, 'Hände eng unter der Brust, Ellbogen nah am Körper.', free),
  chairDip: entry('Dips am Stuhl', ['tricepsLateral'], ['tricepsLong', 'lowerChest', 'frontDelt'], 3, 8, 15, 'Stuhl an die Wand stellen, Rücken nah an der Kante, Oberarme höchstens waagerecht.', free),
  pikePushUp: entry('Pike-Liegestütze', ['frontDelt'], ['sideDelt', 'upperChest', 'tricepsLateral'], 3, 6, 12, 'Hüfte hoch, Kopf schräg vor die Hände zum Boden senken.', free),
  pseudoPlanchePushUp: entry('Pseudo-Planche-Liegestütze', ['frontDelt', 'midChest'], ['upperChest', 'tricepsLateral', 'upperAbs', 'lowerAbs'], 3, 4, 10, 'Hände neben der Hüfte, Finger zeigen nach außen, Schultern vor den Händen halten.', { ...long, ...free, ...skill }),
  wallHandstand: entry('Handstand an der Wand', ['frontDelt'], ['sideDelt', 'upperTraps', 'tricepsLong'], 3, 15, 45, 'Arme gestreckt, Schultern zu den Ohren schieben, Bauch fest.', { ...seconds, ...free, ...skill }),
  handstandPushUp: entry('Handstand-Liegestütze an der Wand', ['frontDelt'], ['sideDelt', 'tricepsLateral', 'tricepsLong', 'upperTraps'], 3, 3, 8, 'Erst mit sicheren Pike-Liegestützen beginnen, Kopf langsam zum Boden senken.', { ...long, ...free, ...skill }),
  tableRow: entry('Rudern unter dem Tisch', ['lats', 'midBack'], ['biceps', 'rearDelt'], 3, 6, 12, 'Nur an einem schweren, standfesten Tisch. Körper gerade, Brust zur Kante ziehen.', free),
  underhandTableRow: entry('Rudern unter dem Tisch im Untergriff', ['biceps'], ['lats', 'brachialis', 'midBack'], 3, 6, 12, 'Nur an einem schweren, standfesten Tisch. Handflächen zum Gesicht, Ellbogen nah am Körper.', free),
  reverseSnowAngel: entry('Umgekehrte Schneeengel', ['midBack', 'rearDelt'], ['lowerBack', 'upperTraps'], 3, 8, 15, 'Bauchlage, Arme knapp über dem Boden vom Kopf bis zur Hüfte führen.', free),
  hollowHold: entry('Hollow Hold', ['upperAbs', 'lowerAbs'], ['rectusFemoris'], 3, 20, 45, 'Unterer Rücken bleibt am Boden, Arme und Beine knapp darüber halten.', { ...seconds, ...free }),
  mountainClimber: entry('Mountain Climbers', ['lowerAbs'], ['upperAbs', 'obliques', 'rectusFemoris', 'frontDelt'], 3, 30, 45, 'Im Liegestütz die Knie abwechselnd zur Brust ziehen, Hüfte bleibt unten.', { ...seconds, ...free }),
  vUp: entry('Klappmesser', ['upperAbs', 'lowerAbs'], ['rectusFemoris'], 3, 8, 15, 'Arme und Beine gleichzeitig heben, langsam senken. Leichter mit gebeugten Knien.', free),

  // Calisthenics on a bar
  invertedRow: entry('Rudern an der niedrigen Stange', ['midBack', 'lats'], ['biceps', 'rearDelt'], 3, 8, 15, 'Stange auf Hüfthöhe, Körper gerade, Brust zur Stange ziehen. Je flacher, desto schwerer.'),
  negativePullUp: entry('Negative Klimmzüge', ['lats'], ['midBack', 'biceps'], 3, 3, 6, 'Nach oben steigen oder springen, dann in etwa fünf Sekunden ablassen.', long),
  chinUp: entry('Klimmzüge im Untergriff', ['lats', 'biceps'], ['midBack', 'brachialis'], 3, 5, 10, 'Handflächen zum Gesicht, schulterbreit greifen, ohne Schwung ziehen.', long),
  deadHang: entry('Aushängen an der Stange', ['forearmInner'], ['lats'], 3, 20, 60, 'Arme gestreckt, Schultern leicht nach unten ziehen, ruhig atmen.', seconds),
  hangingLegRaise: entry('Beinheben im Hang', ['lowerAbs'], ['upperAbs', 'obliques', 'rectusFemoris', 'forearmInner'], 3, 5, 12, 'Beine gestreckt bis zur Waagerechten heben, ohne Schwung.'),
  lSit: entry('L-Sitz', ['lowerAbs'], ['rectusFemoris', 'upperAbs', 'tricepsLong'], 3, 10, 30, 'Auf Barren oder Griffen stützen, Schultern nach unten drücken, Beine waagerecht.', { ...seconds, ...skill }),
  tuckFrontLever: entry('Front Lever mit angezogenen Knien', ['lats'], ['midBack', 'upperAbs', 'lowerAbs'], 3, 8, 20, 'Arme gestreckt, Rücken waagerecht, Knie zur Brust.', { ...seconds, ...long, ...skill }),
};

const known = (key: string | null) => (key && Object.hasOwn(CATALOG, key) ? CATALOG[key] : undefined);
export const defaultRest = (exerciseId: string) => known(exerciseId)?.restSeconds ?? DEFAULT_REST;

export const catalogExercise = (id: string): Exercise => {
  const { name, unit, cue } = CATALOG[id];
  return { id, name, unit, cue, imageKey: id, parts: null };
};
export const isCatalogExercise = (id: string) => !!known(id);

/** Body parts an exercise trains. Own exercises without an entry go by their picture. */
export function trains(e: Pick<Exercise, 'id' | 'imageKey' | 'parts'>): { main: BodyPart[]; also: BodyPart[] } {
  const fixed = known(e.id);
  if (fixed) return fixed;
  if (e.parts) return { main: e.parts, also: [] };
  return known(e.imageKey) ?? { main: [], also: [] };
}

/** Whether an exercise can be done without equipment. Own exercises go by their picture, without one nothing is known. */
export const isFree = (e: Pick<Exercise, 'id' | 'imageKey'>) => (known(e.id) ?? known(e.imageKey))?.free ?? false;

export const isSkill = (id: string) => known(id)?.skill ?? false;

export interface Choice {
  exercise: Exercise;
  main: BodyPart[];
  also: BodyPart[];
}

/**
 * Exercises for the selected body parts, the most fitting first. `main` trains one of them most, `also` only helps along.
 * Without a selection everything is in `main`. `freeOnly` leaves out what needs equipment. Stored exercises win over the catalogue, as the user may have renamed them.
 */
export function choices(selected: BodyPart[], stored: Exercise[], freeOnly = false): { main: Choice[]; also: Choice[] } {
  const own = new Map(stored.map((e) => [e.id, e]));
  const all = [
    ...Object.keys(CATALOG).map((id) => own.get(id) ?? catalogExercise(id)),
    ...stored.filter((e) => !isCatalogExercise(e.id)),
  ].filter((e) => !freeOnly || isFree(e)).map((exercise) => ({ exercise, ...pick(trains(exercise)) }));
  if (!selected.length) {
    const first = (c: Choice) => (c.main.length ? BODY_PARTS.findIndex((b) => b.key === c.main[0]) : BODY_PARTS.length);
    return { main: all.sort((a, b) => first(a) - first(b)), also: [] };
  }
  const hits = (parts: BodyPart[]) => parts.filter((p) => selected.includes(p)).length;
  const share = (c: Choice) => hits(c.main) / c.main.length;
  return {
    main: all
      .filter((c) => hits(c.main))
      .sort((a, b) => hits(b.main) - hits(a.main) || share(b) - share(a) || hits(b.also) - hits(a.also)),
    also: all.filter((c) => !hits(c.main) && hits(c.also)).sort((a, b) => hits(b.also) - hits(a.also)),
  };
}
const pick = ({ main, also }: { main: BodyPart[]; also: BodyPart[] }) => ({ main, also });

/** What the exercises train together. A part in `main` is not repeated in `also`. */
export function trainedParts(planned: Exercise[]): { main: BodyPart[]; also: BodyPart[] } {
  const all = planned.map(trains);
  const main = new Set(all.flatMap((t) => t.main));
  return { main: [...main], also: [...new Set(all.flatMap((t) => t.also))].filter((k) => !main.has(k)) };
}

/** Groups and single parts that no planned exercise trains most. A group counts as trained with any of its parts. */
export function missingParts(planned: Exercise[]): BodyPart[] {
  const covered = new Set(trainedParts(planned).main);
  return BODY_PARTS.map((b) => b.key).filter((k) => !(groupOf(k)?.parts ?? [k]).some((g) => covered.has(g)));
}
