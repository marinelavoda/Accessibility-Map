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
import { nameProblem, NAME_MAX, usernameProblem, USERNAME_MAX } from "@/lib/username";
import { useT } from "./lang-provider";
import { LangToggle } from "./lang-toggle";

type Mode = "sign-in" | "sign-up";

/** `next`: the page to come back to afterwards (already checked by safeNext), if any. */
export function AuthForm({ mode, googleEnabled, next }: { mode: Mode; googleEnabled: boolean; next: string | null }) {
  const t = useT();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The username check while signing up: null = not checked yet. */
  const [usernameNote, setUsernameNote] = useState<{ ok: boolean; text: string } | null>(null);

  // Signing up: tell the person right away if the username breaks a rule or is taken.
  async function checkUsername(value: string) {
    if (!value.trim()) return setUsernameNote(null);
    const problem = usernameProblem(value);
    if (problem) return setUsernameNote({ ok: false, text: t(problem) });
    const { data } = await authClient.isUsernameAvailable({ username: value.trim() });
    setUsernameNote(
      data?.available === false ? { ok: false, text: t("This username is already taken. Choose another one.") } : { ok: true, text: t("Available.") },
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));

    setError(null);
    let result: { error: { message?: string } | null };
    if (mode === "sign-in") {
      // One box for both: an "@" means it's an email, otherwise a username.
      const login = String(form.get("login")).trim();
      setBusy(true);
      result = login.includes("@")
        ? await authClient.signIn.email({ email: login, password })
        : await authClient.signIn.username({ username: login, password });
    } else {
      const firstName = String(form.get("firstName"));
      const lastName = String(form.get("lastName"));
      const username = String(form.get("username"));
      const problem = nameProblem(firstName) ?? nameProblem(lastName) ?? usernameProblem(username);
      if (problem) return setError(t(problem));
      setBusy(true);
      // `name` is filled on the server as "First Last" (src/server/auth.ts).
      result = await authClient.signUp.email({
        email: String(form.get("email")),
        password,
        name: `${firstName} ${lastName}`,
        firstName,
        lastName,
        username: username.trim(),
        displayUsername: username.trim(),
      });
    }
    setBusy(false);

    if (result.error) {
      setError(result.error.message ? t(result.error.message) : t("Something went wrong. Please try again."));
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
          {isSignUp ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("First name")}</Label>
                  <Input id="firstName" name="firstName" autoComplete="given-name" maxLength={NAME_MAX} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("Last name")}</Label>
                  <Input id="lastName" name="lastName" autoComplete="family-name" maxLength={NAME_MAX} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">{t("Username")}</Label>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={USERNAME_MAX}
                  aria-describedby="username-hint username-note"
                  aria-invalid={usernameNote?.ok === false}
                  onBlur={(e) => checkUsername(e.target.value)}
                  onChange={() => setUsernameNote(null)}
                  required
                />
                <p id="username-hint" className="text-sm text-muted-foreground">
                  {t("3–20 characters: letters, digits, “.” or “_”. It may be shown publicly in the future, so it doesn't have to be your real name.")}
                </p>
                <p id="username-note" aria-live="polite" className={`text-sm ${usernameNote?.ok ? "text-green-700" : "text-red-700"}`}>
                  {usernameNote?.text}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t("Email")}</Label>
                <Input id="email" name="email" type="email" autoComplete="email" required />
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="login">{t("Email or username")}</Label>
              <Input id="login" name="login" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
            </div>
          )}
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
