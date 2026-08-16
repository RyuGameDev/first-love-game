import {
  CHARACTER_EMOTION_VARIANTS,
  type CharacterId,
  type SavedStoryProgress,
  type StageDirection,
  type StoryChapter,
  type StoryNode,
} from './types';

export type StoryValidationCode =
  | 'missing_entry'
  | 'node_id_mismatch'
  | 'blank_text'
  | 'missing_next'
  | 'empty_choices'
  | 'duplicate_choice_id'
  | 'missing_correct_choice'
  | 'multiple_correct_choices'
  | 'missing_fail_choice'
  | 'blank_feedback'
  | 'empty_reaction_beats'
  | 'missing_dialogue_speaker_actor'
  | 'missing_reaction_speaker_actor'
  | 'unknown_actor'
  | 'duplicate_actor'
  | 'invalid_expression_variant'
  | 'invalid_progress'
  | 'duplicate_progress_beat'
  | 'inconsistent_beat_count'
  | 'unreachable_node'
  | 'unreachable_end';

export interface StoryValidationIssue {
  readonly severity: 'error' | 'warning';
  readonly code: StoryValidationCode;
  readonly path: string;
  readonly message: string;
}

export interface StoryValidationResult {
  readonly valid: boolean;
  readonly issues: readonly StoryValidationIssue[];
  readonly reachableNodeCount: number;
  readonly totalNodeCount: number;
}

function hasOwn(object: object, key: PropertyKey): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isNonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateStage(
  chapter: StoryChapter<string>,
  stage: StageDirection,
  path: string,
  issues: StoryValidationIssue[],
): void {
  const seenActors = new Set<CharacterId>();

  stage.actors.forEach((stageActor, actorIndex) => {
    const actorPath = `${path}.actors[${actorIndex}]`;
    const characterId = stageActor.characterId;

    if (!hasOwn(chapter.cast, characterId)) {
      issues.push({
        severity: 'error',
        code: 'unknown_actor',
        path: `${actorPath}.characterId`,
        message: `Aktor "${characterId}" tidak terdaftar di cast chapter.`,
      });
      return;
    }

    if (seenActors.has(characterId)) {
      issues.push({
        severity: 'error',
        code: 'duplicate_actor',
        path: actorPath,
        message: `Aktor "${characterId}" muncul lebih dari sekali di stage yang sama.`,
      });
    }
    seenActors.add(characterId);

    const allowedVariants = CHARACTER_EMOTION_VARIANTS[characterId];
    if (!(allowedVariants as readonly string[]).includes(stageActor.emotionVariant)) {
      issues.push({
        severity: 'error',
        code: 'invalid_expression_variant',
        path: `${actorPath}.emotionVariant`,
        message: `Varian "${stageActor.emotionVariant}" tidak tersedia untuk ${characterId}.`,
      });
    }
  });
}

function getNextNodeIds<NodeId extends string>(
  node: StoryNode<NodeId>,
): readonly NodeId[] {
  if (node.kind === 'narration' || node.kind === 'dialogue') {
    return [node.next];
  }

  if (node.kind === 'choice') {
    return node.choices.flatMap((choice) =>
      choice.outcome === 'correct' ? [choice.next] : [],
    );
  }

  return [];
}

/**
 * Performs runtime checks in addition to the compile-time `satisfies` checks in
 * chapter files. Errors make a chapter unsafe to play; warnings point out
 * content that is valid but unreachable.
 */
