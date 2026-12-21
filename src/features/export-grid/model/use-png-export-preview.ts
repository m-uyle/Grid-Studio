/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GridScene, GridState } from "@/entities/grid";
import type {
  ExportBackdrop,
  ExportScope,
  ExportTabId,
} from "../lib/export-formats";
import {
  DEFAULT_EXPORT_SCALE,
  formatPngRenderErrorMessage,
  type PngClampReason,
  renderPngExport,
} from "../lib/png-export";

interface PngRenderResult {
  clampReason: PngClampReason | null;
  error: string | null;
  height: number;
  token: object | null;
  url: string;
  wasClamped: boolean;
  width: number;
}

const EMPTY_PNG_RESULT: PngRenderResult = {
  token: null,
  url: "",
  width: 0,
  height: 0,
  wasClamped: false,
  clampReason: null,
  error: null,
};

const isAbortError = (err: unknown, signal: AbortSignal): boolean =>
  signal.aborted || (err instanceof DOMException && err.name === "AbortError");

const revokeBlobUrl = (url: string): void => {
  if (url.startsWith("blob:")) {
    URL.revokeObjectURL(url);
  }
};

interface UsePngExportPreviewParams {
  activeTab: ExportTabId;
  effectiveScope: ExportScope;
  fallbackDimensions: { width: number; height: number };
  familyScenes: GridScene[];
  isOpen: boolean;
  sc: GridScene | null;
  state: GridState;
  visualBg: ExportBackdrop;
}

/** Manages async PNG rasterization, AbortController cancellation, and deterministic blob URL cleanup. */
export const usePngExportPreview = ({
  isOpen,
  activeTab,
  effectiveScope,
  familyScenes,
  visualBg,
  sc,
  state,
  fallbackDimensions,
}: UsePngExportPreviewParams) => {
  const [pngScale, setPngScale] = useState<number>(DEFAULT_EXPORT_SCALE);
  const [pngRetryNonce, setPngRetryNonce] = useState(0);
  const [pngResult, setPngResult] = useState<PngRenderResult>(EMPTY_PNG_RESULT);
  const activeBlobUrlRef = useRef<string>("");

  const pngRequestToken = useMemo(
    () =>
      isOpen && sc && activeTab === "png"
        ? {
            effectiveScope,
            familyScenes,
            pngScale,
            visualBg,
            state,
            sc,
            pngRetryNonce,
          }
        : null,
    [
      isOpen,
      activeTab,
      effectiveScope,
      familyScenes,
      pngScale,
      visualBg,
      state,
      sc,
      pngRetryNonce,
    ]
  );

  const replaceActiveBlobUrl = useCallback((nextUrl: string) => {
    const prevUrl = activeBlobUrlRef.current;
    activeBlobUrlRef.current = nextUrl;
    if (prevUrl) {
      revokeBlobUrl(prevUrl);
    }
  }, []);

  const resetPreviewState = useCallback(() => {
    replaceActiveBlobUrl("");
    setPngResult((prev) =>
      prev === EMPTY_PNG_RESULT ? prev : EMPTY_PNG_RESULT
    );
  }, [replaceActiveBlobUrl]);

  useEffect(() => {
    if (!pngRequestToken) {
      resetPreviewState();
      return;
    }

    const controller = new AbortController();

    const renderPreview = async () => {
      try {
        const res = await renderPngExport(
          pngRequestToken.sc,
          pngRequestToken.state,
          {
            scale: pngRequestToken.pngScale,
            transparentBackground: pngRequestToken.visualBg === "transparent",
            scope: pngRequestToken.effectiveScope,
            familyScenes:
              pngRequestToken.effectiveScope === "family"
                ? pngRequestToken.familyScenes
                : undefined,
            signal: controller.signal,
          }
        );
        if (controller.signal.aborted) {
          return;
        }
        const url = URL.createObjectURL(res.blob);
        if (controller.signal.aborted) {
          revokeBlobUrl(url);
          return;
        }
        replaceActiveBlobUrl(url);
        setPngResult({
          token: pngRequestToken,
          url,
          width: res.width,
          height: res.height,
          wasClamped: res.wasClamped,
          clampReason: res.clampReason,
          error: null,
        });
      } catch (err: unknown) {
        if (isAbortError(err, controller.signal)) {
          return;
        }
        replaceActiveBlobUrl("");
        setPngResult({
          ...EMPTY_PNG_RESULT,
          token: pngRequestToken,
          error: formatPngRenderErrorMessage(
            err,
            pngRequestToken.sc.format.unit
          ),
        });
      }
    };

    void renderPreview();

    return () => {
      controller.abort();
    };
  }, [pngRequestToken, replaceActiveBlobUrl, resetPreviewState]);

  useEffect(
    () => () => {
      replaceActiveBlobUrl("");
    },
    [replaceActiveBlobUrl]
  );

  const retryPngRender = useCallback(() => {
    replaceActiveBlobUrl("");
    setPngRetryNonce((n) => n + 1);
  }, [replaceActiveBlobUrl]);

  const isPngMatched = Boolean(
    pngRequestToken && pngResult.token === pngRequestToken
  );

  return {
    pngScale,
    setPngScale,
    pngPreviewUrl: isPngMatched ? pngResult.url : "",
    pngDimensions: isPngMatched
      ? { width: pngResult.width, height: pngResult.height }
      : fallbackDimensions,
    pngClamped: isPngMatched ? pngResult.wasClamped : false,
    pngClampReason: isPngMatched ? pngResult.clampReason : null,
    exportError: isPngMatched ? pngResult.error : null,
    isPngRendering: Boolean(pngRequestToken && !isPngMatched),
    retryPngRender,
  };
};
