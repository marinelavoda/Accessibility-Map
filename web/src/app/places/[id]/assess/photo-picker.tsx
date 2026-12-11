"use client";

// Up to 3 photos for one criterion: take one with the camera or pick from the gallery.
// Each photo is shrunk on the phone before it's sent (longest side 1600 px, JPEG). Redrawing it
// also drops the hidden data inside phone photos, such as the GPS location where it was taken.

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/lang-provider";
import { MAX_PHOTOS_PER_CRITERION, PHOTO_MAX_SIDE } from "@/lib/photo-rules";

export type PickedPhoto = { file: File; url: string };

export function PhotoPicker({
  criterionName,
  photos,
  onChange,
}: {
  criterionName: string;
  photos: PickedPhoto[];
  onChange: (photos: PickedPhoto[]) => void;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const room = MAX_PHOTOS_PER_CRITERION - photos.length;

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const added: PickedPhoto[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      try {
        const small = await shrink(file);
        added.push({ file: small, url: URL.createObjectURL(small) });
      } catch {
        setError(t("This photo couldn't be read. Try another one, or take a new photo."));
      }
    }
    if (files.length > room) setError(t("At most 3 photos per criterion."));
    onChange([...photos, ...added]);
    setBusy(false);
    if (input.current) input.current.value = ""; // so the same photo can be picked again after removing it
  }

  function remove(index: number) {
    URL.revokeObjectURL(photos[index].url);
    onChange(photos.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-2">
      <div className="text-sm text-muted-foreground">{t("Photos (optional, up to 3): they help reviewers check your answer faster. Please don't photograph people.")}</div>
      {photos.length > 0 && (
        <ul className="flex gap-2">
          {photos.map((p, i) => (
            <li key={p.url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview, not a page image */}
              <img src={p.url} alt={t("Photo {n} for {name}", { n: i + 1, name: criterionName })} className="size-20 rounded-lg object-cover" />
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={t("Remove photo {n} for {name}", { n: i + 1, name: criterionName })}
                className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full bg-zinc-900 text-sm text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => add(e.target.files)}
          />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? t("Preparing photo…") : photos.length ? t("Add another photo") : t("Add photos")}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Redraws the photo at most PHOTO_MAX_SIDE px wide or tall, as a JPEG. */
async function shrink(file: File): Promise<File> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }); // keeps phone photos upright
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) throw new Error("Couldn't shrink the photo");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
