// Something a guest did on one of the owner's requests.
export type ActivityItem = {
  id: string;
  kind: "suggestion" | "like" | "comment" | "joined";
  at: string;
  nickname: string;
  // The outfit's title or the comment's text; null when there's none to show.
  detail: string | null;
  request: { id: string; title: string };
};

// Each list is already limited to its own newest rows, so the newest overall
// are always among them.
export function latestActivity(lists: ActivityItem[][], limit: number): ActivityItem[] {
  return lists
    .flat()
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit);
}
