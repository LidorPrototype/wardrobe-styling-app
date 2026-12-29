import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { makeThumbnail, thumbnailPath } from "@/lib/wardrobe/thumbnails";

const photo = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#336699" } });

describe("makeThumbnail", () => {
  it("shrinks to fit without cropping, and never enlarges", async () => {
    const big = await sharp(await makeThumbnail(await photo(2000, 1000).jpeg().toBuffer())).metadata();
    expect([big.format, big.width, big.height]).toEqual(["webp", 512, 256]);
    const small = await sharp(await makeThumbnail(await photo(100, 80).png().toBuffer())).metadata();
    expect([small.width, small.height]).toEqual([100, 80]);
  });

  it("turns sideways phone photos upright and drops their metadata", async () => {
    const sideways = await photo(400, 200)
      .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "32/1 5/1 0/1" } })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(sideways).metadata()).orientation).toBe(6);
    const thumb = await sharp(await makeThumbnail(sideways)).metadata();
    expect([thumb.width, thumb.height, thumb.exif]).toEqual([200, 400, undefined]);
  });

  it("rejects a file that only claims to be an image", async () => {
    await expect(makeThumbnail(Buffer.from("not an image"))).rejects.toThrow();
  });
});

describe("thumbnailPath", () => {
  it("is the same for every extension, so a replaced photo can't keep an old thumbnail", () => {
    expect(thumbnailPath("owner/wardrobe/item/original.jpg")).toBe("owner/wardrobe/item/thumb.webp");
    expect(thumbnailPath("owner/wardrobe/item/original.png")).toBe("owner/wardrobe/item/thumb.webp");
  });
});
