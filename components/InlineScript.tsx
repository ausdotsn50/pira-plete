/**
 * A script the browser runs while it reads the page's HTML, before anything
 * is drawn (Next's guide "How to prevent flash before hydration").
 *
 * It only runs on a first open or a reload. On in-app navigation React builds
 * the page itself, and scripts React adds never run, so there the type is
 * text/plain: the browser ignores it and React doesn't warn about it. The
 * type differs between the server and the browser on purpose, so
 * suppressHydrationWarning keeps React from calling that a mismatch.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