export function validateStoryChapter<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
): StoryValidationResult {
  const issues: StoryValidationIssue[] = [];
  const nodeIds = Object.keys(chapter.nodes) as NodeId[];
  const knownNodeIds = new Set<string>(nodeIds);
  const progressByScene = new Map<
    number,
    { beatCount: number; beats: Map<number, string> }
  >();

  if (!knownNodeIds.has(chapter.entryNodeId)) {
    issues.push({
      severity: 'error',
      code: 'missing_entry',
      path: 'entryNodeId',
      message: `Entry node "${chapter.entryNodeId}" tidak ditemukan.`,
    });
  }

  nodeIds.forEach((nodeId) => {
    const node = chapter.nodes[nodeId];
    const nodePath = `nodes.${nodeId}`;

    if (node.id !== nodeId) {
      issues.push({
        severity: 'error',
        code: 'node_id_mismatch',
        path: `${nodePath}.id`,
        message: `ID node "${node.id}" tidak sama dengan key "${nodeId}".`,
      });
    }

    validateStage(chapter, node.stage, `${nodePath}.stage`, issues);

    const { sceneIndex, sceneCount, beatIndex, beatCount } = node.progress;
    const progressIsValid =
      sceneIndex >= 1 &&
      sceneIndex <= sceneCount &&
      beatIndex >= 1 &&
      beatIndex <= beatCount &&
      beatCount >= 1;
    if (!progressIsValid) {
      issues.push({
        severity: 'error',
        code: 'invalid_progress',
        path: `${nodePath}.progress`,
        message: `Progress scene ${sceneIndex}, beat ${beatIndex}/${beatCount} tidak valid.`,
      });
    }

    const sceneProgress = progressByScene.get(sceneIndex);
    if (sceneProgress) {
      if (sceneProgress.beatCount !== beatCount) {
        issues.push({
          severity: 'error',
          code: 'inconsistent_beat_count',
          path: `${nodePath}.progress.beatCount`,
          message: `Beat count scene ${sceneIndex} tidak konsisten.`,
        });
      }
      const previousNodeId = sceneProgress.beats.get(beatIndex);
      if (previousNodeId) {
        issues.push({
          severity: 'error',
          code: 'duplicate_progress_beat',
          path: `${nodePath}.progress.beatIndex`,
          message: `Beat ${beatIndex} juga dipakai oleh node "${previousNodeId}".`,
        });
      } else {
        sceneProgress.beats.set(beatIndex, nodeId);
      }
    } else {
      progressByScene.set(sceneIndex, {
        beatCount,
        beats: new Map([[beatIndex, nodeId]]),
      });
    }

    if (node.kind === 'narration' || node.kind === 'dialogue') {
      if (!isNonBlank(node.text)) {
        issues.push({
          severity: 'error',
          code: 'blank_text',
          path: `${nodePath}.text`,
          message: 'Teks node tidak boleh kosong.',
        });
      }
      if (!knownNodeIds.has(node.next)) {
        issues.push({
          severity: 'error',
          code: 'missing_next',
          path: `${nodePath}.next`,
          message: `Node tujuan "${node.next}" tidak ditemukan.`,
        });
      }
      if (
        node.kind === 'dialogue'
        && hasOwn(chapter.cast, node.speakerId)
        && !node.stage.actors.some((actor) => actor.characterId === node.speakerId)
      ) {
        issues.push({
          severity: 'error',
          code: 'missing_dialogue_speaker_actor',
          path: `${nodePath}.stage.actors`,
          message: `Stage dialog wajib memuat pembicara visual "${node.speakerId}".`,
        });
      }
    } else if (node.kind === 'choice') {
      if (!isNonBlank(node.prompt)) {
        issues.push({
          severity: 'error',
          code: 'blank_text',
          path: `${nodePath}.prompt`,
          message: 'Prompt pilihan tidak boleh kosong.',
        });
      }
      if (node.choices.length === 0) {
        issues.push({
          severity: 'error',
          code: 'empty_choices',
          path: `${nodePath}.choices`,
          message: 'Choice node harus memiliki pilihan.',
        });
      }

      const choiceIds = new Set<string>();
      let correctChoiceCount = 0;
      let failChoiceCount = 0;
      node.choices.forEach((choice, choiceIndex) => {
        const choicePath = `${nodePath}.choices[${choiceIndex}]`;
        if (choiceIds.has(choice.id)) {
          issues.push({
            severity: 'error',
            code: 'duplicate_choice_id',
            path: `${choicePath}.id`,
            message: `ID pilihan "${choice.id}" duplikat dalam node ini.`,
          });
        }
        choiceIds.add(choice.id);

        if (!isNonBlank(choice.text) || !isNonBlank(choice.reaction.text)) {
          issues.push({
            severity: 'error',
            code: 'blank_text',
            path: choicePath,
            message: 'Teks pilihan dan reaksi tidak boleh kosong.',
          });
        }
        validateStage(chapter, choice.reaction.stage, `${choicePath}.reaction.stage`, issues);

        if (choice.reaction.beats !== undefined) {
          if (choice.reaction.beats.length === 0) {
            issues.push({
              severity: 'error',
              code: 'empty_reaction_beats',
              path: `${choicePath}.reaction.beats`,
              message: 'Urutan reaksi tidak boleh kosong; hapus beats untuk memakai reaksi legacy.',
            });
          }

          choice.reaction.beats.forEach((beat, beatIndex) => {
            const beatPath = `${choicePath}.reaction.beats[${beatIndex}]`;
            if (!isNonBlank(beat.text)) {
              issues.push({
                severity: 'error',
                code: 'blank_text',
                path: `${beatPath}.text`,
                message: 'Teks beat reaksi tidak boleh kosong.',
              });
            }
            validateStage(chapter, beat.stage, `${beatPath}.stage`, issues);

            if (beat.kind === 'dialogue') {
              // A chapter may also define nonvisual speakers (teacher, crowd,
              // vendor). Only visual cast members are required on the stage.
              if (hasOwn(chapter.cast, beat.speakerId) && !beat.stage.actors.some(
                (actor) => actor.characterId === beat.speakerId,
              )) {
                issues.push({
                  severity: 'error',
                  code: 'missing_reaction_speaker_actor',
                  path: `${beatPath}.stage.actors`,
                  message: `Stage beat dialog wajib memuat pembicara "${beat.speakerId}".`,
                });
              }
            }
          });
        }

        if (choice.outcome === 'correct') {
          correctChoiceCount += 1;
          if (!knownNodeIds.has(choice.next)) {
            issues.push({
              severity: 'error',
              code: 'missing_next',
              path: `${choicePath}.next`,
              message: `Node tujuan "${choice.next}" tidak ditemukan.`,
            });
          }
        } else {
          failChoiceCount += 1;
          if (!isNonBlank(choice.feedback)) {
            issues.push({
              severity: 'error',
              code: 'blank_feedback',
              path: `${choicePath}.feedback`,
              message: 'Pilihan gagal wajib memiliki feedback.',
            });
          }
        }
      });

      if (correctChoiceCount === 0) {
        issues.push({
          severity: 'error',
          code: 'missing_correct_choice',
          path: `${nodePath}.choices`,
          message: 'Choice node harus memiliki satu jawaban benar.',
        });
      } else if (correctChoiceCount > 1) {
        issues.push({
          severity: 'error',
          code: 'multiple_correct_choices',
          path: `${nodePath}.choices`,
          message: 'Choice node hanya boleh memiliki satu jawaban benar.',
        });
      }
      if (failChoiceCount === 0) {
        issues.push({
          severity: 'error',
          code: 'missing_fail_choice',
          path: `${nodePath}.choices`,
          message: 'Choice node harus memiliki setidaknya satu jawaban gagal.',
        });
      }
    } else {
      if (!isNonBlank(node.title) || !isNonBlank(node.text)) {
        issues.push({
          severity: 'error',
          code: 'blank_text',
          path: nodePath,
          message: 'Judul dan teks ending tidak boleh kosong.',
        });
      }
    }
  });

  const reachable = new Set<NodeId>();
  const pending: NodeId[] = knownNodeIds.has(chapter.entryNodeId)
    ? [chapter.entryNodeId]
    : [];
  let reachedEnd = false;

  while (pending.length > 0) {
    const nodeId = pending.pop() as NodeId;
    if (reachable.has(nodeId)) continue;
    reachable.add(nodeId);

    const node = chapter.nodes[nodeId];
    if (!node) continue;
    if (node.kind === 'end') reachedEnd = true;

    getNextNodeIds(node).forEach((nextNodeId) => {
      if (knownNodeIds.has(nextNodeId) && !reachable.has(nextNodeId)) {
        pending.push(nextNodeId);
      }
    });
  }

  nodeIds.forEach((nodeId) => {
    if (!reachable.has(nodeId)) {
      issues.push({
        severity: 'warning',
        code: 'unreachable_node',
        path: `nodes.${nodeId}`,
        message: `Node "${nodeId}" tidak dapat dicapai dari entry.`,
      });
    }
  });

  if (!reachedEnd) {
    issues.push({
      severity: 'error',
      code: 'unreachable_end',
      path: 'nodes',
      message: 'Tidak ada ending yang dapat dicapai dari entry node.',
    });
  }

  return {
    valid: issues.every((issue) => issue.severity !== 'error'),
    issues,
    reachableNodeCount: reachable.size,
    totalNodeCount: nodeIds.length,
  };
}

