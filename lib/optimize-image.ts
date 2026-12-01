import sharp from "sharp";
import { ActionError } from "./action-result";
import { maxImageBytes } from "./markdown-editor";

export async function optimizeImage(input: Buffer) {
  if (!input.length || input.length > maxImageBytes)
    throw new ActionError("Choose an image up to 3 MB.");

  const png = input
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = input[0] === 255 && input[1] === 216 && input[2] === 255;
  const webp =
    input.toString("ascii", 0, 4) === "RIFF" &&
    input.toString("ascii", 8, 12) === "WEBP";
  const expected = png ? "png" : jpeg ? "jpeg" : webp ? "webp" : null;
  if (!expected) throw new ActionError("Use a PNG, JPEG, or WebP image.");

  try {
    const image = sharp(input, {
      limitInputPixels: 16_000_000,
      failOn: "warning",
    });
    const metadata = await image.metadata();
    if (metadata.format !== expected || (metadata.pages ?? 1) > 1)
      throw new ActionError("Choose a still PNG, JPEG, or WebP image.");
    const optimized = await image
      .autoOrient()
      .resize(2400, 2400, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 83 })
      .toBuffer();
    if (optimized.length > maxImageBytes)
      throw new ActionError("Choose a smaller image.");
    return optimized;
  } catch (error) {
    if (error instanceof ActionError) throw error;
    throw new ActionError(
      "This image could not be decoded. Choose a valid image under 16 megapixels.",
    );
  }
}
