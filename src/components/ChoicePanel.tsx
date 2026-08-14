import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ChoiceNode } from "../story/types";
import { shadows } from "../theme";
import { ActionButton } from "./ActionButton";

interface ChoicePanelProps {
  node: ChoiceNode;
  onChoose: (choiceId: string) => void;
}

export function ChoicePanel({ node, onChoose }: ChoicePanelProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrap,
        {
          marginBottom: Math.max(insets.bottom, 8) + 10,
          marginLeft: Math.max(insets.left, 0) + 5,
          marginRight: Math.max(insets.right, 0) + 6,
        },
      ]}
    >
      <View style={styles.list}>
        {node.choices.map((choice, index) => (
          <View key={choice.id} style={styles.choiceRow}>
            <View accessible={false} pointerEvents="none" style={styles.leftEndCap} />
            <View style={styles.buttonWrap}>
              <ActionButton
                label={choice.text}
                onPress={() => onChoose(choice.id)}
                variant="choice"
                accessibilityHint={`Pilihan ${index + 1} dari ${node.choices.length}`}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 5,
    backgroundColor: "rgba(38, 107, 164, 0.68)",
    borderWidth: 2,
    borderColor: "rgba(172, 221, 248, 0.7)",
    overflow: "hidden",
    ...shadows.card,
  },
  list: {
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  choiceRow: {
    position: "relative",
    marginVertical: 3,
  },
  leftEndCap: {
    position: "absolute",
    zIndex: 4,
    left: 9,
    top: "50%",
    width: 9,
    height: 31,
    marginTop: -17,
    borderRadius: 5,
    backgroundColor: "#FFE48B",
    borderWidth: 1,
    borderColor: "#FFF4C1",
  },
  buttonWrap: { minWidth: 0 },
});
