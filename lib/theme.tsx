import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

/** airX design tokens: colors, type and spacing. Purple for actions, logo pink for money moments. */
const light = {
  mode: "light" as "light" | "dark",
  bg: "#FAF9FC",
  card: "#FFFFFF",
  ink: "#15112B",
  sub: "#4D475E",
  muted: "#625C72",
  faint: "#8A8399",
  line: "#E4DFEC",
  lineSoft: "#EEEAF3",
  chip: "#F2ECFA",
  purple: "#6F22B7",
  purpleDeep: "#4E1688",
  purpleSoft: "#F2ECFA",
  onPurple: "#FFFFFF",
  pink: "#F64AC8",
  pinkText: "#C9289F",
  pinkSoft: "#FFF0FB",
  pinkLine: "#FBCDEE",
  routeBase: "#D9CDE8",
  danger: "#B42318",
  dangerSoft: "#FDECEE",
  overlay: "rgba(21,17,43,0.45)",
  shadow: "rgba(60,30,110,0.10)",
  tab: "#FFFFFF",
};

const dark: typeof light = {
  mode: "dark",
  bg: "#0F0A18",
  card: "#17111F",
  ink: "#F2EEF6",
  sub: "#C9C1D3",
  muted: "#ABA3B6",
  faint: "#8C8498",
  line: "#2A2335",
  lineSoft: "#221B2C",
  chip: "#251D31",
  purple: "#7F33CC",
  purpleDeep: "#C9A6F0",
  purpleSoft: "#251D31",
  onPurple: "#FFFFFF",
  pink: "#F64AC8",
  pinkText: "#FF8FDF",
  pinkSoft: "#2A1730",
  pinkLine: "#5A2A55",
  routeBase: "#3A3049",
  danger: "#FF8A80",
  dangerSoft: "#3A1A1E",
  overlay: "rgba(0,0,0,0.6)",
  shadow: "rgba(0,0,0,0.4)",
  tab: "#130E1C",
};

export type Colors = typeof light;
export type Appearance = "system" | "light" | "dark";

export const radius = { sm: 10, md: 14, lg: 18, xl: 22, pill: 999 };
export const space = (n: number) => n * 4;

const APPEARANCE_KEY = "airx_appearance";

type ThemeCtx = { c: Colors; appearance: Appearance; setAppearance: (a: Appearance) => void };
const ThemeContext = createContext<ThemeCtx | undefined>(undefined);

function readSavedAppearance(): Appearance {
  try {
    const saved = localStorage.getItem(APPEARANCE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {}
  return "system";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  // Storage is loaded before the first render (see app/_layout.tsx), so the saved choice can be read directly.
  const [appearance, setAppearanceState] = useState<Appearance>(readSavedAppearance);

  const setAppearance = (a: Appearance) => {
    setAppearanceState(a);
    try {
      localStorage.setItem(APPEARANCE_KEY, a);
    } catch {}
  };

  const mode = appearance === "system" ? (system === "dark" ? "dark" : "light") : appearance;
  const value = useMemo(() => ({ c: mode === "dark" ? dark : light, appearance, setAppearance }), [mode, appearance]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
