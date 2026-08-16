import type { ImageSourcePropType } from "react-native";
import type { CharacterId, SpeakerId } from "./story/types";

export type { CharacterId } from "./story/types";

export const backgrounds = {
  classroomTeacherDesk: require("../assets/generated/backgrounds/classroom-teacher-desk-anime-day-v1.png"),
  schoolGateMorning: require("../assets/generated/backgrounds/school-courtyard-anime-day-v2.png"),
  classroomMorning: require("../assets/generated/backgrounds/classroom-anime-day-v2.png"),
  schoolCafeteria: require("../assets/generated/backgrounds/school-cafeteria-anime-day-v1.png"),
  schoolCorridor: require("../assets/generated/backgrounds/school-corridor-anime-day-v1.png"),
  afternoonSky: require("../assets/generated/backgrounds/afternoon-sky-anime-v1.png"),
} satisfies Record<string, ImageSourcePropType>;

/** Full head-to-toe key art reserved for the opening composition. */
export const homeSprites = {
  wahyu: require("../assets/generated/characters/home/wahyu_full.png"),
  lala: require("../assets/generated/characters/home/lala_full.png"),
} satisfies Record<string, ImageSourcePropType>;

export const sprites = {
  wahyu: {
    neutral_01: require("../assets/generated/characters/wahyu/neutral_01.png"),
    neutral_02: require("../assets/generated/characters/wahyu/neutral_02.png"),
    confused_01: require("../assets/generated/characters/wahyu/confused_01.png"),
    confused_02: require("../assets/generated/characters/wahyu/confused_02.png"),
    shy_01: require("../assets/generated/characters/wahyu/shy_01.png"),
    shy_02: require("../assets/generated/characters/wahyu/shy_02.png"),
    warm_01: require("../assets/generated/characters/wahyu/warm_01.png"),
  },
  rehan: {
    friendly_01: require("../assets/generated/characters/rehan/friendly_01.png"),
    friendly_02: require("../assets/generated/characters/rehan/friendly_02.png"),
    friendly_03: require("../assets/generated/characters/rehan/friendly_03.png"),
    curious_01: require("../assets/generated/characters/rehan/curious_01.png"),
    curious_02: require("../assets/generated/characters/rehan/curious_02.png"),
    awkward_01: require("../assets/generated/characters/rehan/awkward_01.png"),
    awkward_02: require("../assets/generated/characters/rehan/awkward_02.png"),
    sleepy_01: require("../assets/generated/characters/rehan/sleepy_01.png"),
  },
  vera: {
    cheerful_01: require("../assets/generated/characters/vera/cheerful_01.png"),
    cheerful_02: require("../assets/generated/characters/vera/cheerful_02.png"),
    cheerful_03: require("../assets/generated/characters/vera/cheerful_03.png"),
    teasing_01: require("../assets/generated/characters/vera/teasing_01.png"),
    teasing_02: require("../assets/generated/characters/vera/teasing_02.png"),
    teasing_03: require("../assets/generated/characters/vera/teasing_03.png"),
    awkward_01: require("../assets/generated/characters/vera/awkward_01.png"),
    awkward_02: require("../assets/generated/characters/vera/awkward_02.png"),
  },
  febri: {
    friendly_01: require("../assets/generated/characters/febri/friendly_01.png"),
    cheerful_01: require("../assets/generated/characters/febri/cheerful_01.png"),
    teasing_01: require("../assets/generated/characters/febri/teasing_01.png"),
    surprised_01: require("../assets/generated/characters/febri/surprised_01.png"),
  },
  lala: {
    neutral_01: require("../assets/generated/characters/lala/neutral_01.png"),
    neutral_02: require("../assets/generated/characters/lala/neutral_02.png"),
    shy_01: require("../assets/generated/characters/lala/shy_01.png"),
    shy_02: require("../assets/generated/characters/lala/shy_02.png"),
    shy_03: require("../assets/generated/characters/lala/shy_03.png"),
    flustered_01: require("../assets/generated/characters/lala/flustered_01.png"),
    flustered_02: require("../assets/generated/characters/lala/flustered_02.png"),
    annoyed_01: require("../assets/generated/characters/lala/annoyed_01.png"),
    warm_01: require("../assets/generated/characters/lala/warm_01.png"),
  },
  sera: {
    neutral_01: require("../assets/generated/characters/sera/neutral_01.png"),
    friendly_01: require("../assets/generated/characters/sera/friendly_01.png"),
    teasing_01: require("../assets/generated/characters/sera/teasing_01.png"),
  },
} as const;

export type ExpressionVariant<C extends CharacterId = CharacterId> = keyof (typeof sprites)[C];

export const characterNames: Record<SpeakerId, string> = {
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

export function getSprite(character: CharacterId, expressionVariant: string): ImageSourcePropType | undefined {
  const collection = sprites[character] as Record<string, ImageSourcePropType>;
  return collection[expressionVariant];
}

/**
 * Every bitmap that can be presented during Chapter 1.
 *
 * Keep this list derived from the runtime maps so adding a new expression to
 * `sprites` automatically includes it in the chapter preload gate.
 */
export const chapter1ImageModules = [
  ...Object.values(backgrounds),
  ...Object.values(homeSprites),
  ...Object.values(sprites).flatMap((characterSprites) => Object.values(characterSprites)),
] as number[];

/**
 * Small native-decode working set used before StoryScreen is mounted.
 *
 * `Asset.loadAsync` prepares every Chapter 1 file on disk. Decoding all 39
 * large transparent portraits into RAM at once would be wasteful on smaller
 * phones, so the hidden native Image warm-up walks only the opening/first-use
 * set sequentially. CharacterStage then decode-gates every later expression.
 */
export const chapter1NativeWarmupModules = [
  backgrounds.classroomTeacherDesk,
  backgrounds.classroomMorning,
  backgrounds.schoolCafeteria,
  backgrounds.schoolCorridor,
  backgrounds.afternoonSky,
  sprites.wahyu.neutral_01,
  sprites.lala.shy_01,
  sprites.rehan.curious_02,
  sprites.rehan.friendly_03,
  sprites.wahyu.neutral_02,
  sprites.wahyu.shy_01,
  sprites.vera.cheerful_01,
] as number[];
