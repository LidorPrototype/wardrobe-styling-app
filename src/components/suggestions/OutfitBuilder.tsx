"use client";

import Image from "next/image";
import { useActionState, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/routing";
import {
  addToSlot,
  defaultSlotFor,
  emptySelection,
  isSlotFull,
  NOTES_MAX,
  removeItem,
  selectionOf,
  SLOT_CAPACITY,
  SLOTS,
  TITLE_MAX,
  type Selection,
  type Slot,
} from "@/lib/suggestions/rules";
import type { SuggestionFormState } from "@/lib/actions/suggestions";
import { matchesFilters, NO_FILTERS, type Filters } from "@/lib/suggestions/filters";
import type { BuilderItem, EditableSuggestion } from "@/lib/suggestions/data";
import type { FigureItem } from "@/lib/suggestions/figure";
import { BuilderFilters } from "@/components/suggestions/BuilderFilters";
import { OutfitFigure } from "@/components/suggestions/OutfitFigure";

export function OutfitBuilder({
  items,
  headUrl,
  action,
  cancelHref,
  editing,
}: {
  items: BuilderItem[];
  headUrl: string | null;
  action: (state: SuggestionFormState, formData: FormData) => Promise<SuggestionFormState>;
  cancelHref: string;
  // The suggestion being changed; without it the builder makes a new one.
  editing?: EditableSuggestion;
}) {
  const t = useTranslations("suggestions");
  const tSlot = useTranslations("enums.slot");
  const tErrors = useTranslations("suggestions.errors");
  const [state, formAction, pending] = useActionState(action, undefined);

  const [selection, setSelection] = useState<Selection>(() =>
    editing ? selectionOf(editing.items) : emptySelection(),
  );
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [dragOver, setDragOver] = useState<Slot | null>(null);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const slotOf = (itemId: string) => SLOTS.find((s) => selection[s].includes(itemId));
  const selectedCount = SLOTS.reduce((n, s) => n + selection[s].length, 0);
  const figureItems: FigureItem[] = SLOTS.flatMap((slot) =>
    selection[slot].map((id) => {
      const item = byId.get(id)!;
      return { itemId: id, name: item.name, imageUrl: item.imageUrl, slot, category: item.category };
    }),
  );

  const visible = items.filter((i) => matchesFilters(i, filters));

  const selectClass =
    "rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[18rem_1fr] lg:items-start">
      {/* On phones the wardrobe comes first: picking items is the main task. */}
      <form
        action={formAction}
        aria-label={t("outfit")}
        className="order-2 flex flex-col gap-3 lg:sticky lg:top-4 lg:order-none"
      >
        {SLOTS.flatMap((slot) =>
          selection[slot].map((id) => <input key={id} type="hidden" name="item" value={`${slot}:${id}`} />),
        )}
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{t("outfit")}</h2>
        <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
          <OutfitFigure headUrl={headUrl} items={figureItems} showEmpty />
        </div>
        <ul className="flex flex-col gap-2">
          {SLOTS.map((slot) => (
            <li
              key={slot}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(slot);
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                const id = e.dataTransfer.getData("text/plain");
                if (byId.has(id)) setSelection((s) => addToSlot(s, slot, id));
              }}
              className={`flex min-h-14 flex-col gap-1 rounded-md border px-3 py-2 ${
                dragOver === slot
                  ? "border-zinc-950 dark:border-zinc-50"
                  : "border-dashed border-zinc-300 dark:border-zinc-700"
              }`}
            >
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {tSlot(slot)}
                {SLOT_CAPACITY[slot] > 1 && ` (${selection[slot].length}/${SLOT_CAPACITY[slot]})`}
              </span>
              <div className="flex flex-wrap gap-2">
                {selection[slot].map((id) => {
                  const item = byId.get(id)!;
                  return (
                    <span key={id} className="flex items-center gap-1 rounded-full bg-zinc-100 py-0.5 ps-2 pe-1 text-xs dark:bg-zinc-800">
                      {item.name}
                      <button
                        type="button"
                        onClick={() => setSelection((s) => removeItem(s, id))}
                        aria-label={t("removeItem", { name: item.name })}
                        className="px-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-50"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-zinc-700 dark:text-zinc-300">{t("titleField")}</span>
          <input name="title" defaultValue={state?.values?.title ?? editing?.title ?? ""} maxLength={TITLE_MAX} placeholder={t("titlePlaceholder")} className={selectClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-zinc-700 dark:text-zinc-300">{t("notesField")}</span>
          <textarea name="notes" defaultValue={state?.values?.notes ?? editing?.notes ?? ""} rows={3} maxLength={NOTES_MAX} placeholder={t("notesPlaceholder")} className={selectClass} />
        </label>

        {state?.error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {tErrors(state.error)}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending || selectedCount === 0}
            className="rounded-md bg-zinc-950 px-4 py-2 font-medium text-white disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-950"
          >
            {pending ? t("submitting") : editing ? t("saveChanges") : t("submit")}
          </button>
          <Link href={cancelHref} className="text-sm text-zinc-600 underline dark:text-zinc-400">
            {t("cancel")}
          </Link>
        </div>
      </form>

      {/* Outside the form: React resets a form's dropdowns after each submit. */}
      <section className="flex flex-col gap-3" aria-label={t("wardrobe")}>
        <h2 className="font-medium text-zinc-950 dark:text-zinc-50">{t("wardrobe")}</h2>
        <BuilderFilters items={items} filters={filters} onChange={setFilters} />

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:text-zinc-400 dark:border-zinc-700">
            {t("emptyWardrobe")}
          </p>
        ) : visible.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:text-zinc-400 dark:border-zinc-700">
            {t("noMatches")}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((item, index) => {
              const inSlot = slotOf(item.id);
              const target = defaultSlotFor(item.category);
              const blocked = !inSlot && SLOT_CAPACITY[target] > 1 && isSlotFull(selection, target);
              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", item.id)}
                  className={`flex flex-col overflow-hidden rounded-lg border bg-white dark:bg-zinc-900 ${
                    inSlot ? "border-zinc-950 dark:border-zinc-50" : "border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <div className="relative aspect-square w-full bg-zinc-100 dark:bg-zinc-800">
                    {item.imageUrl && (
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        unoptimized
                        draggable={false}
                        loading={index < 4 ? "eager" : "lazy"}
                        sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-2">
                    <span className="line-clamp-1 text-sm text-zinc-950 dark:text-zinc-50">{item.name}</span>
                    <button
                      type="button"
                      disabled={blocked}
                      onClick={() =>
                        setSelection((s) => (inSlot ? removeItem(s, item.id) : addToSlot(s, target, item.id)))
                      }
                      className="mt-auto rounded-md border border-zinc-300 px-2 py-1 text-xs text-zinc-950 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-50"
                    >
                      {inSlot
                        ? t("remove")
                        : blocked
                          ? t("slotFull", { slot: tSlot(target) })
                          : isSlotFull(selection, target)
                            ? t("swapInto", { slot: tSlot(target) })
                            : t("addTo", { slot: tSlot(target) })}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
