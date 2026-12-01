import { useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { shareText } from "@/lib/share";
import { router } from "expo-router";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { AText, Button, Card, DetailRow, Gap, Screen, money } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { calcFee, completeTransfer, type Receipt } from "@/lib/send-flow";
import { success as hapticSuccess } from "@/lib/haptics";
import { useOnMount } from "@/lib/hooks";

const APath = Animated.createAnimatedComponent(Path);
const CONFETTI = ["#F64AC8", "#6F22B7", "#C9A6F0", "#A66BE0", "#FBCDEE", "#4E1688"];

function Piece({ i, w, reduced }: { i: number; w: number; reduced: boolean }) {
  const p = useSharedValue(0);
  const cfg = useMemo(() => {
    const angle = (Math.PI * 2 * i) / 34 + (i % 3) * 0.2;
    const dist = 90 + ((i * 37) % 110);
    return {
      dx: Math.cos(angle) * dist * (w / 390),
      dy: Math.sin(angle) * dist - 40,
      rot: ((i * 53) % 360) + 360,
      color: CONFETTI[i % CONFETTI.length],
      wide: i % 3 === 0,
      delay: (i % 5) * 25,
    };
  }, [i, w]);
  // Animations start once, when the screen appears.
  useOnMount(() => {
    if (reduced) return;
    p.value = withDelay(180 + cfg.delay, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
  });
  const st = useAnimatedStyle(() => ({
    opacity: p.value === 0 ? 0 : 1 - Math.max(0, p.value - 0.65) / 0.35,
    transform: [
      { translateX: cfg.dx * p.value },
      { translateY: cfg.dy * p.value + 120 * p.value * p.value },
      { rotate: `${cfg.rot * p.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: "50%",
          top: 92,
          width: cfg.wide ? 10 : 6,
          height: cfg.wide ? 5 : 10,
          borderRadius: 2,
          backgroundColor: cfg.color,
        },
        st,
      ]}
    />
  );
}

function Ring({ delay, reduced }: { delay: number; reduced: boolean }) {
  const { c } = useTheme();
  const p = useSharedValue(0);
  useOnMount(() => {
    if (reduced) return;
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1));
  });
  const st = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - p.value), transform: [{ scale: 1 + p.value * 0.9 }] }));
  return (
    <Animated.View style={[{ position: "absolute", width: 116, height: 116, borderRadius: 58, borderWidth: 2, borderColor: c.pink }, st]} />
  );
}

export default function SendSuccess() {
  const { c } = useTheme();
  const { t } = useT();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const { session } = useAuth();
  const [copied, setCopied] = useState(false);
  const [receipt] = useState<Receipt | null>(() => completeTransfer(session?.token));

  const pop = useSharedValue(reduced ? 1 : 0);
  const draw = useSharedValue(reduced ? 1 : 0);
  const shine = useSharedValue(0);
  const text = useSharedValue(reduced ? 1 : 0);

  useOnMount(() => {
    if (!receipt) {
      router.replace("/home");
      return;
    }
    hapticSuccess();
    if (reduced) return;
    pop.value = withSequence(withTiming(1.12, { duration: 320, easing: Easing.out(Easing.back(2)) }), withTiming(1, { duration: 180 }));
    draw.value = withDelay(260, withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }));
    text.value = withDelay(420, withTiming(1, { duration: 420 }));
    shine.value = withDelay(900, withRepeat(withTiming(1, { duration: 2400 }), -1));
  });

  const badge = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const check = useAnimatedProps(() => ({ strokeDashoffset: 40 * (1 - draw.value) }));
  const title = useAnimatedStyle(() => ({ opacity: text.value, transform: [{ translateY: 12 * (1 - text.value) }] }));
  const shineSt = useAnimatedStyle(() => ({ transform: [{ translateX: -120 + shine.value * 420 }, { rotate: "18deg" }] }));

  if (!receipt) return null;

  const share = async () => {
    const r = await shareText(
      `airX transfer ${t("appStatusSent").toLowerCase()}\n${t("appYouSend")}: $${money(receipt.amount)}\n${t("appRecipientGets")}: ${money(receipt.etbAmount)} ETB\n${receipt.recipientName}, ${receipt.bankName}\n${t("appReference")}: ${receipt.receiptCode}`
    );
    if (r === "copied") {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const rows: [string, string, boolean?][] = [
    [t("appTo"), receipt.recipientName],
    [t("appBank"), `${receipt.bankName} ••••${receipt.accountNumber.slice(-4)}`],
    [t("appYouPaid"), `$${money(receipt.amount + calcFee(receipt.amount, receipt.paymentMethod as any))}`],
    [t("appRate"), `1 USD = ${money(receipt.exchangeRate, 4)} ETB`],
    ...(receipt.giftAmount ? ([[t("reviewGiftBonus"), `+${money(receipt.giftAmount)} ETB`, true]] as [string, string, boolean][]) : []),
    [t("appReference"), receipt.receiptCode],
  ];

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <View style={{ gap: 10 }}>
          <Button
            title={copied ? t("appReceiptCopied") : t("appShareReceipt")}
            icon={copied ? "checkmark" : "share-outline"}
            variant="secondary"
            onPress={share}
          />
          <Button title={t("appBackHome")} onPress={() => router.replace("/home")} />
        </View>
      }
    >
      <View style={{ alignItems: "center", paddingTop: 28, minHeight: 300 }}>
        {Array.from({ length: 34 }).map((_, i) => (
          <Piece key={i} i={i} w={width} reduced={reduced} />
        ))}
        <View style={{ width: 160, height: 160, alignItems: "center", justifyContent: "center" }}>
          <Ring delay={600} reduced={reduced} />
          <Ring delay={1700} reduced={reduced} />
          <Animated.View
            style={[
              { width: 96, height: 96, borderRadius: 48, backgroundColor: c.purple, alignItems: "center", justifyContent: "center" },
              badge,
            ]}
          >
            <Svg width={48} height={48} viewBox="0 0 48 48">
              <Circle cx={24} cy={24} r={23} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={2} />
              <APath
                d="M14 25 l7 7 l14 -15"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="40"
                animatedProps={check}
              />
            </Svg>
          </Animated.View>
        </View>
        <Animated.View style={[{ alignItems: "center" }, title]}>
          <View style={{ overflow: "hidden", paddingHorizontal: 4 }}>
            <AText variant="display" color={c.purple} align="center" style={{ fontSize: 32 }}>
              {t("appSuccessfullySent")}
            </AText>
            <Animated.View
              pointerEvents="none"
              style={[{ position: "absolute", top: -10, bottom: -10, width: 36, backgroundColor: "rgba(255,255,255,0.55)" }, shineSt]}
            />
          </View>
          <Gap h={8} />
          <AText variant="body" color={c.sub} align="center">
            {t("appSuccessBody", { name: receipt.recipientName.split(" ")[0] || "", amount: money(receipt.etbAmount) })}
          </AText>
        </Animated.View>
      </View>

      <Card>
        <View style={{ alignItems: "center", paddingBottom: 12 }}>
          <AText variant="label" color={c.muted}>
            {t("appRecipientGets").toUpperCase()}
          </AText>
          <AText variant="money" color={c.pinkText} style={{ fontSize: 30 }}>
            {money(receipt.etbAmount)} ETB
          </AText>
        </View>
        <View style={{ height: 1, backgroundColor: c.lineSoft }} />
        {rows.map(([k, v, pink]) => (
          <DetailRow key={k} label={k} value={v} highlight={Boolean(pink)} spacing={10} singleLine />
        ))}
      </Card>
    </Screen>
  );
}
