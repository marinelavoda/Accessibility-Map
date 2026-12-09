// How each accessibility level looks, shared by the public map and the place panel.

export type Level = "accessible" | "partial" | "inaccessible";

/** English keys; pages translate them with t(). */
export const LEVEL_LABEL: Record<Level, string> = {
  accessible: "Accessible",
  partial: "Partially accessible",
  inaccessible: "Inaccessible",
};

/** Marker colours on the map (dark enough to stand out on the light base map). */
export const LEVEL_COLOR: Record<Level, string> = {
  accessible: "#15803d", // green-700
  partial: "#d97706", // amber-600
  inaccessible: "#dc2626", // red-600
};

/** The level badge in the place panel. */
export const LEVEL_BADGE: Record<Level, string> = {
  accessible: "bg-green-100 text-green-900 ring-green-600/30",
  partial: "bg-amber-100 text-amber-900 ring-amber-600/30",
  inaccessible: "bg-red-100 text-red-900 ring-red-600/30",
};
