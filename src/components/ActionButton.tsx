import type { ReactNode } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { colors, shadows } from "../theme";

interface ActionButtonProps {
  label: string;
  onPress: () => void;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "choice";
  disabled?: boolean;
  accessibilityHint?: string;
  compact?: boolean;
}

export function ActionButton({
  label,
  onPress,
  icon,
  variant = "primary",
  disabled = false,
  accessibilityHint,
  compact = false,
}: ActionButtonProps) {
  const gradient =
    variant === "primary"
      ? (["#2DCBFF", "#087FD5", "#075DB1"] as const)
      : variant === "secondary"
        ? (["#168DCB", "#075594", "#063B72"] as const)
        : variant === "choice"
          ? (["#86C5F2", "#668DC8", "#5877B1"] as const)
          : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        compact && variant === "choice" && styles.choiceCompact,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {gradient ? (
        <LinearGradient
          pointerEvents="none"
          colors={gradient}
          locations={[0, 0.48, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View pointerEvents="none" style={styles.highlight} />
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <Text
        style={[
          styles.label,
          variant === "choice" && styles.choiceLabel,
          compact && variant === "choice" && styles.choiceLabelCompact,
          variant === "ghost" && styles.ghostLabel,
        ]}
      >
        {label}
      </Text>
      {variant !== "ghost" && variant !== "choice" ? (
        <View pointerEvents="none" style={styles.chevronPlate}>
          <Text style={styles.chevron}>{">"}</Text>
        </View>
      ) : null}
      {variant === "choice" ? (
        <View
          pointerEvents="none"
          style={[styles.choiceEndCap, compact && styles.choiceEndCapCompact]}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 58,
    overflow: "hidden",
    borderRadius: 12,
    borderWidth: 3,
    borderColor: colors.white,
    borderBottomWidth: 6,
    borderBottomColor: colors.royalDeep,
    paddingHorizontal: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.royal,
    ...shadows.card,
  },
  primary: {
    borderColor: "rgba(255,255,255,0.96)",
    borderBottomColor: "#043C78",
    ...shadows.glow,
  },
  secondary: {
    borderColor: "rgba(219, 247, 255, 0.88)",
    borderBottomColor: "#032D5D",
  },
  ghost: {
    minHeight: 48,
    borderWidth: 1,
    borderBottomWidth: 1,
    borderColor: "rgba(183, 229, 251, 0.45)",
    backgroundColor: "rgba(4, 43, 86, 0.7)",
    shadowOpacity: 0.12,
    elevation: 1,
  },
  choice: {
    minHeight: 50,
    justifyContent: "center",
    paddingLeft: 35,
    paddingRight: 35,
    borderRadius: 5,
    borderWidth: 4,
    borderBottomWidth: 6,
    borderColor: "rgba(252,255,255,0.98)",
    borderBottomColor: "#355482",
    shadowOpacity: 0.22,
    elevation: 4,
  },
  choiceCompact: {
    minHeight: 42,
    paddingLeft: 30,
    paddingRight: 30,
    borderWidth: 3,
    borderBottomWidth: 4,
  },
  label: {
    zIndex: 2,
    color: colors.white,
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1.05,
    textTransform: "uppercase",
    textAlign: "center",
    flexShrink: 1,
    textShadowColor: "rgba(2, 30, 67, 0.76)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  ghostLabel: {
    color: colors.cyanLight,
    fontSize: 13,
  },
  choiceLabel: {
    color: colors.white,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.1,
    lineHeight: 19,
    textAlign: "center",
    textTransform: "none",
  },
  choiceLabelCompact: {
    fontSize: 13,
    lineHeight: 16,
  },
  icon: { zIndex: 2, marginRight: 10 },
  highlight: {
    position: "absolute",
    zIndex: 1,
    top: 3,
    left: 14,
    right: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(255,255,255,0.48)",
  },
  chevronPlate: {
    position: "absolute",
    zIndex: 2,
    right: 9,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(3, 46, 96, 0.52)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.44)",
  },
  chevron: {
    color: colors.white,
    fontSize: 23,
    lineHeight: 25,
    fontWeight: "900",
    marginTop: -2,
  },
  choiceEndCap: {
    position: "absolute",
    right: 9,
    width: 9,
    height: 31,
    borderRadius: 5,
    backgroundColor: "#FFE48B",
    borderWidth: 1,
    borderColor: "#FFF4C1",
  },
  choiceEndCapCompact: {
    height: 25,
  },
  pressed: {
    transform: [{ translateY: 2 }, { scale: 0.99 }],
    opacity: 0.94,
  },
  disabled: { opacity: 0.46 },
});
