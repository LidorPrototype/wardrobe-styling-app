// Makes thumbnails for photos uploaded before thumbnails existed. Safe to
// run again: photos that have one are skipped.
//   pnpm thumbnails:backfill            dry run
//   pnpm thumbnails:backfill --apply    create them
import { createClient } from "@supabase/supabase-js";
import { makeThumbnail, thumbnailPath } from "../src/lib/wardrobe/thumbnails.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

if (!url || !secret) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.\n" +
      "Run via: pnpm thumbnails:backfill",
  );
  process.exit(1);
}

const apply = process.argv.includes("--apply");
const PAGE = 500;

// Secret key bypasses RLS to see every owner's photos. Local CLI only.
const supabase = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const bucket = supabase.storage.from("wardrobe-items");

async function photoPaths(table: string, column: string): Promise<string[]> {
  const paths: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select(column)
      .order("id")
      .range(from, from + PAGE - 1)
      .returns<Record<string, string | null>[]>();
    if (error) throw new Error(`could not read ${table}: ${error.message}`);
    paths.push(...data.map((row) => row[column]).filter((p): p is string => Boolean(p)));
    if (data.length < PAGE) return paths;
  }
}

// bucket.exists() throws for a missing file, so look in its folder instead.
async function hasThumbnail(photo: string): Promise<boolean> {
  const { data, error } = await bucket.list(thumbnailPath(photo).replace(/\/[^/]+$/, ""));
  if (error) throw new Error(`could not list ${photo}: ${error.message}`);
  return data.some((file) => file.name === "thumb.webp");
}

const photos = [
  ...(await photoPaths("clothing_items", "image_path")),
  ...(await photoPaths("profiles", "head_photo_path")),
];

let created = 0;
let failed = 0;
let missing = 0;
for (const photo of photos) {
  if (await hasThumbnail(photo)) continue;
  missing++;
  if (!apply) continue;

  try {
    const { data, error } = await bucket.download(photo);
    if (error) throw error;
    const thumbnail = await makeThumbnail(await data.arrayBuffer());
    const upload = await bucket.upload(thumbnailPath(photo), thumbnail, { contentType: "image/webp" });
    if (upload.error) throw upload.error;
    created++;
  } catch (error) {
    failed++;
    process.exitCode = 1;
    console.error(`  FAILED ${photo}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

console.log(
  apply
    ? `Done. ${photos.length} photo(s), ${created} thumbnail(s) created, ${failed} failed.`
    : `Dry run only: ${photos.length} photo(s), ${missing} without a thumbnail. Re-run with --apply to create them.`,
);
