import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { shadows } from "../theme";
import { ActionButton } from "./ActionButton";

interface ChoiceResultCardProps {
  onRetry: () => void;
  onMenu: () => void;
}

/**
 * A failed choice is deliberately a stable state. Nothing here advances on a
 * timer: the player must either retry from the location checkpoint or return
 * to the chapter menu.
 */
export function ChoiceResultCard({ onRetry, onMenu }: ChoiceResultCardProps) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const compact = height < 680;

  return (
    <View
      accessibilityViewIsModal
      importantForAccessibility="yes"
      style={[
        styles.overlay,
        {
          paddingTop: Math.max(insets.top, 12) + 18,
          paddingBottom: Math.max(insets.bottom, 12) + 18,
          paddingLeft: Math.max(insets.left, 0) + 18,
          paddingRight: Math.max(insets.right, 0) + 18,
        },
      ]}
    >
      <View
        style={[
          styles.frame,
          compact && styles.frameCompact,
          { maxWidth: Math.min(width - 36, 520) },
        ]}
      >
        <View pointerEvents="none" style={styles.frameHighlight} />
        <View style={[styles.paper, compact && styles.paperCompact]}>
          <View pointerEvents="none" style={styles.endMark}>
            <View style={styles.endMarkLine} />
            <View style={styles.endMarkDiamond} />
            <View style={styles.endMarkLine} />
          </View>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.08}
            numberOfLines={2}
            style={[
              styles.title,
              { fontSize: Math.min(29, Math.max(22, width * 0.07)) },
            ]}
          >
            MOMEN INI BERAKHIR
          </Text>
        </View>

        <View style={styles.actions}>
          <ActionButton
            accessibilityHint="Mengulang cerita dari checkpoint lokasi terakhir"
            label="Coba Lagi"
            onPress={onRetry}
            variant="primary"
          />
          <ActionButton
            accessibilityHint="Kembali ke daftar chapter tanpa mengulang otomatis"
            label="Kembali ke Menu"
            onPress={onMenu}
            variant="secondary"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5, 24, 52, 0.78)",
  },
  frame: {
    width: "100%",
    padding: 10,
    paddingTop: 32,
    backgroundColor: "#477A9E",
    borderWidth: 5,
    borderColor: "#DCECF2",
    borderBottomWidth: 10,
    borderBottomColor: "#193F67",
    ...shadows.card,
  },
  frameCompact: {
    paddingTop: 26,
  },
  frameHighlight: {
    position: "absolute",
    top: 10,
    left: 20,
    right: 20,
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(205, 245, 255, 0.72)",
  },
  paper: {
    minHeight: 168,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 26,
    backgroundColor: "#F7F3E5",
    borderWidth: 3,
    borderColor: "#A9C6D3",
  },
  paperCompact: {
    minHeight: 126,
    paddingVertical: 18,
  },
  endMark: {
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  endMarkLine: {
    width: 38,
    height: 2,
    borderRadius: 1,
    backgroundColor: "#69A6C5",
  },
  endMarkDiamond: {
    width: 10,
    height: 10,
    marginHorizontal: 10,
    backgroundColor: "#1689BF",
    transform: [{ rotate: "45deg" }],
  },
  title: {
    color: "#142D49",
    lineHeight: 36,
    fontWeight: "900",
    fontStyle: "italic",
    letterSpacing: 0.8,
    textAlign: "center",
  },
  actions: {
    marginTop: 10,
    gap: 9,
  },
});
