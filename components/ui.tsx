import { forwardRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme, radius, type Colors } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { tap } from "@/lib/haptics";

export type IconName = keyof typeof Ionicons.glyphMap;

/* ── Text ─────────────────────────────────────────────────────────────── */

type Weight = "regular" | "medium" | "semibold" | "bold";
const GEIST: Record<Weight, string> = {
  regular: "Geist_400Regular",
  medium: "Geist_500Medium",
  semibold: "Geist_600SemiBold",
  bold: "Geist_700Bold",
};
const ETHIOPIC: Record<Weight, string> = {
  regular: "NotoSansEthiopic_400Regular",
  medium: "NotoSansEthiopic_400Regular",
  semibold: "NotoSansEthiopic_600SemiBold",
  bold: "NotoSansEthiopic_700Bold",
};

const VARIANTS: Record<string, { size: number; line: number; weight: Weight; spacing?: number }> = {
  display: { size: 32, line: 38, weight: "bold", spacing: -1 },
  title: { size: 26, line: 32, weight: "bold", spacing: -0.7 },
  h2: { size: 18, line: 24, weight: "semibold", spacing: -0.2 },
  body: { size: 16, line: 23, weight: "regular" },
  bodyStrong: { size: 16, line: 23, weight: "semibold" },
  small: { size: 14, line: 20, weight: "regular" },
  smallStrong: { size: 14, line: 20, weight: "semibold" },
  caption: { size: 12, line: 16, weight: "medium" },
  label: { size: 12, line: 16, weight: "bold", spacing: 0.8 },
  money: { size: 34, line: 40, weight: "bold", spacing: -1.2 },
};

export type TextVariant = keyof typeof VARIANTS;

