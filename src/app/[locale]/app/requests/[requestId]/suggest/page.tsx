import { notFound } from "next/navigation";
import { isUuid } from "@/lib/validation/ids";
import { getTranslations } from "next-intl/server";
import { Link, redirect } from "@/lib/i18n/routing";
import { requireUser } from "@/lib/auth/requireUser";
import { createClient } from "@/lib/supabase/server";
import { saveOwnerSuggestion } from "@/lib/actions/suggestions";
import { loadHeadPhotoUrl, loadRequestWardrobe } from "@/lib/suggestions/data";
import { OutfitBuilder } from "@/components/suggestions/OutfitBuilder";
import { BackArrow } from "@/components/layout/BackArrow";

export default async function OwnerSuggestPage({
  params,
}: {
  params: Promise<{ locale: string; requestId: string }>;
}) {
  const { locale, requestId } = await params;
  const user = await requireUser(locale);
  const t = await getTranslations("suggestions");
  const tRequests = await getTranslations("requests");
  const supabase = await createClient();

  if (!isUuid(requestId)) notFound();

  // RLS: another owner's id yields nothing.
  const { data: request, error } = await supabase
    .from("styling_requests")
    .select("id, title, status, wardrobe_id")
    .eq("id", requestId)
    .maybeSingle();
  if (error) throw new Error(`request lookup failed: ${error.message}`);
  if (!request) notFound();
  if (request.status === "finished") {
    redirect({ href: `/app/requests/${requestId}`, locale });
  }

  const [items, headUrl] = await Promise.all([
    loadRequestWardrobe(request.wardrobe_id),
    loadHeadPhotoUrl(user.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/app/requests/${requestId}`}
          className="text-sm text-zinc-600 underline dark:text-zinc-400"
        >
          <BackArrow /> {tRequests("backToRequest")}
        </Link>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{request.title}</p>
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">{t("builderTitle")}</h1>
      </div>
      <OutfitBuilder
        items={items}
        headUrl={headUrl}
        action={saveOwnerSuggestion.bind(null, locale, requestId, null)}
        cancelHref={`/app/requests/${requestId}`}
      />
    </div>
  );
}
