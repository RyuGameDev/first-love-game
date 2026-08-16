import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  type ImageErrorEventData,
  type ImageSourcePropType,
  type NativeSyntheticEvent,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Polygon } from "react-native-svg";

import { getSprite } from "../assets";
import type { CharacterId, StageActor } from "../story/types";
import { colors } from "../theme";

interface CharacterStageProps {
  actors: readonly StageActor[];
  /** Keeps portrait geometry intentional for dialogue, choices, and retry UI. */
  presentation?: "dialogue" | "choice" | "result";
  /** Fires only after every requested portrait has crossed native Image.onLoad. */
  onReadyChange?: (ready: boolean) => void;
  onLoadFailure?: () => void;
  /** A story-node key prevents stale readiness from leaking into a new beat. */
  readinessKey?: string;
}

interface PortraitFraming {
  /** Small identity-specific correction; the source aspect ratio is preserved. */
  scale: number;
  offsetX: number;
  offsetY: number;
}

const referenceCanvas: Readonly<Record<CharacterId, { width: number; height: number }>> = {
  wahyu: { width: 1024, height: 1536 },
  rehan: { width: 1024, height: 1536 },
  vera: { width: 1024, height: 1536 },
  febri: { width: 1122, height: 1402 },
  lala: { width: 1122, height: 1402 },
  sera: { width: 1023, height: 1537 },
};

const spriteAspect = Object.fromEntries(
  Object.entries(referenceCanvas).map(([characterId, canvas]) => [
    characterId,
    canvas.width / canvas.height,
  ]),
) as Readonly<Record<CharacterId, number>>;

const portraitFraming: Readonly<Record<CharacterId, PortraitFraming>> = {
  wahyu: { scale: 1.02, offsetX: 0, offsetY: 0 },
  rehan: { scale: 1.01, offsetX: 0, offsetY: -0.005 },
  vera: { scale: 0.98, offsetX: 0.025, offsetY: 0 },
  febri: { scale: 1, offsetX: 0, offsetY: 0 },
  lala: { scale: 1.03, offsetX: 0, offsetY: -0.005 },
  sera: { scale: 1, offsetX: 0, offsetY: 0 },
};

/**
 * The reference changes the portrait card's colour with the acting beat, not
 * with the character identity. Keeping that rule here also makes another
 * expression variant feel visually different even when its pose is similar.
 */
const emotionBackplateColors: Readonly<Record<string, string>> = {
  neutral: "#3187B9",
  calm: "#3187B9",
  reserved: "#3187B9",
  friendly: "#10A5B4",
  warm: "#10A5B4",
  cheerful: "#E6A23A",
  curious: "#D99132",
  surprised: "#D99132",
  shy: "#B85FA9",
  flustered: "#B85FA9",
  teasing: "#D3448B",
  awkward: "#687F9F",
  confused: "#687F9F",
  sleepy: "#526A8C",
  sad: "#526A8C",
  lonely: "#526A8C",
  angry: "#C43D4D",
  annoyed: "#C43D4D",
  upset: "#C43D4D",
  tense: "#B84255",
  failure: "#B84255",
};

function getEmotionBackplateColor(emotionVariant: string) {
  const emotion = emotionVariant.split("_")[0] ?? "neutral";
  return emotionBackplateColors[emotion] ?? emotionBackplateColors.neutral;
}

const defaultPositions: Record<StageActor["position"], number> = {
  far_left: 29,
  left: 37,
  center: 50,
  right: 63,
  far_right: 71,
};

const crowdedPositions: Record<StageActor["position"], number> = {
  far_left: 14,
  left: 32,
  center: 50,
  right: 68,
  far_right: 86,
};

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

interface PortraitRenderSpec {
  actor: StageActor;
  assetKey: string;
  source: ImageSourcePropType;
  frameWidth: number;
  frameHeight: number;
  stageBottom: number;
  anchor: number;
  imagePosition: {
    width: number;
    height: number;
    left: number;
    top: number;
  };
  zIndex: number;
}

interface PortraitVisualProps {
  spec: PortraitRenderSpec;
  visible: boolean;
  retryNonce?: number;
  onLoad?: () => void;
  onError?: (event: NativeSyntheticEvent<ImageErrorEventData>) => void;
}

