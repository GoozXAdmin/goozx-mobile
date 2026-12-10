import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { AText, Avatar, money } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { statusInfo, timeAgo, type Tx } from "@/lib/data";

export function TxRow({ tx, last }: { tx: Tx; last?: boolean }) {
  const { c } = useTheme();
  const { t } = useT();
  const st = statusInfo(tx.status);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tx.recipient}, $${money(tx.amount)}, ${t(st.key)}`}
      onPress={() => router.push(`/transaction/${tx.id}`)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.lineSoft,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Avatar name={tx.recipient} />
      <View style={{ flex: 1 }}>
        <AText variant="bodyStrong" style={{ fontSize: 15 }} numberOfLines={1}>
          {tx.recipient}
        </AText>
        <AText variant="caption" color={c.muted} numberOfLines={1}>
          {tx.bank} · {timeAgo(tx.date)}
        </AText>
      </View>
      <View style={{ alignItems: "flex-end", gap: 3 }}>
        <AText variant="bodyStrong" style={{ fontSize: 15 }}>
          ${money(tx.amount)}
        </AText>
        <AText
          variant="caption"
          weight="bold"
          color={
            st.tone === "pink"
              ? c.pinkText
              : st.tone === "danger"
                ? c.danger
                : st.tone === "purple"
                  ? c.mode === "dark"
                    ? c.purpleDeep
                    : c.purple
                  : c.muted
          }
          style={{ fontSize: 11 }}
        >
          {t(st.key)}
        </AText>
      </View>
    </Pressable>
  );
}
