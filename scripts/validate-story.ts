import { chapter1 } from "../src/story/chapter1";
import { validateStoryChapter } from "../src/story/validate";

const result = validateStoryChapter(chapter1);

if (!result.valid) {
  console.error(JSON.stringify(result, null, 2));
  process.exitCode = 1;
} else {
  console.log(`Chapter 1 valid: ${result.reachableNodeCount}/${result.totalNodeCount} node reachable.`);
}
