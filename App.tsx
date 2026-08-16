import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { ChapterSelectScreen } from "./src/screens/ChapterSelectScreen";
import { ChapterLoadingOverlay } from "./src/components/ChapterLoadingOverlay";
import { ChapterImageWarmup } from "./src/components/ChapterImageWarmup";
import { EndingScreen } from "./src/screens/EndingScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { StoryScreen } from "./src/screens/StoryScreen";
import { chapter1, chapter1EndNode } from "./src/story/chapter1";
import { createInitialStoryState, getCurrentNode, storyReducer } from "./src/story/engine";
import type { StoryState } from "./src/story/types";
import {
  createChapterRestartSave,
  createDefaultSave,
  hasChapterProgress,
  loadGameSave,
  saveGame,
} from "./src/storage/save";
import type { GameSave } from "./src/storage/types";
import { colors } from "./src/theme";
import { useGameAudio } from "./src/audio/useGameAudio";
import { areChapter1AssetsReady, preloadChapter1Assets } from "./src/preloadChapterAssets";
import { useImmersiveSystemBars } from "./src/system/useImmersiveSystemBars";
import { chapter1NativeWarmupModules } from "./src/assets";

type AppScreen = "home" | "chapters" | "story" | "ending";

const chapter1ProgressOptions = {
  chapterId: chapter1.id,
  entryNodeId: chapter1.entryNodeId,
  nodeIds: Object.keys(chapter1.nodes),
} as const;

