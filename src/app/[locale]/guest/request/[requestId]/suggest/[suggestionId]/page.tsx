import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/lib/i18n/routing";
import { isUuid } from "@/lib/validation/ids";
import { getGuestSession } from "@/lib/guests/session";
import { saveGuestSuggestion } from "@/lib/actions/suggestions";
import { loadHeadPhotoUrl, loadOwnSuggestion, loadRequestWardrobe } from "@/lib/suggestions/data";
import { GuestSignedOut } from "@/components/guest/GuestSignedOut";
import { OutfitBuilder } from "@/components/suggestions/OutfitBuilder";

export default async function GuestEditSuggestionPage({
  params,
}: {
  params: Promise<{ locale: string; requestId: string; suggestionId: string }>;
}) {
  const { locale, requestId, suggestionId } = await params;
  const t = await getTranslations("suggestions");

  const session = await getGuestSession(requestId);
  if (!session) return <GuestSignedOut />;
  if (session.request.status === "finished") {
    redirect({ href: `/guest/request/${requestId}`, locale });
  }

  if (!isUuid(suggestionId)) notFound();
  // Someone else's suggestion looks the same as one that doesn't exist.
  const suggestion = await loadOwnSuggestion(requestId, suggestionId, { guestIdentityId: session.identityId });
  if (!suggestion) notFound();

  const [items, headUrl] = await Promise.all([
    loadRequestWardrobe(session.request.wardrobe_id, suggestion.items.map((i) => i.itemId)),
    loadHeadPhotoUrl(session.request.owner_id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{session.request.title}</p>
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">{t("editTitle")}</h1>
      </div>
      <OutfitBuilder
        items={items}
        headUrl={headUrl}
        action={saveGuestSuggestion.bind(null, locale, requestId, suggestion.id)}
        editing={suggestion}
        cancelHref={`/guest/request/${requestId}`}
      />
    </div>
  );
}
