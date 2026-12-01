import { View } from "react-native";
import { useState } from "react";
import { shareText } from "@/lib/share";
import { useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { AText, Button, Card, Gap, Header, Pill, Screen, money } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { getTransaction, statusInfo } from "@/lib/data";
import { bankLogo } from "@/lib/banks";
import { BankLogo } from "@/components/bank-logo";
import { success } from "@/lib/haptics";

export default function TransactionDetail() {
  const [copied, setCopied] = useState(false);
  const { c } = useTheme();
  const { t } = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const tx = getTransaction(String(id));

  if (!tx) {
    return (
      <Screen edges={["top", "bottom"]}>
        <Header />
        <Gap h={40} />
        <AText variant="h2" align="center">
          {t("appTransferNotFound")}
        </AText>
      </Screen>
    );
  }

  const st = statusInfo(tx.status);
  const logoCode = bankLogo(tx.bankCode) ? tx.bankCode : tx.bank.toLowerCase().split(" ")[0];
  const logo = bankLogo(logoCode);
  const rows: [string, string, string?][] = [
    [t("appTo"), tx.bank],
    [t("appYouPaid"), `$${money(tx.amount + tx.fee)}`],
    [t("reviewTransferFee"), `$${money(tx.fee)}`],
    [t("appRate"), `1 USD = ${money(tx.exchangeRate, 4)} ETB`],
    [t("appDate"), new Date(tx.date).toLocaleString()],
    [t("appReference"), tx.referenceNumber],
  ];

  const share = async () => {
    const r = await shareText(
      `airX transfer\n${tx.recipient}: ${money(tx.etbAmount)} ETB\n$${money(tx.amount)} sent, ${tx.bank}\n${t("appReference")}: ${tx.referenceNumber}`
    );
    if (r === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <Button
          title={copied ? t("appReceiptCopied") : t("appShareReceipt")}
          icon={copied ? "checkmark" : "share-outline"}
          variant="secondary"
          onPress={share}
        />
      }
    >
      <Header title={t("appTransferDetails")} />
      <Gap h={10} />
      <View style={{ alignItems: "center", gap: 8 }}>
        {logo ? <BankLogo code={logoCode} name={tx.bank} size={56} radius={16} /> : null}
        <AText variant="small" color={c.sub}>
          {tx.recipient}
        </AText>
        <AText variant="money">
          {money(tx.etbAmount)}{" "}
          <AText variant="bodyStrong" color={c.muted}>
            ETB
          </AText>
        </AText>
        <Pill text={t(st.key)} tone={st.tone} />
      </View>
      <Gap h={20} />
      <Card style={{ paddingVertical: 4 }}>
        {rows.map(([k, v], i) => (
          <View
            key={k}
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 12,
              minHeight: 46,
              alignItems: "center",
              borderBottomWidth: i === rows.length - 1 ? 0 : 1,
              borderBottomColor: c.lineSoft,
            }}
          >
            <AText variant="small" color={c.muted}>
              {k}
            </AText>
            <AText variant="smallStrong" style={{ flexShrink: 1, textAlign: "right" }}>
              {v}
            </AText>
          </View>
        ))}
      </Card>
      <Gap h={12} />
      <Button
        title={t("appCopyReference")}
        variant="ghost"
        icon="copy-outline"
        onPress={async () => {
          await Clipboard.setStringAsync(tx.referenceNumber).catch(() => {});
          success();
        }}
      />
    </Screen>
  );
}