export default function App() {
  useImmersiveSystemBars();
  const [screen, setScreen] = useState<AppScreen>("home");
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [state, dispatch] = useReducer(storyReducer, undefined, () => createInitialStoryState(chapter1));
  const [save, setSave] = useState<GameSave | null>(null);
  const saveRef = useRef<GameSave | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const saveSessionRef = useRef(0);
  const chapterEntryBusyRef = useRef(false);
  const chapterWarmupResolveRef = useRef<(() => void) | null>(null);
  const chapterWarmupRejectRef = useRef<((error: Error) => void) | null>(null);
  const chapterWarmupPromiseRef = useRef<Promise<void> | null>(null);
  const [loading, setLoading] = useState(true);
  const [chapterAssetsLoading, setChapterAssetsLoading] = useState(false);
  const [chapterResetting, setChapterResetting] = useState(false);
  const [chapterWarmupActive, setChapterWarmupActive] = useState(false);
  const [chapterNativeImagesReady, setChapterNativeImagesReady] = useState(false);
  const [storageMessage, setStorageMessage] = useState<string | null>(null);
  const gameAudio = useGameAudio();
  const playMenuBgm = gameAudio.playMenuBgm;
  const playGameplayBgm = gameAudio.playGameplayBgm;
  const playTypingTick = gameAudio.playTypingTick;
  const stopTypingTick = gameAudio.stopTypingTick;
  const preloadAudio = gameAudio.preload;
  const isAudioReady = gameAudio.isReady;
  const handleTypingChange = useCallback((isTyping: boolean) => {
    if (!isTyping) stopTypingTick();
  }, [stopTypingTick]);

  const usesMenuBgm = screen === "home" || screen === "chapters";

  const finishChapterWarmup = useCallback(() => {
    setChapterWarmupActive(false);
    setChapterNativeImagesReady(true);
    chapterWarmupResolveRef.current?.();
    chapterWarmupResolveRef.current = null;
    chapterWarmupRejectRef.current = null;
    chapterWarmupPromiseRef.current = null;
  }, []);

  const failChapterWarmup = useCallback((error: Error) => {
    setChapterWarmupActive(false);
    setChapterNativeImagesReady(false);
    chapterWarmupRejectRef.current?.(error);
    chapterWarmupResolveRef.current = null;
    chapterWarmupRejectRef.current = null;
    chapterWarmupPromiseRef.current = null;
  }, []);

  const warmChapterNativeImages = useCallback((): Promise<void> => {
    if (chapterNativeImagesReady) return Promise.resolve();
    if (chapterWarmupPromiseRef.current) return chapterWarmupPromiseRef.current;

    const pending = new Promise<void>((resolve, reject) => {
      chapterWarmupResolveRef.current = resolve;
      chapterWarmupRejectRef.current = reject;
      setChapterWarmupActive(true);
    });
    chapterWarmupPromiseRef.current = pending;
    return pending;
  }, [chapterNativeImagesReady]);

  useEffect(() => {
    // Browsers reject media playback before the first user gesture. Native
    // should still start the opening BGM as soon as the app is ready; on web,
    // the Home/Chapter button handlers below provide the unlocking gesture.
    if (Platform.OS === "web" && screen === "home") return;
    if (usesMenuBgm) {
      void playMenuBgm();
    } else {
      void playGameplayBgm();
    }
  }, [playGameplayBgm, playMenuBgm, screen, usesMenuBgm]);

  useEffect(() => {
    // A story transition is a hard audio boundary. This invalidates any
    // seekTo(0) promise left by the previous typewriter page/node.
    stopTypingTick();
  }, [screen, state.currentNodeId, state.phase, stopTypingTick]);

  useEffect(() => {
    if (!storageMessage) return;
    const timer = setTimeout(() => setStorageMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [storageMessage]);

  useEffect(() => {
    if (screen !== "chapters") return;
    // First secure the disk copy, then walk a small set through a real native
    // Image.onLoad. Starting this on chapter select makes the usual Play tap
    // instant without decoding all 30 high-resolution portraits at once.
    void preloadChapter1Assets()
      .then(() => warmChapterNativeImages())
      .catch(() => undefined);
  }, [screen, warmChapterNativeImages]);

  useEffect(() => {
    let mounted = true;
    loadGameSave()
      .then((loaded) => {
        if (mounted) {
          saveRef.current = loaded;
          setSave(loaded);
        }
      })
      .catch(() => {
        if (mounted) setStorageMessage("Penyimpanan lokal belum bisa dibuka. Cerita tetap dapat dimainkan.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const persist = useCallback(async (storyState: StoryState) => {
    const session = saveSessionRef.current;
    saveQueueRef.current = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        if (session !== saveSessionRef.current) return;
        const base = saveRef.current ?? createDefaultSave();
        const wrongAttempts = { ...base.wrongAttempts };
        // A failed selection can now span several reaction beats. Count the
        // attempt only on the initial result state, never on later ADVANCEs.
        if (
          storyState.phase === "choice_result"
          && storyState.outcome === "fail"
          && storyState.reactionBeatIndex === 0
        ) {
          const attemptKey = `${storyState.choiceNodeId}:${storyState.selectedChoiceId}`;
          wrongAttempts[attemptKey] = (wrongAttempts[attemptKey] ?? 0) + 1;
        }
        const completedChapters = storyState.phase === "completed"
          ? Array.from(new Set([...base.completedChapters, chapter1.id]))
          : base.completedChapters;
        const updated = await saveGame({
          ...base,
          currentChapter: chapter1.id,
          currentNode: storyState.currentNodeId,
          checkpoint: { chapterId: chapter1.id, nodeId: storyState.checkpointNodeId },
          completedChapters,
          wrongAttempts,
        });
        if (session !== saveSessionRef.current) return;
        saveRef.current = updated;
        setSave(updated);
        setStorageMessage(null);
      })
      .catch(() => {
        setStorageMessage("Progres belum tersimpan, tetapi permainan bisa dilanjutkan.");
      });
    await saveQueueRef.current;
  }, []);

  useEffect(() => {
    if (hasActiveSession) void persist(state);
  }, [hasActiveSession, persist, state]);

  useEffect(() => {
    if (state.phase === "reading" && getCurrentNode(state).kind === "end") {
      dispatch({ type: "ADVANCE", expectedNodeId: state.currentNodeId, expectedPhase: state.phase });
    } else if (state.phase === "completed") {
      setScreen("ending");
    }
  }, [state]);

  const resetAndOpenChapter = useCallback(() => {
    saveSessionRef.current += 1;
    const restartedSave = createChapterRestartSave(saveRef.current, chapter1ProgressOptions);
    saveRef.current = restartedSave;
    setSave(restartedSave);
    dispatch({ type: "START" });
    setHasActiveSession(true);
    setScreen("story");
  }, []);

  const resetChapterProgress = useCallback(async () => {
    const resetSession = saveSessionRef.current + 1;
    saveSessionRef.current = resetSession;
    setChapterResetting(true);
    setHasActiveSession(false);
    dispatch({ type: "START" });

    // Queue the reset behind an already-running write, then write the reset
    // last. The incremented session prevents stale story writes from updating
    // React state after the player has confirmed the reset.
    const restartedSave = createChapterRestartSave(
      saveRef.current,
      { ...chapter1ProgressOptions, preserveActiveChapter: true },
    );
    const resetTask = saveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        if (saveSessionRef.current !== resetSession) return;
        const updated = await saveGame(restartedSave);
        if (saveSessionRef.current !== resetSession) return;
        saveRef.current = updated;
        setSave(updated);
        setStorageMessage(null);
      });
    saveQueueRef.current = resetTask;

    try {
      await resetTask;
    } catch {
      setStorageMessage("Progres Chapter 1 belum berhasil dihapus. Silakan coba lagi.");
    } finally {
      if (saveSessionRef.current === resetSession) {
        setChapterResetting(false);
      }
    }
  }, []);

  const runWhenChapterReady = useCallback((onReady: () => void) => {
    if (chapterEntryBusyRef.current) return;

    // Preserve the user's tap as the audio start gesture on web. On native,
    // playBgm safely waits for its own local audio preload.
    void playGameplayBgm();

    if (areChapter1AssetsReady() && chapterNativeImagesReady && isAudioReady()) {
      onReady();
      return;
    }

    chapterEntryBusyRef.current = true;
    setChapterAssetsLoading(true);

    void Promise.all([
      preloadChapter1Assets().then(() => warmChapterNativeImages()),
      preloadAudio(),
    ])
      .then(() => {
        onReady();
      })
      .catch(() => {
        void playMenuBgm();
        setStorageMessage("Aset Chapter 1 belum berhasil dimuat. Ketuk lagi untuk mencoba ulang.");
      })
      .finally(() => {
        chapterEntryBusyRef.current = false;
        setChapterAssetsLoading(false);
      });
  }, [chapterNativeImagesReady, isAudioReady, playGameplayBgm, playMenuBgm, preloadAudio, warmChapterNativeImages]);

  const startNew = useCallback(() => {
    runWhenChapterReady(resetAndOpenChapter);
  }, [resetAndOpenChapter, runWhenChapterReady]);

  const hasChapter1Progress = useMemo(
    () => hasActiveSession || hasChapterProgress(save, chapter1ProgressOptions),
    [hasActiveSession, save],
  );

  const continueGame = useCallback(() => {
    runWhenChapterReady(() => {
      if (hasActiveSession) {
        setScreen(state.phase === "completed" ? "ending" : "story");
        return;
      }
      if (!hasChapter1Progress || !save) {
        resetAndOpenChapter();
        return;
      }
      dispatch({ type: "RESTORE", savedNodeId: save.currentNode });
      setHasActiveSession(true);
      setScreen(save.completedChapters.includes(chapter1.id) ? "ending" : "story");
    });
  }, [hasActiveSession, hasChapter1Progress, resetAndOpenChapter, runWhenChapterReady, save, state.phase]);

  const openChapters = useCallback(() => {
    // On the opening screen this call is also the web autoplay user gesture.
    // Home and chapter select share the same loop, so it is not restarted.
    if (screen === "home") void playMenuBgm();
    setScreen("chapters");
  }, [playMenuBgm, screen]);

  const currentNode = useMemo(() => getCurrentNode(state), [state]);
  const endingNode = currentNode.kind === "end" ? currentNode : chapter1EndNode;

  return (
    <SafeAreaProvider>
      <View style={styles.safeArea}>
        <StatusBar hidden style="light" />
      {screen === "home" ? (
        <HomeScreen
          hasSave={hasActiveSession || save !== null}
          loading={loading}
          onStart={openChapters}
          onContinue={openChapters}
        />
      ) : screen === "chapters" ? (
        <ChapterSelectScreen
          hasSave={hasChapter1Progress}
          completed={state.phase === "completed" || Boolean(save?.completedChapters.includes(chapter1.id))}
          loading={loading || chapterAssetsLoading || chapterResetting}
          onBack={() => setScreen("home")}
          onPlay={continueGame}
          onRestart={resetChapterProgress}
        />
      ) : screen === "ending" ? (
        <EndingScreen title={endingNode.title} text={endingNode.text} onChapters={openChapters} onReplay={startNew} />
      ) : (
        <StoryScreen
          state={state}
          reduceMotion={save?.settings.reduceMotion ?? false}
          onAdvance={() => dispatch({
            type: "ADVANCE",
            expectedNodeId: state.currentNodeId,
            expectedPhase: state.phase,
            expectedReactionBeatIndex: state.phase === "choice_result"
              ? state.reactionBeatIndex
              : undefined,
          })}
          onChoose={(choiceId) => dispatch({
            type: "SELECT_CHOICE",
            choiceId,
            expectedNodeId: state.currentNodeId,
            expectedPhase: state.phase,
          })}
          onRetry={() => dispatch({ type: "RETRY_CHECKPOINT" })}
          onMenu={openChapters}
          onCharacterTyped={playTypingTick}
          onTypingChange={handleTypingChange}
        />
      )}
      {chapterAssetsLoading ? <ChapterLoadingOverlay /> : null}
      {chapterWarmupActive ? (
        <ChapterImageWarmup
          sources={chapter1NativeWarmupModules}
          onComplete={finishChapterWarmup}
          onError={failChapterWarmup}
        />
      ) : null}
      {storageMessage ? (
        <SafeAreaView pointerEvents="none" edges={["bottom", "left", "right"]} style={styles.toastSafe}>
          <View style={styles.toast}>
            <Text style={styles.toastText}>{storageMessage}</Text>
          </View>
        </SafeAreaView>
      ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.ink },
  toastSafe: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingBottom: 12 },
  toast: { borderRadius: 13, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: "rgba(7,24,47,0.96)", borderWidth: 1, borderColor: "rgba(121,228,255,0.32)" },
  toastText: { color: colors.paperBright, textAlign: "center", fontSize: 12, lineHeight: 17 },
});
