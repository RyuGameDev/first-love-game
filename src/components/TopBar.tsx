import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "../theme";

interface TopBarProps {
  sceneLabel: string;
  progress: number;
  onMenu: () => void;
}

const StaticMenuVisual = memo(function StaticMenuVisual() {
  return (
    <View pointerEvents="none" style={styles.menuVisual}>
      <View style={styles.menuRing}>
        <View style={styles.menuCore}>
          <View style={styles.menuArrow}>
            <View style={styles.menuArrowShaft} />
            <View style={[styles.menuArrowHead, styles.menuArrowHeadTop]} />
            <View style={[styles.menuArrowHead, styles.menuArrowHeadBottom]} />
          </View>
        </View>
      </View>
    </View>
  );
});

function TopBarView({ sceneLabel, progress, onMenu }: TopBarProps) {
  const insets = useSafeAreaInsets();
  const finiteProgress = Number.isFinite(progress) ? progress : 0;
  const progressPercent = Math.round(Math.max(0, Math.min(1, finiteProgress)) * 100);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.safeWrap,
        {
          paddingTop: insets.top + 9,
          paddingLeft: Math.max(insets.left, 0) + 20,
          paddingRight: Math.max(insets.right, 0) + 20,
        },
      ]}
    >
      <View style={styles.row}>
        <StaticMenuVisual />
        <View style={styles.container}>
          <View pointerEvents="none" style={styles.headerHighlight} />
          <View style={styles.center}>
            <Text numberOfLines={1} style={styles.scene}>{sceneLabel}</Text>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Progres chapter"
              accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
              style={styles.track}
            >
              <View style={[styles.fill, { width: `${progressPercent}%` }]} />
            </View>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke daftar chapter"
          accessibilityHint="Keluar dari cerita dan membuka daftar chapter"
          onPress={onMenu}
          hitSlop={10}
          style={styles.menuHitTarget}
        />
      </View>
    </View>
  );
}

// Typing updates happen above this component. Keeping the header memoized
// prevents those unrelated renders from rebuilding Android's native layers.
export const TopBar = memo(TopBarView);

const styles = StyleSheet.create({
  safeWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  row: {
    position: "relative",
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
  },
  menuVisual: {
    zIndex: 3,
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 23,
  },
  menuHitTarget: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 4,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "transparent",
  },
  menuRing: {
    width: 46,
    height: 46,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 23,
    borderWidth: 2,
    borderColor: "#C9F8FF",
    backgroundColor: "#19BFF4",
  },
  menuCore: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#075B89",
    backgroundColor: "#06131F",
  },
  menuArrow: {
    width: 25,
    height: 23,
  },
  menuArrowShaft: {
    position: "absolute",
    left: 3,
    top: 10,
    width: 21,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#16A8F2",
  },
  menuArrowHead: {
    position: "absolute",
    left: 1,
    width: 15,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#16A8F2",
  },
  menuArrowHeadTop: {
    top: 5,
    transform: [{ rotate: "-43deg" }],
  },
  menuArrowHeadBottom: {
    bottom: 4,
    transform: [{ rotate: "43deg" }],
  },
  container: {
    flex: 1,
    marginLeft: 10,
    minWidth: 0,
    minHeight: 38,
    overflow: "hidden",
    borderTopRightRadius: 17,
    borderBottomRightRadius: 17,
    borderTopLeftRadius: 7,
    borderBottomLeftRadius: 7,
    borderWidth: 2,
    borderColor: "rgba(221, 248, 255, 0.92)",
    borderBottomWidth: 4,
    borderBottomColor: "#244777",
    backgroundColor: "#437FBF",
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 18,
    paddingRight: 18,
  },
  headerHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: "#75D6F6",
    opacity: 0.72,
  },
  center: { flex: 1, minWidth: 0 },
  scene: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
    textAlign: "center",
    textShadowColor: "rgba(0, 27, 61, 0.72)",
    textShadowRadius: 2,
  },
  track: {
    height: 3,
    marginTop: 3,
    overflow: "hidden",
    backgroundColor: "rgba(3, 36, 77, 0.48)",
    borderRadius: 2,
  },
  fill: { height: 3, backgroundColor: "#FFE47E", borderRadius: 2 },
});
