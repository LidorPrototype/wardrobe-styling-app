import { getTranslations } from "next-intl/server";
import { logout } from "@/lib/actions/auth";
import { Link } from "@/lib/i18n/routing";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { NavLinks } from "@/components/layout/NavLinks";

export async function AppShell({
  locale,
  userEmail,
  children,
}: {
  locale: string;
  userEmail: string | undefined;
  children: React.ReactNode;
}) {
  const t = await getTranslations("common");
  const tApp = await getTranslations("app");

  const navItems = [
    { href: "/app/wardrobe", label: tApp("navWardrobe") },
    { href: "/app/requests", label: tApp("navRequests") },
    { href: "/app/library", label: tApp("navLibrary") },
    { href: "/app/profile", label: tApp("navProfile") },
  ];
  const logoutButton = (
    <form action={logout.bind(null, locale)}>
      <button
        type="submit"
        className="rounded-md border border-zinc-300 px-3 py-1 text-sm text-zinc-950 dark:border-zinc-700 dark:text-zinc-50"
      >
        {t("logout")}
      </button>
    </form>
  );

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="relative flex items-center justify-between gap-6 border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
        <div className="flex items-center gap-5">
          <Link href="/app" className="font-semibold text-zinc-950 dark:text-zinc-50">
            {t("appName")}
          </Link>
          <nav aria-label={tApp("navLabel")} className="hidden items-center gap-5 md:flex">
            <NavLinks items={navItems} linkClassName="text-sm" />
          </nav>
        </div>
        <div className="hidden items-center gap-4 md:flex">
          <LanguageSwitcher />
          {userEmail && (
            <span className="hidden max-w-60 truncate text-sm text-zinc-500 dark:text-zinc-400 lg:inline">{userEmail}</span>
          )}
          {logoutButton}
        </div>
        <MobileMenu items={navItems}>
          {userEmail && <span className="w-full truncate text-sm text-zinc-500 dark:text-zinc-400">{userEmail}</span>}
          <LanguageSwitcher />
          {logoutButton}
        </MobileMenu>
      </header>
      <main className="flex flex-1 flex-col p-6">{children}</main>
    </div>
  );
}
