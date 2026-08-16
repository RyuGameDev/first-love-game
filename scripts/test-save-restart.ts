import assert from "node:assert/strict";

import { chapter1 } from "../src/story/chapter1";
import {
  createChapterRestartSave,
  createDefaultSave,
  hasChapterProgress,
} from "../src/storage/save";

const previous = {
  ...createDefaultSave(),
  currentNode: "c1_end",
  checkpoint: { chapterId: chapter1.id, nodeId: "p21_scene_19b_b01" },
  completedChapters: [chapter1.id, "chapter_2"],
  wrongAttempts: {
    "p01_scene_1_choice:p01_scene_1_c2": 2,
    "p21_scene_19b_choice:p21_scene_19b_c2": 1,
    "c2_s1_choice:wrong": 4,
  },
  settings: { hapticsEnabled: false, reduceMotion: true },
};

const restarted = createChapterRestartSave(previous, {
  chapterId: chapter1.id,
  entryNodeId: chapter1.entryNodeId,
  nodeIds: Object.keys(chapter1.nodes),
});

assert.equal(restarted.currentChapter, chapter1.id);
assert.equal(restarted.currentNode, chapter1.entryNodeId);
assert.equal(restarted.checkpoint, null);
assert.deepEqual(restarted.completedChapters, ["chapter_2"]);
assert.deepEqual(restarted.wrongAttempts, { "c2_s1_choice:wrong": 4 });
assert.deepEqual(restarted.settings, previous.settings);
assert.equal(hasChapterProgress(previous, {
  chapterId: chapter1.id,
  entryNodeId: chapter1.entryNodeId,
  nodeIds: Object.keys(chapter1.nodes),
}), true);
assert.equal(hasChapterProgress(restarted, {
  chapterId: chapter1.id,
  entryNodeId: chapter1.entryNodeId,
  nodeIds: Object.keys(chapter1.nodes),
}), false);

const otherChapterActive = {
  ...previous,
  currentChapter: "chapter_2",
  currentNode: "c2_s3_dialogue",
  checkpoint: { chapterId: "chapter_2", nodeId: "c2_s2_choice" },
};
const chapterOneResetWhileChapterTwoIsActive = createChapterRestartSave(otherChapterActive, {
  chapterId: chapter1.id,
  entryNodeId: chapter1.entryNodeId,
  nodeIds: Object.keys(chapter1.nodes),
  preserveActiveChapter: true,
});
assert.equal(chapterOneResetWhileChapterTwoIsActive.currentChapter, "chapter_2");
assert.equal(chapterOneResetWhileChapterTwoIsActive.currentNode, "c2_s3_dialogue");
assert.deepEqual(
  chapterOneResetWhileChapterTwoIsActive.checkpoint,
  otherChapterActive.checkpoint,
);

console.log("Chapter restart save invariant valid.");
