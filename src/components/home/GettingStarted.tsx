import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/routing";

export function GettingStarted({
  hasItems,
  hasRequests,
  hasInvites,
  openRequestId,
}: {
  hasItems: boolean;
  hasRequests: boolean;
  hasInvites: boolean;
  // The invite link is made on a request's own page.
  openRequestId: string | null;
}) {
  const t = useTranslations("home");
  const steps = [
    { key: "items", done: hasItems, href: "/app/wardrobe/new" },
    { key: "request", done: hasRequests, href: "/app/requests/new" },
    { key: "invite", done: hasInvites, href: openRequestId ? `/app/requests/${openRequestId}` : null },
  ] as const;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{t("startTitle")}</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("startHint")}</p>
      </div>
      <ol className="flex flex-col gap-2 text-sm">
        {steps.map((step, index) => (
          <li key={step.key} className="flex items-center gap-3">
            <span
              aria-hidden
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                step.done
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                  : "border border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
              }`}
            >
              {step.done ? "✓" : index + 1}
            </span>
            {step.done ? (
              <span className="text-zinc-500 dark:text-zinc-400">
                {t(`steps.${step.key}`)} <span className="sr-only">({t("stepDone")})</span>
              </span>
            ) : step.href ? (
              <Link href={step.href} className="text-zinc-950 underline dark:text-zinc-50">
                {t(`steps.${step.key}`)}
              </Link>
            ) : (
              <span className="text-zinc-700 dark:text-zinc-300">{t(`steps.${step.key}`)}</span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
