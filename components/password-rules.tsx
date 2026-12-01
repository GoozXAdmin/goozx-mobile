import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AText } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { getPasswordRequirementState } from "@/lib/auth-flows";

export function PasswordRules({ password }: { password: string }) {
  const { c } = useTheme();
  const { t } = useT();
  const s = getPasswordRequirementState(password) as Record<string, boolean>;
  const rules: [string, boolean][] = [
    [t("appRuleLength"), !!s.minLength],
    [t("appRuleUpper"), !!s.uppercase],
    [t("appRuleLower"), !!s.lowercase],
    [t("appRuleNumber"), !!s.number],
    [t("appRuleSpecial"), !!s.special],
  ];
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {rules.map(([label, ok]) => (
        <View
          key={label}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 8,
            backgroundColor: ok ? c.purpleSoft : c.chip,
          }}
        >
          <Ionicons name={ok ? "checkmark-circle" : "ellipse-outline"} size={14} color={ok ? c.purple : c.faint} />
          <AText variant="caption" color={ok ? c.ink : c.muted}>
            {label}
          </AText>
        </View>
      ))}
    </View>
  );
}
