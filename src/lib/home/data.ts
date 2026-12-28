import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { latestActivity, type ActivityItem } from "@/lib/home/activity";

const OPEN_REQUESTS_SHOWN = 4;
const ACTIVITY_SHOWN = 6;

export type OpenRequest = {
  id: string;
  title: string;
  occasion: string | null;
  event_at: string | null;
  status: string;
  suggestionCount: number;
};

export type HomeCounts = { items: number; requests: number; openRequests: number; outfits: number; groups: number; invites: number };

// Counts only, through RLS: other owners' rows aren't counted.
export async function loadHomeCounts(ownerId: string): Promise<HomeCounts> {
  const supabase = await createClient();
  const count = { count: "exact", head: true } as const;
  const [items, requests, openRequests, outfits, groups, invites] = await Promise.all(
    [
      supabase.from("clothing_items").select("id", count).eq("owner_id", ownerId).eq("is_archived", false),
      supabase.from("styling_requests").select("id", count).eq("owner_id", ownerId),
      supabase.from("styling_requests").select("id", count).eq("owner_id", ownerId).eq("status", "open"),
      supabase.from("outfit_library_entries").select("id", count).eq("owner_id", ownerId),
      supabase.from("outfit_groups").select("id", count).eq("owner_id", ownerId),
      supabase.from("invite_tokens").select("id", count).eq("created_by", ownerId),
    ].map(async (query) => {
      const { count: rows, error } = await query;
      if (error) throw new Error(`home count failed: ${error.message}`);
      return rows ?? 0;
    }),
  );
  return { items, requests, openRequests, outfits, groups, invites };
}

export async function listOpenRequests(ownerId: string): Promise<OpenRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("styling_requests")
    .select("id, title, occasion, event_at, status, outfit_suggestions(count)")
    .eq("owner_id", ownerId)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(OPEN_REQUESTS_SHOWN);
  if (error) throw new Error(`request lookup failed: ${error.message}`);
  return data.map(({ outfit_suggestions, ...request }) => ({
    ...request,
    suggestionCount: outfit_suggestions[0]?.count ?? 0,
  }));
}

type RequestRef = { id: string; title: string };
type GuestRef = { nickname: string };

// Guest rows are deny-all for browser roles, so this reads with the secret
// key. Every query is limited to requests owned by `ownerId`, which must come
// from requireUser(). The owner's own activity is left out.
export async function listGuestActivity(ownerId: string): Promise<ActivityItem[]> {
  const admin = createAdminClient();
  const newest = { ascending: false } as const;
  const [suggestions, likes, comments, guests] = await Promise.all([
    admin
      .from("outfit_suggestions")
      .select("id, title, created_at, guest:guest_identities!inner(nickname), request:styling_requests!inner(id, title)")
      .eq("request.owner_id", ownerId)
      .order("created_at", newest)
      .limit(ACTIVITY_SHOWN)
      .returns<{ id: string; title: string | null; created_at: string; guest: GuestRef; request: RequestRef }[]>(),
    admin
      .from("votes")
      .select(
        "id, created_at, guest:guest_identities!inner(nickname), suggestion:outfit_suggestions!inner(title, request:styling_requests!inner(id, title))",
      )
      .eq("suggestion.request.owner_id", ownerId)
      .order("created_at", newest)
      .limit(ACTIVITY_SHOWN)
      .returns<
        { id: string; created_at: string; guest: GuestRef; suggestion: { title: string | null; request: RequestRef } }[]
      >(),
    admin
      .from("comments")
      .select("id, body, created_at, guest:guest_identities!inner(nickname), request:styling_requests!inner(id, title)")
      .eq("request.owner_id", ownerId)
      .order("created_at", newest)
      .limit(ACTIVITY_SHOWN)
      .returns<{ id: string; body: string; created_at: string; guest: GuestRef; request: RequestRef }[]>(),
    admin
      .from("guest_identities")
      .select("id, nickname, created_at, request:styling_requests!inner(id, title)")
      .eq("request.owner_id", ownerId)
      .order("created_at", newest)
      .limit(ACTIVITY_SHOWN)
      .returns<{ id: string; nickname: string; created_at: string; request: RequestRef }[]>(),
  ]);
  if (suggestions.error) throw new Error(`suggestion activity failed: ${suggestions.error.message}`);
  if (likes.error) throw new Error(`like activity failed: ${likes.error.message}`);
  if (comments.error) throw new Error(`comment activity failed: ${comments.error.message}`);
  if (guests.error) throw new Error(`guest activity failed: ${guests.error.message}`);

  return latestActivity(
    [
      suggestions.data.map((s) => ({
        id: s.id,
        kind: "suggestion" as const,
        at: s.created_at,
        nickname: s.guest.nickname,
        detail: s.title,
        request: s.request,
      })),
      likes.data.map((v) => ({
        id: v.id,
        kind: "like" as const,
        at: v.created_at,
        nickname: v.guest.nickname,
        detail: v.suggestion.title,
        request: v.suggestion.request,
      })),
      comments.data.map((c) => ({
        id: c.id,
        kind: "comment" as const,
        at: c.created_at,
        nickname: c.guest.nickname,
        detail: c.body,
        request: c.request,
      })),
      guests.data.map((g) => ({
        id: g.id,
        kind: "joined" as const,
        at: g.created_at,
        nickname: g.nickname,
        detail: null,
        request: g.request,
      })),
    ],
    ACTIVITY_SHOWN,
  );
}
