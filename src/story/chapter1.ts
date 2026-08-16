import {
  beatMatchesChoice,
  chapter1PlanMetadata,
  chapter1PlanScenes,
  choiceAsBeat,
  normalizeChoiceText,
  parsePlanBeats,
  type NormalizedPlanScene,
  type PlanBeat,
  type PlanSpeakerId,
  type RawPlanChoice,
} from './chapter1Plan';
import type {
  BackgroundId,
  CharacterDefinition,
  CharacterEmotionVariants,
  CharacterId,
  ChoiceReactionBeat,
  EndNode,
  SpeakerId,
  StageActor,
  StageDirection,
  StagePosition,
  StoryChapter,
  StoryChoice,
  StoryNode,
  StoryProgress,
} from './types';

const cast = {
  wahyu: {
    id: 'wahyu', displayName: 'Wahyu', modelId: 'yuu', modelNames: ['Yuu'],
    referenceAsset: 'assets/t pose models/yuu as wahyu mc.png',
  },
  rehan: {
    id: 'rehan', displayName: 'Rehan', modelId: 'galang', modelNames: ['Galang'],
    referenceAsset: 'assets/t pose models/galang as rehan.png',
  },
  vera: {
    id: 'vera', displayName: 'Vera', modelId: 'ayu_yuna', modelNames: ['Ayu', 'Yuna'],
    referenceAsset: 'assets/t pose models/ayu as vera.png',
  },
  febri: {
    id: 'febri', displayName: 'Febri', modelId: 'yusna', modelNames: ['Yusna'],
    referenceAsset: 'assets/t pose models/yusna as febri.png',
  },
  lala: {
    id: 'lala', displayName: 'Lala', modelId: 'yeonala_yeo', modelNames: ['Yeonala', 'Yeo'],
    referenceAsset: 'assets/t pose models/yeonala as yeo.png',
  },
  sera: {
    id: 'sera', displayName: 'Sera', modelId: 'sekar', modelNames: ['Sekar'],
    referenceAsset: 'assets/t pose models/sekar as sera.png',
  },
} as const satisfies Readonly<Record<CharacterId, CharacterDefinition>>;

const visualCharacterIds = new Set<CharacterId>(['wahyu', 'rehan', 'vera', 'febri', 'lala', 'sera']);

function isVisualCharacter(value: PlanSpeakerId): value is CharacterId {
  return visualCharacterIds.has(value as CharacterId);
}

function actor<Id extends CharacterId>(
  characterId: Id,
  position: StagePosition,
  emotionVariant: CharacterEmotionVariants[Id],
  focus = true,
): StageActor {
  return { characterId, position, emotionVariant, focus } as StageActor;
}

type LocationId = NonNullable<StageDirection['locationId']>;

interface SceneVisual {
  readonly backgroundId: BackgroundId;
  readonly locationId: LocationId;
}

function visualForScene(sequence: number): SceneVisual {
  if (sequence >= 31) return { backgroundId: 'afternoon_sky', locationId: 'school_exit' };
  if (sequence >= 27) return { backgroundId: 'school_corridor', locationId: 'corridor' };
  if (sequence >= 21) return { backgroundId: 'classroom_morning', locationId: 'classroom' };
  if (sequence >= 16) return { backgroundId: 'school_cafeteria', locationId: 'cafeteria' };
  return { backgroundId: 'classroom_morning', locationId: 'classroom' };
}

const LOCATION_ENTRY_SCENES = new Set([1, 16, 21, 27, 31]);

function cameraMotionForScene(sequence: number): StageDirection['cameraMotion'] {
  if (sequence === 1) return 'look_around';
  if (sequence === 16) return 'ambient_drift';
  if (sequence === 21) return 'drift_left';
  if (sequence === 27) return 'drift_right';
  if (sequence === 31) return 'push_in';
  return 'still';
}

function stageFor(
  sequence: number,
  actors: readonly StageActor[],
  options: { readonly teacherDeskShot?: boolean; readonly reaction?: boolean } = {},
): StageDirection {
  const visual = visualForScene(sequence);
  const teacherDeskShot = sequence === 1 && options.teacherDeskShot;
  const locationEntry = LOCATION_ENTRY_SCENES.has(sequence);
  return {
    backgroundId: teacherDeskShot ? 'classroom_teacher_desk' : visual.backgroundId,
    locationId: visual.locationId,
    actors,
    transition: options.reaction ? 'cut' : locationEntry || teacherDeskShot ? 'soft_fade' : 'cut',
    cameraMotion: options.reaction ? 'still' : locationEntry ? cameraMotionForScene(sequence) : 'still',
  };
}

