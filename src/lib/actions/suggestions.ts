"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "@/lib/i18n/routing";
import { requireUser } from "@/lib/auth/requireUser";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getGuestSession } from "@/lib/guests/session";
import { loadOwnSuggestion, type SuggestionAuthor } from "@/lib/suggestions/data";
import { SuggestionSchema, type SuggestionInput } from "@/lib/suggestions/rules";
import { isUuid } from "@/lib/validation/ids";

// On error, the typed title and notes come back so the builder can refill them
// after React resets the form (the picked items live in component state).
export type SuggestionFormState = { error?: string; values?: { title: string; notes: string } } | undefined;

async function keepTyped(
  formData: FormData,
  save: () => Promise<SuggestionFormState>,
): Promise<SuggestionFormState> {
  const result = await save();
  if (!result?.error) return result;
  return { ...result, values: { title: String(formData.get("title") ?? ""), notes: String(formData.get("notes") ?? "") } };
}

function parseForm(formData: FormData) {
  return SuggestionSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    items: formData.getAll("item").map(String),
  });
}

// Archived items are hidden from the builder; a direct POST must not use them
// either, unless the outfit being edited already had them.
async function itemsAreAvailable(wardrobeId: string, input: SuggestionInput, keepIds: string[]): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("clothing_items")
    .select("id, is_archived")
    .eq("wardrobe_id", wardrobeId)
    .in(
      "id",
      input.items.map((i) => i.itemId),
    );
  if (error) throw new Error(`item check failed: ${error.message}`);
  return data.length === input.items.length && data.every((i) => !i.is_archived || keepIds.includes(i.id));
}

// Creates a suggestion, or replaces the author's own when `suggestionId` is
// set. The caller has checked who the author is and that the request is open.
async function saveSuggestion(
  client: SupabaseClient,
  request: { id: string; wardrobe_id: string },
  author: SuggestionAuthor,
  suggestionId: string | null,
  formData: FormData,
): Promise<SuggestionFormState> {
  const parsed = parseForm(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;

  let keepIds: string[] = [];
  if (suggestionId) {
    const current = isUuid(suggestionId) ? await loadOwnSuggestion(request.id, suggestionId, author) : null;
    if (!current) return { error: "suggestionGone" };
    keepIds = current.items.map((i) => i.itemId);
  }
  if (!(await itemsAreAvailable(request.wardrobe_id, input, keepIds))) return { error: "invalidItem" };

  const fields = {
    p_request_id: request.id,
    p_guest_identity_id: "guestIdentityId" in author ? author.guestIdentityId : null,
    p_owner_id: "ownerId" in author ? author.ownerId : null,
    p_title: input.title ?? null,
    p_notes: input.notes ?? null,
    p_items: input.items.map((i, index) => ({ item_id: i.itemId, slot: i.slot, sort_order: index })),
  };
  // Browser roles can't run the update function, so an owner's edit also goes
  // through the secret key; the function checks the author again.
  const { error } = suggestionId
    ? await createAdminClient().rpc("update_outfit_suggestion", { p_suggestion_id: suggestionId, ...fields })
    : await client.rpc("create_outfit_suggestion", fields);
  if (!error) return undefined;
  if (error.code === "P0002") return { error: "suggestionGone" };
  // check_violation: the request was finished in the meantime.
  return { error: error.code === "23514" ? "requestFinished" : "saveFailed" };
}

async function saveAsGuest(
  locale: string,
  requestId: string,
  suggestionId: string | null,
  formData: FormData,
): Promise<SuggestionFormState> {
  const session = await getGuestSession(requestId);
  if (!session) return { error: "notSignedIn" };
  if (session.request.status === "finished") return { error: "requestFinished" };

  const author = { guestIdentityId: session.identityId };
  const failed = await saveSuggestion(createAdminClient(), session.request, author, suggestionId, formData);
  if (failed) return failed;

  revalidatePath(`/${locale}/guest/request/${requestId}`);
  redirect({ href: `/guest/request/${requestId}`, locale });
}

async function saveAsOwner(
  locale: string,
  requestId: string,
  suggestionId: string | null,
  formData: FormData,
): Promise<SuggestionFormState> {
  const user = await requireUser(locale);
  const supabase = await createClient();

  // RLS: another owner's request yields nothing.
  const { data: request } = await supabase
    .from("styling_requests")
    .select("id, status, wardrobe_id")
    .eq("id", requestId)
    .maybeSingle();
  if (!request) return { error: "saveFailed" };
  if (request.status === "finished") return { error: "requestFinished" };

  const failed = await saveSuggestion(supabase, request, { ownerId: user.id }, suggestionId, formData);
  if (failed) return failed;

  revalidatePath(`/${locale}/app/requests/${requestId}`);
  redirect({ href: `/app/requests/${requestId}`, locale });
}

// `suggestionId` null creates; otherwise it edits the author's own suggestion.
export async function saveGuestSuggestion(
  locale: string,
  requestId: string,
  suggestionId: string | null,
  _prev: SuggestionFormState,
  formData: FormData,
): Promise<SuggestionFormState> {
  return keepTyped(formData, () => saveAsGuest(locale, requestId, suggestionId, formData));
}

export async function saveOwnerSuggestion(
  locale: string,
  requestId: string,
  suggestionId: string | null,
  _prev: SuggestionFormState,
  formData: FormData,
): Promise<SuggestionFormState> {
  return keepTyped(formData, () => saveAsOwner(locale, requestId, suggestionId, formData));
}

export async function deleteGuestSuggestion(locale: string, requestId: string, suggestionId: string) {
  const session = await getGuestSession(requestId);
  if (!session || session.request.status === "finished") return;

  // Scoped to this guest: another guest's suggestion simply isn't matched.
  const { error } = await createAdminClient()
    .from("outfit_suggestions")
    .delete()
    .eq("id", suggestionId)
    .eq("request_id", requestId)
    .eq("guest_identity_id", session.identityId);
  if (error) throw new Error(`could not delete suggestion: ${error.message}`);

  revalidatePath(`/${locale}/guest/request/${requestId}`);
}

export async function deleteOwnerSuggestion(locale: string, requestId: string, suggestionId: string) {
  await requireUser(locale);
  const supabase = await createClient();

  const { data: request } = await supabase
    .from("styling_requests")
    .select("status")
    .eq("id", requestId)
    .maybeSingle();
  if (!request || request.status === "finished") return;

  // RLS limits this to suggestions the owner wrote.
  const { error } = await supabase
    .from("outfit_suggestions")
    .delete()
    .eq("id", suggestionId)
    .eq("request_id", requestId);
  if (error) throw new Error(`could not delete suggestion: ${error.message}`);

  revalidatePath(`/${locale}/app/requests/${requestId}`);
}
