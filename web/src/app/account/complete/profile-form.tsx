"use client";

// The fields of Complete your profile. The username box only appears when there's no username yet.

import { startTransition, useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NAME_MAX, USERNAME_MAX } from "@/lib/username";
import { saveProfile, type ProfileState } from "./actions";

export function ProfileForm({
  firstName,
  lastName,
  needsUsername,
  next,
}: {
  firstName: string;
  lastName: string;
  needsUsername: boolean;
  next: string | null;
}) {
  const t = useT();
  const [state, action, saving] = useActionState<ProfileState, FormData>(saveProfile, null);

  return (
    // onSubmit + startTransition instead of action={...}: React empties a form after an action,
    // so after an error (e.g. username taken) the person would have to type everything again.
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => action(formData));
      }}
      className="space-y-4"
    >
      {next && <input type="hidden" name="next" value={next} />}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="firstName">{t("First name")}</Label>
          <Input id="firstName" name="firstName" autoComplete="given-name" maxLength={NAME_MAX} defaultValue={firstName} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">{t("Last name")}</Label>
          <Input id="lastName" name="lastName" autoComplete="family-name" maxLength={NAME_MAX} defaultValue={lastName} required />
        </div>
      </div>
      {needsUsername && (
        <div className="space-y-2">
          <Label htmlFor="username">{t("Username")}</Label>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={USERNAME_MAX}
            aria-describedby="username-hint"
            required
          />
          <p id="username-hint" className="text-sm text-muted-foreground">
            {t("3–20 characters: letters, digits, “.” or “_”. It may be shown publicly in the future, so it doesn't have to be your real name.")}
          </p>
        </div>
      )}
      {state?.error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? t("Saving…") : t("Save")}
      </Button>
    </form>
  );
}
