import { useCallback, useEffect, useRef, useState } from "react";
import {
  Image,
  type ImageErrorEventData,
  type ImageSourcePropType,
  type NativeSyntheticEvent,
  StyleSheet,
  View,
} from "react-native";

interface ChapterImageWarmupProps {
  sources: readonly ImageSourcePropType[];
  onComplete: () => void;
  onError: (error: Error) => void;
}

const MAX_RETRIES_PER_IMAGE = 2;

/**
 * Mounts one real RN Image at a time and advances only after `onLoad`.
 * Unlike Image.prefetch this crosses Android's native bitmap-decode boundary,
 * while the one-image working set avoids a large simultaneous RAM spike.
 */
export function ChapterImageWarmup({
  sources,
  onComplete,
  onError,
}: ChapterImageWarmupProps) {
  const [index, setIndex] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const retryCountRef = useRef(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (sources.length === 0 && !finishedRef.current) {
      finishedRef.current = true;
      onComplete();
    }
  }, [onComplete, sources.length]);

  const handleLoad = useCallback(() => {
    if (finishedRef.current) return;
    retryCountRef.current = 0;
    if (index + 1 >= sources.length) {
      finishedRef.current = true;
      onComplete();
      return;
    }
    setIndex((current) => current + 1);
    setRetryNonce(0);
  }, [index, onComplete, sources.length]);

  const handleError = useCallback((event: NativeSyntheticEvent<ImageErrorEventData>) => {
    if (finishedRef.current) return;
    if (retryCountRef.current < MAX_RETRIES_PER_IMAGE) {
      retryCountRef.current += 1;
      setRetryNonce((nonce) => nonce + 1);
      return;
    }
    finishedRef.current = true;
    onError(new Error(event.nativeEvent.error || `Gagal mendecode gambar Chapter 1 ke-${index + 1}.`));
  }, [index, onError]);

  const source = sources[index];
  if (!source || finishedRef.current) return null;

  return (
    <View
      collapsable={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.decodeHost}
    >
      <Image
        key={`${index}-${retryNonce}`}
        accessible={false}
        fadeDuration={0}
        onError={handleError}
        onLoad={handleLoad}
        resizeMode="contain"
        source={source}
        style={styles.decodeImage}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  decodeHost: {
    position: "absolute",
    left: -400,
    top: 0,
    width: 320,
    height: 480,
    opacity: 0.001,
    overflow: "hidden",
  },
  decodeImage: {
    width: 320,
    height: 480,
  },
});
