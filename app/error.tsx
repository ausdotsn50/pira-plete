"use client";

// Next's error boundary for the pages (H17). It has to be a client component,
// which makes it an exception to CLAUDE.md's short list of client pieces.
import { Button } from "@/components/Button";
import { IconSvg } from "@/components/Icon";
// Just the one icon, so the others stay out of the browser bundle.
import { warningOutline } from "@/components/icons.generated";

type ErrorProps = {
  error: Error & { digest?: string };
  /** Fetches the page again and re-renders it. */
  retry: () => void;
};

/**
 * Shown in place of a page when its route data couldn't load (board 6E): the
 * message in the middle of the map's empty ground, and Try again alone in a
 * short sheet at the bottom, under the thumb. No header, like every screen on
 * the map.
 */
export default function PageError({ retry }: ErrorProps) {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-screen flex-col bg-concrete wide:outline wide:outline-line">
      <div
        role="alert"
        className="flex flex-1 flex-col items-center justify-center px-8 text-center"
      >
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-full bg-sail-tint"
        >
          <IconSvg svg={warningOutline} size={22} tone="sail" />
        </span>
        <h1 className="sheet-title mt-4">Couldn’t load route data</h1>
        <p className="secondary mt-1.5 text-muted">
          Check your connection, then try again.
        </p>
      </div>
      <div className="rounded-t-sheet border-t border-line bg-surface px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        <Button block onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
