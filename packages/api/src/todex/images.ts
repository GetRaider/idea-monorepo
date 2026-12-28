import { z } from "zod";

/** Photos and logos are resized in the browser and stored as data URLs of this length at most. */
export const IMAGE_DATA_URL_MAX_LENGTH = 80_000;

export const ImageDataUrlSchema = z
  .string()
  .max(IMAGE_DATA_URL_MAX_LENGTH)
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/, {
    message: "Send a PNG, JPEG or WebP image",
  });
