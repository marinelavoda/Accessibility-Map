"use client";

// Gives client components (forms) the current language. The root layout wraps every page
// in it; a form then does `const t = useT()` and t("Approve").

import { createContext, useContext, useMemo } from "react";
import { DEFAULT_LANG, makeT, type Lang } from "@/lib/i18n";

const LangContext = createContext<Lang>(DEFAULT_LANG);

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT() {
  const lang = useContext(LangContext);
  return useMemo(() => makeT(lang), [lang]);
}
