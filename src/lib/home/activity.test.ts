import { describe, expect, it } from "vitest";
import { latestActivity, type ActivityItem } from "@/lib/home/activity";

const item = (id: string, kind: ActivityItem["kind"], at: string): ActivityItem => ({
  id,
  kind,
  at,
  nickname: "Alice",
  detail: null,
  request: { id: "r", title: "Dinner" },
});

describe("latestActivity", () => {
  it("mixes every kind of activity, newest first, and keeps only the limit", () => {
    const comments = [item("c2", "comment", "2026-10-04"), item("c1", "comment", "2026-10-01")];
    const likes = [item("l1", "like", "2026-10-03")];
    const joined = [item("j1", "joined", "2026-10-05")];
    expect(latestActivity([comments, likes, joined], 3).map((a) => a.id)).toEqual(["j1", "c2", "l1"]);
  });
});
