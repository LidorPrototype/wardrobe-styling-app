import { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/lib/i18n/routing";
import type { ActivityItem } from "@/lib/home/activity";

export async function ActivityFeed({ activity }: { activity: ActivityItem[] }) {
  const t = await getTranslations("home");
  const format = await getFormatter();
  const now = new Date();

  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {activity.map((a) => (
        <li key={`${a.kind}-${a.id}`}>
          <Link
            href={`/app/requests/${a.request.id}`}
            className="flex flex-col gap-0.5 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900"
          >
            {/* bdi: names and titles may run the other way from the page. */}
            <span className="text-sm text-zinc-800 dark:text-zinc-200">
              {t.rich(`activityKinds.${a.kind}`, {
                name: () => <bdi className="font-medium text-zinc-950 dark:text-zinc-50">{a.nickname}</bdi>,
              })}
            </span>
            {a.detail && (
              // Own direction, so long text is cut at its end; placed by the page's.
              <span dir="auto" className="max-w-full self-start truncate text-sm text-zinc-600 dark:text-zinc-400">
                {a.detail}
              </span>
            )}
            <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              <bdi>{a.request.title}</bdi> · {format.relativeTime(new Date(a.at), now)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
