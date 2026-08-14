export const SAVE_SCHEMA_VERSION = 1 as const;

export interface SaveCheckpoint {
  chapterId: string;
  nodeId: string;
}

export interface PlayerSettings {
  hapticsEnabled: boolean;
  reduceMotion: boolean;
}

export interface GameSave {
  schemaVersion: typeof SAVE_SCHEMA_VERSION;
  currentChapter: string;
  currentNode: string;
  checkpoint: SaveCheckpoint | null;
  completedChapters: string[];
  /** Number of failed choices, keyed by a stable node/choice identifier. */
  wrongAttempts: Record<string, number>;
  settings: PlayerSettings;
  updatedAt: string;
}

export type NewGameSave = Omit<GameSave, "schemaVersion" | "updatedAt">;
