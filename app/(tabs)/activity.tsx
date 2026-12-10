import { useCallback, useMemo, useState } from "react";
import { RefreshControl, TextInput, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Card, Gap, Screen, Segmented } from "@/components/ui";
import { TxRow } from "@/components/tx-row";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { getTransactions, refreshTransactions, statusInfo, type Tx } from "@/lib/data";

type Filter = "all" | "delivered" | "other";

export default function Activity() {
  const { c } = useTheme();
  const { t } = useT();
  const [txs, setTxs] = useState<Tx[]>(() => getTransactions());
  const [offline, setOffline] = useState(false);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const { txs: latest, failed } = await refreshTransactions();
    setTxs(latest);
    setOffline(failed);
  }, []);

  // Show the saved list at once, then update it from the server.
  useFocusEffect(
    useCallback(() => {
      setTxs(getTransactions());
      load();
    }, [load])
  );

  const list = useMemo(
    () =>
      txs.filter((tx) => {
        const s = statusInfo(tx.status).key;
        if (filter === "delivered" && s !== "appStatusDelivered" && s !== "appStatusSent") return false;
        if (filter === "other" && (s === "appStatusDelivered" || s === "appStatusSent")) return false;
        const needle = q.trim().toLowerCase();
        return (
          !needle ||
          tx.recipient.toLowerCase().includes(needle) ||
          tx.bank.toLowerCase().includes(needle) ||
          tx.referenceNumber.toLowerCase().includes(needle)
        );
      }),
    [txs, q, filter]
  );

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={c.purple}
        />
      }
    >
      <Gap h={8} />
      <AText variant="title">{t("appActivity")}</AText>
      <Gap h={14} />
      <View
        style={{
          height: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.line,
          backgroundColor: c.card,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 14,
        }}
      >
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t("appSearchTransfers")}
          placeholderTextColor={c.faint}
          accessibilityLabel={t("appSearchTransfers")}
          style={{ flex: 1, color: c.ink, fontSize: 15, fontFamily: "Geist_500Medium" }}
        />
      </View>
      <Gap h={12} />
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: t("appAll") },
          { value: "delivered", label: t("appSent") },
          { value: "other", label: t("appOther") },
        ]}
      />
      <Gap h={8} />
      {offline ? <Banner tone="danger" text={t("appActivityOffline")} /> : null}
      {list.length === 0 ? (
        <Card style={{ marginTop: 8 }}>
          <AText variant="small" color={c.muted} align="center">
            {t("appNoTransfers")}
          </AText>
        </Card>
      ) : (
        list.map((tx, i) => <TxRow key={tx.id} tx={tx} last={i === list.length - 1} />)
      )}
      <Gap h={12} />
      <AText variant="caption" color={c.faint} align="center">
        {t("appPullToRefresh")}
      </AText>
    </Screen>
  );
}
