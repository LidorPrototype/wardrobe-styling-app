import { getTranslations } from "next-intl/server";
import { Link } from "@/lib/i18n/routing";
import { requireUser } from "@/lib/auth/requireUser";
import { createClient } from "@/lib/supabase/server";
import { listGuestActivity, listOpenRequests, loadHomeCounts } from "@/lib/home/data";
import { listLibrary } from "@/lib/library/data";
import { loadHeadPhotoUrl } from "@/lib/suggestions/data";
import { ActivityFeed } from "@/components/home/ActivityFeed";
import { GettingStarted } from "@/components/home/GettingStarted";
import { HomeSection } from "@/components/home/HomeSection";
import { LibraryEntryGrid } from "@/components/library/LibraryEntryGrid";
import { RequestCard } from "@/components/requests/RequestCard";

const OUTFITS_SHOWN = 3;

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const user = await requireUser(locale);
  const t = await getTranslations("home");
  const supabase = await createClient();

  const [profile, counts, requests, activity, outfits, headUrl] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", user.id).single(),
    loadHomeCounts(user.id),
    listOpenRequests(user.id),
    listGuestActivity(user.id),
    listLibrary({ limit: OUTFITS_SHOWN }),
    loadHeadPhotoUrl(user.id),
  ]);
  if (profile.error) throw new Error(`profile lookup failed: ${profile.error.message}`);
  const name = profile.data.display_name;

  const tiles = [
    { key: "items", href: "/app/wardrobe", count: counts.items },
    { key: "openRequests", href: "/app/requests", count: counts.openRequests },
    { key: "outfits", href: "/app/library", count: counts.outfits },
    { key: "groups", href: "/app/library/groups", count: counts.groups },
  ] as const;
  const started = counts.items > 0 && counts.requests > 0 && counts.invites > 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
          {name ? t("greeting", { name }) : t("title")}
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/app/wardrobe/new"
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm text-zinc-950 dark:border-zinc-700 dark:text-zinc-50"
          >
            {t("addItem")}
          </Link>
          <Link
            href="/app/requests/new"
            className="rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-950"
          >
            {t("newRequest")}
          </Link>
        </div>
      </div>

      {!started && (
        <GettingStarted
          hasItems={counts.items > 0}
          hasRequests={counts.requests > 0}
          hasInvites={counts.invites > 0}
          openRequestId={requests[0]?.id ?? null}
        />
      )}

      <ul aria-label={t("countsLabel")} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.key}>
            <Link
              href={tile.href}
              className="flex h-full flex-col rounded-lg border border-zinc-200 p-4 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
            >
              <span className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">{tile.count}</span>
              <span className="text-sm text-zinc-500 dark:text-zinc-400">{t(`counts.${tile.key}`)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <HomeSection title={t("openRequests")} href="/app/requests" empty={requests.length === 0 && t("noOpenRequests")}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                footer={t("suggestionCount", { count: request.suggestionCount })}
              />
            ))}
          </div>
        </HomeSection>

        <HomeSection title={t("activity")} empty={activity.length === 0 && t("noActivity")}>
          <ActivityFeed activity={activity} />
        </HomeSection>
      </div>

      <HomeSection title={t("recentOutfits")} href="/app/library" empty={outfits.length === 0 && t("noOutfits")}>
        <LibraryEntryGrid entries={outfits} headUrl={headUrl} />
      </HomeSection>
    </div>
  );
}
