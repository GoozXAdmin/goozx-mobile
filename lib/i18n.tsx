import { createContext, useContext, useState, type ReactNode } from "react";
import { getLocales } from "expo-localization";
import { translations } from "./web-shared/translations";
import { appStrings, type AppStringKey } from "./app-strings";

/** Same languages and storage key as the website (shared/lib/language-context.tsx). */
export type Language = "en" | "am" | "om";
const LANGUAGE_STORAGE_KEY = "app_language";

type WebKey = keyof typeof translations.en;
export type TKey = WebKey | AppStringKey;

type Ctx = { language: Language; setLanguage: (l: Language) => void };
const LanguageContext = createContext<Ctx | undefined>(undefined);

function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode?.toLowerCase() ?? "en";
  if (code.startsWith("am")) return "am";
  if (code.startsWith("om")) return "om";
  return "en";
}

function readSavedLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === "en" || stored === "am" || stored === "om") return stored;
  } catch {}
  return deviceLanguage();
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Saved choice first, otherwise the phone's language. Storage is ready before the first render.
  const [language, setLanguageState] = useState<Language>(readSavedLanguage);

  const setLanguage = (l: Language) => {
    setLanguageState(l);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, l);
    } catch {}
  };

  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}

/** t("amountPageTitle") uses the website's translations; app-only text comes from app-strings.ts.
 *  Falls back to English, like the website's useTranslation. */
export function useT() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useT must be used inside LanguageProvider");
  const { language, setLanguage } = ctx;

  const t = (key: TKey, vars?: Record<string, string | number>): string => {
    let out: string | undefined;
    if (key in appStrings.en) {
      const k = key as AppStringKey;
      out = (appStrings[language] as Partial<typeof appStrings.en>)[k] ?? appStrings.en[k];
    } else {
      const k = key as WebKey;
      const lang = translations[language] as Partial<typeof translations.en> | undefined;
      out = (lang && lang[k]) ?? translations.en[k];
    }
    let s = String(out ?? key);
    if (vars) for (const [name, v] of Object.entries(vars)) s = s.split(`{${name}}`).join(String(v));
    return s;
  };

  return { t, language, setLanguage };
}
