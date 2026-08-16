import chapter1PlanJson from "../../planstories/chapter1.json";

/**
 * Typed, read-only access to the hand-authored Chapter 1 plan.
 *
 * The plan intentionally remains outside the runtime story folder so it is
 * pleasant to edit by hand. This adapter accepts nested scene groups and
 * duplicate display IDs; the runtime compiler assigns its own stable IDs.
 */

export type PlanSpeakerId =
  | "wahyu"
  | "rehan"
  | "vera"
  | "febri"
  | "lala"
  | "sera"
  | "guru"
  | "penjual"
  | "murid_murid";

export interface PlanDialogueBeat {
  readonly kind: "dialogue";
  readonly speakerId: PlanSpeakerId;
  readonly text: string;
  /** Original paragraph, retained for deterministic expression direction. */
  readonly cue: string;
}

export interface PlanNarrationBeat {
  readonly kind: "narration";
  readonly text: string;
  readonly cue: string;
}

export type PlanBeat = PlanDialogueBeat | PlanNarrationBeat;

export interface RawPlanChoice {
  readonly text: string;
  readonly benar: boolean;
  readonly alasan?: string;
  readonly nextDialogBeforeGameOver?: string;
}

export interface RawPlanScene {
  readonly id: number;
  readonly narasi?: string;
  readonly dialog?: string;
  readonly penjelasan?: string;
  readonly backgroundAndScene?: string;
  readonly pilihan?: readonly (RawPlanChoice | null)[];
}

interface RawPlanChapter {
  readonly judul: string;
  readonly rulesAgent?: string;
  readonly adegan: readonly (RawPlanScene | readonly unknown[])[];
}

export interface NormalizedPlanScene extends RawPlanScene {
  /** One-based narrative order after recursively flattening `adegan`. */
  readonly sequence: number;
  /** Unique even when the author intentionally repeats a display ID. */
  readonly runtimeKey: string;
  readonly beats: readonly PlanBeat[];
  readonly choices: readonly RawPlanChoice[];
}

const SPEAKER_ALIASES: ReadonlyArray<readonly [RegExp, PlanSpeakerId]> = [
  [/^(?:kamu|wahyu)\b/i, "wahyu"],
  [/^rehan\b/i, "rehan"],
  [/^vera\b/i, "vera"],
  [/^febri\b/i, "febri"],
  [/^lala\b/i, "lala"],
  [/^sera\b/i, "sera"],
  [/^guru\b/i, "guru"],
  [/^penjual\b/i, "penjual"],
  [/^murid(?:-murid)?\b/i, "murid_murid"],
];

const SPEAKER_LABELS: Readonly<Record<PlanSpeakerId, string>> = {
  wahyu: "Wahyu",
  rehan: "Rehan",
  vera: "Vera",
  febri: "Febri",
  lala: "Lala",
  sera: "Sera",
  guru: "Guru",
  penjual: "Penjual",
  murid_murid: "Murid-murid",
};

function repairEncoding(value: string): string {
  return value
    .replaceAll("â€”", "—")
    .replaceAll("â€“", "–")
    .replaceAll("â€¦", "…")
    .replaceAll("ðŸ¤­", "🤭")
    .replaceAll("Â", "");
}

function cleanWhitespace(value: string): string {
  return repairEncoding(value)
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,!?])/g, "$1")
    .replace(/\.{4,}/g, "…")
    .trim();
}

function sentenceCaseAction(value: string): string {
  const cleaned = cleanWhitespace(value)
    .replace(/^\*\*|\*\*$/g, "")
    .replace(/^\((.*)\)$/s, "$1")
    .replace(/[.]+$/, "")
    .trim();
  if (!cleaned) return "";
  return `${cleaned.charAt(0).toUpperCase()}${cleaned.slice(1)}.`;
}

function speakerFromPrefix(prefix: string): PlanSpeakerId | undefined {
  return SPEAKER_ALIASES.find(([pattern]) => pattern.test(prefix.trim()))?.[1];
}

