import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  Image,
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { backgrounds, sprites } from "../assets";
import { ActionButton } from "../components/ActionButton";
import { colors, shadows } from "../theme";

export interface ChapterSelectScreenProps {
  hasSave: boolean;
  completed: boolean;
  loading: boolean;
  onBack: () => void;
  onPlay: () => void;
  onRestart: () => void | Promise<void>;
}

export function ChapterSelectScreen({
  hasSave,
  loading,
  onBack,
  onPlay,
  onRestart,
}: ChapterSelectScreenProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 700;
  const playLabel = hasSave ? "Lanjutkan" : "Mulai";
  const [restartPromptVisible, setRestartPromptVisible] = useState(false);

  const closeRestartPrompt = () => {
    if (!loading) setRestartPromptVisible(false);
  };

  const confirmRestart = () => {
    setRestartPromptVisible(false);
    void onRestart();
  };

  return (
    <ImageBackground source={backgrounds.schoolGateMorning} resizeMode="cover" style={styles.container}>
      <LinearGradient
        colors={["rgba(246,218,230,0.23)", "rgba(47,108,160,0.11)", "rgba(3,28,62,0.35)"]}
        style={StyleSheet.absoluteFill}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        accessibilityHint="Kembali ke halaman utama"
        hitSlop={10}
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, { top: insets.top + 10 }, pressed && styles.pressed]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={["#F2FCFF", "#50D8FF", "#079CE7", "#075BB1"]}
          start={{ x: 0.08, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.backRing}
        >
          <LinearGradient
            colors={["#202C38", "#080D13", "#020407"]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.backCore}
          >
            <View style={styles.backArrow}>
              <View style={styles.arrowShaft} />
              <View style={[styles.arrowHead, styles.arrowHeadTop]} />
              <View style={[styles.arrowHead, styles.arrowHeadBottom]} />
            </View>
          </LinearGradient>
        </LinearGradient>
      </Pressable>

      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + (compact ? 68 : 78),
            paddingBottom: Math.max(insets.bottom, compact ? 7 : 12) + (compact ? 5 : 12),
            transform: [{ translateY: height >= 760 ? -42 : 0 }],
          },
        ]}
      >
        <View style={[styles.chapterCard, compact && styles.chapterCardCompact]}>
          <View style={[styles.cardHeader, compact && styles.cardHeaderCompact]}>
            <Text style={styles.chapterIndex}>CHAPTER 01</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mulai ulang Chapter 1"
              accessibilityHint="Membuka konfirmasi untuk menghapus progres Chapter 1"
              accessibilityState={{ disabled: loading }}
              disabled={loading}
              hitSlop={9}
              onPress={() => setRestartPromptVisible(true)}
              style={({ pressed }) => [
                styles.restartIconButton,
                pressed && !loading && styles.restartIconPressed,
                loading && styles.restartIconDisabled,
              ]}
            >
              <LinearGradient
                pointerEvents="none"
                colors={["#42D9FF", "#0B8DD7", "#07549D"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.restartIconGradient}
              >
                <View style={styles.restartIconCore}>
                  <Text style={styles.restartGlyph}>↻</Text>
                </View>
              </LinearGradient>
            </Pressable>
          </View>

          <View style={[styles.thumbnail, compact && styles.thumbnailCompact]}>
            <Image
              source={backgrounds.schoolGateMorning}
              fadeDuration={0}
              resizeMethod="resize"
              resizeMode="contain"
              style={styles.thumbnailImage}
            />
            <LinearGradient
              colors={["rgba(246,252,255,0.02)", "rgba(6,49,84,0.18)"]}
              style={StyleSheet.absoluteFill}
            />
            <Image
              source={sprites.wahyu.neutral_01}
              fadeDuration={0}
              resizeMode="contain"
              style={[styles.previewActor, compact && styles.previewActorCompact, styles.previewWahyu]}
            />
            <Image
              source={sprites.lala.shy_01}
              fadeDuration={0}
              resizeMode="contain"
              style={[styles.previewActor, compact && styles.previewActorCompact, styles.previewLala]}
            />
          </View>

          <View style={styles.playButton}>
            <ActionButton
              label={playLabel}
              onPress={onPlay}
              disabled={loading}
              accessibilityHint={hasSave ? "Melanjutkan progres Chapter 1" : "Memulai Chapter 1"}
            />
          </View>

          <View style={[styles.synopsis, compact && styles.synopsisCompact]}>
            <Text style={[styles.chapterTitle, compact && styles.chapterTitleCompact]}>DAY 1: MURID SMA</Text>
            <Text style={[styles.chapterSummary, compact && styles.chapterSummaryCompact]}>
              Setelah dua tahun belajar dari rumah, Wahyu kembali ke sekolah tanpa mengenal siapa pun. Hari pertamanya mempertemukan dia dengan teman baru—dan sebuah tatapan singkat dari Lala.
            </Text>
          </View>
        </View>

        <View accessibilityLabel="Chapter 1 dari 5" style={styles.dots}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
      </View>

      <Modal
        animationType="fade"
        navigationBarTranslucent
        onRequestClose={closeRestartPrompt}
        statusBarTranslucent
        transparent
        visible={restartPromptVisible}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Tutup konfirmasi mulai ulang"
            onPress={closeRestartPrompt}
            style={styles.modalBackdrop}
          />
          <View
            accessibilityViewIsModal
            style={styles.confirmFrame}
          >
            <LinearGradient
              colors={["#3BCEFA", "#087EC7", "#064E91"]}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={styles.confirmRim}
            >
              <View style={styles.confirmPanel}>
                <View style={styles.confirmBadge}>
                  <Text style={styles.confirmBadgeText}>!</Text>
                </View>
                <Text style={styles.confirmTitle}>MULAI ULANG CHAPTER 1?</Text>
                <Text style={styles.confirmCopy}>
                  Progres Chapter 1 akan dihapus. Pengaturan dan progres chapter lain tetap tersimpan. Kamu akan tetap berada di daftar chapter.
                </Text>
                <View style={styles.confirmActions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading}
                    onPress={closeRestartPrompt}
                    style={({ pressed }) => [
                      styles.modalButton,
                      styles.cancelButton,
                      pressed && styles.modalButtonPressed,
                    ]}
                  >
                    <Text style={styles.cancelButtonText}>BATAL</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading}
                    onPress={confirmRestart}
                    style={({ pressed }) => [
                      styles.modalButton,
                      styles.confirmButton,
                      pressed && styles.modalButtonPressed,
                    ]}
                  >
                    <LinearGradient
                      pointerEvents="none"
                      colors={["#35CEFA", "#087DCE", "#0755A1"]}
                      style={StyleSheet.absoluteFill}
                    />
                    <Text style={styles.confirmButtonText}>YA, HAPUS</Text>
                  </Pressable>
                </View>
              </View>
            </LinearGradient>
          </View>
        </View>
      </Modal>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  backButton: {
    position: "absolute",
    zIndex: 5,
    left: 18,
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 29,
    ...shadows.card,
  },
  backRing: {
    width: 58,
    height: 58,
    padding: 5,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 29,
  },
  backCore: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 25,
    borderWidth: 2,
    borderColor: "#0A4C79",
  },
  backArrow: {
    width: 32,
    height: 29,
  },
  arrowShaft: {
    position: "absolute",
    left: 4,
    top: 12,
    width: 27,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#109EE9",
  },
  arrowHead: {
    position: "absolute",
    left: 1,
    width: 19,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#109EE9",
  },
  arrowHeadTop: {
    top: 6,
    transform: [{ rotate: "-43deg" }],
  },
  arrowHeadBottom: {
    bottom: 6,
    transform: [{ rotate: "43deg" }],
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  chapterCard: {
    width: "100%",
    maxWidth: 460,
    flexShrink: 1,
    overflow: "hidden",
    borderRadius: 17,
    backgroundColor: "#FFF2E2",
    ...shadows.card,
  },
  chapterCardCompact: {
    borderRadius: 16,
  },
  cardHeader: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  cardHeaderCompact: {
    minHeight: 58,
  },
  chapterIndex: {
    color: "#252525",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1.4,
  },
  restartIconButton: {
    width: 40,
    height: 40,
    overflow: "hidden",
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.96)",
    backgroundColor: "#0878BE",
    shadowColor: "#063F74",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.24,
    shadowRadius: 3,
    elevation: 3,
  },
  restartIconGradient: {
    flex: 1,
    padding: 3,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  restartIconCore: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(93,221,255,0.5)",
    backgroundColor: "rgba(3,35,69,0.88)",
  },
  restartGlyph: {
    color: "#EAFBFF",
    fontSize: 25,
    lineHeight: 27,
    fontWeight: "800",
    marginTop: -2,
  },
  restartIconPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.9,
  },
  restartIconDisabled: {
    opacity: 0.45,
  },
  thumbnail: {
    width: "100%",
    aspectRatio: 16 / 9,
    overflow: "hidden",
    backgroundColor: "#87CEF1",
  },
  thumbnailCompact: {
    aspectRatio: 16 / 8.3,
  },
  thumbnailImage: {
    position: "absolute",
    top: "-104%",
    left: 0,
    width: "100%",
    height: "318%",
    opacity: 0.98,
  },
  previewActor: {
    position: "absolute",
    bottom: -80,
    width: "66%",
    height: "142%",
  },
  previewActorCompact: {
    bottom: -48,
    height: "132%",
  },
  previewWahyu: {
    bottom: -80,
    left: -47,
  },
  previewLala: {
    bottom: -80,
    right: -50,
  },
  playButton: {
    zIndex: 3,
    marginTop: -29,
    marginHorizontal: 22,
  },
  synopsis: {
    paddingHorizontal: 22,
    paddingTop: 17,
    paddingBottom: 22,
  },
  synopsisCompact: {
    paddingTop: 14,
    paddingBottom: 16,
  },
  chapterTitle: {
    color: "#202225",
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  chapterTitleCompact: {
    fontSize: 22,
  },
  chapterSummary: {
    color: "#292929",
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 19,
    marginTop: 10,
  },
  chapterSummaryCompact: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  dots: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 13,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "rgba(255,255,255,0.63)",
    borderWidth: 1,
    borderColor: "rgba(17,69,105,0.2)",
  },
  dotActive: {
    width: 19,
    borderRadius: 7,
    backgroundColor: "#0C9DDD",
  },
  pressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.86,
  },
  modalRoot: {
    flex: 1,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: "rgba(1,12,29,0.72)",
  },
  confirmFrame: {
    position: "relative",
    zIndex: 2,
    width: "100%",
    maxWidth: 390,
    borderRadius: 22,
    shadowColor: "#001B3A",
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.42,
    shadowRadius: 15,
    elevation: 14,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  confirmRim: {
    padding: 4,
    borderRadius: 22,
  },
  confirmPanel: {
    alignItems: "center",
    paddingHorizontal: 21,
    paddingTop: 25,
    paddingBottom: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.88)",
    backgroundColor: "#FFF1E1",
  },
  confirmBadge: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
    borderRadius: 21,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    backgroundColor: "#0B8FD4",
  },
  confirmBadgeText: {
    color: "#FFFFFF",
    fontSize: 25,
    lineHeight: 27,
    fontWeight: "900",
  },
  confirmTitle: {
    color: "#102B49",
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "900",
    letterSpacing: 0.25,
    textAlign: "center",
  },
  confirmCopy: {
    color: "#344454",
    marginTop: 10,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
    textAlign: "center",
  },
  confirmActions: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  modalButton: {
    minHeight: 46,
    flex: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
    borderWidth: 2,
  },
  cancelButton: {
    borderColor: "#87A3BA",
    backgroundColor: "#F8FBFD",
  },
  confirmButton: {
    borderColor: "#FFFFFF",
    borderBottomWidth: 4,
    borderBottomColor: "#05457F",
    backgroundColor: "#087DCE",
  },
  cancelButtonText: {
    color: "#31506A",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  confirmButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.6,
    textShadowColor: "rgba(1,32,69,0.65)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  modalButtonPressed: {
    transform: [{ translateY: 1 }, { scale: 0.98 }],
    opacity: 0.91,
  },
});
