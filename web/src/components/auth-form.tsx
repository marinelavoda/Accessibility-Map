"use client";

// The sign-in and sign-up form. It runs in the browser and calls Better Auth's
// endpoints (/api/auth/...) through authClient. After success it reloads the page, which
// (now signed in) sends the person on: see src/app/sign-in/page.tsx.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signInLink } from "@/lib/after-sign-in";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { useT } from "./lang-provider";
import { LangToggle } from "./lang-toggle";

type Mode = "sign-in" | "sign-up";

/** `next`: the page to come back to afterwards (already checked by safeNext), if any. */
export function AuthForm({ mode, googleEnabled, next }: { mode: Mode; googleEnabled: boolean; next: string | null }) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    setBusy(true);
    setError(null);
    const { error } =
      mode === "sign-in"
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(form.get("name")) });
    setBusy(false);

    if (error) {
      setError(error.message ?? t("Something went wrong. Please try again."));
      return;
    }
    // The page re-runs on the server, sees the session and redirects (map, dashboard or ?next=).
    router.refresh();
  }

  async function signInWithGoogle() {
    setBusy(true);
    // Leaves the site for Google's page, then comes back to this page, which sends the person on.
    await authClient.signIn.social({ provider: "google", callbackURL: signInLink(next ?? "/") });
  }

  const isSignUp = mode === "sign-up";
  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-xl">{isSignUp ? t("Create an account") : t("Sign in")}</CardTitle>
          <LangToggle className="flex gap-1" />
        </div>
        <CardDescription>Harta Accesibilității</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onSubmit} className="space-y-4">
          {isSignUp && (
            <div className="space-y-2">
              <Label htmlFor="name">{t("Name")}</Label>
              <Input id="name" name="name" autoComplete="name" required />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="email">{t("Email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">{t("Password")}</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
              minLength={isSignUp ? 10 : undefined}
              aria-describedby={isSignUp ? "password-hint" : undefined}
              required
            />
            {isSignUp && (
              <p id="password-hint" className="text-sm text-muted-foreground">
                {t("At least 10 characters.")}
              </p>
            )}
          </div>

          {error && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" className="w-full" disabled={busy}>
            {isSignUp ? t("Create account") : t("Sign in")}
          </Button>
        </form>

        {googleEnabled && (
          <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={signInWithGoogle}>
            {t("Continue with Google")}
          </Button>
        )}

        <p className="text-center text-sm text-muted-foreground">
          {isSignUp ? (
            <>
              {t("Already have an account?")} <Link href={signInLink(next ?? "/", "sign-in")} className="underline">{t("Sign in")}</Link>
            </>
          ) : (
            <>
              {t("No account yet?")} <Link href={signInLink(next ?? "/", "sign-up")} className="underline">{t("Create one")}</Link>
            </>
          )}
        </p>
        <p className="text-center text-sm">
          <Link href="/" className="text-muted-foreground underline">
            {t("← Back to the map")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