function stripOuterQuote(value: string): string {
  let result = cleanWhitespace(value)
    .replace(/^[.\s]+/, "")
    .replace(/[.\s]+$/, (match) => (match.includes("'") || match.includes('"') ? match : ""))
    .trim();

  // A handful of hand-authored lines end in `.''` or `.'`; peel punctuation
  // around the quote without touching apostrophes inside colloquial words.
  result = result.replace(/^["']+/, "").replace(/["']+[.]?$/, "").trim();
  return result;
}

function actionNarration(speakerId: PlanSpeakerId, action: string): string {
  const label = SPEAKER_LABELS[speakerId];
  const sentence = sentenceCaseAction(action);
  if (!sentence) return "";
  return `${label} ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`;
}

function parseParagraph(paragraph: string): readonly PlanBeat[] {
  const cue = cleanWhitespace(paragraph);
  if (!cue || /^\.+$/.test(cue)) return [];

  const colonIndex = cue.indexOf(":");
  if (colonIndex < 0) {
    return [{ kind: "narration", text: cue, cue }];
  }

  const prefix = cue.slice(0, colonIndex).trim();
  const speakerId = speakerFromPrefix(prefix);
  if (!speakerId) {
    return [{ kind: "narration", text: cue, cue }];
  }

  let speech = stripOuterQuote(cue.slice(colonIndex + 1));
  if (!speech) return [];

  const beats: PlanBeat[] = [];
  const prefixWithoutName = prefix
    .replace(/^(?:kamu|wahyu|rehan|vera|febri|lala|sera|guru|penjual|murid(?:-murid)?)\s*/i, "")
    .replace(/^\((.*)\)$/s, "$1")
    .trim();

  // A descriptive prefix such as "Febri tertawa kecil: 'Waduh'" provides a
  // short acting beat before the spoken line. Parenthetical camera cues are
  // kept in `cue` for expression selection but do not need their own bubble.
  if (prefixWithoutName && !/^\(.*\)$/.test(prefixWithoutName)) {
    const narration = actionNarration(speakerId, prefixWithoutName);
    if (narration) beats.push({ kind: "narration", text: narration, cue });
  }

  const actionOnly = speech.match(/^\*\*(.+?)\*\*$/s);
  if (actionOnly?.[1]) {
    const narration = actionNarration(speakerId, actionOnly[1]);
    if (narration) beats.push({ kind: "narration", text: narration, cue });
    return beats;
  }

  speech = speech
    .replace(/\*\*([^*]+)\*\*/g, (_match, action: string) => sentenceCaseAction(action).replace(/[.]$/, ""))
    .replace(/\s+/g, " ")
    .trim();
  if (!speech) return beats;

  beats.push({ kind: "dialogue", speakerId, text: speech, cue });
  return beats;
}

export function parsePlanBeats(value: string | undefined): readonly PlanBeat[] {
  if (!value?.trim()) return [];
  return repairEncoding(value)
    .split(/\n\s*\n/g)
    .flatMap(parseParagraph);
}

function flattenScenes(items: readonly unknown[], target: RawPlanScene[]): void {
  items.forEach((item) => {
    if (Array.isArray(item)) {
      flattenScenes(item, target);
      return;
    }
    if (typeof item === "object" && item !== null) {
      target.push(item as RawPlanScene);
    }
  });
}

function runtimeKeyFor(sequence: number, displayId: number, duplicateIndex: number): string {
  const suffix = duplicateIndex === 0 ? "" : String.fromCharCode(97 + duplicateIndex);
  return `p${String(sequence).padStart(2, "0")}_scene_${displayId}${suffix}`;
}

export function normalizeChoiceText(value: string): string {
  return cleanWhitespace(value)
    .replace(/^\d+\.\s*/, "")
    .replace(/^["']+|["']+$/g, "")
    .trim();
}

export function choiceAsBeat(choiceText: string): PlanBeat {
  const text = normalizeChoiceText(choiceText);
  const quoted = text.match(/(?:^|:)\s*["'](.+)["']$/s);
  if (quoted?.[1]) {
    return { kind: "dialogue", speakerId: "wahyu", text: cleanWhitespace(quoted[1]), cue: text };
  }
  if (/^\(.*\)$/.test(text)) {
    return {
      kind: "narration",
      text: `Wahyu ${sentenceCaseAction(text).charAt(0).toLowerCase()}${sentenceCaseAction(text).slice(1)}`,
      cue: text,
    };
  }
  if (/^(?:langsung|tetap|fokus|jalan|sengaja|ikut|diam|pasang|tunggu)\b/i.test(text)) {
    return { kind: "narration", text: `Wahyu ${text.charAt(0).toLowerCase()}${text.slice(1)}.`, cue: text };
  }
  return { kind: "dialogue", speakerId: "wahyu", text, cue: text };
}

export function beatMatchesChoice(beat: PlanBeat | undefined, choiceText: string): boolean {
  if (!beat) return false;
  const simplify = (value: string) => normalizeChoiceText(value)
    .toLowerCase()
    .replace(/^wahyu\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const expected = simplify(choiceText);
  const actual = simplify(beat.text);
  if (!expected || !actual) return false;
  if (actual.includes(expected) || expected.includes(actual)) return true;
  const expectedTokens = new Set(expected.split(/\s+/).filter((token) => token.length > 1));
  const actualTokens = new Set(actual.split(/\s+/).filter((token) => token.length > 1));
  const shared = [...expectedTokens].filter((token) => actualTokens.has(token)).length;
  return shared / Math.max(1, Math.min(expectedTokens.size, actualTokens.size)) >= 0.68;
}

const rawPlan = chapter1PlanJson as unknown as RawPlanChapter;
const flattened: RawPlanScene[] = [];
flattenScenes(rawPlan.adegan, flattened);
const duplicateCount = new Map<number, number>();

export const chapter1PlanScenes: readonly NormalizedPlanScene[] = flattened.map((scene, index) => {
  const seen = duplicateCount.get(scene.id) ?? 0;
  duplicateCount.set(scene.id, seen + 1);
  const narrationBeats = scene.narasi?.trim()
    ? [{ kind: "narration", text: cleanWhitespace(scene.narasi), cue: cleanWhitespace(scene.narasi) } as const]
    : [];
  return {
    ...scene,
    sequence: index + 1,
    runtimeKey: runtimeKeyFor(index + 1, scene.id, seen),
    beats: [...narrationBeats, ...parsePlanBeats(scene.dialog)],
    choices: (scene.pilihan ?? []).filter((choice): choice is RawPlanChoice => choice !== null),
  };
});

export const chapter1PlanMetadata = {
  title: repairEncoding(rawPlan.judul),
  rules: repairEncoding(rawPlan.rulesAgent ?? ""),
  sceneCount: chapter1PlanScenes.length,
  choiceNodeCount: chapter1PlanScenes.filter((scene) => scene.choices.length > 0).length,
  choiceCount: chapter1PlanScenes.reduce((total, scene) => total + scene.choices.length, 0),
  failureChoiceCount: chapter1PlanScenes.reduce(
    (total, scene) => total + scene.choices.filter((choice) => !choice.benar).length,
    0,
  ),
} as const;
