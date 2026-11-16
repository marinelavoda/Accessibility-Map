"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { useT } from "./lang-provider";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const t = useT();
  async function signOut() {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  }
  return (
    <Button variant="outline" size="sm" className={className} onClick={signOut}>
      {t("Sign out")}
    </Button>
  );
}