function PortraitVisual({
  spec,
  visible,
  retryNonce = 0,
  onLoad,
  onError,
}: PortraitVisualProps) {
  return (
    <View
      style={[
        styles.portraitViewport,
        {
          width: spec.frameWidth,
          height: spec.frameHeight,
          left: `${spec.anchor}%`,
          bottom: spec.stageBottom,
          marginLeft: -spec.frameWidth / 2,
          zIndex: spec.zIndex,
        },
      ]}
    >
      {visible ? (
        <View style={styles.backplate}>
          <Svg
            accessible={false}
            height="100%"
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
            width="100%"
          >
            <Polygon
              fill="#FFFFFF"
              points="18,1 82,1 99,25 89,99 11,99 1,25"
            />
            <Polygon
              fill={getEmotionBackplateColor(spec.actor.emotionVariant)}
              points="20,5 80,5 94,27 85,95 15,95 6,27"
            />
            <Polygon
              fill="none"
              opacity={0.3}
              points="22,8 78,8 91,29 82,92 18,92 9,29"
              stroke="#DDFBFF"
              strokeLinejoin="round"
              strokeWidth="1.2"
            />
          </Svg>
        </View>
      ) : null}
      {visible ? (
        <Image
          accessible={false}
          fadeDuration={0}
          source={spec.source}
          resizeMode="contain"
          tintColor="#FFFFFF"
          style={[styles.sprite, styles.spriteOutline, spec.imagePosition]}
        />
      ) : null}
      <Image
        key={`${spec.assetKey}-${retryNonce}`}
        accessible={false}
        accessibilityIgnoresInvertColors
        fadeDuration={0}
        onError={onError}
        onLoad={onLoad}
        source={spec.source}
        resizeMode="contain"
        style={[
          styles.sprite,
          spec.imagePosition,
          !visible && styles.spriteDecoding,
        ]}
      />
    </View>
  );
}

interface PortraitSlotProps {
  spec: PortraitRenderSpec;
  readinessToken: string;
  onReadyChange: (assetKey: string, ready: boolean) => void;
  onLoadFailure?: () => void;
}

/**
 * An expression change keeps the last successful portrait of that same
 * character. When identity changes, the old speaker is removed immediately
 * so a choice can never flash the opponent while Wahyu is decoding. The
 * incoming native Image is promoted only after its successful `onLoad`.
 */
function PortraitSlot({ spec, readinessToken, onReadyChange, onLoadFailure }: PortraitSlotProps) {
  const [loadedTargetKey, setLoadedTargetKey] = useState<string | null>(null);
  const [displayedSpec, setDisplayedSpec] = useState<PortraitRenderSpec | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const targetKeyRef = useRef(spec.assetKey);
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onReadyChangeRef = useRef(onReadyChange);
  const onLoadFailureRef = useRef(onLoadFailure);
  targetKeyRef.current = spec.assetKey;
  onReadyChangeRef.current = onReadyChange;
  onLoadFailureRef.current = onLoadFailure;

  const targetReady = loadedTargetKey === spec.assetKey;

  useEffect(() => {
    retryCountRef.current = 0;
    setRetryNonce(0);
    onReadyChangeRef.current(spec.assetKey, false);
    return () => {
      if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
    };
  }, [spec.assetKey]);

  useEffect(() => {
    // When the story advances but keeps the same expression, the Image does
    // not reload (correctly). Re-publish its already-decoded status for the new
    // node signature so the parent gate cannot wait forever.
    onReadyChangeRef.current(spec.assetKey, targetReady);
  }, [readinessToken, spec.assetKey, targetReady]);

  // Keep the successful fallback's geometry current across rotation/resize.
  useEffect(() => {
    if (targetReady) setDisplayedSpec(spec);
  }, [
    spec.anchor,
    spec.frameHeight,
    spec.frameWidth,
    spec.imagePosition.height,
    spec.imagePosition.left,
    spec.imagePosition.top,
    spec.imagePosition.width,
    spec.stageBottom,
    spec.zIndex,
    targetReady,
  ]);

  const handleLoad = useCallback(() => {
    if (targetKeyRef.current !== spec.assetKey) return;
    if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    retryCountRef.current = 0;
    setDisplayedSpec(spec);
    setLoadedTargetKey(spec.assetKey);
    onReadyChangeRef.current(spec.assetKey, true);
  }, [spec]);

  const handleError = useCallback((_event: NativeSyntheticEvent<ImageErrorEventData>) => {
    if (targetKeyRef.current !== spec.assetKey) return;
    onLoadFailureRef.current?.();
    onReadyChangeRef.current(spec.assetKey, false);

    // Bundled images normally decode immediately. If Android temporarily
    // rejects one under memory pressure, remount just that Image with a short
    // backoff; the previous successful sprite stays visible meanwhile.
    retryCountRef.current += 1;
    const delay = retryCountRef.current <= 2 ? 100 * retryCountRef.current : 1200;
    if (retryTimerRef.current !== null) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = setTimeout(() => {
      if (targetKeyRef.current === spec.assetKey) {
        setRetryNonce((nonce) => nonce + 1);
      }
    }, delay);
  }, [spec.assetKey]);

  return (
    <>
      {displayedSpec
      && displayedSpec.assetKey !== spec.assetKey
      && displayedSpec.actor.characterId === spec.actor.characterId ? (
        <PortraitVisual spec={displayedSpec} visible />
      ) : null}
      <PortraitVisual
        spec={spec}
        visible={targetReady}
        retryNonce={retryNonce}
        onError={handleError}
        onLoad={handleLoad}
      />
    </>
  );
}

