"use client";

import { useTranslations } from "next-intl";
import { FACETS, facetValues, NO_FILTERS, type FilterableItem, type Filters } from "@/lib/suggestions/filters";

export function BuilderFilters({
  items,
  filters,
  onChange,
}: {
  items: FilterableItem[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}) {
  const t = useTranslations("suggestions.filters");
  const tEnums = useTranslations("enums");
  const tags = [...new Set(items.flatMap((i) => i.tags))].sort((a, b) => a.localeCompare(b));
  const active = Object.values(filters).some(Boolean);

  const selectClass =
    "min-w-0 rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50";

  return (
    <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap">
      {FACETS.map((facet) => {
        const values = facetValues(items, facet, filters.category);
        if (values.length === 0) return null;
        return (
          <select
            key={facet}
            aria-label={t(`label.${facet}`)}
            value={filters[facet]}
            onChange={(e) =>
              onChange({
                ...filters,
                [facet]: e.target.value,
                // The old subcategory may not belong to the new category.
                ...(facet === "category" ? { subcategory: "" } : {}),
              })
            }
            className={selectClass}
          >
            <option value="">{t(`all.${facet}`)}</option>
            {values.map((value) => (
              <option key={value} value={value}>
                {tEnums(`${facet}.${value}`)}
              </option>
            ))}
          </select>
        );
      })}
      {tags.length > 0 && (
        <select
          aria-label={t("label.tag")}
          value={filters.tag}
          onChange={(e) => onChange({ ...filters, tag: e.target.value })}
          className={selectClass}
        >
          <option value="">{t("all.tag")}</option>
          {tags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
      )}
      {active && (
        <button
          type="button"
          onClick={() => onChange(NO_FILTERS)}
          className="justify-self-start text-sm text-zinc-600 underline dark:text-zinc-400"
        >
          {t("clear")}
        </button>
      )}
    </div>
  );
}
