import { Pressable, StyleSheet, View } from "react-native";
import { useCallback, useEffect, useRef, useState } from "react";

import { CharacterStage } from "../components/CharacterStage";
import { ChoicePanel } from "../components/ChoicePanel";
import { ChoiceResultCard } from "../components/ChoiceResultCard";
import { DialoguePanel } from "../components/DialoguePanel";
import { LivingBackground } from "../components/LivingBackground";
import { TopBar } from "../components/TopBar";
import {
  getCurrentNode,
  getFailureReactionBeat,
  getPresentedProgress,
  getPresentedStage,
  isFailureReactionComplete,
} from "../story/engine";
import type { DialogueNode, NarrationNode, StoryState } from "../story/types";

interface StoryScreenProps {
  state: StoryState;
  reduceMotion: boolean;
  onAdvance: () => void;
  onChoose: (choiceId: string) => void;
  onRetry: () => void;
  onMenu: () => void;
  onCharacterTyped?: () => void;
  onTypingChange?: (isTyping: boolean) => void;
}

export function StoryScreen({
  state,
  reduceMotion,
  onAdvance,
  onChoose,
  onRetry,
  onMenu,
  onCharacterTyped,
  onTypingChange,
}: StoryScreenProps) {
  const [tapSignal, setTapSignal] = useState(0);
  const [portraitReadiness, setPortraitReadiness] = useState({ key: "", ready: false });
  const [portraitFailureKey, setPortraitFailureKey] = useState<string | null>(null);
  const portraitGateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const node = getCurrentNode(state);
  const stage = getPresentedStage(state);
  const progress = getPresentedProgress(state);
  const chapterProgress = ((progress.sceneIndex - 1) + progress.beatIndex / progress.beatCount) / progress.sceneCount;
  const failureBeat = getFailureReactionBeat(state);
  const failureTextNode: DialogueNode | NarrationNode | undefined =
    state.phase === "choice_result" && failureBeat
      ? failureBeat.kind === "dialogue"
        ? {
            id: `${state.choiceNodeId}:failure:${state.reactionBeatIndex}`,
            kind: "dialogue",
            speakerId: failureBeat.speakerId,
            text: failureBeat.text,
            stage: failureBeat.stage,
            progress,
            next: state.choiceNodeId,
          }
        : {
            id: `${state.choiceNodeId}:failure:${state.reactionBeatIndex}`,
            kind: "narration",
            text: failureBeat.text,
            stage: failureBeat.stage,
            progress,
            next: state.choiceNodeId,
          }
      : undefined;
  const activeTextNode = state.phase === "reading"
    && (node.kind === "narration" || node.kind === "dialogue")
      ? node
      : failureTextNode;
  const speakerSide = activeTextNode?.kind === "dialogue" && activeTextNode.speakerId === "wahyu"
    ? "left" as const
    : "right" as const;
  const visibleActors = activeTextNode?.kind === "dialogue"
      ? stage.actors
          .filter((actor) => actor.characterId === activeTextNode.speakerId)
          .slice(0, 1)
          .map((actor) => ({ ...actor, position: speakerSide }))
      : state.phase === "reading" && node.kind === "choice"
        ? [
            {
              ...(stage.actors.find((actor) => actor.characterId === "wahyu") ?? {
                characterId: "wahyu" as const,
                emotionVariant: "neutral_02" as const,
                focus: true,
              }),
              position: "left" as const,
            },
          ]
        : [];
  const failureReactionComplete = isFailureReactionComplete(state);
  const needsPortrait = visibleActors.length > 0;
  // Decode readiness belongs to the visual portrait, not to the dialogue
  // node. Keeping the key stable when consecutive beats reuse the same actor
  // prevents the panel/portrait from disappearing for one render between
  // lines while still gating a genuinely new expression until Image.onLoad.
  const portraitKey = visibleActors.length
    ? visibleActors
        .map((actor) => `${actor.characterId}:${actor.emotionVariant}:${actor.position}`)
        .join("|")
    : "no-portrait";
  const portraitGateOpen = !needsPortrait
    || (portraitReadiness.key === portraitKey && portraitReadiness.ready)
    || portraitFailureKey === portraitKey;

  const handlePortraitReady = useCallback((ready: boolean) => {
    setPortraitReadiness((current) => (
      current.key === portraitKey && current.ready === ready
        ? current
        : { key: portraitKey, ready }
    ));
  }, [portraitKey]);

  useEffect(() => {
    setPortraitFailureKey(null);
    if (portraitGateTimerRef.current !== null) clearTimeout(portraitGateTimerRef.current);
    // A corrupt/unavailable image must not deadlock the story forever. The
    // portrait renderer keeps retrying, while this safety valve releases only
    // the interaction layer after a generous native-decode timeout.
    if (needsPortrait) {
      portraitGateTimerRef.current = setTimeout(() => setPortraitFailureKey(portraitKey), 6000);
    }
    return () => {
      if (portraitGateTimerRef.current !== null) clearTimeout(portraitGateTimerRef.current);
      portraitGateTimerRef.current = null;
    };
  }, [needsPortrait, portraitKey]);
  const handleScreenTap = useCallback(() => {
    if (!activeTextNode) return;
    setTapSignal((signal) => signal + 1);
  }, [activeTextNode]);

  return (
    <View style={styles.container}>
      <LivingBackground
        backgroundId={stage.backgroundId}
        motion={stage.cameraMotion}
        transition={stage.transition}
        reduceMotion={reduceMotion}
        sceneKey={`${stage.backgroundId}:${stage.cameraMotion ?? "still"}:${stage.transition ?? "cut"}:${
          stage.transition === "soft_fade" ? progress.sceneIndex : "steady"
        }`}
        fadeIn={stage.transition === "soft_fade"}
      />
      <View style={styles.vignetteTop} />
      <CharacterStage
        actors={visibleActors}
        presentation="dialogue"
        readinessKey={portraitKey}
        onReadyChange={handlePortraitReady}
        onLoadFailure={() => undefined}
      />
      {portraitGateOpen && activeTextNode ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Lanjutkan teks"
          onPress={handleScreenTap}
          style={styles.storyTapLayer}
        />
      ) : null}
      <TopBar sceneLabel={progress.sceneLabel} progress={chapterProgress} onMenu={onMenu} />
      <View
        style={[
          styles.bottomArea,
          state.phase === "reading" && node.kind === "choice" ? styles.choiceArea : null,
        ]}
      >
        {portraitGateOpen && activeTextNode ? (
          <DialoguePanel
            node={activeTextNode}
            onAdvance={onAdvance}
            speakerSide={speakerSide}
            tapSignal={tapSignal}
            onCharacterTyped={onCharacterTyped}
            onTypingChange={onTypingChange}
          />
        ) : null}
        {state.phase === "reading" && portraitGateOpen && node.kind === "choice" ? (
          <ChoicePanel node={node} onChoose={onChoose} />
        ) : null}
      </View>
      {state.phase === "choice_result" && state.outcome === "fail" && failureReactionComplete ? (
        <ChoiceResultCard onRetry={onRetry} onMenu={onMenu} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden", backgroundColor: "#07182F" },
  vignetteTop: { position: "absolute", top: 0, left: 0, right: 0, height: 130, backgroundColor: "rgba(4,21,42,0.12)" },
  storyTapLayer: { ...StyleSheet.absoluteFillObject, zIndex: 5 },
  bottomArea: { position: "absolute", left: 0, right: 0, bottom: 0 },
  choiceArea: { top: "53.8%" },
});
