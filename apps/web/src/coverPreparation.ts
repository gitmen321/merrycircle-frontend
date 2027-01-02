import {
  CoverPreparationError,
  encodeCover,
  validateCover,
} from "./coverImage";
import { checkCoverHeader } from "./coverHeader";
export { coverDimensions, validateCover } from "./coverImage";

function inWorker(file: File, signal: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("./coverPreparation.worker.ts", import.meta.url),
      { type: "module" },
    );
    const finish = (error?: unknown, value?: Blob) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
      error ? reject(error) : resolve(value!);
    };
    const abort = () => finish(new DOMException("Cancelled", "AbortError"));
    const timer = setTimeout(
      () =>
        finish(
          new CoverPreparationError(
            "Preparing this photo took too long. Try a smaller image.",
          ),
        ),
      20_000,
    );
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = () => finish(new Error("CANVAS_FALLBACK_REQUIRED"));
    worker.onmessage = ({
      data,
    }: MessageEvent<{ blob?: Blob; error?: string; fallback?: boolean }>) => {
      if (data.fallback) finish(new Error("CANVAS_FALLBACK_REQUIRED"));
      else if (data.error) finish(new CoverPreparationError(data.error));
      else if (data.blob instanceof Blob) finish(undefined, data.blob);
      else finish(new Error("CANVAS_FALLBACK_REQUIRED"));
    };
    if (signal.aborted) abort();
    else worker.postMessage(file);
  });
}
export async function prepareCover(
  file: File,
  signal: AbortSignal,
): Promise<File> {
  validateCover(file);
  await checkCoverHeader(file);
  signal.throwIfAborted();
  let blob: Blob;
  if (typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined") {
    try {
      blob = await inWorker(file, signal);
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof CoverPreparationError) throw error;
      blob = await encodeCover(file, signal, true);
    }
  } else blob = await encodeCover(file, signal, true);
  signal.throwIfAborted();
  if (blob === file) return file;
  const extension =
    blob.type === "image/webp"
      ? "webp"
      : blob.type === "image/png"
        ? "png"
        : "jpg";
  return new File([blob], `merrycircle-cover.${extension}`, {
    type: blob.type,
  });
}
