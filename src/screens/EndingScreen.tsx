import { LinearGradient } from "expo-linear-gradient";
import { ImageBackground, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { backgrounds } from "../assets";
import { ActionButton } from "../components/ActionButton";
import { colors, shadows } from "../theme";

export interface EndingScreenProps {
  title: string;
  text: string;
  onChapters: () => void;
  onReplay: () => void;
}

export function EndingScreen({ title, text, onChapters, onReplay }: EndingScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <ImageBackground source={backgrounds.classroomMorning} resizeMode="cover" style={styles.container}>
      <LinearGradient
        colors={["rgba(5, 86, 148, 0.14)", "rgba(3, 51, 98, 0.54)", "rgba(2, 17, 42, 0.96)"]}
        locations={[0, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 20) + 8 },
        ]}
      >
        <View style={styles.completionMark}>
          <Text style={styles.check}>OK</Text>
        </View>
        <Text style={styles.eyebrow}>CHAPTER 01 / COMPLETE</Text>
        <Text style={styles.heading}>HARI PERTAMA{`\n`}SELESAI</Text>

        <View style={styles.card}>
          <View style={styles.cardAccent} />
          <Text style={styles.cardLabel}>EPILOG CHAPTER</Text>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.rule} />
          <Text style={styles.text}>{text}</Text>
          <View style={styles.nextRow}>
            <Text style={styles.nextLabel}>NEXT</Text>
            <Text style={styles.nextText}>Chapter berikutnya segera hadir</Text>
          </View>
        </View>

        <View style={styles.actions}>
          <ActionButton label="Kembali ke Chapter" onPress={onChapters} />
          <ActionButton label="Ulangi Chapter" onPress={onReplay} variant="secondary" />
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
  },
  completionMark: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    borderRadius: 27,
    borderWidth: 3,
    borderColor: colors.white,
    borderBottomWidth: 6,
    borderBottomColor: colors.royalDeep,
    backgroundColor: colors.royal,
    ...shadows.glow,
  },
  check: {
    color: colors.white,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.8,
    lineHeight: 18,
  },
  eyebrow: {
    color: colors.cyanLight,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 2.2,
    textAlign: "center",
    marginTop: 14,
  },
  heading: {
    color: colors.ice,
    fontSize: 31,
    fontWeight: "900",
    letterSpacing: -0.8,
    lineHeight: 34,
    textAlign: "center",
    marginTop: 7,
    marginBottom: 18,
    textShadowColor: "rgba(0, 13, 28, 0.75)",
    textShadowRadius: 10,
  },
  card: {
    overflow: "hidden",
    borderRadius: 15,
    borderWidth: 7,
    borderColor: "#155C9D",
    backgroundColor: "#F5FBFF",
    padding: 20,
    ...shadows.card,
  },
  cardAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: colors.warning,
  },
  cardLabel: {
    color: colors.royalDark,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.9,
  },
  title: {
    color: colors.textDark,
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 31,
    marginTop: 8,
  },
  rule: {
    width: 52,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.royal,
    marginVertical: 15,
  },
  text: {
    color: colors.inkSoft,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 24,
  },
  nextRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(6, 83, 157, 0.18)",
    marginTop: 19,
    paddingTop: 14,
  },
  nextLabel: {
    color: colors.white,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.royal,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  nextText: {
    flex: 1,
    color: colors.textDark,
    fontSize: 12,
    fontWeight: "700",
  },
  actions: {
    gap: 10,
    marginTop: 14,
  },
});
