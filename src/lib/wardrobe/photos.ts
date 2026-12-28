import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { WARDROBE_BUCKET } from "@/lib/wardrobe/images";
import { makeThumbnail, thumbnailPath } from "@/lib/wardrobe/thumbnails";

// Stores a photo and its thumbnail. Returns an error code, or null when stored.
export async function storePhoto(
  client: SupabaseClient,
  path: string,
  photo: File,
): Promise<"imageUnreadable" | "uploadFailed" | null> {
  let thumbnail: Buffer;
  try {
    thumbnail = await makeThumbnail(await photo.arrayBuffer());
  } catch {
    return "imageUnreadable";
  }

  const bucket = client.storage.from(WARDROBE_BUCKET);
  const { error } = await bucket.upload(path, photo, { contentType: photo.type, upsert: true });
  if (error) return "uploadFailed";

  const { error: thumbnailError } = await bucket.upload(thumbnailPath(path), thumbnail, {
    contentType: "image/webp",
    upsert: true,
  });
  // Without a thumbnail pages show the photo itself; an old one would be wrong.
  if (thumbnailError) await bucket.remove([thumbnailPath(path)]);
  return null;
}

export function removePhoto(client: SupabaseClient, path: string) {
  return client.storage.from(WARDROBE_BUCKET).remove([path, thumbnailPath(path)]);
}
