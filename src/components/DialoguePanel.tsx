import type { NativeSyntheticEvent, TextLayoutEventData } from "react-native";
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { characterNames } from "../assets";
import type { DialogueNode, NarrationNode } from "../story/types";
import { colors, shadows } from "../theme";

interface DialoguePanelProps {
  node: DialogueNode | NarrationNode;
  onAdvance: () => void;
  /** Increment this value for every tap captured by the full story screen. */
  tapSignal?: number;
  /** Side occupied by the speaking portrait and its attached name tab. */
  speakerSide?: "left" | "right";
  /** Lets the audio layer start and stop its typing loop without owning text state. */
  onTypingChange?: (isTyping: boolean) => void;
  /** Called for each visible non-whitespace character; useful for a typing SFX. */
  onCharacterTyped?: () => void;
}

const TYPE_INTERVAL_MS = 26;
const PAGE_CHANGE_GAP_MS = 90;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(Math.max(value, minimum), maximum);
}

/**
 * Conservative first-frame pagination. The hidden Text measurement below
 * replaces this estimate with Android's real wrapped lines as soon as layout
 * completes. Keeping this pure fallback also makes the component safe on a
 * renderer that does not implement `onTextLayout`.
 */
export function paginateDialogueText(
  text: string,
  charactersPerLine: number,
  linesPerPage: number,
) {
  const normalised = text.trim().replace(/\r\n/g, "\n");
  if (!normalised) return [""];

  const pages: string[] = [];
  let pageLines: string[] = [];
  let currentLine = "";

  const commitLine = () => {
    if (currentLine) pageLines.push(currentLine);
    currentLine = "";
    if (pageLines.length >= linesPerPage) {
      pages.push(pageLines.join("\n"));
      pageLines = [];
    }
  };

  normalised.split("\n").forEach((paragraph, paragraphIndex, paragraphs) => {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    words.forEach((word) => {
      const chunks = word.length > charactersPerLine
        ? word.match(new RegExp(`.{1,${charactersPerLine}}`, "g")) ?? [word]
        : [word];

      chunks.forEach((chunk) => {
        const candidate = currentLine ? `${currentLine} ${chunk}` : chunk;
        if (candidate.length <= charactersPerLine) {
          currentLine = candidate;
        } else {
          commitLine();
          currentLine = chunk;
        }
      });
    });

    if (paragraphIndex < paragraphs.length - 1) commitLine();
  });

  if (currentLine) pageLines.push(currentLine);
  if (pageLines.length) pages.push(pageLines.join("\n"));
  return pages.length ? pages : [""];
}

function paginateMeasuredLines(lines: readonly string[], linesPerPage: number) {
  if (!lines.length) return [];
  const pages: string[] = [];
  for (let index = 0; index < lines.length; index += linesPerPage) {
    pages.push(lines.slice(index, index + linesPerPage).join("\n"));
  }
  return pages;
}

function sameLines(left: readonly string[] | null, right: readonly string[]) {
  return left?.length === right.length && left.every((line, index) => line === right[index]);
}

