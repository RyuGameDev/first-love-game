import { chapter1 } from './chapter1';
import type {
  ChoiceReaction,
  ChoiceReactionBeat,
  FailedChoiceResultState,
  ReadingStoryState,
  StageActor,
  StageDirection,
  StoryAction,
  StoryChapter,
  StoryNode,
  StoryProgress,
  StoryState,
} from './types';
import { isStoryNodeId, validateSavedNodeId } from './validate';

function nodeAt<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
  nodeId: string,
): StoryNode<NodeId> | undefined {
  return isStoryNodeId(chapter, nodeId) ? chapter.nodes[nodeId] : undefined;
}

function locationAt(stage: StageDirection): string {
  return stage.locationId ?? stage.backgroundId;
}

/**
 * Normalises old single-copy reactions into the same ordered playback model as
 * new chapters. Keeping this at the engine boundary lets existing story data
 * remain playable while new failures use authored dialogue sequences.
 */
export function getChoiceReactionBeats(
  reaction: ChoiceReaction,
): readonly ChoiceReactionBeat[] {
  if (reaction.beats?.length) return reaction.beats;
  return [{ kind: 'narration', text: reaction.text, stage: reaction.stage }];
}

export function getFailureReactionBeat(
  state: StoryState,
): ChoiceReactionBeat | undefined {
  if (state.phase !== 'choice_result') return undefined;
  return getChoiceReactionBeats(state.reaction)[state.reactionBeatIndex];
}

export function isFailureReactionComplete(state: StoryState): boolean {
  return state.phase === 'choice_result'
    && state.reactionBeatIndex >= getChoiceReactionBeats(state.reaction).length;
}

export function createInitialStoryState<NodeId extends string>(
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): ReadingStoryState {
  return {
    phase: 'reading',
    chapterId: chapter.id,
    currentNodeId: chapter.entryNodeId,
    checkpointNodeId: chapter.entryNodeId,
    history: [{ nodeId: chapter.entryNodeId }],
  };
}

/** Starts a fresh chapter. Alias kept explicit for UI intent. */
export const startStory = createInitialStoryState;

export const initialStoryState: StoryState = createInitialStoryState(chapter1);