function rotate<T extends readonly string[]>(values: T, ordinal: number): T[number] {
  return values[Math.abs(ordinal) % values.length] as T[number];
}

function expressionFor<Id extends CharacterId>(
  characterId: Id,
  text: string,
  cue: string,
  sequence: number,
  ordinal: number,
): CharacterEmotionVariants[Id] {
  const content = `${text} ${cue}`.toLowerCase();
  let expression: string;

  switch (characterId) {
    case 'wahyu':
      if (/canggung|malu|lala|menahan tawa|diam|\.\.\.|…/.test(content)) {
        expression = rotate(['shy_01', 'shy_02'] as const, ordinal);
      } else if (/kenapa|hah|aneh|bingung|(?:kok|emang).*\?|serius\?/.test(content)) {
        expression = rotate(['confused_01', 'confused_02'] as const, ordinal);
      } else if (/makasih|terima kasih|ayo|sip|hati-hati|hehe|wkwk|bercanda|senyum|traktir/.test(content)) {
        expression = 'warm_01';
      } else {
        expression = rotate(['neutral_01', 'neutral_02'] as const, ordinal);
      }
      break;
    case 'rehan':
      if (sequence >= 24 && /ngantuk|tidur|habis makan|menguap|pelajaran/.test(content)) {
        expression = 'sleepy_01';
      } else if (/canggung|ganggu|takut|pindah|heran|bingung|kesal|sialan|serem|gak yakin|enggak nyaman/.test(content)) {
        expression = rotate(['awkward_01', 'awkward_02'] as const, ordinal);
      } else if (/kenapa|kok|hah|loh|serius|\?/.test(content)) {
        expression = rotate(['curious_01', 'curious_02'] as const, ordinal);
      } else {
        expression = rotate(['friendly_01', 'friendly_02', 'friendly_03'] as const, ordinal);
      }
      break;
    case 'vera':
      if (/canggung|senyum tipis|salah|serius amat|kecilkan volume/.test(content)) {
        expression = rotate(['awkward_01', 'awkward_02'] as const, ordinal);
      } else if (/lala|la\b|suka|cie|waduh|takdir|malu|merah|jahil|berdua|pulang bareng|ngeh|ketahuan/.test(content)) {
        expression = rotate(['teasing_01', 'teasing_02', 'teasing_03'] as const, ordinal);
      } else {
        expression = rotate(['cheerful_01', 'cheerful_02', 'cheerful_03'] as const, ordinal);
      }
      break;
    case 'febri':
      if (/loh|waduh|hah|serius|kok bisa|\?!/.test(content)) expression = 'surprised_01';
      else if (/lala|la\b|suka|cie|merah|jodoh|pulang bareng|kesempatan|ngaku|gugup|malu/.test(content)) expression = 'teasing_01';
      else if (/tertawa|wkwk|haha|lucu|seru/.test(content)) expression = 'cheerful_01';
      else expression = 'friendly_01';
      break;
    case 'lala':
      if (/makasih|terima kasih|hati-hati/.test(content) && !/panik|kesal|marah/.test(content)) {
        expression = 'warm_01';
      } else if (/hah|panik|tersedak|uhuk|merah|kaget|[A-Z]{3,}|!{2,}/.test(`${text} ${cue}`)) {
        expression = rotate(['flustered_01', 'flustered_02'] as const, ordinal);
      } else if (/ih\b|apaan|diem|berisik|geer|jangan|kesal|ketus|stop|bukan|kalian|hmph|enggak/.test(content)) {
        expression = 'annoyed_01';
      } else if (/malu|gugup|menunduk|memalingkan|salah tingkah|i-iya|\.\.\.|…/.test(content)) {
        expression = rotate(['shy_01', 'shy_02', 'shy_03'] as const, ordinal);
      } else if (/senyum|lega|pelan/.test(content)) expression = 'warm_01';
      else expression = rotate(['neutral_01', 'neutral_02'] as const, ordinal);
      break;
    case 'sera':
      if (/hmm|kebetulan|panik|merah|saling|takdir|cuma beberapa|dari tadi/.test(content)) expression = 'teasing_01';
      else if (/halo|hati-hati|tenang|baik|senyum/.test(content)) expression = 'friendly_01';
      else expression = 'neutral_01';
      break;
  }
  return expression as CharacterEmotionVariants[Id];
}

