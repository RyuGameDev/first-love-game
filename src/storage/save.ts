import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  SAVE_SCHEMA_VERSION,
  type GameSave,
  type NewGameSave,
  type PlayerSettings,
  type SaveCheckpoint,
} from "./types";

export {
  SAVE_SCHEMA_VERSION,
  type GameSave,
  type NewGameSave,
  type PlayerSettings,
  type SaveCheckpoint,
} from "./types";

export const SAVE_STORAGE_KEY = "@first-love/save/v1";

export const DEFAULT_SETTINGS: Readonly<PlayerSettings> = Object.freeze({
  hapticsEnabled: true,
  reduceMotion: false,
});

export const DEFAULT_PROGRESS: Readonly<
  Pick<
    NewGameSave,
    | "currentChapter"
    | "currentNode"
    | "checkpoint"
    | "completedChapters"
    | "wrongAttempts"
  >
> = Object.freeze({
  currentChapter: "chapter_1",
  currentNode: "c1_s1_narration",
  checkpoint: null,
  completedChapters: Object.freeze([]) as unknown as string[],
  wrongAttempts: Object.freeze({}),
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isCheckpoint = (value: unknown): value is SaveCheckpoint =>
  isRecord(value) &&
  isNonEmptyString(value.chapterId) &&
  isNonEmptyString(value.nodeId);

const isSettings = (value: unknown): value is PlayerSettings =>
  isRecord(value) &&
  typeof value.hapticsEnabled === "boolean" &&
  typeof value.reduceMotion === "boolean";

const isCompletedChapters = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isNonEmptyString);

const isWrongAttempts = (
  value: unknown,
): value is Record<string, number> => {
  if (!isRecord(value)) {
    return false;
  }

  return Object.entries(value).every(
    ([key, attempts]) =>
      key.trim().length > 0 &&
      typeof attempts === "number" &&
      Number.isSafeInteger(attempts) &&
      attempts >= 0,
  );
};

const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length > 0 &&
  Number.isFinite(Date.parse(value));

/**
 * Runtime guard for data crossing the AsyncStorage boundary. Unknown schema
 * versions intentionally fail validation so a future migration can handle them.
 */
export const isGameSave = (value: unknown): value is GameSave => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    value.schemaVersion === SAVE_SCHEMA_VERSION &&
    isNonEmptyString(value.currentChapter) &&
    isNonEmptyString(value.currentNode) &&
    (value.checkpoint === null || isCheckpoint(value.checkpoint)) &&
    isCompletedChapters(value.completedChapters) &&
    isWrongAttempts(value.wrongAttempts) &&
    isSettings(value.settings) &&
    isIsoDate(value.updatedAt)
  );
};

const cloneSave = (save: GameSave): GameSave => ({
  ...save,
  checkpoint: save.checkpoint ? { ...save.checkpoint } : null,
  completedChapters: [...save.completedChapters],
  wrongAttempts: { ...save.wrongAttempts },
  settings: { ...save.settings },
});

export const createDefaultSave = (): GameSave => ({
  schemaVersion: SAVE_SCHEMA_VERSION,
  currentChapter: DEFAULT_PROGRESS.currentChapter,
  currentNode: DEFAULT_PROGRESS.currentNode,
  checkpoint: null,
  completedChapters: [],
  wrongAttempts: {},
  settings: { ...DEFAULT_SETTINGS },
  updatedAt: new Date().toISOString(),
});

export interface RestartChapterSaveOptions {
  chapterId: string;
  entryNodeId: string;
  /** Stable node IDs owned by the chapter, used to clear only its attempts. */
  nodeIds: readonly string[];
  /**
   * Keep another chapter's active node/checkpoint when this is a menu-only
   * reset. Omit when the reset is immediately followed by opening the chapter.
   */
  preserveActiveChapter?: boolean;
}

/**
 * A stored profile can exist only to retain player settings, so the presence
 * of a save object alone does not mean a chapter can be continued.
 */
export const hasChapterProgress = (
  save: GameSave | null,
  options: RestartChapterSaveOptions,
): boolean => {
  if (!save) return false;

  if (save.completedChapters.includes(options.chapterId)) return true;
  if (save.checkpoint?.chapterId === options.chapterId) return true;
  if (
    save.currentChapter === options.chapterId &&
    save.currentNode !== options.entryNodeId
  ) {
    return true;
  }

  const chapterNodeIds = new Set(options.nodeIds);
  return Object.keys(save.wrongAttempts).some((attemptKey) => {
    const separatorIndex = attemptKey.indexOf(":");
    const nodeId = separatorIndex >= 0
      ? attemptKey.slice(0, separatorIndex)
      : attemptKey;
    return chapterNodeIds.has(nodeId);
  });
};

/**
 * Creates a save for restarting one chapter without treating it as a global
 * profile reset. Player settings and progress belonging to other chapters are
 * retained, while this chapter's completion, checkpoint, and failed-choice
 * counters are cleared.
 */
export const createChapterRestartSave = (
  previous: GameSave | null,
  options: RestartChapterSaveOptions,
): GameSave => {
  const base = previous ?? createDefaultSave();
  const chapterNodeIds = new Set(options.nodeIds);
  const shouldActivateChapter =
    !options.preserveActiveChapter || base.currentChapter === options.chapterId;
  const retainedCheckpoint = options.preserveActiveChapter &&
    base.checkpoint?.chapterId !== options.chapterId
    ? base.checkpoint
      ? { ...base.checkpoint }
      : null
    : null;
  const wrongAttempts = Object.fromEntries(
    Object.entries(base.wrongAttempts).filter(([attemptKey]) => {
      const separatorIndex = attemptKey.indexOf(":");
      const nodeId = separatorIndex >= 0
        ? attemptKey.slice(0, separatorIndex)
        : attemptKey;
      return !chapterNodeIds.has(nodeId);
    }),
  );

  return {
    ...base,
    // Menu-only reset can preserve another chapter's active pointer.
    currentChapter: shouldActivateChapter ? options.chapterId : base.currentChapter,
    currentNode: shouldActivateChapter ? options.entryNodeId : base.currentNode,
    checkpoint: retainedCheckpoint,
    completedChapters: base.completedChapters.filter(
      (chapterId) => chapterId !== options.chapterId,
    ),
    wrongAttempts,
    settings: { ...base.settings },
    updatedAt: new Date().toISOString(),
  };
};

/** Returns null when there is no save, the JSON is corrupt, or the schema is unsupported. */
export const loadGameSave = async (): Promise<GameSave | null> => {
  const serialized = await AsyncStorage.getItem(SAVE_STORAGE_KEY);

  if (serialized === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(serialized);
    return isGameSave(parsed) ? cloneSave(parsed) : null;
  } catch {
    return null;
  }
};

/** Validates before writing and refreshes updatedAt. */
export const saveGame = async (
  save: GameSave | NewGameSave,
): Promise<GameSave> => {
  const candidate: GameSave = {
    ...save,
    schemaVersion: SAVE_SCHEMA_VERSION,
    checkpoint: save.checkpoint ? { ...save.checkpoint } : null,
    completedChapters: [...save.completedChapters],
    wrongAttempts: { ...save.wrongAttempts },
    settings: { ...save.settings },
    updatedAt: new Date().toISOString(),
  };

  if (!isGameSave(candidate)) {
    throw new TypeError("Cannot save invalid game data.");
  }

  await AsyncStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(candidate));
  return cloneSave(candidate);
};

export const clearGameSave = async (): Promise<void> => {
  await AsyncStorage.removeItem(SAVE_STORAGE_KEY);
};