export function getCurrentNode<NodeId extends string>(
  state: StoryState,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StoryNode<NodeId> {
  return nodeAt(chapter, state.currentNodeId) ?? chapter.nodes[chapter.entryNodeId];
}

function moveToNode<NodeId extends string>(
  state: StoryState,
  chapter: StoryChapter<NodeId>,
  nodeId: NodeId,
): ReadingStoryState {
  const destination = chapter.nodes[nodeId];
  const current = nodeAt(chapter, state.currentNodeId);
  const enteredNewLocation =
    current !== undefined &&
    locationAt(current.stage) !== locationAt(destination.stage);

  return {
    phase: 'reading',
    chapterId: chapter.id,
    currentNodeId: nodeId,
    // A retry restarts the current location, not the most recent decision.
    // `locationId` keeps camera-angle changes inside one logical checkpoint.
    checkpointNodeId: enteredNewLocation ? destination.id : state.checkpointNodeId,
    history: [...state.history, { nodeId }],
  };
}

/**
 * Advances narration/dialogue beats, including the short reaction sequence
 * after a failed answer, or marks an ending completed. Once every failed
 * reaction beat has played, the result intentionally remains stable until the
 * player explicitly retries or leaves for the menu.
 */
export function advanceStory<NodeId extends string>(
  state: StoryState,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StoryState {
  if (state.chapterId !== chapter.id || state.phase === 'completed') {
    return state;
  }

  if (state.phase === 'choice_result') {
    const reactionBeatCount = getChoiceReactionBeats(state.reaction).length;
    if (state.reactionBeatIndex >= reactionBeatCount) return state;
    return {
      ...state,
      reactionBeatIndex: state.reactionBeatIndex + 1,
    };
  }

  const currentNode = nodeAt(chapter, state.currentNodeId);
  if (!currentNode) return createInitialStoryState(chapter);

  if (currentNode.kind === 'end') {
    return { ...state, phase: 'completed' };
  }
  if (currentNode.kind === 'choice') {
    return state;
  }

  return moveToNode(state, chapter, currentNode.next);
}

/**
 * Commits a choice. Successful options move to their destination immediately;
 * failed options enter a result phase so the player can read feedback/retry.
 */
export function selectChoice<NodeId extends string>(
  state: StoryState,
  choiceId: string,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StoryState {
  if (state.phase !== 'reading' || state.chapterId !== chapter.id) return state;

  const currentNode = nodeAt(chapter, state.currentNodeId);
  if (!currentNode || currentNode.kind !== 'choice') return state;

  const choice = currentNode.choices.find((candidate) => candidate.id === choiceId);
  if (!choice) return state;

  const choiceHistory = [
    ...state.history,
    {
      nodeId: currentNode.id,
      choiceId: choice.id,
      outcome: choice.outcome,
    },
  ];

  if (choice.outcome === 'correct') {
    // Treat choosing and advancing as one reducer transaction. The location
    // checkpoint is preserved unless the destination changes semantic location.
    const committedState: ReadingStoryState = {
      phase: 'reading',
      chapterId: chapter.id,
      currentNodeId: currentNode.id,
      checkpointNodeId: state.checkpointNodeId,
      history: choiceHistory,
    };
    return moveToNode(committedState, chapter, choice.next);
  }

  return {
    phase: 'choice_result',
    chapterId: chapter.id,
    currentNodeId: currentNode.id,
    checkpointNodeId: state.checkpointNodeId,
    choiceNodeId: currentNode.id,
    selectedChoiceId: choice.id,
    reaction: choice.reaction,
    reactionBeatIndex: 0,
    history: choiceHistory,
    outcome: 'fail',
    feedback: choice.feedback,
  };
}

/** Finds the current location entry on the canonical successful route. */
export function findCheckpointForNode<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
  targetNodeId: NodeId,
): NodeId {
  type SearchEntry = { nodeId: NodeId; checkpointNodeId: NodeId };
  const pending: SearchEntry[] = [
    { nodeId: chapter.entryNodeId, checkpointNodeId: chapter.entryNodeId },
  ];
  const visited = new Set<NodeId>();

  while (pending.length > 0) {
    const current = pending.shift() as SearchEntry;
    if (visited.has(current.nodeId)) continue;
    visited.add(current.nodeId);

    const node = chapter.nodes[current.nodeId];
    if (current.nodeId === targetNodeId) return current.checkpointNodeId;

    const enqueueDestination = (nextNodeId: NodeId): void => {
      const destination = chapter.nodes[nextNodeId];
      const checkpointNodeId =
        locationAt(destination.stage) !== locationAt(node.stage)
          ? nextNodeId
          : current.checkpointNodeId;
      pending.push({ nodeId: nextNodeId, checkpointNodeId });
    };

    if (node.kind === 'narration' || node.kind === 'dialogue') {
      enqueueDestination(node.next);
    } else if (node.kind === 'choice') {
      node.choices.forEach((choice) => {
        if (choice.outcome === 'correct') {
          enqueueDestination(choice.next);
        }
      });
    }
  }

  return chapter.entryNodeId;
}

/** Returns to the start of the current background/location. */
export function retryCheckpoint<NodeId extends string>(
  state: StoryState,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StoryState {
  if (state.chapterId !== chapter.id) return createInitialStoryState(chapter);

  const validated = validateSavedNodeId(chapter, state.checkpointNodeId);
  const checkpointNodeId = validated.nodeId;

  return {
    phase: 'reading',
    chapterId: chapter.id,
    currentNodeId: checkpointNodeId,
    checkpointNodeId,
    history: [...state.history, { nodeId: checkpointNodeId }],
  };
}

/** Restores untrusted persistence data, falling back safely to the entry node. */
export function restoreStoryState<NodeId extends string>(
  savedNodeId: unknown,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): ReadingStoryState {
  const validated = validateSavedNodeId(chapter, savedNodeId);
  const checkpointNodeId = findCheckpointForNode(chapter, validated.nodeId);

  return {
    phase: 'reading',
    chapterId: chapter.id,
    currentNodeId: validated.nodeId,
    checkpointNodeId,
    history: [{ nodeId: validated.nodeId }],
  };
}

export function getPresentedStage<NodeId extends string>(
  state: StoryState,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StageDirection {
  if (state.phase === 'choice_result') {
    const beats = getChoiceReactionBeats(state.reaction);
    return beats[state.reactionBeatIndex]?.stage
      ?? beats[beats.length - 1]?.stage
      ?? state.reaction.stage;
  }

  const currentNode = getCurrentNode(state, chapter);
  if (currentNode.kind !== 'choice') return currentNode.stage;

  const actorFromDialogue = (node: StoryNode<NodeId> | undefined): StageActor | undefined => {
    if (!node || node.kind !== 'dialogue') return undefined;
    return node.stage.actors.find((actor) => actor.characterId === node.speakerId);
  };

  // A focused actor on a choice node is an explicit presentation direction.
  // It wins over the previous speaker so the author can put the player's
  // attention on the person being observed or on the protagonist responding.
  // The renderer still receives at most one actor below.
  let inheritedActor: StageActor | undefined = currentNode.stage.actors.find(
    (actor) => actor.focus,
  );

  // Without an authored focus, a choice continues the line immediately before
  // it. Walk the actual play history so branched chapters keep the right
  // speaker and exact expression variant.
  for (let index = state.history.length - 1; index >= 0; index -= 1) {
    if (inheritedActor) break;
    const historyEntry = state.history[index];
    if (!historyEntry) continue;
    const historyNode = nodeAt(chapter, historyEntry.nodeId);
    inheritedActor = actorFromDialogue(historyNode);
    if (inheritedActor) break;
  }

  // Restored saves only contain the restored node in history. In that case,
  // recover the direct dialogue predecessor from the graph itself.
  if (!inheritedActor) {
    const directPredecessor = (Object.values(chapter.nodes) as StoryNode<NodeId>[]).find(
      (candidate) => candidate.kind === 'dialogue' && candidate.next === currentNode.id,
    );
    inheritedActor = actorFromDialogue(directPredecessor);
  }

  // Malformed/custom chapter fallback: still render at most one actor.
  inheritedActor ??=
    currentNode.stage.actors.find((actor) => actor.focus) ?? currentNode.stage.actors[0];

  return {
    ...currentNode.stage,
    actors: inheritedActor
      ? [{ ...inheritedActor, position: 'center', focus: true }]
      : [],
  };
}

export function getPresentedProgress<NodeId extends string>(
  state: StoryState,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StoryProgress {
  return getCurrentNode(state, chapter).progress;
}

export function getFailureResult(
  state: StoryState,
): FailedChoiceResultState | undefined {
  return state.phase === 'choice_result' && state.outcome === 'fail'
    ? state
    : undefined;
}

export function applyStoryAction<NodeId extends string>(
  state: StoryState,
  action: StoryAction,
  chapter: StoryChapter<NodeId> = chapter1 as unknown as StoryChapter<NodeId>,
): StoryState {
  switch (action.type) {
    case 'START':
      return startStory(chapter);
    case 'ADVANCE':
      if (
        (action.expectedNodeId !== undefined && action.expectedNodeId !== state.currentNodeId) ||
        (action.expectedPhase !== undefined && action.expectedPhase !== state.phase) ||
        (
          action.expectedReactionBeatIndex !== undefined
          && (
            state.phase !== 'choice_result'
            || state.reactionBeatIndex !== action.expectedReactionBeatIndex
          )
        )
      ) {
        return state;
      }
      return advanceStory(state, chapter);
    case 'SELECT_CHOICE':
      if (
        (action.expectedNodeId !== undefined && action.expectedNodeId !== state.currentNodeId) ||
        (action.expectedPhase !== undefined && action.expectedPhase !== state.phase)
      ) {
        return state;
      }
      return selectChoice(state, action.choiceId, chapter);
    case 'RETRY_CHECKPOINT':
      return retryCheckpoint(state, chapter);
    case 'RESTORE':
      return restoreStoryState(action.savedNodeId, chapter);
  }
}

/** React.useReducer-compatible reducer for the bundled Chapter 1 graph. */
export function storyReducer(state: StoryState, action: StoryAction): StoryState {
  return applyStoryAction(state, action, chapter1);
}

export function createStoryReducer<NodeId extends string>(
  chapter: StoryChapter<NodeId>,
): (state: StoryState, action: StoryAction) => StoryState {
  return (state, action) => applyStoryAction(state, action, chapter);
}