export function AText({
  variant = "body",
  color,
  weight,
  align,
  style,
  children,
  ...rest
}: TextProps & { variant?: TextVariant; color?: string; weight?: Weight; align?: "left" | "center" | "right" }) {
  const { c } = useTheme();
  const { language } = useT();
  const v = VARIANTS[variant];
  const w = weight ?? v.weight;
  const family = language === "am" ? ETHIOPIC[w] : GEIST[w];
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: family,
          fontSize: v.size,
          lineHeight: v.line,
          letterSpacing: language === "am" ? 0 : (v.spacing ?? 0),
          color: color ?? c.ink,
          textAlign: align,
          fontVariant: ["tabular-nums"],
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* ── Layout ───────────────────────────────────────────────────────────── */

export function Screen({
  children,
  scroll = true,
  footer,
  padded = true,
  refreshControl,
  edges = ["top"],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  footer?: ReactNode;
  padded?: boolean;
  refreshControl?: any;
  edges?: ("top" | "bottom")[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pad = padded ? { paddingHorizontal: 20 } : null;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Padding on both platforms: Android's edge-to-edge display no longer resizes the screen for the keyboard. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "web" ? undefined : "padding"}>
        {scroll ? (
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
            contentContainerStyle={[pad, { paddingBottom: 24, flexGrow: 1 }, contentStyle]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, pad, contentStyle]}>{children}</View>
        )}
        {footer ? (
          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 16),
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: c.line,
              backgroundColor: c.bg,
            }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style, soft }: { children: ReactNode; style?: StyleProp<ViewStyle>; soft?: boolean }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: soft ? c.purpleSoft : c.card,
          borderRadius: radius.lg,
          borderWidth: soft ? 0 : 1,
          borderColor: c.line,
          padding: 16,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Gap({ h = 12 }: { h?: number }) {
  return <View style={{ height: h }} />;
}

/* ── Buttons ──────────────────────────────────────────────────────────── */

export function Button({
  title,
  onPress,
  variant = "primary",
  loading,
  disabled,
  icon,
  iconRight,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  iconRight?: IconName;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  const isDisabled = disabled || loading;
  const bg = variant === "primary" ? c.purple : variant === "danger" ? c.dangerSoft : variant === "secondary" ? c.card : "transparent";
  const fg = variant === "primary" ? c.onPurple : variant === "danger" ? c.danger : variant === "ghost" ? c.purpleDeep : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        {
          minHeight: 54,
          borderRadius: radius.md,
          backgroundColor: bg,
          borderWidth: variant === "secondary" ? 1 : 0,
          borderColor: c.line,
          paddingHorizontal: 18,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
          <AText variant="bodyStrong" color={fg}>
            {title}
          </AText>
          {iconRight ? <Ionicons name={iconRight} size={18} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, badge }: { icon: IconName; onPress?: () => void; label: string; badge?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress?.();
      }}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: c.card,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={20} color={c.ink} />
      {badge ? (
        <View
          style={{
            position: "absolute",
            top: 9,
            right: 10,
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: c.pink,
          }}
        />
      ) : null}
    </Pressable>
  );
}

/* ── Header ───────────────────────────────────────────────────────────── */

export function Header({
  title,
  step,
  onBack,
  close,
  right,
}: {
  title?: string;
  step?: string;
  onBack?: () => void;
  close?: boolean;
  right?: ReactNode;
}) {
  const { t } = useT();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/")));
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10 }}>
      <IconButton icon={close ? "close" : "chevron-back"} label={close ? t("appClose") : t("appBack")} onPress={back} />
      {title ? (
        <AText variant="bodyStrong" numberOfLines={1} style={{ flex: 1, textAlign: "center", marginHorizontal: 8 }}>
          {title}
        </AText>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={{ minWidth: 44, alignItems: "flex-end" }}>
        {right ??
          (step ? (
            <AText variant="caption" color={undefined}>
              {step}
            </AText>
          ) : null)}
      </View>
    </View>
  );
}

/* ── Inputs ───────────────────────────────────────────────────────────── */

export const Field = forwardRef<
  any,
  TextInputProps & { label: string; error?: string | null; hint?: string; right?: ReactNode; ok?: boolean }
>(function Field({ label, error, hint, right, ok, secureTextEntry, style, ...rest }, ref) {
  const { c } = useTheme();
  const { language } = useT();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secureTextEntry);
  const { t } = useT();
  const borderColor = error ? c.danger : ok ? c.pink : focused ? c.purple : c.line;
  return (
    <View style={{ gap: 7 }}>
      <AText variant="smallStrong" color={c.sub}>
        {label}
      </AText>
      <View
        style={{
          minHeight: 54,
          borderRadius: radius.sm + 2,
          borderWidth: focused || error || ok ? 1.5 : 1,
          borderColor,
          backgroundColor: c.card,
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 16,
          paddingRight: right || secureTextEntry ? 6 : 16,
        }}
      >
        <TextInput
          ref={ref}
          placeholderTextColor={c.faint}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              color: c.ink,
              fontSize: 16,
              fontFamily: language === "am" ? ETHIOPIC.medium : GEIST.medium,
              paddingVertical: 14,
            } as TextStyle,
            style,
          ]}
          accessibilityLabel={label}
          {...rest}
        />
        {secureTextEntry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? t("appShowPassword") : t("appHidePassword")}
            onPress={() => setHidden((h) => !h)}
            style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color={c.muted} />
          </Pressable>
        ) : null}
        {right}
      </View>
      {error ? (
        <AText variant="caption" color={c.danger}>
          {error}
        </AText>
      ) : hint ? (
        <AText variant="caption" color={c.muted}>
          {hint}
        </AText>
      ) : null}
    </View>
  );
});

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { c } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: "row", backgroundColor: c.mode === "dark" ? c.chip : "#EFEBF5", borderRadius: 12, padding: 4, gap: 4 }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={{
              flex: 1,
              height: 40,
              borderRadius: 9,
              backgroundColor: on ? c.card : "transparent",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 6,
              ...(on ? shadow(c, 4) : null),
            }}
          >
            <AText variant="smallStrong" color={on ? c.ink : c.sub}>
              {o.label}
            </AText>
            {o.count != null ? (
              <AText variant="caption" color={c.muted}>
                {o.count}
              </AText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        tap();
        onChange(!value);
      }}
      hitSlop={8}
      style={{
        width: 50,
        height: 30,
        borderRadius: 15,
        padding: 3,
        backgroundColor: value ? c.purple : c.line,
        alignItems: value ? "flex-end" : "flex-start",
      }}
    >
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: "#FFFFFF", ...shadow(c, 2) }} />
    </Pressable>
  );
}

/* ── Rows & badges ────────────────────────────────────────────────────── */

