// Shown once after someone deletes their account.

import Link from "next/link";
import { getT } from "@/server/lang";

export default async function AccountDeletedPage() {
  const t = await getT();
  return (
    <main className="mx-auto max-w-md space-y-3 p-6 font-sans">
      <h1 className="text-xl font-semibold">{t("Your account has been deleted")}</h1>
      <p className="text-sm text-zinc-600">{t("Your name and email were removed. Thank you for helping make Chișinău easier to get around.")}</p>
      <Link href="/" className="inline-block text-sm underline">
        {t("Go to the map")}
      </Link>
    </main>
  );
}
