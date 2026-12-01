import { useCallback, useState } from "react";
import { Alert, Platform, Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Button, Card, Gap, Header, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { getSavedRecipients, removeRecipient, type SavedRecipient } from "@/lib/web/saved-recipients";
import { BankLogo } from "@/components/bank-logo";
import { loadBanks, selectBank } from "@/lib/send-flow";
import { tap } from "@/lib/haptics";

export default function Recipients() {
  const { c } = useTheme();
  const { t } = useT();
  const [list, setList] = useState<SavedRecipient[]>([]);

  useFocusEffect(
    useCallback(() => {
      setList(getSavedRecipients());
    }, [])
  );

  const sendTo = async (r: SavedRecipient) => {
    tap();
    const { banks } = await loadBanks();
    const bank = banks.find((b) => b.code === r.bankCode);
    if (!bank) return router.push("/send");
    selectBank(bank);
    sessionStorage.setItem("airx_prefill_account", r.accountNumber);
    router.push("/send/amount");
  };

  const remove = (r: SavedRecipient) => {
    const go = () => {
      removeRecipient(r.id);
      setList(getSavedRecipients());
    };
    if (Platform.OS === "web") return go();
    Alert.alert(t("appRemoveRecipient"), r.accountHolderName, [
      { text: t("appCancel"), style: "cancel" },
      { text: t("appRemove"), style: "destructive", onPress: go },
    ]);
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={t("appRecipients")} />
      <Gap h={8} />
      {list.length === 0 ? (
        <Card style={{ alignItems: "center", paddingVertical: 28, gap: 10 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: c.purpleSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="people-outline" size={26} color={c.purple} />
          </View>
          <AText variant="bodyStrong">{t("appNoRecipients")}</AText>
          <AText variant="small" color={c.muted} align="center">
            {t("appNoRecipientsHint")}
          </AText>
          <Gap h={6} />
          <Button title={t("appSendMoney")} onPress={() => router.push("/send")} style={{ alignSelf: "stretch" }} />
        </Card>
      ) : (
        list.map((r, i) => {
          return (
            <View
              key={r.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 12,
                borderBottomWidth: i === list.length - 1 ? 0 : 1,
                borderBottomColor: c.lineSoft,
              }}
            >
              <BankLogo code={r.bankCode} name={r.bankName || r.name} size={44} />
              <Pressable accessibilityRole="button" onPress={() => sendTo(r)} style={{ flex: 1 }}>
                <AText variant="bodyStrong" style={{ fontSize: 15 }}>
                  {r.accountHolderName}
                </AText>
                <AText variant="caption" color={c.muted}>
                  {r.bankName} · ••••{r.accountNumber.slice(-4)}
                </AText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("appRemoveRecipient")}
                onPress={() => remove(r)}
                hitSlop={8}
                style={{ padding: 8 }}
              >
                <Ionicons name="trash-outline" size={19} color={c.muted} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("appSendMoney")}
                onPress={() => sendTo(r)}
                style={{
                  height: 36,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  backgroundColor: c.purple,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AText variant="smallStrong" color="#FFFFFF">
                  {t("send")}
                </AText>
              </Pressable>
            </View>
          );
        })
      )}
    </Screen>
  );
}
