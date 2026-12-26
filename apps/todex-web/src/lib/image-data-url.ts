import { IMAGE_DATA_URL_MAX_LENGTH } from "@repo/api/todex";

/** Crops the picture to a square and shrinks it, so it fits in the account or workspace row. */
export async function squareImageDataUrl(file: File): Promise<string> {
  const picture = await createImageBitmap(file).catch(() => {
    throw new Error("Choose a PNG, JPEG or WebP picture");
  });
  const side = Math.min(picture.width, picture.height);
  const canvas = document.createElement("canvas");
  for (const size of IMAGE_SIZES) {
    canvas.width = size;
    canvas.height = size;
    canvas
      .getContext("2d")
      ?.drawImage(
        picture,
        (picture.width - side) / 2,
        (picture.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );
    const dataUrl = canvas.toDataURL("image/webp", 0.85);
    if (dataUrl.length <= IMAGE_DATA_URL_MAX_LENGTH) return dataUrl;
  }
  throw new Error("This picture is too large");
}

/** A browser without WebP output falls back to PNG, which may only fit when smaller. */
const IMAGE_SIZES = [256, 160, 96];
