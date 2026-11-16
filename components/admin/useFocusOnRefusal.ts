// After a save is refused, focus moves to what's wrong: the "Not saved"
// message, or the first field with an error, so a keyboard or screen reader
// user lands on it instead of at the top of the page. Only for a new answer:
// coming back to a page Next kept alive doesn't move focus.
import { useEffect, useRef, type RefObject } from "react";

export function useFocusOnRefusal(
  state: unknown,
  form: RefObject<HTMLElement | null>,
) {
  const answered = useRef(state);
  useEffect(() => {
    if (answered.current === state) return;
    answered.current = state;
    form.current
      ?.querySelector<HTMLElement>('[role="alert"], [aria-invalid="true"]')
      ?.focus();
  }, [state, form]);
}