export function isStoryNodeId<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
  value: unknown,
): value is NodeId {
  return typeof value === 'string' && hasOwn(chapter.nodes, value);
}

export type SavedNodeValidation<NodeId extends string> =
  | { readonly valid: true; readonly nodeId: NodeId }
  | {
      readonly valid: false;
      readonly nodeId: NodeId;
      readonly reason: 'not_a_string' | 'unknown_node';
    };

/** Invalid/corrupt node IDs safely resolve to the chapter entry checkpoint. */
export function validateSavedNodeId<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
  value: unknown,
): SavedNodeValidation<NodeId> {
  if (isStoryNodeId(chapter, value)) {
    return { valid: true, nodeId: value };
  }

  return {
    valid: false,
    nodeId: chapter.entryNodeId,
    reason: typeof value === 'string' ? 'unknown_node' : 'not_a_string',
  };
}

export type SavedProgressValidation =
  | { readonly valid: true; readonly progress: SavedStoryProgress }
  | {
      readonly valid: false;
      readonly progress: SavedStoryProgress;
      readonly reason: 'malformed' | 'wrong_chapter' | 'unknown_node';
    };

/** Validates untrusted persisted JSON and always provides a safe fallback. */
export function validateSavedProgress<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
  value: unknown,
): SavedProgressValidation {
  const fallback: SavedStoryProgress = {
    chapterId: chapter.id,
    nodeId: chapter.entryNodeId,
  };

  if (typeof value !== 'object' || value === null) {
    return { valid: false, progress: fallback, reason: 'malformed' };
  }

  const candidate = value as Partial<Record<'chapterId' | 'nodeId', unknown>>;
  if (candidate.chapterId !== chapter.id) {
    return { valid: false, progress: fallback, reason: 'wrong_chapter' };
  }
  if (!isStoryNodeId(chapter, candidate.nodeId)) {
    return { valid: false, progress: fallback, reason: 'unknown_node' };
  }

  return {
    valid: true,
    progress: { chapterId: chapter.id, nodeId: candidate.nodeId },
  };
}
