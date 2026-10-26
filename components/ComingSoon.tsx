import { ButtonLink } from "./Button";

type ComingSoonProps = {
  title: string;
  body: string;
};

/** A short page for a feature that isn't built yet, with a way back to search. */
export function ComingSoon({ title, body }: ComingSoonProps) {
  return (
    <main className="mx-auto flex w-full max-w-screen flex-col items-start gap-4 p-6">
      <h1 className="page-title">{title}</h1>
      <p className="body text-muted">{body}</p>
      <ButtonLink href="/search" variant="outline">
        Back to search
      </ButtonLink>
    </main>
  );
}
