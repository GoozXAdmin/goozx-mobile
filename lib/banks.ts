import type { ImageSourcePropType } from "react-native";

/** Bank logos bundled with the app, keyed by the bank code the website uses (lib/web/mock-data.ts). */
const LOGOS: Record<string, ImageSourcePropType> = {
  cbe: require("@/assets/banks/cbe.png"),
  dashen: require("@/assets/banks/dashen.png"),
  awash: require("@/assets/banks/awash.png"),
  berhan: require("@/assets/banks/berhan.png"),
  boa: require("@/assets/banks/boa.png"),
  abyssinia: require("@/assets/banks/boa.png"),
  nib: require("@/assets/banks/nib.png"),
  wegagen: require("@/assets/banks/wegagen.png"),
  united: require("@/assets/banks/united.png"),
  oromia: require("@/assets/banks/oromia.png"),
  lion: require("@/assets/banks/lion.png"),
  zemen: require("@/assets/banks/zemen.png"),
};

export function bankLogo(code?: string, logoPath?: string): ImageSourcePropType | null {
  const key = (code ?? "").toLowerCase();
  if (LOGOS[key]) return LOGOS[key];
  const fromPath = logoPath?.match(/\/banks\/([a-z]+)/)?.[1];
  if (fromPath && LOGOS[fromPath]) return LOGOS[fromPath];
  return null;
}

/** The logo code for a bank given only its name (e.g. "Dashen Bank" -> "dashen"), or undefined. */
export function bankCodeFromName(name: string): string | undefined {
  const words = name.toLowerCase().split(/[^a-z]+/);
  return Object.keys(LOGOS).find((code) => words.includes(code));
}

export function monogram(name: string) {
  const words = name
    .replace(/[^A-Za-z ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
