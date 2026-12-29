"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/routing";
import { countItemOutfits, deleteClothingItem, setArchived } from "@/lib/actions/wardrobe";

export function ItemActions({
  locale,
  itemId,
  isArchived,
}: {
  locale: string;
  itemId: string;
  isArchived: boolean;
}) {
  const t = useTranslations("wardrobe");
  const tCommon = useTranslations("common");
  const [pending, startTransition] = useTransition();

  async function confirmAndDelete() {
    const { used, emptied } = await countItemOutfits(locale, itemId);
    const warning = [
      used > 0 && t("usedInOutfits", { count: used }),
      emptied > 0 && t("emptiesOutfits", { count: emptied }),
      used > 0 && !isArchived && t("archiveInstead"),
      t("confirmDelete"),
    ];
    if (window.confirm(warning.filter(Boolean).join("\n\n"))) await deleteClothingItem(locale, itemId);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <Link
        href={`/app/wardrobe/${itemId}`}
        className="text-zinc-600 underline dark:text-zinc-400"
      >
        {tCommon("edit")}
      </Link>

      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(() => setArchived(locale, itemId, !isArchived))
        }
        className="text-zinc-600 underline disabled:opacity-50 dark:text-zinc-400"
      >
        {isArchived ? t("unarchive") : t("archive")}
      </button>

      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(confirmAndDelete)}
        className="text-red-600 dark:text-red-400 underline disabled:opacity-50"
      >
        {tCommon("delete")}
      </button>
    </div>
  );
}
