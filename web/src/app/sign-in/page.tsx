import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { landingPageFor, safeNext } from "@/lib/after-sign-in";
import { isGoogleSignInEnabled } from "@/server/auth";
import { getCurrentUser } from "@/server/require-role";

export const dynamic = "force-dynamic";

// Once signed in (also right after this form succeeds, or coming back from Google), this page
// sends the person on: to ?next= if it's a page on this site, else staff to the dashboard and
// everyone else to the map (src/lib/after-sign-in.ts).
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(landingPageFor(user.role, next));
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <AuthForm mode="sign-in" googleEnabled={isGoogleSignInEnabled()} next={safeNext(next)} />
    </main>
  );
}
