"use client";

// The search box over the map. Suggestions appear after 2 letters (active places only, rated or
// not); picking one opens its panel and moves the map there.
// Keyboard: ↓/↑ move through the suggestions, Enter opens one, Escape closes the list.
// Built as an ARIA "combobox" so screen readers announce the suggestions.

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { searchPlaces } from "@/app/actions";
import { useT } from "@/components/lang-provider";
import { LEVEL_COLOR } from "@/lib/level-style";
import type { SearchResult } from "@/server/public-places";

/** target "map" (default): picking a place opens it on the map. "assess": opens its assessment form. */
export function PlaceSearch({ target = "map" }: { target?: "map" | "assess" } = {}) {
  const t = useT();
  const router = useRouter();
  const listId = useId();
  const [text, setText] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const lastRequest = useRef(0);
  /** True right after choosing: the box then shows the place's name, which isn't a new search. */
  const justChose = useRef(false);

  // Ask the server 250 ms after the last key press; ignore answers to older requests.
  useEffect(() => {
    const q = text.trim();
    if (justChose.current) {
      justChose.current = false;
      return;
    }
    if (q.length < 2) return; // the list is hidden under 2 letters
    const request = ++lastRequest.current;
    const timer = setTimeout(async () => {
      const found = await searchPlaces(q);
      if (request !== lastRequest.current) return;
      setResults(found);
      setActive(-1);
      setOpen(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [text]);

  function choose(place: SearchResult) {
    setOpen(false);
    justChose.current = true;
    lastRequest.current++; // drop any answer still on its way
    setText(place.name);
    router.push(target === "assess" ? `/places/${place.id}/assess` : `/?place=${place.id}`, { scroll: target === "assess" });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" && results.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp" && results.length > 0) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (e.key === "Enter" && open && results.length > 0) {
      e.preventDefault();
      choose(results[Math.max(active, 0)]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && text.trim().length >= 2;
  const optionId = (i: number) => `${listId}-${i}`;

  return (
    <div className={`relative w-full ${target === "map" ? "max-w-sm" : ""}`}>
      <input
        type="search"
        role="combobox"
        aria-label={t("Search for a place")}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        placeholder={t("Search: pharmacy, hospital, street…")}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm shadow-sm outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/20"
      />
      {showList && (
        <ul id={listId} role="listbox" aria-label={t("Search results")} className="absolute inset-x-0 top-11 overflow-hidden rounded-lg border bg-white text-sm shadow-lg">
          {results.length === 0 && <li className="px-3 py-2 text-zinc-500">{t("No places found.")}</li>}
          {results.map((place, i) => (
            <li
              key={place.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              // mousedown, not click: it runs before the input loses focus and closes the list.
              onMouseDown={(e) => {
                e.preventDefault();
                choose(place);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-start gap-2 px-3 py-2 ${i === active ? "bg-zinc-100" : ""}`}
            >
              <span
                aria-hidden
                className="mt-1 inline-block size-2.5 shrink-0 rounded-full"
                style={{ background: place.level ? LEVEL_COLOR[place.level] : "transparent", boxShadow: place.level ? undefined : "inset 0 0 0 1.5px #a1a1aa" }}
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">{place.name}</span>
                <span className="block truncate text-xs text-zinc-500">
                  {t.pick(place.category)}
                  {place.address ? ` · ${place.address}` : ""}
                  {place.level ? "" : ` · ${t("Not yet rated")}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="sr-only">
        {showList ? t.n(results.length, "result") : ""}
      </p>
    </div>
  );
}
