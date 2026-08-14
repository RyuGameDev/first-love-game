import { LinearGradient } from "expo-linear-gradient";
import {
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { backgrounds, homeSprites } from "../assets";
import { colors, shadows } from "../theme";

export interface HomeScreenProps {
  hasSave: boolean;
  loading: boolean;
  onStart: () => void;
  onContinue: () => void;
}

export function HomeScreen({ loading, onStart }: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const compact = height < 720;
  // The approved opening is a layered key-art poster, not two actors standing
  // on the CTA. Their complete PNGs continue naturally behind the foreground
  // controls; the button masks the lower legs just like the supplied mock-up.
  const actionBottom = Math.max(insets.bottom, 10) + (compact ? 15 : 55);
  // Keep the portraits at their native aspect ratio. The previous version
  // widened them with scaleX and then stretched them with scaleY, which made
  // both faces and uniforms look flattened on Android. These heights bake in
  // the former vertical reach so the heads stay in the approved position and
  // the complete legs still continue behind the foreground CTA.
  const wahyuHeight = height * (compact ? 0.814 : 0.792);
  const lalaHeight = height * (compact ? 0.726 : 0.704);
  // Keep these ratios explicit: react-native-web does not consistently expose
  // Image.resolveAssetSource, while the two approved sprite canvases are fixed.
  const wahyuWidth = wahyuHeight * (864 / 1821);
  const lalaWidth = lalaHeight * (1024 / 1536);
  const wahyuLeft = width * 0.13 - wahyuWidth / 2;
  const lalaLeft = width * 0.87 - lalaWidth / 2;
  const wahyuTop = Math.max(insets.top + (compact ? 136 : 172), height * (compact ? 0.235 : 0.24));
  const lalaTop = Math.max(insets.top + (compact ? 158 : 202), height * (compact ? 0.275 : 0.285));
  return (
    <ImageBackground source={backgrounds.schoolGateMorning} resizeMode="cover" style={styles.container}>
      <LinearGradient
        colors={["rgba(10,74,130,0.08)", "rgba(2,37,79,0.03)", "rgba(3,20,48,0.9)"]}
        locations={[0, 0.53, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={["rgba(37,203,255,0.2)", "rgba(20,133,217,0.02)", "rgba(4,18,47,0.1)"]}
        start={{ x: 0, y: 0.2 }}
        end={{ x: 1, y: 0.74 }}
        style={StyleSheet.absoluteFill}
      />

      <View pointerEvents="none" style={styles.edgeFrameLeft} />
      <View pointerEvents="none" style={styles.edgeFrameRight} />

      <View pointerEvents="none" style={styles.cast}>
        <View style={styles.castDivider} />

        <Image
          source={homeSprites.wahyu}
          fadeDuration={0}
          resizeMethod="scale"
          resizeMode="contain"
          style={[
            styles.actor,
            styles.wahyu,
            {
              top: wahyuTop,
              left: wahyuLeft,
              width: wahyuWidth,
              height: wahyuHeight,
            },
          ]}
        />

        <Image
          source={homeSprites.lala}
          fadeDuration={0}
          resizeMethod="scale"
          resizeMode="contain"
          style={[
            styles.actor,
            styles.lala,
            {
              top: lalaTop,
              left: lalaLeft,
              width: lalaWidth,
              height: lalaHeight,
            },
          ]}
        />

        <LinearGradient
          colors={["rgba(4,24,54,0)", "rgba(4,24,54,0.04)", "rgba(4,24,54,0.78)"]}
          locations={[0, 0.7, 1]}
          style={styles.castFade}
        />
      </View>

      <View
        pointerEvents="none"
        style={[
          styles.brand,
          { top: insets.top + (compact ? 12 : Math.max(44, height * 0.058)) },
        ]}
      >
        <View style={styles.kickerRow}>
          <View style={styles.kickerLine} />
          <Text style={styles.kicker}>SEBUAH CERITA INTERAKTIF</Text>
          <View style={styles.kickerLine} />
        </View>

        <View style={styles.titleLockup}>
          <Text style={[styles.titleTop, compact && styles.titleTopCompact]}>FIRST</Text>
          <View style={styles.titlePlateShadow}>
            <LinearGradient
              colors={["#28C9FF", "#078DDA", "#0759A9"]}
              locations={[0, 0.5, 1]}
              style={styles.titlePlate}
            >
              <Text style={[styles.titleBottom, compact && styles.titleBottomCompact]}>LOVE</Text>
            </LinearGradient>
          </View>
        </View>

        <View style={styles.subtitlePlate}>
          <Text style={styles.subtitle}>CINTA TERINDAH YANG KUTEMUI DI MASA SMA</Text>
        </View>
      </View>

      <View
        style={[
          styles.actions,
          {
            bottom: actionBottom,
          },
        ]}
      >
        <View pointerEvents="none" style={styles.chapterMarker}>
          <View style={styles.markerLine} />
          <Text style={styles.markerText}>THE FIRST DAY · 2022</Text>
          <View style={styles.markerLine} />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mulai"
          accessibilityHint="Membuka daftar chapter"
          accessibilityState={{ disabled: loading }}
          disabled={loading}
          onPress={onStart}
          style={({ pressed }) => [
            styles.startButton,
            pressed && !loading && styles.startButtonPressed,
            loading && styles.startButtonDisabled,
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={["#31D4FF", "#098EDB", "#0757A6"]}
            locations={[0, 0.48, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.buttonGlint} />

          <View pointerEvents="none" style={styles.playBadge}>
            <View style={styles.playTriangle} />
          </View>

          <View pointerEvents="none" style={styles.startCopy}>
            <Text style={styles.startEyebrow}>{loading ? "MENYIAPKAN CERITA" : "BUKA DAFTAR CHAPTER"}</Text>
            <Text style={styles.startLabel}>MULAI</Text>
          </View>

          <View pointerEvents="none" style={styles.arrowBadge}>
            <Text style={styles.arrow}>{">"}</Text>
          </View>
        </Pressable>

      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: colors.navy,
  },
  edgeFrameLeft: {
    position: "absolute",
    top: "18%",
    bottom: "19%",
    left: 9,
    width: 2,
    backgroundColor: "rgba(131,230,255,0.34)",
  },
  edgeFrameRight: {
    position: "absolute",
    top: "25%",
    bottom: "24%",
    right: 9,
    width: 2,
    backgroundColor: "rgba(131,230,255,0.22)",
  },
  cast: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  castDivider: {
    position: "absolute",
    top: "5%",
    bottom: "8%",
    left: "50%",
    width: 1,
    transform: [{ rotate: "12deg" }],
    backgroundColor: "rgba(184,240,255,0.2)",
  },
  actor: {
    position: "absolute",
  },
  wahyu: {
    zIndex: 2,
  },
  lala: {
    zIndex: 3,
  },
  castFade: {
    position: "absolute",
    zIndex: 5,
    left: 0,
    right: 0,
    top: "72%",
    bottom: -1,
  },
  brand: {
    position: "absolute",
    zIndex: 10,
    left: 18,
    right: 18,
    alignItems: "center",
  },
  kickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 2,
  },
  kickerLine: {
    width: 27,
    height: 1,
    backgroundColor: "rgba(205,247,255,0.86)",
  },
  kicker: {
    color: "#E6FAFF",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.65,
    textShadowColor: "#041A38",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  titleLockup: {
    alignItems: "center",
    justifyContent: "center",
  },
  titleTop: {
    color: colors.white,
    fontSize: 52,
    fontWeight: "900",
    fontStyle: "italic",
    letterSpacing: -3,
    lineHeight: 55,
    textShadowColor: "#04162F",
    textShadowOffset: { width: 4, height: 5 },
    textShadowRadius: 1,
  },
  titleTopCompact: {
    fontSize: 45,
    lineHeight: 48,
  },
  titlePlateShadow: {
    marginTop: -6,
    paddingBottom: 6,
    borderRadius: 5,
    backgroundColor: "#042C61",
    transform: [{ rotate: "-2deg" }],
    ...shadows.glow,
  },
  titlePlate: {
    minWidth: 154,
    alignItems: "center",
    borderWidth: 4,
    borderColor: colors.white,
    borderRadius: 5,
    paddingHorizontal: 25,
  },
  titleBottom: {
    color: colors.white,
    fontSize: 51,
    fontWeight: "900",
    fontStyle: "italic",
    letterSpacing: 4,
    lineHeight: 52,
    textShadowColor: "#06366B",
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 1,
  },
  titleBottomCompact: {
    fontSize: 44,
    lineHeight: 45,
  },
  subtitlePlate: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: "rgba(3,27,60,0.7)",
    borderWidth: 1,
    borderColor: "rgba(172,235,255,0.42)",
  },
  subtitle: {
    color: colors.white,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.15,
    textAlign: "center",
    textShadowColor: "#041326",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  actions: {
    position: "absolute",
    zIndex: 20,
    left: 20,
    right: 20,
    alignItems: "stretch",
  },
  chapterMarker: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginBottom: 7,
  },
  markerLine: {
    width: 33,
    height: 1,
    backgroundColor: "rgba(183,237,255,0.6)",
  },
  markerText: {
    color: "#DDF8FF",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.45,
    textShadowColor: "#03152E",
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  startButton: {
    minHeight: 68,
    overflow: "hidden",
    borderRadius: 15,
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.98)",
    borderBottomWidth: 7,
    borderBottomColor: "#043A75",
    paddingHorizontal: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.royal,
    ...shadows.card,
    ...shadows.glow,
  },
  buttonGlint: {
    position: "absolute",
    top: 3,
    left: 13,
    right: 13,
    height: 2,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.56)",
  },
  playBadge: {
    position: "absolute",
    left: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(224,250,255,0.75)",
    backgroundColor: "rgba(3,46,94,0.62)",
  },
  playTriangle: {
    width: 0,
    height: 0,
    marginLeft: 3,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderLeftWidth: 11,
    borderTopColor: "transparent",
    borderBottomColor: "transparent",
    borderLeftColor: colors.white,
  },
  startCopy: {
    alignItems: "center",
  },
  startEyebrow: {
    color: "#DFF9FF",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.55,
    lineHeight: 11,
  },
  startLabel: {
    color: colors.white,
    fontSize: 25,
    fontWeight: "900",
    letterSpacing: 2.2,
    lineHeight: 29,
    textShadowColor: "rgba(2,29,66,0.8)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 2,
  },
  arrowBadge: {
    position: "absolute",
    right: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.58)",
    backgroundColor: "rgba(3,46,94,0.58)",
  },
  arrow: {
    color: colors.white,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 26,
    marginTop: -2,
  },
  startButtonPressed: {
    transform: [{ translateY: 2 }, { scale: 0.99 }],
    opacity: 0.96,
  },
  startButtonDisabled: {
    opacity: 0.56,
  },
});
