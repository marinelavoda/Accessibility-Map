"use server";

// What the public map asks the server while you use it. Public on purpose: no sign-in and no
// requireRole(), because they only read what anyone may see (hard rule 2), through
// src/server/public-places.ts. Every input is checked, since anyone can call these.

import { osmRefFromFeatureId } from "@/lib/map-feature-id";
import { findPlaceByOsm, nearbyPublicPlaces, searchPublicPlaces, type NearbyPlace, type SearchResult } from "@/server/public-places";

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

/**
 * "Places near me" on the Assess a place page: the closest places to the phone's location.
 * `outside` is true when the location is outside the area we cover (around Chișinău), so the page
 * can say so instead of showing an empty list. The location is used for this answer only, never stored.
 */
export async function placesNear(lat: unknown, lng: unknown): Promise<{ places: NearbyPlace[]; outside: boolean }> {
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { places: [], outside: true };
  }
  // A generous box around the municipality of Chișinău.
  if (lat < 46.8 || lat > 47.25 || lng < 28.55 || lng > 29.15) return { places: [], outside: true };
  return { places: await nearbyPublicPlaces(lat, lng), outside: false };
}