function cleanStoryText(value: string): string {
  return value
    .replace(/\s*\(ekspresi[^)]*\)/gi, '')
    .replace(/\bdikelas\b/gi, 'di kelas')
    .replace(/\bkekelas\b/gi, 'ke kelas')
    .replace(/\bdisini\b/gi, 'di sini')
    .replace(/\bdisana\b/gi, 'di sana')
    .replace(/\bgapeduli\b/gi, 'nggak peduli')
    .replace(/\bnomer\b/gi, 'nomor')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\.{3,}/g, '…')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanBeat(beat: PlanBeat, scene: NormalizedPlanScene): PlanBeat | undefined {
  let text = cleanStoryText(beat.text);
  if (!text || /^\.+$/.test(text)) return undefined;
  if (scene.sequence === 28 && /perasaan tadi pas pelajaran bilang pengen bareng/i.test(text)) return undefined;
  if (scene.sequence === 29 && /^Enggak kok, aku pulang sendiri aja/i.test(text)) {
    text = 'Enggak kok, aku tetap nunggu dijemput aja.';
  }
  return { ...beat, text };
}

const NARRATION_PART_COUNTS: Readonly<Record<number, number>> = {
  1: 3, 5: 2, 8: 3, 9: 3, 10: 2, 13: 3, 16: 2, 17: 3,
  21: 3, 25: 3, 27: 2, 29: 2, 31: 4,
};

