/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useEffect, useState } from "react";
import { getRemScale } from "./dom";

/**
 * Subscribes to root font-size changes (`<html>`) and returns the current
 * rem scale relative to 16px.
 */
export const useRemScale = (): number => {
  const [remScale, setRemScale] = useState(() => getRemScale());

  useEffect(() => {
    const syncRemScale = () => {
      const next = getRemScale();
      setRemScale((prev) => (prev === next ? prev : next));
    };

    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(syncRemScale);
    observer?.observe(document.documentElement);
    window.addEventListener("resize", syncRemScale);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", syncRemScale);
    };
  }, []);

  return remScale;
};
