/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useEffect } from "react";

const handleBeforeUnload = (e: BeforeUnloadEvent): void => {
  e.preventDefault();
};

/**
 * Warns before closing the tab when an in-memory reference image overlay is active.
 */
export const useUnsavedReferenceGuard = (
  hasUnsavedReferenceImage: boolean
): void => {
  useEffect(() => {
    if (!hasUnsavedReferenceImage) {
      return;
    }

    const controller = new AbortController();
    window.addEventListener("beforeunload", handleBeforeUnload, {
      signal: controller.signal,
    });

    return () => controller.abort();
  }, [hasUnsavedReferenceImage]);
};
