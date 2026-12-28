"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "@/lib/i18n/routing";
import { requireUser } from "@/lib/auth/requireUser";
import { createClient } from "@/lib/supabase/server";
import {
  ClothingItemSchema,
  imageExtension,
  parseTags,
  validateImage,
  type WardrobeFormState,
} from "@/lib/validation/wardrobe";

const BUCKET = "wardrobe-items";

// React resets the form after an action; echoing values keeps a failed submit's input.
function echo(formData: FormData): Record<string, string | string[]> {
  return {
    name: String(formData.get("name") ?? ""),
    category: String(formData.get("category") ?? ""),
    subcategory: String(formData.get("subcategory") ?? ""),
    color: String(formData.get("color") ?? ""),
    season: String(formData.get("season") ?? ""),
    formality: String(formData.get("formality") ?? ""),
    brand: String(formData.get("brand") ?? ""),
    size: String(formData.get("size") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    tags: parseTags(formData.getAll("tags")),
  };
}

function fieldErrorsFrom(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export async function createClothingItem(
  locale: string,
  _prevState: WardrobeFormState,
  formData: FormData,
): Promise<WardrobeFormState> {
  const user = await requireUser(locale);
  const supabase = await createClient();
  const values = echo(formData);

  const image = formData.get("image") as File | null;
  const imageError = validateImage(image, { required: true });
  if (imageError) {
    return { fieldErrors: { image: imageError }, values };
  }

  const parsed = ClothingItemSchema.safeParse({
    ...values,
    tags: values.tags as string[],
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  // MVP: one wardrobe per owner.
  const { data: wardrobe } = await supabase
    .from("wardrobes")
    .select("id")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!wardrobe) {
    return { error: "saveFailed", values };
  }

  // Insert first so the row id can be part of the storage path.
  const { data: item, error: insertError } = await supabase
    .from("clothing_items")
    .insert({
      owner_id: user.id,
      wardrobe_id: wardrobe.id,
      name: parsed.data.name,
      category: parsed.data.category,
      subcategory: parsed.data.subcategory ?? null,
      color: parsed.data.color ?? null,
      season: parsed.data.season ?? null,
      formality: parsed.data.formality ?? null,
      brand: parsed.data.brand ?? null,
      size: parsed.data.size ?? null,
      notes: parsed.data.notes ?? null,
      image_path: "",
    })
    .select("id")
    .single();

  if (insertError || !item) {
    return { error: "saveFailed", values };
  }

  const path = `${user.id}/${wardrobe.id}/${item.id}/original.${imageExtension(image!.type)}`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, image!, { contentType: image!.type, upsert: true });

  if (uploadError) {
    // Don't leave a row pointing at an image that was never stored.
    await supabase.from("clothing_items").delete().eq("id", item.id);
    return { error: "uploadFailed", values };
  }

  const { error: pathError } = await supabase
    .from("clothing_items")
    .update({ image_path: path })
    .eq("id", item.id);
  if (pathError) throw new Error(`could not link item photo: ${pathError.message}`);

  await saveTags(item.id, parsed.data.tags, { replace: false });

  revalidatePath(`/${locale}/app/wardrobe`);
  redirect({ href: "/app/wardrobe", locale });
}

export async function updateClothingItem(
  locale: string,
  itemId: string,
  _prevState: WardrobeFormState,
  formData: FormData,
): Promise<WardrobeFormState> {
  const user = await requireUser(locale);
  const supabase = await createClient();
  const values = echo(formData);

  // RLS also enforces ownership; this gives a clean error instead of a no-op.
  const { data: existing } = await supabase
    .from("clothing_items")
    .select("id, wardrobe_id, image_path")
    .eq("id", itemId)
    .maybeSingle();

  if (!existing) {
    return { error: "notFound", values };
  }

  const image = formData.get("image") as File | null;
  const imageError = validateImage(image, { required: false });
  if (imageError) {
    return { fieldErrors: { image: imageError }, values };
  }

  const parsed = ClothingItemSchema.safeParse({
    ...values,
    tags: values.tags as string[],
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  let imagePath = existing.image_path;
  if (image && image.size > 0) {
    const path = `${user.id}/${existing.wardrobe_id}/${itemId}/original.${imageExtension(image.type)}`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(path, image, { contentType: image.type, upsert: true });
    if (uploadError) {
      return { error: "uploadFailed", values };
    }
    // A different extension means a new object; drop the stale one.
    if (existing.image_path && existing.image_path !== path) {
      await supabase.storage.from(BUCKET).remove([existing.image_path]);
    }
    imagePath = path;
  }

  const { error: updateError } = await supabase
    .from("clothing_items")
    .update({
      name: parsed.data.name,
      category: parsed.data.category,
      subcategory: parsed.data.subcategory ?? null,
      color: parsed.data.color ?? null,
      season: parsed.data.season ?? null,
      formality: parsed.data.formality ?? null,
      brand: parsed.data.brand ?? null,
      size: parsed.data.size ?? null,
      notes: parsed.data.notes ?? null,
      image_path: imagePath,
    })
    .eq("id", itemId);

  if (updateError) {
    return { error: "saveFailed", values };
  }

  await saveTags(itemId, parsed.data.tags, { replace: true });

  revalidatePath(`/${locale}/app/wardrobe`);
  redirect({ href: "/app/wardrobe", locale });
}

export async function setArchived(
  locale: string,
  itemId: string,
  archived: boolean,
) {
  await requireUser(locale);
  const supabase = await createClient();

  const { error } = await supabase
    .from("clothing_items")
    .update({ is_archived: archived })
    .eq("id", itemId);
  if (error) throw new Error(`could not archive item: ${error.message}`);

  revalidatePath(`/${locale}/app/wardrobe`);
}

// How many outfit suggestions an item is in, and how many have nothing else:
// deleting the item deletes those too (outfit_suggestion_items_delete_emptied).
export async function countItemOutfits(locale: string, itemId: string): Promise<{ used: number; emptied: number }> {
  await requireUser(locale);
  const supabase = await createClient();
  // RLS: only outfits on the owner's own requests are counted.
  const { data, error } = await supabase
    .from("outfit_suggestion_items")
    .select("outfit_suggestions(outfit_suggestion_items(count))")
    .eq("clothing_item_id", itemId)
    .returns<{ outfit_suggestions: { outfit_suggestion_items: { count: number }[] } }[]>();
  if (error) throw new Error(`outfit count failed: ${error.message}`);
  return {
    used: data.length,
    emptied: data.filter((row) => row.outfit_suggestions.outfit_suggestion_items[0].count === 1).length,
  };
}

export async function deleteClothingItem(locale: string, itemId: string) {
  await requireUser(locale);
  const supabase = await createClient();

  const { data: item, error: lookupError } = await supabase
    .from("clothing_items")
    .select("image_path")
    .eq("id", itemId)
    .maybeSingle();
  if (lookupError) throw new Error(`item lookup failed: ${lookupError.message}`);

  // Image first: an orphaned file is invisible, an orphaned row is not.
  if (item?.image_path) {
    const { error } = await supabase.storage.from(BUCKET).remove([item.image_path]);
    if (error) throw new Error(`could not delete item photo: ${error.message}`);
  }

  const { error } = await supabase.from("clothing_items").delete().eq("id", itemId);
  if (error) throw new Error(`could not delete item: ${error.message}`);

  revalidatePath(`/${locale}/app/wardrobe`);
}

async function saveTags(
  itemId: string,
  tags: string[],
  { replace }: { replace: boolean },
) {
  const supabase = await createClient();

  if (replace) {
    const { error } = await supabase.from("clothing_item_tags").delete().eq("clothing_item_id", itemId);
    if (error) throw new Error(`could not clear tags: ${error.message}`);
  }
  if (tags.length === 0) return;

  const { error } = await supabase.from("clothing_item_tags").insert(
    tags.map((tag) => ({ clothing_item_id: itemId, tag })),
  );
  if (error) throw new Error(`could not save tags: ${error.message}`);
}
