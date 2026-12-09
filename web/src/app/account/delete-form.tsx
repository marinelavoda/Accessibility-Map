"use client";

// "Delete my account". It can't be undone, so the person types their email to confirm.

import { useActionState } from "react";
import { useT } from "@/components/lang-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteAccount, type DeleteState } from "./actions";

export function DeleteAccountForm({ email }: { email: string }) {
  const t = useT();
  const [state, action, deleting] = useActionState<DeleteState, FormData>(deleteAccount, null);

  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {t("Your name and email are removed and you're signed out everywhere. Assessments you sent stay on the map, without your name. This can't be undone.")}
      </p>
      <div className="space-y-1">
        <Label htmlFor="confirmEmail">{t("To confirm, type your email: {email}", { email })}</Label>
        <Input id="confirmEmail" name="confirmEmail" type="email" autoComplete="off" required aria-invalid={!!state?.error} />
      </div>
      {state?.error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" variant="destructive" disabled={deleting}>
        {deleting ? t("Deleting…") : t("Delete my account")}
      </Button>
    </form>
  );
}
