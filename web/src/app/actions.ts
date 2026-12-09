"use server";

// What the public map asks the server while you use it. Public on purpose: no sign-in and no
// requireRole(), because they only read what anyone may see (hard rule 2), through
// src/server/public-places.ts. Every input is checked, since anyone can call these.

import { osmRefFromFeatureId } from "@/lib/map-feature-id";
import { findPlaceByOsm, searchPublicPlaces, type SearchResult } from "@/server/public-places";

/** A base-map icon was tapped: which of our places is it? Null if none (or hidden). */
export async function placeForMapIcon(featureId: unknown): Promise<string | null> {
  const ref = osmRefFromFeatureId(featureId);
  return ref ? findPlaceByOsm(ref) : null;
}

/** Suggestions for the search box. */
export async function searchPlaces(text: unknown): Promise<SearchResult[]> {
  if (typeof text !== "string") return [];
  const q = text.trim().slice(0, 100);
  return q.length >= 2 ? searchPublicPlaces(q) : [];
}
