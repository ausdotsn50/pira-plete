"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";

import { signIn, type SignInState } from "@/app/admin/actions";

import { Button } from "../Button";
import { Banner } from "./Banner";
import { TextField } from "./fields";

/**
 * The sign-in card, with any message in a quiet line under it. A sign-in
 * error takes the line over from the page's notice, so the two never
 * stack, and focus moves to it so a screen reader reads it.
 */
export function SignInForm({ notice }: { notice?: ReactNode }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(
    signIn,
    {},
  );
  const error = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.error) error.current?.focus();
  }, [state]);

  const message = state.error ? (
    <Banner ref={error} kind="error" title={state.error} quiet>
      {state.detail}
    </Banner>
  ) : (
    notice
  );
  return (
    <>
      {/* 4px inside the title block, 20px to the form, 12px between
          fields, 20px before the button. */}
      <div className="flex flex-col gap-5 rounded-card border border-line-card bg-surface p-8">
        <header className="flex flex-col gap-1">
          <h1 className="sheet-title">Sign in</h1>
          <p className="small text-muted">
            Accounts are made by the Pira Plete team.
          </p>
        </header>
        <form action={action} className="flex flex-col gap-3">
          <TextField
            name="email"
            label="Email"
            type="email"
            defaultValue={state.email}
          />
          <TextField name="password" label="Password" type="password" />
          <Button
            type="submit"
            size="compact"
            shape="control"
            disabled={pending}
            block
            className="mt-2"
          >
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
      {/* Under the card, lined up with its content: the form stays the
          main thing. */}
      {message && <div className="px-8">{message}</div>}
    </>
  );
}
