"use client";

// Finding the place to assess: "Places near me" (asks the phone for its location, once, when the
// button is pressed) and the same search box as the map. Either way, choosing a place opens its form.

import Link from "next/link";
import { useState } from "react";
import { placesNear } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/lang-provider";
import { PlaceSearch } from "@/components/place-search";
import { LEVEL_COLOR } from "@/lib/level-style";
import type { NearbyPlace } from "@/server/public-places";

type State =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "found"; places: NearbyPlace[] }
  | { kind: "message"; text: string };

export function FindPlace() {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "idle" });

  function findNearby() {
    if (!navigator.geolocation) {
      setState({ kind: "message", text: t("This browser can't share your location. Search for the place instead.") });
      return;
    }
    setState({ kind: "locating" });
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { places, outside } = await placesNear(position.coords.latitude, position.coords.longitude);
        if (outside) setState({ kind: "message", text: t("You seem to be outside Chișinău. Search for the place instead.") });
        else if (places.length === 0) setState({ kind: "message", text: t("No places found near you. Search for the place instead.") });
        else setState({ kind: "found", places });
      },
      () => setState({ kind: "message", text: t("Your location isn't available (permission denied or no signal). Search for the place instead.") }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  }

  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <Button type="button" className="h-11 w-full text-base" onClick={findNearby} disabled={state.kind === "locating"}>
          {state.kind === "locating" ? t("Finding your location…") : t("📍 Places near me")}
        </Button>
        <div aria-live="polite">
          {state.kind === "message" && <p className="text-sm text-zinc-600">{state.text}</p>}
          {state.kind === "found" && (
            <ul className="divide-y" aria-label={t("Places near me")}>
              {state.places.map((p) => (
                <li key={p.id}>
                  <Link href={`/places/${p.id}/assess`} className="flex items-center gap-3 py-3 hover:bg-zinc-50">
                    <span
                      aria-hidden
                      className="size-3 shrink-0 rounded-full"
                      style={{ background: p.level ? LEVEL_COLOR[p.level] : "#a1a1aa" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block truncate text-sm text-zinc-600">
                        {t.pick(p.category)}
                        {p.address ? ` · ${p.address}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm text-zinc-600">{formatDistance(p.meters)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-600">{t("Or search")}</h2>
        <PlaceSearch target="assess" />
      </section>
    </div>
  );
}

function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
}