export function ListRow({
  icon,
  title,
  subtitle,
  value,
  onPress,
  right,
  last,
  danger,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  last?: boolean;
  danger?: boolean;
}) {
  const { c } = useTheme();
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 56,
        paddingVertical: 8,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.lineSoft,
      }}
    >
      {icon ? (
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 11,
            backgroundColor: danger ? c.dangerSoft : c.chip,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={18} color={danger ? c.danger : c.purpleDeep === "#C9A6F0" ? c.purpleDeep : c.purple} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <AText variant="bodyStrong" color={danger ? c.danger : c.ink} style={{ fontSize: 15 }}>
          {title}
        </AText>
        {subtitle ? (
          <AText variant="caption" color={c.muted}>
            {subtitle}
          </AText>
        ) : null}
      </View>
      {value ? (
        <AText variant="small" color={c.muted}>
          {value}
        </AText>
      ) : null}
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.faint} /> : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      {content}
    </Pressable>
  );
}

export function Pill({ text, tone = "purple" }: { text: string; tone?: "purple" | "pink" | "neutral" | "danger" }) {
  const { c } = useTheme();
  const map = {
    purple: [c.purpleSoft, c.mode === "dark" ? c.purpleDeep : c.purple],
    pink: [c.pinkSoft, c.pinkText],
    neutral: [c.chip, c.sub],
    danger: [c.dangerSoft, c.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" }}>
      <AText variant="caption" color={fg} weight="bold" style={{ fontSize: 11 }}>
        {text}
      </AText>
    </View>
  );
}

export function Avatar({ name, size = 42, tone = "soft" }: { name: string; size?: number; tone?: "soft" | "solid" | "white" }) {
  const { c } = useTheme();
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";
  const bg = tone === "solid" ? c.purple : tone === "white" ? "#FFFFFF" : c.chip;
  const fg = tone === "solid" ? "#FFFFFF" : c.mode === "dark" && tone === "soft" ? c.purpleDeep : c.purple;
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}
    >
      <AText variant="smallStrong" color={fg} style={{ fontSize: size * 0.34 }}>
        {initials}
      </AText>
    </View>
  );
}

export function Logo({ height = 30 }: { height?: number }) {
  return (
    <Image
      source={require("@/assets/airx-logo.png")}
      accessibilityLabel="airX"
      style={{ height, width: height * 2.4 }}
      resizeMode="contain"
    />
  );
}

export function Banner({
  text,
  tone = "pink",
  icon = "information-circle-outline",
}: {
  text: string;
  tone?: "pink" | "purple" | "danger";
  icon?: IconName;
}) {
  const { c } = useTheme();
  const bg = tone === "pink" ? c.pinkSoft : tone === "danger" ? c.dangerSoft : c.purpleSoft;
  const fg = tone === "pink" ? c.pinkText : tone === "danger" ? c.danger : c.mode === "dark" ? c.purpleDeep : c.purple;
  return (
    <View style={{ flexDirection: "row", gap: 10, backgroundColor: bg, borderRadius: 12, padding: 12, alignItems: "flex-start" }}>
      <Ionicons name={icon} size={18} color={fg} style={{ marginTop: 1 }} />
      <AText variant="small" color={fg} style={{ flex: 1 }}>
        {text}
      </AText>
    </View>
  );
}

/** A label on the left and its value on the right, used in receipts and summaries. */
export function DetailRow({
  label,
  value,
  strong,
  highlight,
  spacing = 6,
  singleLine,
}: {
  label: string;
  value: ReactNode;
  /** Larger value text, for totals. */
  strong?: boolean;
  /** Shows the value in pink. */
  highlight?: boolean;
  spacing?: number;
  singleLine?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: spacing }}>
      <AText variant="small" color={c.muted}>
        {label}
      </AText>
      <AText
        variant={strong ? "bodyStrong" : "smallStrong"}
        color={highlight ? c.pinkText : c.ink}
        style={{ flexShrink: 1, textAlign: "right" }}
        numberOfLines={singleLine ? 1 : undefined}
      >
        {value}
      </AText>
    </View>
  );
}

/** A tappable checkbox with a label, used for disclosures and consent. */
export function Checkbox({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? c.purple : c.routeBase,
          backgroundColor: checked ? c.purple : "transparent",
          alignItems: "center",
          justifyContent: "center",
          marginTop: 1,
        }}
      >
        {checked ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
      </View>
      <AText variant="small" style={{ flex: 1 }}>
        {label}
      </AText>
    </Pressable>
  );
}

export function shadow(c: Colors, size = 10): ViewStyle {
  return {
    shadowColor: c.mode === "dark" ? "#000" : "#3C1E6E",
    shadowOpacity: c.mode === "dark" ? 0.4 : 0.08,
    shadowRadius: size,
    shadowOffset: { width: 0, height: size / 2 },
    elevation: Math.round(size / 3),
  };
}

export const money = (n: number, digits = 2) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
