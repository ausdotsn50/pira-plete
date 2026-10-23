"use client";

// Next's error boundary for the pages (H17). It has to be a client component,
// which makes it an exception to CLAUDE.md's short list of client pieces.
import { AppHeader } from "@/components/AppHeader";
import { Button } from "@/components/Button";
import { ErrorPanel } from "@/components/ErrorPanel";
import { IconSvg } from "@/components/Icon";
// Just the one icon, so the others stay out of the browser bundle.
import { warningOutline } from "@/components/icons.generated";

type ErrorProps = {
  error: Error & { digest?: string };
  /** Fetches the page again and re-renders it. */
  retry: () => void;
};

/** Shown in place of a page when its route data couldn't load. */
export default function PageError({ retry }: ErrorProps) {
  return (
    <div className="mx-auto flex w-full max-w-screen flex-col">
      <AppHeader overlap={false} />
      <main className="px-5 pt-4">
        <ErrorPanel
          icon={
            <IconSvg
              svg={warningOutline}
              size={22}
              tone="sail"
              className="shrink-0"
            />
          }
          action={<Button onClick={() => retry()}>Try again</Button>}
        />
      </main>
    </div>
  );
}
