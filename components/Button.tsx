import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cx } from "./cx";

type Variant = "primary" | "outline" | "text";
type Size = "md" | "lg" | "compact";

type Look = {
  /** primary: the one thing the view is for. outline: secondary. text: a quiet link. */
  variant?: Variant;
  /** md is 48px; lg is 52px with a 17px label (Submit); compact is 44px (the search footer). */
  size?: Size;
  /** Stretches to the container. */
  block?: boolean;
  /**
   * pill: the app's buttons. control: 12px corners, like the fields and cards
   * around it (the admin's forms).
   */
  shape?: "pill" | "control";
  /** A rendered <Icon size={18} />, passed in so Icon stays on the server. */
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
};

// Each property is decided once, so no two classes fight over it.
function buttonClass({
  variant = "primary",
  size = "md",
  block,
  shape = "pill",
  className,
}: Omit<Look, "icon" | "children">) {
  const text = variant === "text";
  return cx(
    "inline-flex cursor-pointer items-center justify-center gap-2 leading-[1.4]",
    shape === "pill" ? "rounded-pill" : "rounded-control",
    text
      ? "min-h-tap"
      : size === "lg"
        ? "min-h-control-lg"
        : size === "compact"
          ? "min-h-tap"
          : "min-h-control",
    text
      ? "px-0"
      : block
        ? "w-full px-4"
        : size === "compact"
          ? "pr-4.5 pl-3.5"
          : variant === "primary"
            ? "px-6"
            : "px-4",
    text
      ? "text-[14px] font-normal"
      : size === "lg"
        ? "text-[17px] font-bold"
        : "text-[16px] font-bold",
    variant === "primary" && "bg-action text-on-fill",
    variant === "outline" && "border-2 border-action bg-surface text-action",
    text && "text-muted underline underline-offset-[3px]",
    className,
  );
}

// With its ref (React 19 passes it as a prop), so a dialog can give focus
// back to the button that opened it.
type ButtonProps = Look &
  Omit<ComponentProps<"button">, "className" | "children">;

/** A pill button in action. Labels are short verbs in sentence case. */
export function Button({
  variant,
  size,
  block,
  shape,
  icon,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={buttonClass({ variant, size, block, shape, className })}
    >
      {icon}
      {children}
    </button>
  );
}

/** A link that looks like a Button, for going to another page. */
export function ButtonLink({
  href,
  variant,
  size,
  block,
  shape,
  icon,
  className,
  children,
  onClick,
}: Look & {
  href: string;
  /** Runs before the navigation; only from a client component. */
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={buttonClass({ variant, size, block, shape, className })}
    >
      {icon}
      {children}
    </Link>
  );
}
