"use client";

// "Delete place" with a second step to confirm, instead of a browser pop-up
// (pop-ups are awkward with screen readers and easy to click through).

import { useActionState, useState } from "react";
import { useT } from "@/components/lang-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { removePlace, type PlaceFormState } from "../actions";

export function DeletePlaceForm({ placeId, placeName }: { placeId: string; placeName: string }) {
  const t = useT();
  const [state, action, deleting] = useActionState<PlaceFormState, FormData>(removePlace, null);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button variant="outline" onClick={() => setConfirming(true)}>
        {t("Delete place…")}
      </Button>
    );
  }

  return (
    <form action={action} className="space-y-2 rounded-lg border border-destructive/50 p-4">
      <input type="hidden" name="placeId" value={placeId} />
      <p className="text-sm">
        {t("Delete {name} for good? Use this only for a place added by mistake. The change history keeps a record of it.", {
          name: placeName,
        })}
      </p>
      {state?.error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="destructive" disabled={deleting}>
          {deleting ? t("Deleting…") : t("Yes, delete it")}
        </Button>
        <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
          {t("Cancel")}
        </Button>
      </div>
    </form>
  );
}
