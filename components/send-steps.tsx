import { View } from "react-native";
import { AText } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";

const STEPS: TKey[] = ["appStepBank", "appStepAmount", "appStepRecipient", "appStepReview"];

/** Flight-path progress: a dotted route with one stop per step. */
export function SendSteps({ step }: { step: 0 | 1 | 2 | 3 }) {
  const { c } = useTheme();
  const { t } = useT();
  return (
    <View accessibilityLabel={`${t("appStep")} ${step + 1} / 4: ${t(STEPS[step])}`} style={{ marginTop: 6, marginBottom: 10 }}>
      <View
        style={{ position: "absolute", left: 7, right: 7, top: 6, borderTopWidth: 2, borderStyle: "dashed", borderColor: c.routeBase }}
      />
      <View
        style={{
          position: "absolute",
          left: 7,
          top: 6,
          width: `${(step / 3) * 100}%`,
          maxWidth: "96%",
          borderTopWidth: 2,
          borderColor: c.purple,
        }}
      />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {STEPS.map((k, i) => {
          const done = i < step;
          const on = i === step;
          return (
            <View key={k} style={{ alignItems: i === 0 ? "flex-start" : i === 3 ? "flex-end" : "center", gap: 6, flex: 1 }}>
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: done || on ? (i === 3 && on ? c.pink : c.purple) : c.bg,
                  borderWidth: done || on ? 0 : 2,
                  borderColor: c.routeBase,
                }}
              />
              <AText variant="caption" weight={on ? "bold" : "medium"} color={on ? c.ink : c.muted} style={{ fontSize: 11 }}>
                {t(k)}
              </AText>
            </View>
          );
        })}
      </View>
    </View>
  );
}
