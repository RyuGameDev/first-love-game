import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

import { backgrounds } from "../assets";
import type { BackgroundId, StageDirection } from "../story/types";

interface LivingBackgroundProps {
  backgroundId: BackgroundId;
  motion?: StageDirection["cameraMotion"];
  transition?: StageDirection["transition"];
  reduceMotion?: boolean;
  sceneKey: string;
  fadeIn?: boolean;
}

function backgroundSource(backgroundId: BackgroundId) {
  switch (backgroundId) {
    case "classroom_teacher_desk":
      return backgrounds.classroomTeacherDesk;
    case "school_cafeteria":
      return backgrounds.schoolCafeteria;
    case "school_corridor":
      return backgrounds.schoolCorridor;
    case "afternoon_sky":
      return backgrounds.afternoonSky;
    case "school_gate_morning":
      return backgrounds.schoolGateMorning;
    case "classroom_morning":
    default:
      return backgrounds.classroomMorning;
  }
}

export function LivingBackground({
  backgroundId,
  motion = "still",
  transition = "crossfade",
  reduceMotion = false,
  sceneKey,
  fadeIn = false,
}: LivingBackgroundProps) {
  const opacity = useRef(new Animated.Value(1)).current;
  const panX = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1.045)).current;
  const source = useMemo(() => backgroundSource(backgroundId), [backgroundId]);
  const AnimatedImage = Animated.Image;

  useEffect(() => {
    opacity.stopAnimation();
    panX.stopAnimation();
    panY.stopAnimation();
    scale.stopAnimation();
    opacity.setValue(1);
    panX.setValue(0);
    panY.setValue(0);
    scale.setValue(reduceMotion ? 1 : 1.045);

    if (fadeIn && transition !== "cut" && !reduceMotion) {
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.74,
          duration: transition === "soft_fade" ? 260 : 150,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: transition === "soft_fade" ? 520 : 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }

    if (reduceMotion || motion === "still") return;

    const duration = motion === "look_around" ? 5200 : 6500;
    const config = { duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
    let animation: Animated.CompositeAnimation;

    switch (motion) {
      case "look_around":
        animation = Animated.sequence([
          Animated.parallel([
            Animated.timing(panX, { ...config, toValue: -13, duration: 1800 }),
            Animated.timing(panY, { ...config, toValue: 4, duration: 1800 }),
          ]),
          Animated.parallel([
            Animated.timing(panX, { ...config, toValue: 13, duration: 2300 }),
            Animated.timing(panY, { ...config, toValue: -3, duration: 2300 }),
          ]),
          Animated.parallel([
            Animated.timing(panX, { ...config, toValue: 0, duration: 1100 }),
            Animated.timing(panY, { ...config, toValue: 0, duration: 1100 }),
          ]),
        ]);
        break;
      case "drift_left":
        animation = Animated.timing(panX, { ...config, toValue: -16 });
        break;
      case "drift_right":
        animation = Animated.timing(panX, { ...config, toValue: 16 });
        break;
      case "push_in":
        animation = Animated.parallel([
          Animated.timing(scale, { ...config, toValue: 1.095, duration: 5200 }),
          Animated.timing(panY, { ...config, toValue: -5, duration: 5200 }),
        ]);
        break;
      case "ambient_drift":
      default:
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(panX, { ...config, toValue: -7 }),
            Animated.timing(panX, { ...config, toValue: 7 }),
            Animated.timing(panX, { ...config, toValue: 0, duration: 3000 }),
          ]),
        );
    }
    animation.start();
    return () => animation.stop();
  }, [fadeIn, motion, opacity, panX, panY, reduceMotion, scale, sceneKey, transition]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <AnimatedImage
        source={source}
        resizeMode="cover"
        style={[styles.imageWrap, { opacity, transform: [{ translateX: panX }, { translateY: panY }, { scale }] }]}
      />
      <View style={styles.wash} />
    </View>
  );
}

const styles = StyleSheet.create({
  imageWrap: { position: "absolute", top: -20, right: -20, bottom: -20, left: -20, width: undefined, height: undefined },
  wash: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(4, 28, 55, 0.025)" },
});
