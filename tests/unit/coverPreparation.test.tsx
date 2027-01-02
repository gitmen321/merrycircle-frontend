import { afterEach, describe, expect, it, vi } from "vitest";
import {
  coverDimensions,
  encodeCover,
  validateCover,
} from "../../apps/web/src/coverImage";

import { coverHeaderDimensions } from "../../apps/web/src/coverHeader";

afterEach(() => vi.unstubAllGlobals());
describe("cover preparation boundaries", () => {
  it("preserves proportions without upscaling and rejects excessive dimensions", () => {
    expect(coverDimensions(4000, 2000)).toEqual({ width: 2048, height: 1024 });
    expect(coverDimensions(1000, 3000)).toEqual({ width: 683, height: 2048 });
    expect(coverDimensions(100, 80)).toEqual({ width: 100, height: 80 });
    for (const [w, h] of [
      [0, 10],
      [Infinity, 20],
      [5001, 5000],
    ])
      expect(() => coverDimensions(w, h)).toThrow();
  });
  it("rejects empty, unsupported and oversized sources before decoding", () => {
    expect(() =>
      validateCover(new File([], "empty.jpg", { type: "image/jpeg" })),
    ).toThrow("8 MB");
    expect(() =>
      validateCover(new File(["x"], "x.heic", { type: "image/heic" })),
    ).toThrow("HEIC");
    expect(() =>
      validateCover(
        new File([new Uint8Array(8 * 1024 * 1024 + 1)], "big.jpg", {
          type: "image/jpeg",
        }),
      ),
    ).toThrow("8 MB");
  });
  it("honors orientation, closes decoded bitmaps and keeps a smaller existing source", async () => {
    const close = vi.fn();
    const decode = vi
      .fn()
      .mockResolvedValue({ width: 300, height: 200, close });
    vi.stubGlobal("createImageBitmap", decode);
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        width = 0;
        height = 0;
        getContext() {
          return { drawImage: vi.fn() };
        }
        async convertToBlob() {
          return new Blob(["a bigger encoding"], { type: "image/webp" });
        }
      },
    );
    const source = new File(["tiny"], "tiny.jpg", { type: "image/jpeg" });
    expect(await encodeCover(source)).toBe(source);
    expect(decode).toHaveBeenCalledWith(source, {
      imageOrientation: "from-image",
    });
    expect(close).toHaveBeenCalledOnce();
  });
  it("releases the bitmap when validation fails", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 6000, height: 6000, close }),
    );
    await expect(
      encodeCover(new File(["x"], "bad.jpg", { type: "image/jpeg" })),
    ).rejects.toThrow("25 megapixels");
    expect(close).toHaveBeenCalledOnce();
  });
  it("does not decode cancelled work", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    const abort = new AbortController();
    abort.abort();
    await expect(
      encodeCover(new File(["x"], "x.jpg"), abort.signal),
    ).rejects.toThrow();
    expect(decode).not.toHaveBeenCalled();
  });
});

describe("image header preflight", () => {
  it("reads PNG dimensions before pixel allocation and rejects malformed headers", () => {
    const png = new Uint8Array(24);
    png.set([137, 80, 78, 71, 13, 10, 26, 10]);
    png.set([73, 72, 68, 82], 12);
    const data = new DataView(png.buffer);
    data.setUint32(16, 6000);
    data.setUint32(20, 6000);
    const dimensions = coverHeaderDimensions(png);
    expect(dimensions).toEqual({ width: 6000, height: 6000 });
    expect(() => coverDimensions(dimensions.width, dimensions.height)).toThrow(
      "25 megapixels",
    );
    expect(() => coverHeaderDimensions(new Uint8Array([0, 1, 2]))).toThrow(
      "read that photo",
    );
  });
  it("reads progressive JPEG frame dimensions", () => {
    const jpeg = new Uint8Array([
      255, 216, 255, 194, 0, 8, 8, 3, 232, 7, 208, 0,
    ]);
    expect(coverHeaderDimensions(jpeg)).toEqual({ width: 2000, height: 1000 });
  });
  it("reads extended WebP dimensions", () => {
    const webp = new Uint8Array(30);
    webp.set([82, 73, 70, 70]);
    webp.set([87, 69, 66, 80, 86, 80, 56, 88], 8);
    webp[24] = 255;
    webp[25] = 7;
    webp[27] = 255;
    webp[28] = 3;
    expect(coverHeaderDimensions(webp)).toEqual({ width: 2048, height: 1024 });
  });
});