export function DialoguePanel({
  node,
  onAdvance,
  tapSignal = 0,
  speakerSide,
  onTypingChange,
  onCharacterTyped,
}: DialoguePanelProps) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const isNarration = node.kind === "narration";
  const resolvedSpeakerSide = speakerSide ?? (
    !isNarration && node.speakerId === "wahyu" ? "left" : "right"
  );
  const speaker = isNarration ? "Narasi" : characterNames[node.speakerId];

  const panelHeight = isNarration
    ? clamp(height * 0.232, 164, 196)
    : clamp(height * 0.192, 146, 166);
  // Keep narration around the upper-middle of the viewport on both compact
  // and tall phones. Dialogue remains anchored near its portrait below.
  const narrationBottomMargin = Math.max(
    Math.max(insets.bottom, 6),
    height - height * 0.42 - panelHeight / 2,
  );
  const fontSize = clamp(width * (isNarration ? 0.044 : 0.045), 16, 18.5);
  const lineHeight = Math.round(fontSize * 1.38);
  const linesPerPage = isNarration && panelHeight >= 190 ? 5 : 4;
  const charactersPerLine = clamp(
    Math.floor((width - (isNarration ? 96 : 92)) / (fontSize * 0.58)),
    23,
    48,
  );

  const fallbackPages = useMemo(
    () => paginateDialogueText(node.text, charactersPerLine, linesPerPage),
    [charactersPerLine, linesPerPage, node.text],
  );
  const [measuredLines, setMeasuredLines] = useState<readonly string[] | null>(null);
  const measuredPages = useMemo(
    () => measuredLines ? paginateMeasuredLines(measuredLines, linesPerPage) : [],
    [linesPerPage, measuredLines],
  );
  const pages = measuredPages.length ? measuredPages : fallbackPages;
  const pageSignature = pages.join("\u241e");

  const [pageIndex, setPageIndex] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [isChangingPage, setIsChangingPage] = useState(false);
  const pageChangeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingGenerationRef = useRef(0);
  const lastTapSignalRef = useRef(tapSignal);
  const onAdvanceRef = useRef(onAdvance);
  const onCharacterTypedRef = useRef(onCharacterTyped);
  const previousPageSignatureRef = useRef(pageSignature);

  const currentPage = pages[Math.min(pageIndex, pages.length - 1)] ?? "";
  const pageCharacters = useMemo(() => Array.from(currentPage), [currentPage]);
  const isTyping = !isChangingPage && revealedCount < pageCharacters.length;
  const visibleText = isChangingPage
    ? ""
    : pageCharacters.slice(0, revealedCount).join("");

  const cancelPendingCharacter = useCallback(() => {
    typingGenerationRef.current += 1;
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    onAdvanceRef.current = onAdvance;
  }, [onAdvance]);

  useEffect(() => {
    onCharacterTypedRef.current = onCharacterTyped;
  }, [onCharacterTyped]);

  useEffect(() => {
    cancelPendingCharacter();
    setMeasuredLines(null);
    setPageIndex(0);
    setRevealedCount(0);
    setIsChangingPage(false);
    previousPageSignatureRef.current = "";

    if (pageChangeTimerRef.current) {
      clearTimeout(pageChangeTimerRef.current);
      pageChangeTimerRef.current = null;
    }
  }, [cancelPendingCharacter, node.id, width]);

  useEffect(() => {
    if (previousPageSignatureRef.current === pageSignature) return;
    previousPageSignatureRef.current = pageSignature;
    cancelPendingCharacter();
    setPageIndex(0);
    setRevealedCount(0);
    setIsChangingPage(false);
  }, [cancelPendingCharacter, pageSignature]);

  useEffect(() => {
    onTypingChange?.(isTyping);
  }, [isTyping, onTypingChange]);

  useEffect(() => {
    if (!isTyping) return;

    const generation = ++typingGenerationRef.current;
    typingTimerRef.current = setTimeout(() => {
      if (generation !== typingGenerationRef.current) return;
      typingTimerRef.current = null;

      const nextCount = Math.min(revealedCount + 1, pageCharacters.length);
      const typedCharacter = pageCharacters[nextCount - 1];
      setRevealedCount(nextCount);
      if (typedCharacter && !/\s/.test(typedCharacter)) {
        onCharacterTypedRef.current?.();
      }
    }, TYPE_INTERVAL_MS);

    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
      if (typingGenerationRef.current === generation) typingGenerationRef.current += 1;
    };
  }, [isTyping, pageCharacters, revealedCount]);

  useEffect(
    () => () => {
      if (pageChangeTimerRef.current) clearTimeout(pageChangeTimerRef.current);
      cancelPendingCharacter();
      onTypingChange?.(false);
    },
    [cancelPendingCharacter, onTypingChange],
  );

  const handleTextLayout = useCallback(
    (event: NativeSyntheticEvent<TextLayoutEventData>) => {
      const nextLines = event.nativeEvent.lines
        .map((line) => line.text.replace(/[ \t]+$/g, ""))
        .filter((line) => line.length > 0);
      if (!nextLines.length) return;
      setMeasuredLines((current) => sameLines(current, nextLines) ? current : nextLines);
    },
    [],
  );

  const handleTap = useCallback(() => {
    if (isChangingPage) return;

    if (revealedCount < pageCharacters.length) {
      cancelPendingCharacter();
      onTypingChange?.(false);
      setRevealedCount(pageCharacters.length);
      return;
    }

    if (pageIndex < pages.length - 1) {
      cancelPendingCharacter();
      onTypingChange?.(false);
      setIsChangingPage(true);
      setRevealedCount(0);
      pageChangeTimerRef.current = setTimeout(() => {
        setPageIndex((index) => Math.min(index + 1, pages.length - 1));
        setIsChangingPage(false);
        pageChangeTimerRef.current = null;
      }, PAGE_CHANGE_GAP_MS);
      return;
    }

    cancelPendingCharacter();
    onAdvanceRef.current();
  }, [
    cancelPendingCharacter,
    isChangingPage,
    onTypingChange,
    pageCharacters.length,
    pageIndex,
    pages.length,
    revealedCount,
  ]);

  useEffect(() => {
    if (tapSignal === lastTapSignalRef.current) return;
    lastTapSignalRef.current = tapSignal;
    handleTap();
  }, [handleTap, tapSignal]);

  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityLabel={`${speaker}: ${node.text}`}
      style={[
        styles.card,
        isNarration && styles.narrationCard,
        {
          height: panelHeight,
          marginBottom: isNarration
            ? narrationBottomMargin
            : Math.max(insets.bottom, 6) + clamp(height * 0.247, 142, 214),
          marginLeft: Math.max(insets.left, 0) + (isNarration ? 24 : 18),
          marginRight: Math.max(insets.right, 0) + (isNarration ? 24 : 18),
        },
      ]}
    >
      {!isNarration ? (
        <>
          <View
            style={[
              styles.speechPointBorder,
              resolvedSpeakerSide === "left" ? styles.tailLeft : styles.tailRight,
            ]}
          />
          <View
            style={[
              styles.speechPointFill,
              resolvedSpeakerSide === "left" ? styles.tailFillLeft : styles.tailFillRight,
            ]}
          />
          <View
            style={[
              styles.namePlate,
              resolvedSpeakerSide === "left" ? styles.namePlateLeft : styles.namePlateRight,
            ]}
          >
            <Text maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.name}>
              {speaker.toUpperCase()}
            </Text>
          </View>
        </>
      ) : (
        <View style={styles.narrationCap}>
          {[0, 1, 2].map((marker) => (
            <View
              key={marker}
              style={[
                styles.capSquare,
                marker === Math.min(pageIndex, 2) && styles.capSquareActive,
              ]}
            />
          ))}
        </View>
      )}

      <View style={styles.textViewport}>
        <View style={styles.copyArea}>
          <Text
            accessible={false}
            key={`${node.id}-${Math.round(width)}-${Math.round(fontSize * 10)}`}
            maxFontSizeMultiplier={1.1}
            onTextLayout={handleTextLayout}
            style={[
              styles.text,
              isNarration && styles.narrationText,
              { fontSize, lineHeight },
              styles.measureText,
            ]}
          >
            {node.text}
          </Text>
          <Text
            maxFontSizeMultiplier={1.1}
            numberOfLines={linesPerPage}
            style={[
              styles.text,
              isNarration && styles.narrationText,
              { fontSize, lineHeight },
            ]}
          >
            {visibleText}
          </Text>
        </View>
      </View>

      <View style={[styles.advanceMark, isTyping && styles.continueRowHidden]}>
        <Text maxFontSizeMultiplier={1} style={styles.chevron}>›</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 8,
    borderRadius: 22,
    backgroundColor: "#166D9F",
    borderWidth: 4,
    borderColor: "rgba(225, 248, 255, 0.98)",
    borderBottomWidth: 8,
    borderBottomColor: "#0A436E",
    overflow: "visible",
    ...shadows.card,
  },
  narrationCard: {
    borderRadius: 10,
    backgroundColor: "#407FA8",
    borderColor: "#E6F3F6",
    borderBottomColor: "#315E7E",
  },
  speechPointBorder: {
    position: "absolute",
    zIndex: -2,
    top: -22,
    width: 56,
    height: 56,
    borderRadius: 7,
    backgroundColor: "#DFF2F8",
    transform: [{ rotate: "45deg" }],
  },
  speechPointFill: {
    position: "absolute",
    zIndex: -1,
    top: -14,
    width: 43,
    height: 43,
    borderRadius: 5,
    backgroundColor: "#FDE9D8",
    transform: [{ rotate: "45deg" }],
  },
  tailLeft: { left: 38 },
  tailRight: { right: 38 },
  tailFillLeft: { left: 45 },
  tailFillRight: { right: 45 },
  namePlate: {
    position: "absolute",
    zIndex: 3,
    top: -20,
    minWidth: 96,
    maxWidth: "48%",
    height: 27,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 17,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    backgroundColor: "#167EAF",
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: "#BDE8F5",
  },
  namePlateLeft: { left: 24 },
  namePlateRight: { right: 24 },
  name: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.2,
    textShadowColor: "#0A436E",
    textShadowRadius: 2,
  },
  narrationCap: {
    position: "absolute",
    zIndex: 3,
    top: -15,
    alignSelf: "center",
    height: 25,
    minWidth: 84,
    borderRadius: 4,
    backgroundColor: "#3377A4",
    borderWidth: 3,
    borderColor: "#DDEFF4",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  capSquare: {
    width: 10,
    height: 10,
    backgroundColor: "#9AB7C8",
    borderWidth: 1,
    borderColor: "#DDEFF4",
  },
  capSquareActive: {
    backgroundColor: "#FFD55E",
    borderColor: "#FFF2B3",
  },
  textViewport: {
    flex: 1,
    alignItems: "stretch",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 15,
    borderWidth: 3,
    borderColor: "#B5DCE8",
    backgroundColor: "#FDE9D8",
    paddingLeft: 18,
    paddingRight: 42,
    paddingVertical: 12,
  },
  copyArea: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
  text: {
    width: "100%",
    color: colors.textDark,
    fontWeight: "500",
    textAlign: "left",
  },
  narrationText: {
    color: colors.textDark,
    fontWeight: "700",
  },
  measureText: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    opacity: 0,
  },
  advanceMark: {
    position: "absolute",
    zIndex: 3,
    right: 17,
    bottom: 14,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(18, 103, 153, 0.9)",
  },
  continueRowHidden: { opacity: 0 },
  chevron: {
    color: colors.white,
    fontSize: 26,
    fontWeight: "800",
    lineHeight: 27,
    marginTop: -3,
  },
});