function splitNarration(text: string, requestedParts: number): readonly string[] {
  const sentences = text.match(/[^.!?…]+(?:[.!?…]+|$)/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [text];
  const partCount = Math.max(1, Math.min(requestedParts, sentences.length));
  const parts: string[] = [];
  let cursor = 0;
  for (let partIndex = 0; partIndex < partCount; partIndex += 1) {
    const take = Math.ceil((sentences.length - cursor) / (partCount - partIndex));
    parts.push(sentences.slice(cursor, cursor + take).join(' '));
    cursor += take;
  }
  return parts;
}

function prepareSceneBeats(scene: NormalizedPlanScene): PlanBeat[] {
  const prepared: PlanBeat[] = [];
  scene.beats.forEach((sourceBeat, sourceIndex) => {
    const cleaned = cleanBeat(sourceBeat, scene);
    if (!cleaned) return;
    const isPlanNarration = Boolean(scene.narasi?.trim()) && sourceIndex === 0 && cleaned.kind === 'narration';
    if (isPlanNarration) {
      splitNarration(cleaned.text, NARRATION_PART_COUNTS[scene.sequence] ?? 1).forEach((text) => prepared.push({ ...cleaned, text }));
    } else prepared.push(cleaned);
  });
  if (scene.sequence === 13 && scene.choices.length > 0) {
    const duplicateIndex = prepared.findIndex(
      (beat) => beat.kind === 'dialogue' && beat.speakerId === 'wahyu' && /^ayo[.!]?$/i.test(beat.text),
    );
    if (duplicateIndex >= 0) prepared.splice(duplicateIndex, 1);
  }
  return prepared;
}

function sceneLabel(sequence: number): string {
  if (sequence <= 4) return 'Teman Sebangku Baru';
  if (sequence <= 7) return 'Lingkaran Pertama';
  if (sequence <= 10) return 'Tatapan yang Tak Sengaja';
  if (sequence <= 12) return 'Kelas yang Mulai Ramai';
  if (sequence <= 15) return 'Bel Istirahat';
  if (sequence <= 20) return 'Pertemuan di Kantin';
  if (sequence <= 23) return 'Rahasia dari Kantin';
  if (sequence <= 26) return 'Pelajaran Terakhir';
  if (sequence <= 30) return 'Lorong Sepulang Sekolah';
  return 'Langit Sore Hari';
}

interface StoryNodeSpecBase { readonly id: string; readonly sequence: number; readonly stage: StageDirection }
interface TextNodeSpec extends StoryNodeSpecBase {
  readonly kind: 'narration' | 'dialogue' | 'answer'; readonly text: string; readonly speakerId?: SpeakerId;
}
interface ChoiceNodeSpec extends StoryNodeSpecBase {
  readonly kind: 'choice'; readonly scene: NormalizedPlanScene; readonly answerNodeId: string;
}
interface EndNodeSpec extends StoryNodeSpecBase { readonly kind: 'end' }
type StoryNodeSpec = TextNodeSpec | ChoiceNodeSpec | EndNodeSpec;

function stageForBeat(
  beat: PlanBeat,
  scene: NormalizedPlanScene,
  ordinal: number,
  options: { readonly teacherDeskShot?: boolean; readonly reaction?: boolean } = {},
): StageDirection {
  if (beat.kind !== 'dialogue' || !isVisualCharacter(beat.speakerId)) return stageFor(scene.sequence, [], options);
  const position: StagePosition = beat.speakerId === 'wahyu' ? 'left' : 'right';
  return stageFor(scene.sequence, [actor(
    beat.speakerId,
    position,
    expressionFor(beat.speakerId, beat.text, beat.cue, scene.sequence, ordinal),
  )], options);
}

function prepareAllSceneBeats(): readonly PlanBeat[][] {
  const all = chapter1PlanScenes.map(prepareSceneBeats);
  for (let index = 1; index < all.length; index += 1) {
    const previous = chapter1PlanScenes[index - 1];
    const correct = previous?.choices.find((choice) => choice.benar);
    const current = all[index];
    if (correct && current && beatMatchesChoice(current[0], correct.text)) current.shift();
  }
  return all;
}

const preparedSceneBeats = prepareAllSceneBeats();

function buildSpecs(): readonly (readonly StoryNodeSpec[])[] {
  return chapter1PlanScenes.map((scene, sceneIndex) => {
    const specs: StoryNodeSpec[] = [];
    const beats = preparedSceneBeats[sceneIndex] ?? [];
    beats.forEach((beat, beatIndex) => {
      specs.push({
        id: `${scene.runtimeKey}_b${String(beatIndex + 1).padStart(2, '0')}`,
        sequence: scene.sequence,
        kind: beat.kind,
        text: beat.text,
        speakerId: beat.kind === 'dialogue' ? beat.speakerId as SpeakerId : undefined,
        stage: stageForBeat(beat, scene, beatIndex, {
          teacherDeskShot: scene.sequence === 1 && beatIndex === 0 && beat.kind === 'narration',
        }),
      });
    });

    if (scene.choices.length > 0) {
      const correct = scene.choices.find((choice) => choice.benar);
      if (!correct) throw new Error(`Scene ${scene.runtimeKey} tidak memiliki jawaban benar.`);
      const answerBeat = cleanBeat(choiceAsBeat(correct.text), scene) ?? choiceAsBeat(correct.text);
      const answerNodeId = `${scene.runtimeKey}_answer`;
      specs.push({
        id: `${scene.runtimeKey}_choice`, sequence: scene.sequence, kind: 'choice', scene, answerNodeId,
        stage: stageFor(scene.sequence, [actor(
          'wahyu', 'left', expressionFor('wahyu', correct.text, correct.text, scene.sequence, specs.length),
        )]),
      });
      specs.push({
        id: answerNodeId, sequence: scene.sequence, kind: 'answer', text: answerBeat.text,
        speakerId: answerBeat.kind === 'dialogue' ? answerBeat.speakerId as SpeakerId : undefined,
        stage: stageForBeat(answerBeat, scene, specs.length),
      });
    }

    if (sceneIndex === chapter1PlanScenes.length - 1) {
      specs.push({ id: 'c1_end', sequence: scene.sequence, kind: 'end', stage: stageFor(scene.sequence, []) });
    }
    return specs;
  });
}

const sceneSpecs = buildSpecs();
const entryNodeIds = sceneSpecs.map((specs) => specs[0]?.id).filter((id): id is string => Boolean(id));

function progressFor(sequence: number, beatIndex: number, beatCount: number): StoryProgress {
  return {
    chapterIndex: 1, chapterCount: 1, sceneIndex: sequence, sceneCount: chapter1PlanMetadata.sceneCount,
    beatIndex, beatCount, sceneLabel: sceneLabel(sequence),
  };
}

function reactionBeatsFor(
  scene: NormalizedPlanScene,
  choice: RawPlanChoice,
  choiceIndex: number,
): readonly ChoiceReactionBeat[] {
  const parsed = parsePlanBeats(choice.nextDialogBeforeGameOver)
    .map((beat) => cleanBeat(beat, scene))
    .filter((beat): beat is PlanBeat => Boolean(beat));
  if (!beatMatchesChoice(parsed[0], choice.text)) parsed.unshift(choiceAsBeat(choice.text));
  return parsed.map((beat, beatIndex) => ({
    ...(beat.kind === 'dialogue'
      ? { kind: 'dialogue' as const, speakerId: beat.speakerId as SpeakerId, text: beat.text }
      : { kind: 'narration' as const, text: beat.text }),
    stage: stageForBeat(beat, scene, choiceIndex * 1000 + beatIndex, { reaction: true }),
  }));
}

function choicesFor(spec: ChoiceNodeSpec): readonly StoryChoice<string>[] {
  return spec.scene.choices.map((choice, choiceIndex) => {
    const text = cleanStoryText(normalizeChoiceText(choice.text));
    if (choice.benar) {
      return {
        id: `${spec.scene.runtimeKey}_c${choiceIndex + 1}`, text, outcome: 'correct' as const,
        next: spec.answerNodeId, reaction: { text: 'Wahyu memilih jawaban ini.', stage: spec.stage },
      };
    }
    const beats = reactionBeatsFor(spec.scene, choice, choiceIndex);
    return {
      id: `${spec.scene.runtimeKey}_c${choiceIndex + 1}`,
      text,
      outcome: 'fail' as const,
      feedback: cleanStoryText(choice.alasan ?? 'Pilihan ini mengakhiri momen.'),
      reaction: {
        text: cleanStoryText(choice.alasan ?? 'Pilihan ini mengakhiri momen.'),
        stage: beats[beats.length - 1]?.stage ?? spec.stage,
        beats,
      },
    };
  });
}

function buildNodes(): Record<string, StoryNode<string>> {
  const nodes: Record<string, StoryNode<string>> = {};
  sceneSpecs.forEach((specs, sceneIndex) => {
    const nextSceneEntry = entryNodeIds[sceneIndex + 1] ?? 'c1_end';
    specs.forEach((spec, specIndex) => {
      const progress = progressFor(spec.sequence, specIndex + 1, specs.length);
      const nextSpec = specs[specIndex + 1];
      if (spec.kind === 'choice') {
        nodes[spec.id] = {
          id: spec.id, kind: 'choice', prompt: 'Apa yang Wahyu lakukan?', choices: choicesFor(spec),
          stage: spec.stage, progress,
        };
      } else if (spec.kind === 'end') {
        nodes[spec.id] = {
          id: spec.id, kind: 'end', title: 'Hari Pertama',
          text: 'Hari pertama telah selesai. Pertemuan sederhana ini menjadi awal dari kisah Wahyu dan Lala.',
          stage: spec.stage, progress,
        };
      } else if (spec.kind === 'dialogue' || (spec.kind === 'answer' && spec.speakerId)) {
        nodes[spec.id] = {
          id: spec.id, kind: 'dialogue', speakerId: spec.speakerId as SpeakerId, text: spec.text,
          next: nextSpec?.id ?? nextSceneEntry, stage: spec.stage, progress,
        };
      } else {
        nodes[spec.id] = {
          id: spec.id, kind: 'narration', text: spec.text, next: nextSpec?.id ?? nextSceneEntry,
          stage: spec.stage, progress,
        };
      }
    });
  });
  return nodes;
}

const nodes = buildNodes();

export const chapter1NodeIds = Object.freeze(Object.keys(nodes));
export type Chapter1NodeId = string;
export const CHAPTER_1_ENTRY_NODE_ID = entryNodeIds[0] ?? 'p01_scene_1_b01';
export const chapter1EndNode = nodes.c1_end as EndNode<string>;

export const chapter1: StoryChapter<string> = {
  id: 'chapter_1',
  title: 'Chapter 1 — Day 1 Murid SMA',
  subtitle: 'Hari pertama, teman-teman baru, dan percakapan kecil yang membekas.',
  entryNodeId: CHAPTER_1_ENTRY_NODE_ID,
  cast,
  nodes,
};

export const chapter1Stats = {
  sceneCount: chapter1PlanMetadata.sceneCount,
  nodeCount: chapter1NodeIds.length,
  choiceNodeCount: chapter1PlanMetadata.choiceNodeCount,
  choiceCount: chapter1PlanMetadata.choiceCount,
  failureChoiceCount: chapter1PlanMetadata.failureChoiceCount,
  failureReactionBeatCount: chapter1PlanScenes.reduce(
    (total, scene) => total + scene.choices.filter((choice) => !choice.benar)
      .reduce((choiceTotal, choice) => choiceTotal + reactionBeatsFor(scene, choice, 0).length, 0),
    0,
  ),
} as const;
