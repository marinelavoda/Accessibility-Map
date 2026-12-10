// Small photos of one criterion; tapping one opens it full size in a new tab.
// They load from /photos/<id>, which checks who may see each photo (src/app/photos/[id]/route.ts).
// No hooks, so it works in server and client components alike.

export function PhotoThumbs({ ids, alt, size = "md" }: { ids: string[]; alt: (n: number) => string; size?: "sm" | "md" }) {
  if (ids.length === 0) return null;
  const box = size === "sm" ? "size-14" : "size-24";
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((id, i) => (
        <li key={id}>
          <a href={`/photos/${id}`} target="_blank" rel="noreferrer" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by our own route, already shrunk */}
            <img src={`/photos/${id}`} alt={alt(i + 1)} loading="lazy" className={`${box} rounded-lg bg-zinc-100 object-cover`} />
          </a>
        </li>
      ))}
    </ul>
  );
}
