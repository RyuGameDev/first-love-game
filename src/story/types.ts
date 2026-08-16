/**
 * Shared, serialisable types for the visual-novel story graph.
 *
 * Keep this module free of React Native imports. Story data can consequently be
 * validated, tested and persisted without booting the UI.
 */

export type ChapterId = 'chapter_1';

export type CharacterId =
  | 'wahyu'
  | 'rehan'
  | 'vera'
  | 'febri'
  | 'lala'
  | 'sera';

/** Dialogue-only roles can speak without receiving a generated portrait. */
export type SpeakerId = CharacterId | 'guru' | 'penjual' | 'murid_murid';

export type CharacterModelId =
  | 'yuu'
  | 'galang'
  | 'ayu_yuna'
  | 'yusna'
  | 'yeonala_yeo'
  | 'sekar';

export interface CharacterDefinition {
  readonly id: CharacterId;
  readonly displayName: string;
  /** Stable visual identity; expression art must retain this model's face. */
  readonly modelId: CharacterModelId;
  readonly modelNames: readonly string[];
  readonly referenceAsset: string;
}

export type Emotion =
  | 'neutral'
  | 'friendly'
  | 'curious'
  | 'cheerful'
  | 'teasing'
  | 'shy'
  | 'flustered'
  | 'confused'
  | 'awkward'
  | 'reserved'
  | 'warm'
  | 'surprised'
  | 'calm'
  | 'sleepy'
  | 'annoyed';

export type EmotionVariantNumber = '01' | '02' | '03';

/**
 * An expression always names a concrete deterministic asset variant, never a
 * bare emotion. Examples: `friendly_01`, `cheerful_03`, `shy_02`.
 */
export type EmotionVariant = `${Emotion}_${EmotionVariantNumber}`;

/** Concrete expression sprites generated for each stable character model. */
export const CHARACTER_EMOTION_VARIANTS = {
  wahyu: ['neutral_01', 'neutral_02', 'confused_01', 'confused_02', 'shy_01', 'shy_02', 'warm_01'],
  rehan: [
    'friendly_01',
    'friendly_02',
    'friendly_03',
    'curious_01',
    'curious_02',
    'awkward_01',
    'awkward_02',
    'sleepy_01',
  ],
  vera: [
    'cheerful_01',
    'cheerful_02',
    'cheerful_03',
    'teasing_01',
    'teasing_02',
    'teasing_03',
    'awkward_01',
    'awkward_02',
  ],
  febri: ['friendly_01', 'cheerful_01', 'teasing_01', 'surprised_01'],
  lala: [
    'neutral_01',
    'neutral_02',
    'shy_01',
    'shy_02',
    'shy_03',
    'flustered_01',
    'flustered_02',
    'annoyed_01',
    'warm_01',
  ],
  sera: ['neutral_01', 'friendly_01', 'teasing_01'],
} as const satisfies Readonly<Record<CharacterId, readonly EmotionVariant[]>>;

export type CharacterEmotionVariants = {
  readonly [Id in CharacterId]: (typeof CHARACTER_EMOTION_VARIANTS)[Id][number];
};

export type StagePosition =
  | 'far_left'
  | 'left'
  | 'center'
  | 'right'
  | 'far_right';

export type StageActor = {
  readonly [Id in CharacterId]: {
    readonly characterId: Id;
    readonly position: StagePosition;
    readonly emotionVariant: CharacterEmotionVariants[Id];
    readonly focus?: boolean;
    /** Larger numbers render in front when sprites overlap. */
    readonly layer?: number;
  };
}[CharacterId];

export type BackgroundId =
  | 'classroom_teacher_desk'
  | 'classroom_morning'
  | 'school_cafeteria'
  | 'school_corridor'
  | 'afternoon_sky'
  | 'school_gate_morning';

export interface StageDirection {
  readonly backgroundId: BackgroundId;
  /** Semantic place used for retry checkpoints; multiple camera shots may share it. */
  readonly locationId?: 'classroom' | 'cafeteria' | 'corridor' | 'school_exit';
  readonly actors: readonly StageActor[];
  /** Optional direction for transitions; the renderer may reduce motion. */
  readonly transition?: 'cut' | 'crossfade' | 'soft_fade';
  /** Subtle camera acting for backgrounds. Never changes story state. */
  readonly cameraMotion?:
    | 'still'
    | 'ambient_drift'
    | 'look_around'
    | 'drift_left'
    | 'drift_right'
    | 'push_in';
}

export interface StoryProgress {
  readonly chapterIndex: 1;
  readonly chapterCount: 1;
  readonly sceneIndex: number;
  readonly sceneCount: number;
  readonly beatIndex: number;
  readonly beatCount: number;
  readonly sceneLabel: string;
}

export interface BaseStoryNode<NodeId extends string = string> {
  readonly id: NodeId;
  readonly stage: StageDirection;
  readonly progress: StoryProgress;
}

export interface NarrationNode<NodeId extends string = string>
  extends BaseStoryNode<NodeId> {
  readonly kind: 'narration';
  readonly text: string;
  readonly next: NodeId;
}

