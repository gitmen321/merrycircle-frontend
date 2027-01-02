import {
  CoverPreparationError,
  encodeCover,
  validateCover,
} from "./coverImage";
self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  try {
    validateCover(file);
    self.postMessage({ blob: await encodeCover(file) });
  } catch (error) {
    self.postMessage(
      error instanceof CoverPreparationError
        ? { error: error.message }
        : { fallback: true },
    );
  }
};
