"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { useT } from "./lang-provider";

/** `redirectTo`: where to go afterwards (the dashboard goes to sign-in, the account page to the map). */
export function SignOutButton({ className, redirectTo = "/sign-in" }: { className?: string; redirectTo?: string }) {
  const router = useRouter();
  const t = useT();
  async function signOut() {
    await authClient.signOut();
    router.push(redirectTo);
    router.refresh();
  }
  return (
    <Button variant="outline" size="sm" className={className} onClick={signOut}>
      {t("Sign out")}
    </Button>
  );
}
