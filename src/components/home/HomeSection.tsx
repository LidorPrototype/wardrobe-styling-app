import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/routing";

export function HomeSection({
  title,
  href,
  empty,
  children,
}: {
  title: string;
  // Where the full list lives, if there is one.
  href?: string;
  // Text to show instead of the content; false when there is content.
  empty: string | false;
  children: React.ReactNode;
}) {
  const t = useTranslations("home");

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{title}</h2>
        {href && !empty && (
          <Link href={href} aria-label={`${t("seeAll")}: ${title}`} className="text-sm text-zinc-600 underline dark:text-zinc-400">
            {t("seeAll")}
          </Link>
        )}
      </div>
      {empty ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:text-zinc-400 dark:border-zinc-700">
          {empty}
        </p>
      ) : (
        children
      )}
    </section>
  );
}
