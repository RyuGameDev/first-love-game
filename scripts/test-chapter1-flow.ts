import assert from "node:assert/strict";

import { chapter1, chapter1Stats } from "../src/story/chapter1";
import {
  advanceStory,
  createInitialStoryState,
  getChoiceReactionBeats,
  getCurrentNode,
  isFailureReactionComplete,
  restoreStoryState,
  retryCheckpoint,
  selectChoice,
} from "../src/story/engine";
import type { ChoiceNode, StoryChoice, StoryNode, StoryState } from "../src/story/types";

assert.equal(chapter1Stats.sceneCount, 31);
assert.equal(chapter1Stats.choiceNodeCount, 21);
assert.equal(chapter1Stats.choiceCount, 73);
assert.equal(chapter1Stats.failureChoiceCount, 52);

let state: StoryState = createInitialStoryState(chapter1);
let transitionCount = 0;
let correctChoiceCount = 0;

while (state.phase !== "completed") {
  assert.ok(transitionCount < 1000, "Correct route did not terminate.");
  const node: StoryNode<string> = getCurrentNode(state, chapter1);
  if (state.phase !== "reading") throw new Error("Correct route entered a failure state.");
  if (node.kind === "choice") {
    const correct: StoryChoice<string> | undefined = node.choices.find(
      (choice: StoryChoice<string>) => choice.outcome === "correct",
    );
    assert.ok(correct, `${node.id} has no correct answer.`);
    state = selectChoice(state, correct.id, chapter1);
    correctChoiceCount += 1;
  } else {
    state = advanceStory(state, chapter1);
  }
  transitionCount += 1;
}

assert.equal(correctChoiceCount, 21);

const choiceNodes = Object.values(chapter1.nodes).filter(
  (node): node is ChoiceNode<string> => node.kind === "choice",
);
let failedChoiceCount = 0;

function expectedCheckpointFor(nodeId: string): string {
  const sequence = Number(nodeId.slice(1, 3));
  if (sequence >= 27) return "p27_scene_24b_b01";
  if (sequence >= 21) return "p21_scene_19b_b01";
  if (sequence >= 16) return "p16_scene_15b_b01";
  return chapter1.entryNodeId;
}

for (const node of choiceNodes) {
  for (const choice of node.choices) {
    if (choice.outcome !== "fail") continue;
    let failedState = selectChoice(restoreStoryState(node.id, chapter1), choice.id, chapter1);
    assert.equal(failedState.phase, "choice_result");
    if (failedState.phase !== "choice_result") continue;

    const beats = getChoiceReactionBeats(failedState.reaction);
    assert.ok(beats.length > 0, `${node.id}:${choice.id} has no reaction beats.`);
    for (let index = 0; index < beats.length; index += 1) {
      assert.equal(failedState.reactionBeatIndex, index);
      failedState = advanceStory(failedState, chapter1);
      assert.equal(failedState.phase, "choice_result");
      if (failedState.phase !== "choice_result") break;
    }
    assert.ok(isFailureReactionComplete(failedState));
    const stableState = advanceStory(failedState, chapter1);
    assert.deepEqual(stableState, failedState, "Game Over must remain stable.");

    const retried = retryCheckpoint(failedState, chapter1);
    assert.equal(retried.phase, "reading");
    assert.equal(
      retried.currentNodeId,
      expectedCheckpointFor(node.id),
      `${node.id} retried from the wrong location checkpoint.`,
    );
    failedChoiceCount += 1;
  }
}

assert.equal(failedChoiceCount, 52);

const usedExpressionVariants = new Set<string>();
for (const node of Object.values(chapter1.nodes) as StoryNode<string>[]) {
  node.stage.actors.forEach((actor) => usedExpressionVariants.add(`${actor.characterId}:${actor.emotionVariant}`));
  if (node.kind !== "choice") continue;
  node.choices.forEach((choice) => {
    choice.reaction.stage.actors.forEach((actor) => (
      usedExpressionVariants.add(`${actor.characterId}:${actor.emotionVariant}`)
    ));
    choice.reaction.beats?.forEach((beat) => beat.stage.actors.forEach((actor) => (
      usedExpressionVariants.add(`${actor.characterId}:${actor.emotionVariant}`)
    )));
  });
}

for (const requiredVariant of [
  "wahyu:warm_01",
  "rehan:sleepy_01",
  "febri:cheerful_01",
  "febri:teasing_01",
  "febri:surprised_01",
  "lala:annoyed_01",
  "lala:warm_01",
  "sera:friendly_01",
  "sera:teasing_01",
]) {
  assert.ok(usedExpressionVariants.has(requiredVariant), `${requiredVariant} is never presented.`);
}

for (const node of Object.values(chapter1.nodes) as StoryNode<string>[]) {
  if (node.kind !== "dialogue") continue;
  if (!(node.speakerId in chapter1.cast)) continue;
  assert.ok(
    node.stage.actors.some((actor) => actor.characterId === node.speakerId),
    `${node.id} is missing the visual speaker ${node.speakerId}.`,
  );
}

console.log(
  `Mature Chapter 1 flow passed: ${chapter1Stats.nodeCount} nodes, `
  + `${correctChoiceCount} decisions, ${failedChoiceCount} failure branches, `
  + `${chapter1Stats.failureReactionBeatCount} authored failure beats.`,
);
