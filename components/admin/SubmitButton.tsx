"use client";

// A form's submit button that shows the form is on its way, and can't be
// pressed again meanwhile: for forms on server pages (Publish), which have
// no state of their own to tell.
import { useFormStatus } from "react-dom";

import { Button } from "../Button";

type SubmitButtonProps = {
  label: string;
  /** While the form is sent, like "Publishing…". */
  pendingLabel: string;
  disabled?: boolean;
  className?: string;
  "aria-describedby"?: string;
};

export function SubmitButton({
  label,
  pendingLabel,
  disabled,
  ...rest
}: SubmitButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      size="compact"
      shape="control"
      disabled={disabled || pending}
      {...rest}
    >
      {pending ? pendingLabel : label}
    </Button>
  );
}
