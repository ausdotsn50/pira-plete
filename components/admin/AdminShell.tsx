import Link from "next/link";
import type { ReactNode } from "react";

import { signOut } from "@/app/admin/actions";

import { cx } from "../cx";

const MENU = [
  { href: "/admin/routes", label: "Routes" },
  { href: "/admin/fare-guides", label: "Fare guides" },
  { href: "/admin/change-log", label: "Change log" },
] as const;

type AdminShellProps = {
  email: string;
  /** Which menu item this page belongs to. */
  current: (typeof MENU)[number]["href"];
  title: string;
  /** One line under the title: what the page holds. */
  intro?: string;
  /** The page one level up, as a breadcrumb above the title: "Routes / Marasbaras". */
  parent?: { href: string; label: string };
  /** Beside the title, like a route's status tag. */
  badge?: ReactNode;
  /** On the title's right: the page's main action. */
  actions?: ReactNode;
  /**
   * One 768px column, header and content alike, for a page about one thing
   * (a route and its setup); a list keeps the full width.
   */
  narrow?: boolean;
  children: ReactNode;
};

/**
 * The admin console's frame (design-system 3-admin-and-v2.md): a left menu
 * that stays put as the page scrolls, the selected item in action, and Sign
 * out at the bottom. On a narrow
 * screen the menu sits on top.
 */
export function AdminShell({
  email,
  current,
  title,
  intro,
  parent,
  badge,
  actions,
  narrow = false,
  children,
}: AdminShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-ground md:flex-row">
      <nav
        aria-label="Admin"
        className="flex shrink-0 flex-col gap-1 border-b border-line bg-surface p-4 md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-b-0 md:py-12"
      >
        {/* The product's name leads the menu, larger than its items, on the
            same top line as the page's title. */}
        <p className="flex flex-col px-3 pb-5">
          <span className="text-[18px] leading-[1.3] font-extrabold tracking-[-0.01em]">
            Pira Plete
          </span>
          <span className="caption text-muted">Admin</span>
        </p>
        <ul className="flex flex-wrap gap-1 md:flex-col">
          {MENU.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.href === current ? "page" : undefined}
                className={cx(
                  "secondary flex min-h-tap items-center rounded-control px-3",
                  item.href === current
                    ? "bg-action-tint font-bold text-action-dark"
                    : "text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-2 pt-4">
          <p className="caption px-3 text-muted">Signed in as {email}</p>
          <form action={signOut}>
            <button
              type="submit"
              className="secondary min-h-tap cursor-pointer px-3 text-action underline underline-offset-[3px]"
            >
              Sign out
            </button>
          </form>
        </div>
      </nav>
      {/* Centred in the space beside the menu, and no wider than a table can
          be read across; 24px under the page's title, 16px between what
          follows. */}
      <main className="min-w-0 flex-1 px-5 py-6 md:px-10 md:py-12">
        <div
          className={cx(
            "mx-auto flex flex-col gap-6",
            narrow ? "max-w-3xl" : "max-w-[1200px]",
          )}
        >
          <header className="flex flex-col gap-3">
            {parent && (
              <nav aria-label="Breadcrumb" className="small">
                <Link
                  href={parent.href}
                  // 44px to tap, the breadcrumb's line unchanged.
                  className="-my-3 inline-block py-3 text-action underline underline-offset-[3px]"
                >
                  {parent.label}
                </Link>
                <span className="text-muted"> / {title}</span>
              </nav>
            )}
            {/* The page's action stays in the top-right corner, level with
                the title; the title and intro wrap beside it. */}
            <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
              <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="sheet-title">{title}</h1>
                  {badge}
                </div>
                {intro && <p className="secondary text-muted">{intro}</p>}
              </div>
              {actions && <div className="ml-auto">{actions}</div>}
            </div>
          </header>
          <div className="flex flex-col gap-4">{children}</div>
        </div>
      </main>
    </div>
  );
}
