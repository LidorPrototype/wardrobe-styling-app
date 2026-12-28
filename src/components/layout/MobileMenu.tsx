"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/lib/i18n/routing";
import { NavLinks, type NavItem } from "@/components/layout/NavLinks";

// Keyed by path, so any navigation (the Back button included) closes it.
export function MobileMenu(props: { items: NavItem[]; children: React.ReactNode }) {
  return <Menu key={usePathname()} {...props} />;
}

function Menu({ items, children }: { items: NavItem[]; children: React.ReactNode }) {
  const t = useTranslations("app");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? t("closeMenu") : t("openMenu")}
        onClick={() => setOpen(!open)}
        className="flex size-11 items-center justify-center rounded-md border border-zinc-300 text-zinc-950 dark:border-zinc-700 dark:text-zinc-50"
      >
        <svg viewBox="0 0 20 20" aria-hidden className="size-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
          <path d={open ? "M5 5l10 10M15 5L5 15" : "M3 5.5h14M3 10h14M3 14.5h14"} />
        </svg>
      </button>
      <div
        id="mobile-menu"
        hidden={!open}
        className="absolute inset-x-0 top-full z-20 border-b border-zinc-200 bg-background px-6 py-3 shadow-lg dark:border-zinc-800"
      >
        <nav aria-label={t("navLabel")} className="flex flex-col">
          <NavLinks items={items} linkClassName="py-3" onNavigate={() => setOpen(false)} />
        </nav>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-4 pb-1 dark:border-zinc-800">
          {children}
        </div>
      </div>
    </div>
  );
}
