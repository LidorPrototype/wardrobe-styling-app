import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { thumbnailPath } from "@/lib/wardrobe/thumbnails";

export const WARDROBE_BUCKET = "wardrobe-items";
const SIGNED_URL_TTL_SECONDS = 60 * 60;

/**
 * Signs all paths in one request rather than one per card. Guests have no
 * session, so guest pages pass the admin client after checking access.
 */
async function signImageUrls(
  paths: (string | null | undefined)[],
  client?: SupabaseClient,
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const map = new Map<string, string>();
  if (unique.length === 0) return map;

  const supabase = client ?? (await createClient());
  const { data, error } = await supabase.storage
    .from(WARDROBE_BUCKET)
    .createSignedUrls(unique, SIGNED_URL_TTL_SECONDS);
  if (error) throw new Error(`could not sign image URLs: ${error.message}`);

  // A single missing file just has no URL.
  for (const entry of data) {
    if (entry.signedUrl && entry.path) {
      map.set(entry.path, entry.signedUrl);
    }
  }
  return map;
}

/**
 * For cards and figures. The result is keyed by photo path. A photo without a
 * thumbnail yet gets its full-size URL; a missing photo has none, and the card
 * shows its placeholder.
 */
export async function signThumbnailUrls(
  paths: (string | null | undefined)[],
  client?: SupabaseClient,
): Promise<Map<string, string>> {
  const photos = paths.filter((p): p is string => Boolean(p));
  const urls = await signImageUrls([...photos, ...photos.map(thumbnailPath)], client);
  const result = new Map<string, string>();
  for (const photo of photos) {
    const url = urls.get(thumbnailPath(photo)) ?? urls.get(photo);
    if (url) result.set(photo, url);
  }
  return result;
}

/** The full-size photo, for the page where its owner edits it. */
export async function signImageUrl(path: string | null | undefined) {
  if (!path) return null;
  const map = await signImageUrls([path]);
  return map.get(path) ?? null;
}
