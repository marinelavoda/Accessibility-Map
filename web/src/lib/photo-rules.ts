// The photo rules (docs/decisions.md, "Photos"). No imports except scoring, so they run both on the
// server (which enforces them) and in the browser (which explains them before sending).

import { levelFromMainAnswer } from "./scoring.ts";

export const MAX_PHOTOS_PER_CRITERION = 3;
/** Per file, after the phone shrinks it (about 300 KB is typical). */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** Longest side the phone shrinks a photo to before sending. */
export const PHOTO_MAX_SIDE = 1600;

/** 1–3 photos are needed, except for "Not needed", "No public toilet" and "N/A". */
export function photoNeeded(mainAnswer: string): boolean {
  return levelFromMainAnswer(mainAnswer) !== "not_applicable";
}

export type PhotoType = { contentType: "image/jpeg" | "image/png" | "image/webp"; extension: "jpg" | "png" | "webp" };

/**
 * What kind of image the file really is, read from its first bytes (not from its name or the
 * type the browser claims). Anything else, e.g. a PDF or an HTML page renamed .jpg, gives null.
 */
export function detectPhotoType(bytes: Uint8Array): PhotoType | null {
  const starts = (...b: number[]) => b.every((v, i) => bytes[i] === v);
  if (starts(0xff, 0xd8, 0xff)) return { contentType: "image/jpeg", extension: "jpg" };
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { contentType: "image/png", extension: "png" };
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { contentType: "image/webp", extension: "webp" };
  return null;
}

/** What decides who may see one photo. */
export type PhotoAccess = {
  /** The photo belongs to the place's current (approved) assessment... */
  isCurrent: boolean;
  /** ...of an active place whose level is published: then it's public (hard rule 2). */
  isPublic: boolean;
  uploadedBy: string | null;
};

/**
 * Public photos: anyone. Everything else (pending, rejected, old versions, unpublished places):
 * only reviewers and admins, and the person who took the photo.
 */
export function canSeePhoto(photo: PhotoAccess, viewer: { id: string; role: "user" | "reviewer" | "admin" } | null): boolean {
  if (photo.isCurrent && photo.isPublic) return true;
  if (!viewer) return false;
  if (viewer.role === "reviewer" || viewer.role === "admin") return true;
  return photo.uploadedBy !== null && photo.uploadedBy === viewer.id;
}
