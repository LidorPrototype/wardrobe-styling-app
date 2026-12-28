"use client";

import { Link, usePathname } from "@/lib/i18n/routing";

export type NavItem = { href: string; label: string };

export function NavLinks({
  items,
  linkClassName,
  onNavigate,
}: {
  items: NavItem[];
  linkClassName: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return items.map(({ href, label }) => {
    const current = pathname === href || pathname.startsWith(`${href}/`);
    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate}
        aria-current={current ? "page" : undefined}
        className={`${linkClassName} ${
          current
            ? "font-medium text-zinc-950 dark:text-zinc-50"
            : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        }`}
      >
        {label}
      </Link>
    );
  });
}
