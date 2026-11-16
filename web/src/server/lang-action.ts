"use server";

// Remembers the chosen language in a cookie. It touches no data, only the visitor's own
// cookie, so it is the one server action that doesn't call requireRole().

import { cookies } from "next/headers";
import { LANG_COOKIE, toLang } from "@/lib/i18n";

const ONE_YEAR = 60 * 60 * 24 * 365;

export async function setLang(value: string): Promise<void> {
  (await cookies()).set(LANG_COOKIE, toLang(value), { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
}
