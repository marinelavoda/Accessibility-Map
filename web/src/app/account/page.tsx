// "My account" for everyone who has one (users and staff).
// Visitors are sent to sign in first and come back here afterwards.

import Link from "next/link";
import { redirect } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signInLink } from "@/lib/after-sign-in";
import { getT } from "@/server/lang";
import { getCurrentUser, profileIsComplete } from "@/server/require-role";
import { listMySubmissions } from "@/server/submissions";
import { DeleteAccountForm } from "./delete-form";
import { MyAssessments } from "./my-assessments";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  // Not requireRole(): that sends visitors to plain /sign-in; here they should come back afterwards.
  const user = await getCurrentUser();
  if (!user) redirect(signInLink("/account"));
  const [t, mine] = await Promise.all([getT(), listMySubmissions(user.id)]);

  return (
    <div className="min-h-dvh bg-zinc-50 font-sans">
      <header className="flex items-center gap-3 border-b bg-white px-4 py-2">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Harta Accesibilității
        </Link>
        <LangToggle className="ml-auto flex gap-1" />
      </header>

      <main className="mx-auto max-w-xl space-y-4 p-4">
        <Link href="/" className="inline-block text-sm text-zinc-700 underline">
          {t("← Back to the map")}
        </Link>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{t("My account")}</CardTitle>
            <CardDescription>
              {user.name}
              {user.username ? ` · @${user.username}` : ""} · {user.email}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3 text-sm">
            {!profileIsComplete(user) && (
              <Link href="/account/complete" className="w-full rounded-lg bg-amber-50 p-3 text-amber-900 underline">
                {t("Complete your profile (first name, last name, username) to assess places.")}
              </Link>
            )}
            {user.role !== "user" && (
              <Link href="/dashboard" className="underline">
                {t("Staff dashboard")} ({t(user.role)})
              </Link>
            )}
            <SignOutButton redirectTo="/" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="text-base">{t("My assessments")}</CardTitle>
            {mine.length > 0 && (
              <Link href="/assess" className="text-sm font-medium underline">
                {t("+ Assess a place")}
              </Link>
            )}
          </CardHeader>
          <CardContent>
            <MyAssessments list={mine} t={t} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("Delete my account")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DeleteAccountForm email={user.email} />
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
