import sharp from "sharp";

// No "server-only" here: scripts/backfill-thumbnails.mts uses this too.

const THUMBNAIL_SIZE = 512;

// Next to the photo, whatever its extension, so replacing the photo replaces
// its thumbnail: {owner}/{wardrobe}/{item}/original.jpg -> .../thumb.webp
export function thumbnailPath(photoPath: string): string {
  return `${photoPath.slice(0, photoPath.lastIndexOf("/"))}/thumb.webp`;
}

// Throws when the bytes aren't an image. sharp drops the metadata, so the
// location a phone saves in a photo doesn't reach the thumbnail.
export function makeThumbnail(photo: ArrayBuffer | Buffer): Promise<Buffer> {
  return sharp(photo)
    .rotate() // apply the camera's orientation before it's dropped
    .resize(THUMBNAIL_SIZE, THUMBNAIL_SIZE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
}
