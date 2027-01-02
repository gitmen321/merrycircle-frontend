export const MAX_COVER_BYTES = 8 * 1024 * 1024;
export const MAX_COVER_PIXELS = 25_000_000;
export const MAX_COVER_EDGE = 2048;
export class CoverPreparationError extends Error {}

export function coverDimensions(width: number, height: number) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  )
    throw new CoverPreparationError(
      "We couldn't read that photo. Choose another image.",
    );
  if (width * height > MAX_COVER_PIXELS)
    throw new CoverPreparationError("Choose a photo up to 25 megapixels.");
  const ratio = Math.min(1, MAX_COVER_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}
export function validateCover(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new CoverPreparationError(
      "Choose a JPEG, PNG or WebP photo. Convert HEIC photos to JPEG first.",
    );
  if (!file.size || file.size > MAX_COVER_BYTES)
    throw new CoverPreparationError("Choose a photo up to 8 MB.");
}
export async function encodeCover(
  file: File,
  signal?: AbortSignal,
  forceCanvas = false,
): Promise<Blob> {
  signal?.throwIfAborted();
  let bitmap: ImageBitmap | undefined;
  let image: HTMLImageElement | undefined;
  let url: string | undefined;
  try {
    if (typeof createImageBitmap === "function") {
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: "from-image",
        });
      } catch {
        /* Use the image-element fallback when a browser's bitmap decoder rejects a valid format. */
      }
    }
    signal?.throwIfAborted();
    if (!bitmap) {
      if (typeof document === "undefined")
        throw new Error("CANVAS_FALLBACK_REQUIRED");
      url = URL.createObjectURL(file);
      image = new Image();
      const loaded = new Promise<void>((resolve, reject) => {
        image!.onload = () => resolve();
        image!.onerror = () =>
          reject(
            new CoverPreparationError(
              "We couldn't read that photo. Choose another image.",
            ),
          );
      });
      image.src = url;
      await loaded;
    }
    signal?.throwIfAborted();
    const source = bitmap || image!;
    const dimensions = coverDimensions(
      bitmap?.width || image!.naturalWidth,
      bitmap?.height || image!.naturalHeight,
    );
    const type = file.type === "image/png" ? "image/png" : "image/webp";
    let result: Blob;
    if (!forceCanvas && typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(dimensions.width, dimensions.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("CANVAS_FALLBACK_REQUIRED");
      context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
      result = await canvas.convertToBlob({ type, quality: 0.85 });
      if (type === "image/webp" && result.type !== type)
        result = await canvas.convertToBlob({
          type: "image/jpeg",
          quality: 0.85,
        });
      canvas.width = canvas.height = 1;
    } else {
      if (typeof document === "undefined")
        throw new Error("CANVAS_FALLBACK_REQUIRED");
      const canvas = document.createElement("canvas");
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext("2d");
      if (!context)
        throw new CoverPreparationError(
          "Your browser couldn't prepare this photo. Try another image.",
        );
      context.drawImage(source, 0, 0, dimensions.width, dimensions.height);
      const encode = (mime: string) =>
        new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (blob) =>
              blob
                ? resolve(blob)
                : reject(
                    new CoverPreparationError(
                      "Your browser couldn't prepare this photo. Try another image.",
                    ),
                  ),
            mime,
            0.85,
          ),
        );
      result = await encode(type);
      if (type === "image/webp" && result.type !== type)
        result = await encode("image/jpeg");
      canvas.width = canvas.height = 1;
    }
    signal?.throwIfAborted();
    return result.size > 0 && result.size < file.size ? result : file;
  } finally {
    bitmap?.close();
    if (image) {
      image.onload = image.onerror = null;
      image.src = "";
    }
    if (url) URL.revokeObjectURL(url);
  }
}
