import { redirect } from "next/navigation";

import { Banner } from "@/components/admin/Banner";
import { SignInForm } from "@/components/admin/SignInForm";
import { sessionEndedText } from "@/lib/admin/session";

import { currentAdmin } from "../auth";

// Reads the session cookie on every request.
export const instant = false;

/**
 * Admin sign-in (UC12). No self sign-up: accounts are made by the project
 * team (pnpm db:admin). A valid session skips straight to the route list.
 * One white card with the form; why you're here, if anything, in a quiet
 * line under it.
 */
export default async function SignInPage({
  searchParams,
}: PageProps<"/admin/sign-in">) {
  if (await currentAdmin()) redirect("/admin/routes");
  const params = await searchParams;
  const ended = typeof params.ended === "string" ? params.ended : undefined;
  const notice = params["signed-out"] ? (
    <Banner kind="done" title="You have signed out" quiet />
  ) : ended ? (
    <Banner kind="info" title={sessionEndedText(ended)} quiet />
  ) : undefined;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ground p-6">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <SignInForm notice={notice} />
      </div>
    </main>
  );
}
