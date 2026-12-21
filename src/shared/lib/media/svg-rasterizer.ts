/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  createAbortError,
  raceWithAbort,
  throwIfAborted,
} from "../async/abort";
import { isPositiveFinite } from "../sanitizer";

const DEFAULT_RASTER_MIME_TYPE = "image/png";
const DEFAULT_MAX_DIMENSION = 16_384;
const SVG_MIME_TYPE = "image/svg+xml;charset=utf-8";
const ABORT_MESSAGE = "SVG rasterization aborted";

export interface RasterizeSvgOptions {
  maxDimension?: number;
  mimeType?: string;
  quality?: number;
  signal?: AbortSignal;
}

type RasterContext =
  | {
      canvas: OffscreenCanvas;
      ctx: OffscreenCanvasRenderingContext2D;
      isOffscreen: true;
    }
  | {
      canvas: HTMLCanvasElement;
      ctx: CanvasRenderingContext2D;
      isOffscreen: false;
    };

const isValidQuality = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1;

const loadSvgImage = async (
  svgMarkup: string,
  signal?: AbortSignal
): Promise<HTMLImageElement> => {
  throwIfAborted(signal, ABORT_MESSAGE);

  const svgBlob = new Blob([svgMarkup], { type: SVG_MIME_TYPE });
  const svgUrl = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.decoding = "async";
  img.src = svgUrl;

  try {
    const decodePromise = img.decode().catch((err: unknown) => {
      throw new Error("Failed to rasterize SVG", { cause: err });
    });

    await raceWithAbort(decodePromise, signal, ABORT_MESSAGE, () => {
      img.removeAttribute("src");
    });

    throwIfAborted(signal, ABORT_MESSAGE);
    return img;
  } catch (err) {
    img.removeAttribute("src");
    throw err;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
};

const htmlCanvasToBlob = (
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
  signal?: AbortSignal
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError(ABORT_MESSAGE));
      return;
    }

    let settled = false;

    const cleanup = (): void => {
      signal?.removeEventListener("abort", onAbort);
    };

    const onAbort = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      reject(createAbortError(ABORT_MESSAGE));
    };

    signal?.addEventListener("abort", onAbort, { once: true });

    canvas.toBlob(
      (blob) => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        if (!blob) {
          reject(new Error(`Canvas encoding failed for ${mimeType}`));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });

const createRasterContext = (width: number, height: number): RasterContext => {
  if (typeof OffscreenCanvas !== "undefined") {
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      return { canvas, ctx, isOffscreen: true };
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      return { canvas, ctx, isOffscreen: false };
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  throw new Error("Canvas 2D context unavailable");
};

const renderImageToBlob = async (
  img: HTMLImageElement,
  width: number,
  height: number,
  mimeType: string,
  quality?: number,
  signal?: AbortSignal
): Promise<Blob> => {
  const target = createRasterContext(width, height);

  try {
    target.ctx.imageSmoothingEnabled = true;
    target.ctx.imageSmoothingQuality = "high";
    target.ctx.drawImage(img, 0, 0, width, height);

    const blob = target.isOffscreen
      ? await raceWithAbort(
          target.canvas.convertToBlob({ type: mimeType, quality }),
          signal,
          ABORT_MESSAGE
        )
      : await htmlCanvasToBlob(target.canvas, mimeType, quality, signal);

    throwIfAborted(signal, ABORT_MESSAGE);
    return blob;
  } finally {
    target.canvas.width = 0;
    target.canvas.height = 0;
  }
};

/**
 * Rasterizes an SVG markup string into an image Blob in the browser.
 * Defaults to PNG (`image/png`).
 */
export const rasterizeSvgToBlob = async (
  svgMarkup: string,
  width: number,
  height: number,
  options: RasterizeSvgOptions = {}
): Promise<Blob> => {
  const {
    maxDimension = DEFAULT_MAX_DIMENSION,
    mimeType = DEFAULT_RASTER_MIME_TYPE,
    quality,
    signal,
  } = options;
  throwIfAborted(signal, ABORT_MESSAGE);

  if (svgMarkup.trim().length === 0) {
    throw new Error("SVG markup cannot be empty");
  }
  if (mimeType.trim().length === 0) {
    throw new Error("Rasterization MIME type cannot be empty");
  }
  if (!(isPositiveFinite(width) && isPositiveFinite(height))) {
    throw new Error("Rasterization dimensions must be positive finite numbers");
  }
  if (!isPositiveFinite(maxDimension)) {
    throw new Error(
      "Rasterization maxDimension must be a positive finite number"
    );
  }
  if (quality !== undefined && !isValidQuality(quality)) {
    throw new Error(
      "Rasterization quality must be a finite number between 0 and 1"
    );
  }

  const targetWidth = Math.max(1, Math.round(width));
  const targetHeight = Math.max(1, Math.round(height));
  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    throw new Error(
      `Rasterization dimensions (${targetWidth}x${targetHeight}) exceed maximum (${maxDimension})`
    );
  }

  const img = await loadSvgImage(svgMarkup, signal);

  try {
    throwIfAborted(signal, ABORT_MESSAGE);
    return await renderImageToBlob(
      img,
      targetWidth,
      targetHeight,
      mimeType,
      quality,
      signal
    );
  } finally {
    img.removeAttribute("src");
  }
};
