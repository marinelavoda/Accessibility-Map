"use client";

// The RO | EN switch. Saves the choice in a cookie (setLang) and re-renders the page.

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { Lang } from "@/lib/i18n";
import { setLang } from "@/server/lang-action";
import { useT } from "./lang-provider";

const OPTIONS: Lang[] = ["ro", "en"];

export function LangToggle({ className }: { className?: string }) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const choose = (lang: Lang) =>
    startTransition(async () => {
      await setLang(lang);
      router.refresh();
    });

  return (
    <div role="group" aria-label={t("Language")} className={className}>
      {OPTIONS.map((lang) => (
        <Button
          key={lang}
          type="button"
          size="sm"
          variant={lang === t.lang ? "secondary" : "ghost"}
          aria-pressed={lang === t.lang}
          disabled={pending}
          onClick={() => choose(lang)}
        >
          {lang.toUpperCase()}
        </Button>
      ))}
    </div>
  );
}
