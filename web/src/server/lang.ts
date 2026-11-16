// The language for server-rendered pages: read from the "lang" cookie that the toggle sets.
// Pages do `const t = await getT()` and then t("Review now").

import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, toLang, type Lang } from "@/lib/i18n";

export async function getLang(): Promise<Lang> {
  return toLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function getT() {
  return makeT(await getLang());
}
