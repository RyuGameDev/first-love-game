import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";

export function ChapterLoadingOverlay() {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityLabel="Menyiapkan aset Chapter 1"
      style={styles.overlay}
    >
      <View style={styles.card}>
        <ActivityIndicator color="#57D9FF" size="large" />
        <Text style={styles.title}>MENYIAPKAN CHAPTER</Text>
        <Text style={styles.copy}>Memuat latar dan karakter...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(3, 18, 39, 0.72)",
  },
  card: {
    minWidth: 220,
    maxWidth: 320,
    alignItems: "center",
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "rgba(102, 222, 255, 0.72)",
    paddingHorizontal: 24,
    paddingVertical: 22,
    backgroundColor: "rgba(7, 35, 68, 0.96)",
  },
  title: {
    marginTop: 14,
    color: colors.paperBright,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  copy: {
    marginTop: 6,
    color: "#BCEEFF",
    fontSize: 12,
  },
});
