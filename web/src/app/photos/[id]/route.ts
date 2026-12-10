// GET /photos/<id>: one photo from the private R2 bucket, after checking who may see it
// (canSeePhoto in src/lib/photo-rules.ts). Photos of approved, published assessments are public,
// like the rest of a place's published information (hard rule 2); everything else needs a reviewer,
// an admin or the person who took it. That is why this route doesn't start with requireRole():
// it decides per photo, and answers "not found" for anything the viewer may not see, so nobody
// can find out that a pending photo exists.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { assessments, criterionResults, photos, places } from "@/db/schema";
import { canSeePhoto } from "@/lib/photo-rules";
import { getCurrentUser } from "@/server/require-role";

const NOT_FOUND = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]{1,64}$/.test(id)) return NOT_FOUND();

  const [row] = await getDb()
    .select({
      r2Key: photos.r2Key,
      uploadedBy: photos.uploadedBy,
      isCurrent: assessments.isCurrent,
      placeStatus: places.status,
      publishedLevel: places.publishedLevel,
    })
    .from(photos)
    .innerJoin(criterionResults, eq(criterionResults.id, photos.criterionResultId))
    .innerJoin(assessments, eq(assessments.id, criterionResults.assessmentId))
    .innerJoin(places, eq(places.id, assessments.placeId))
    .where(eq(photos.id, id));
  if (!row) return NOT_FOUND();

  const isPublic = row.isCurrent && row.placeStatus === "active" && row.publishedLevel !== null;
  // Only look up the session when the photo isn't public (saves a database query per public photo).
  const viewer = isPublic ? null : await getCurrentUser();
  if (!canSeePhoto({ isCurrent: row.isCurrent, isPublic, uploadedBy: row.uploadedBy }, viewer)) return NOT_FOUND();

  const object = await getCloudflareContext().env.PHOTOS.get(row.r2Key);
  if (!object) return NOT_FOUND(); // e.g. the sample data's photos, which have no files

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/jpeg",
      "Content-Length": String(object.size),
      // Public photos may be cached by browsers for a day; private ones never by anyone else.
      "Cache-Control": isPublic ? "public, max-age=86400" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
