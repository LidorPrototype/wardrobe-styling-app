export type FilterableItem = {
  category: string;
  subcategory: string | null;
  color: string | null;
  season: string | null;
  formality: string | null;
  tags: string[];
};

export const FACETS = ["category", "subcategory", "color", "season", "formality"] as const;
export type Facet = (typeof FACETS)[number];

// "" means no filter.
export type Filters = Record<Facet | "tag", string>;

export const NO_FILTERS: Filters = { category: "", subcategory: "", color: "", season: "", formality: "", tag: "" };

export function matchesFilters(item: FilterableItem, filters: Filters): boolean {
  return (
    FACETS.every((facet) => {
      if (!filters[facet] || item[facet] === filters[facet]) return true;
      // Something for all seasons suits the one that was asked for.
      return facet === "season" && item.season === "all_season";
    }) &&
    (!filters.tag || item.tags.includes(filters.tag))
  );
}

// The values worth offering: only what the wardrobe has, and only the
// subcategories of the chosen category.
export function facetValues(items: FilterableItem[], facet: Facet, category: string): string[] {
  const pool = facet === "subcategory" && category ? items.filter((i) => i.category === category) : items;
  return [...new Set(pool.map((i) => i[facet]).filter((v) => v !== null))];
}