export function CharacterStage({
  actors,
  presentation = "dialogue",
  onReadyChange,
  onLoadFailure,
  readinessKey,
}: CharacterStageProps) {
  const { width, height } = useWindowDimensions();
  const crowded = actors.length >= 3;
  const paired = actors.length === 2;
  const actorSignature = actors
    .map((actor) => `${actor.characterId}:${actor.emotionVariant}:${actor.position}`)
    .join("|");
  const stageSignature = `${readinessKey ?? "stage"}:${actorSignature}`;
  const [readiness, setReadiness] = useState<{
    signature: string;
    slots: Readonly<Record<number, { assetKey: string; ready: boolean }>>;
  }>({ signature: "", slots: {} });

  // On the phone capture the old backplate occupied almost the full width and
  // read as a wide trapezoid. A narrower, taller viewport preserves the six
  // edges and leaves visible background around the acting portrait.
  const presentationWidth = presentation === "choice" ? 0.64 : presentation === "result" ? 0.62 : 0.68;
  const presentationHeight = presentation === "choice" ? 0.32 : presentation === "result" ? 0.34 : 0.33;
  const frameHeight = crowded
    ? clamp(height * 0.27, 190, 250)
    : paired
      ? clamp(height * 0.3, 208, 268)
      : clamp(height * presentationHeight, 218, presentation === "result" ? 286 : 278);
  const frameWidth = crowded
    ? clamp(width * 0.42, 152, 218)
    : paired
      ? clamp(width * 0.56, 202, 270)
      : clamp(width * presentationWidth, 224, presentation === "dialogue" ? 292 : 278);
  const stageBottom = crowded
    ? clamp(height * 0.39, 245, 700)
    : paired
      ? clamp(height * 0.42, 260, 720)
      : presentation === "choice"
        // Match the fixed 53.8%-from-top choice region at every tall ratio.
        ? height * 0.462 - clamp(height * 0.045, 25, 55)
        : presentation === "result"
          // The retry caption starts near 53% from the top.
          ? height * 0.47
          // Dialogue-panel height and bottom offset are both capped, so the
          // portrait stays attached to that panel on unusually tall devices.
          : clamp(height * 0.435, 256, 382);

  const stageReady = actors.length === 0 || (
    readiness.signature === stageSignature
    && actors.every((actor, index) => {
      const slot = readiness.slots[index];
      return slot?.assetKey === `${actor.characterId}:${actor.emotionVariant}` && slot.ready;
    })
  );

  useEffect(() => {
    onReadyChange?.(stageReady);
  }, [onReadyChange, stageReady]);

  const handlePortraitReady = useCallback((
    slotIndex: number,
    assetKey: string,
    ready: boolean,
  ) => {
    setReadiness((current) => {
      const currentSlot = current.signature === stageSignature ? current.slots[slotIndex] : undefined;
      if (
        current.signature === stageSignature
        && currentSlot?.assetKey === assetKey
        && currentSlot.ready === ready
      ) {
        return current;
      }
      return {
        signature: stageSignature,
        slots: {
          ...(current.signature === stageSignature ? current.slots : {}),
          [slotIndex]: { assetKey, ready },
        },
      };
    });
  }, [stageSignature]);

  return (
    <View pointerEvents="none" style={styles.stage}>
      {actors.map((actor, index) => {
        const source = getSprite(actor.characterId, actor.emotionVariant);
        if (!source) return null;

        // Static metadata is reliable on native and web. `resolveAssetSource`
        // is not implemented by React Native Web and previously crashed as
        // soon as the first speaking character appeared.
        const sourceAspect = spriteAspect[actor.characterId];
        const framing = portraitFraming[actor.characterId];
        // The taller source image is intentionally clipped to a bust portrait.
        // At the reference size this yields roughly 185-195 px at the shoulders,
        // rather than the near-full-width torso used by the previous layout.
        const portraitScale = crowded
          ? 1.58
          : paired
            ? 1.54
            : presentation === "result"
              ? 1.46
              : presentation === "choice"
                ? 1.5
                : 1.52;
        const imageHeight = frameHeight * portraitScale * framing.scale;
        const imageWidth = imageHeight * sourceAspect;
        const anchor = crowded ? crowdedPositions[actor.position] : defaultPositions[actor.position];
        const xCorrection = framing.offsetX * frameWidth;
        const yCorrection = framing.offsetY * frameHeight;
        const imagePosition = {
          width: imageWidth,
          height: imageHeight,
          left: frameWidth / 2 - imageWidth / 2 + xCorrection,
          top: yCorrection,
        };

        const spec: PortraitRenderSpec = {
          actor,
          assetKey: `${actor.characterId}:${actor.emotionVariant}`,
          source,
          frameWidth,
          frameHeight,
          stageBottom,
          anchor,
          imagePosition,
          zIndex: actor.layer ?? index,
        };

        return (
          <PortraitSlot
            key={`portrait-slot-${index}`}
            spec={spec}
            readinessToken={stageSignature}
            onLoadFailure={onLoadFailure}
            onReadyChange={(assetKey, ready) => handlePortraitReady(index, assetKey, ready)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  portraitViewport: {
    position: "absolute",
    overflow: "hidden",
  },
  backplate: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "13%",
    bottom: 0,
    shadowColor: colors.navy,
    shadowOpacity: 0.38,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 5 },
    elevation: 5,
  },
  sprite: {
    position: "absolute",
  },
  spriteOutline: {
    transform: [{ scale: 1.025 }],
  },
  spriteDecoding: {
    opacity: 0.001,
  },
});
