import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { landingPageFor, safeNext } from "@/lib/after-sign-in";
import { isGoogleSignInEnabled } from "@/server/auth";
import { getCurrentUser } from "@/server/require-role";

export const dynamic = "force-dynamic";

// Anyone may create an account (decided 2026-10-30). A new account has the role "user":
// it can assess places but not open the dashboard. An admin promotes staff on the Users page.
// Once signed in (also right after this form succeeds, or coming back from Google), this page
// sends the person on: to ?next= if it's a page on this site, else staff to the dashboard and
// everyone else to the map (src/lib/after-sign-in.ts).
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(landingPageFor(user.role, next));
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <AuthForm mode="sign-up" googleEnabled={isGoogleSignInEnabled()} next={safeNext(next)} />
    </main>
  );
}
