import Link from "next/link";
import { redirect } from "next/navigation";
import { LangToggle } from "@/components/lang-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getT } from "@/server/lang";
import { getCurrentUser } from "@/server/require-role";

export const dynamic = "force-dynamic";

// Where requireRole() sends someone who is signed in but lacks the needed role.
export default async function NoAccessPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const t = await getT();

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-xl">{t("You don't have access to this page")}</CardTitle>
            <LangToggle className="flex gap-1" />
          </div>
          <CardDescription>
            {t("You're signed in as {email} with the role “{role}”.", { email: user.email, role: t(user.role) })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p>
            {t(
              "The dashboard is for MOTIVAȚIE reviewers and admins. If you work with MOTIVAȚIE, ask an admin to give your account the right role.",
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {user.role !== "user" && (
              <Link href="/dashboard" className="underline">
                {t("Back to the dashboard")}
              </Link>
            )}
            <Link href="/" className="underline">
              {t("Go to the public map")}
            </Link>
            <Link href="/account" className="underline">
              {t("My account")}
            </Link>
          </div>
          <SignOutButton />
        </CardContent>
      </Card>
    </main>
  );
}
