/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type DOMPurifyType from "dompurify";
import { createAbortError, throwIfAborted } from "../async/abort";

export interface UploadedReferenceImage {
  dataUrl: string;
  fileName: string;
  height: number;
  width: number;
}

export interface ReadReferenceImageOptions {
  signal?: AbortSignal;
}

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_IMAGE_DIM = 8192;
const SVG_EXTENSION_RE = /\.svg$/iu;
const IMAGE_EXTENSION_RE = /\.(?:png|jpe?g|webp|gif|avif|svg)$/iu;

const REFERENCE_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/svg+xml",
] as const;

export const REFERENCE_IMAGE_ACCEPT = REFERENCE_IMAGE_MIME_TYPES.join(",");

const ALLOWED_MIME_TYPES = new Set<string>(REFERENCE_IMAGE_MIME_TYPES);

const IMAGE_ABORT_MESSAGE = "Image read aborted";

const encodeUtf8ToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  const chunks: string[] = [];
  const chunkSize = 0x80_00;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(chunks.join(""));
};

const isSvgFile = (file: File): boolean => {
  const mime = file.type.toLowerCase();
  if (mime === "image/svg+xml") {
    return true;
  }
  return mime === "" && SVG_EXTENSION_RE.test(file.name);
};

let domPurifyPromise: Promise<typeof DOMPurifyType> | null = null;

const loadDomPurify = () => {
  domPurifyPromise ??= import("dompurify").then((mod) => mod.default);
  return domPurifyPromise;
};

const sanitizeSvgFileToDataUrl = async (
  file: File,
  signal?: AbortSignal
): Promise<string> => {
  const rawSvg = await file.text();
  throwIfAborted(signal, IMAGE_ABORT_MESSAGE);

  let sanitizedSvg = rawSvg;
  if (typeof window !== "undefined") {
    const DOMPurify = await loadDomPurify();
    throwIfAborted(signal, IMAGE_ABORT_MESSAGE);
    sanitizedSvg = DOMPurify.sanitize(rawSvg, {
      USE_PROFILES: { svg: true, svgFilters: true },
    });
  }

  if (!sanitizedSvg.trim()) {
    throw new Error("Image file could not be decoded");
  }

  return `data:image/svg+xml;base64,${encodeUtf8ToBase64(sanitizedSvg)}`;
};

const readFileAsDataUrl = (file: File, signal?: AbortSignal): Promise<string> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError(IMAGE_ABORT_MESSAGE));
      return;
    }

    const reader = new FileReader();

    const cleanup = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
      signal?.removeEventListener("abort", handleAbort);
    };

    const handleAbort = () => {
      cleanup();
      reader.abort();
      reject(createAbortError(IMAGE_ABORT_MESSAGE));
    };

    signal?.addEventListener("abort", handleAbort, { once: true });

    reader.onload = () => {
      const { result } = reader;
      cleanup();
      if (typeof result !== "string" || result.length === 0) {
        reject(new Error("Failed to read image file"));
        return;
      }
      resolve(result);
    };

    reader.onerror = () => {
      cleanup();
      reject(new Error("Failed to read image file"));
    };

    reader.onabort = () => {
      cleanup();
      reject(createAbortError(IMAGE_ABORT_MESSAGE));
    };

    reader.readAsDataURL(file);
  });

const decodeImageDimensions = async (
  dataUrl: string,
  signal?: AbortSignal
): Promise<{ height: number; width: number }> => {
  throwIfAborted(signal, IMAGE_ABORT_MESSAGE);

  const img = new Image();
  img.decoding = "async";
  img.src = dataUrl;

  try {
    await img.decode();
    throwIfAborted(signal, IMAGE_ABORT_MESSAGE);

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (width <= 0 || height <= 0) {
      throw new Error("Image file could not be decoded");
    }
    if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
      throw new Error(
        `Image dimensions exceed maximum supported size (${MAX_IMAGE_DIM}×${MAX_IMAGE_DIM}px)`
      );
    }
    return { width, height };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    if (
      err instanceof Error &&
      err.message.includes("maximum supported size")
    ) {
      throw err;
    }
    throw new Error("Image file could not be decoded", { cause: err });
  } finally {
    img.removeAttribute("src");
  }
};

/**
 * Validates, reads, sanitizes (for SVG), and decodes a user-selected reference image file.
 */
export const readReferenceImageFile = async (
  file: File,
  options?: ReadReferenceImageOptions
): Promise<UploadedReferenceImage> => {
  const signal = options?.signal;
  throwIfAborted(signal, IMAGE_ABORT_MESSAGE);

  const hasImageExt = IMAGE_EXTENSION_RE.test(file.name);
  const mimeOk =
    ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) ||
    (file.type === "" && hasImageExt);
  if (!mimeOk) {
    throw new Error(
      "Please select an image file (PNG, JPG, WebP, GIF, AVIF, SVG)"
    );
  }
  if (file.size === 0) {
    throw new Error("Image file is empty (0 bytes)");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image file is too large (max 15 MB)");
  }

  const dataUrl = isSvgFile(file)
    ? await sanitizeSvgFileToDataUrl(file, signal)
    : await readFileAsDataUrl(file, signal);

  const { width, height } = await decodeImageDimensions(dataUrl, signal);

  return {
    dataUrl,
    fileName: file.name,
    width,
    height,
  };
};
