import { describe, expect, it } from "vitest";
import { facetValues, matchesFilters, NO_FILTERS, type FilterableItem } from "@/lib/suggestions/filters";

const item = (over: Partial<FilterableItem>): FilterableItem => ({
  category: "top",
  subcategory: null,
  color: null,
  season: null,
  formality: null,
  tags: [],
  ...over,
});

describe("matchesFilters", () => {
  it("needs every chosen filter to match", () => {
    const shirt = item({ color: "white", formality: "formal", tags: ["date"] });
    expect(matchesFilters(shirt, { ...NO_FILTERS, color: "white", formality: "formal", tag: "date" })).toBe(true);
    expect(matchesFilters(shirt, { ...NO_FILTERS, color: "white", formality: "sport" })).toBe(false);
    expect(matchesFilters(shirt, { ...NO_FILTERS, tag: "work" })).toBe(false);
  });

  it("includes all-season items under any season, but not items with none set", () => {
    const summer = { ...NO_FILTERS, season: "summer" };
    expect(matchesFilters(item({ season: "all_season" }), summer)).toBe(true);
    expect(matchesFilters(item({ season: "winter" }), summer)).toBe(false);
    expect(matchesFilters(item({ season: null }), summer)).toBe(false);
  });
});

describe("facetValues", () => {
  it("offers only values in the wardrobe, and subcategories of the chosen category", () => {
    const items = [
      item({ subcategory: "shirt" }),
      item({ category: "shoes", subcategory: "boots", color: "brown" }),
      item({ category: "shoes", subcategory: "boots", color: "brown" }),
    ];
    expect(facetValues(items, "color", "")).toEqual(["brown"]);
    expect(facetValues(items, "subcategory", "")).toEqual(["shirt", "boots"]);
    expect(facetValues(items, "subcategory", "shoes")).toEqual(["boots"]);
  });
});