export interface DialogueNode<NodeId extends string = string>
  extends BaseStoryNode<NodeId> {
  readonly kind: 'dialogue';
  readonly speakerId: SpeakerId;
  readonly text: string;
  readonly next: NodeId;
}

export interface NarrationChoiceReactionBeat {
  readonly kind: 'narration';
  readonly text: string;
  readonly stage: StageDirection;
}

export interface DialogueChoiceReactionBeat {
  readonly kind: 'dialogue';
  /** Tracks the chapter's dialogue speaker type, including future nonvisual roles. */
  readonly speakerId: DialogueNode['speakerId'];
  readonly text: string;
  readonly stage: StageDirection;
}

/**
 * A failed answer can play a short, authored sequence before Game Over. Every
 * beat owns its stage so expressions can change without creating throwaway
 * graph nodes. Dialogue beats additionally identify the one visible speaker.
 */
export type ChoiceReactionBeat =
  | NarrationChoiceReactionBeat
  | DialogueChoiceReactionBeat;

export interface ChoiceReaction {
  /** Legacy/fallback narration used by chapters that predate ordered beats. */
  readonly text: string;
  /** Legacy/fallback stage, also used behind the final Game Over overlay. */
  readonly stage: StageDirection;
  /** Ordered dialogue/narration shown before the stable Game Over screen. */
  readonly beats?: readonly ChoiceReactionBeat[];
}

export interface CorrectChoice<NodeId extends string = string> {
  readonly id: string;
  readonly text: string;
  readonly outcome: 'correct';
  readonly next: NodeId;
  readonly reaction: ChoiceReaction;
}

export interface FailedChoice {
  readonly id: string;
  readonly text: string;
  readonly outcome: 'fail';
  readonly feedback: string;
  readonly reaction: ChoiceReaction;
}

export type StoryChoice<NodeId extends string = string> =
  | CorrectChoice<NodeId>
  | FailedChoice;

export interface ChoiceNode<NodeId extends string = string>
  extends BaseStoryNode<NodeId> {
  readonly kind: 'choice';
  readonly prompt: string;
  readonly choices: readonly StoryChoice<NodeId>[];
}

export interface EndNode<NodeId extends string = string>
  extends BaseStoryNode<NodeId> {
  readonly kind: 'end';
  readonly title: string;
  readonly text: string;
}

export type StoryNode<NodeId extends string = string> =
  | NarrationNode<NodeId>
  | DialogueNode<NodeId>
  | ChoiceNode<NodeId>
  | EndNode<NodeId>;

export interface StoryChapter<NodeId extends string = string> {
  readonly id: ChapterId;
  readonly title: string;
  readonly subtitle: string;
  readonly entryNodeId: NodeId;
  readonly cast: Readonly<Record<CharacterId, CharacterDefinition>>;
  readonly nodes: Readonly<Record<NodeId, StoryNode<NodeId>>>;
}

export interface StoryHistoryEntry {
  readonly nodeId: string;
  readonly choiceId?: string;
  readonly outcome?: 'correct' | 'fail';
}

interface StoryStateBase {
  readonly chapterId: ChapterId;
  readonly currentNodeId: string;
  /** First node of the current background/location; retry returns here. */
  readonly checkpointNodeId: string;
  readonly history: readonly StoryHistoryEntry[];
}

export interface ReadingStoryState extends StoryStateBase {
  readonly phase: 'reading';
}

export interface FailedChoiceResultState extends StoryStateBase {
  readonly phase: 'choice_result';
  readonly choiceNodeId: string;
  readonly selectedChoiceId: string;
  readonly outcome: 'fail';
  readonly reaction: ChoiceReaction;
  /** Zero-based active beat; `beats.length` means the Game Over card is ready. */
  readonly reactionBeatIndex: number;
  readonly feedback: string;
}

export interface CompletedStoryState extends StoryStateBase {
  readonly phase: 'completed';
}

export type StoryState =
  | ReadingStoryState
  | FailedChoiceResultState
  | CompletedStoryState;

export type StoryAction =
  | { readonly type: 'START' }
  | {
      readonly type: 'ADVANCE';
      /** Guards against two taps queued from the same rendered beat. */
      readonly expectedNodeId?: string;
      readonly expectedPhase?: StoryState['phase'];
      /** Choice-result nodes keep one node ID, so their beat needs its own guard. */
      readonly expectedReactionBeatIndex?: number;
    }
  | {
      readonly type: 'SELECT_CHOICE';
      readonly choiceId: string;
      /** Guards against two taps queued from the same rendered choice. */
      readonly expectedNodeId?: string;
      readonly expectedPhase?: StoryState['phase'];
    }
  | { readonly type: 'RETRY_CHECKPOINT' }
  | { readonly type: 'RESTORE'; readonly savedNodeId: unknown };

export interface SavedStoryProgress {
  readonly chapterId: ChapterId;
  readonly nodeId: string;
}
