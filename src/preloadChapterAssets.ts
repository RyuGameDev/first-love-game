import { Asset, type Asset as ExpoAsset } from "expo-asset";

import { chapter1ImageModules } from "./assets";

let retainedChapterAssets: ExpoAsset[] = [];
let chapterPreloadPromise: Promise<void> | null = null;

/**
 * Downloads and retains every Chapter 1 background/expression exactly once.
 * This is deliberately the disk-cache phase only: RN 0.81 `Image.prefetch`
 * does not prove that Android has decoded the bitmap for a mounted Image view.
 * `ChapterImageWarmup` performs that native onLoad gate separately.
 * A rejected attempt is cleared so a later button press can retry safely.
 */
export function preloadChapter1Assets(): Promise<void> {
  if (retainedChapterAssets.length === chapter1ImageModules.length) {
    return Promise.resolve();
  }
  if (chapterPreloadPromise) return chapterPreloadPromise;

  const pending = Asset.loadAsync(chapter1ImageModules)
    .then((assets) => {
      retainedChapterAssets = assets;
    })
    .catch((error: unknown) => {
      retainedChapterAssets = [];
      throw error;
    })
    .finally(() => {
      if (chapterPreloadPromise === pending) chapterPreloadPromise = null;
    });

  chapterPreloadPromise = pending;
  return pending;
}

export function areChapter1AssetsReady(): boolean {
  return retainedChapterAssets.length === chapter1ImageModules.length;
}
