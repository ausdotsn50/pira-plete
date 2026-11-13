"use client";

// The admin's error boundary: Next shows it in place of any admin page that
// fails on the server, so the commuter's "Couldn't load route data" (app/
// error.tsx) never shows here. It has to be a client component. Next hides
// the real message on the live site; its code (digest) finds the line in the
// host's logs.
import { Button, ButtonLink } from "@/components/Button";
import { FormFooter } from "@/components/admin/FormFooter";

type ErrorProps = {
  error: Error & { digest?: string };
  /** Fetches the page again and re-renders it. */
  retry: () => void;
};

/**
 * One card, centred like sign-in, since the menu may be what failed: what
 * happened, what to check, and the code to pass on; Try again in the footer.
 */
export default function AdminError({ error, retry }: ErrorProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-ground p-6">
      <div
        role="alert"
        className="flex w-full max-w-md flex-col gap-2 rounded-card border border-line-card bg-surface p-6"
      >
        <h1 className="section-title">Something went wrong on the server</h1>
        <p className="secondary text-muted">
          If you were saving a change, check that it’s there before making it
          again. If this keeps happening, tell the Pira Plete team
          {error.digest ? " and give them the code below." : "."}
        </p>
        {error.digest && (
          <p className="caption text-muted">
            Code <span className="font-mono text-ink">{error.digest}</span>
          </p>
        )}
        <FormFooter>
          <ButtonLink href="/admin/routes" variant="text">
            Go to routes
          </ButtonLink>
          <Button size="compact" shape="control" onClick={() => retry()}>
            Try again
          </Button>
        </FormFooter>
      </div>
    </main>
  );
}
