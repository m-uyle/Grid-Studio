/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type RefObject, useLayoutEffect, useState } from "react";
import { getRootFontSize } from "@/shared/lib";

const MIN_TAB_AREA_PX = 80;
const FALLBACK_ADD_WRAP_REM = 2.5;
const TAB_AREA_GUTTER_REM = 2.5;
const COMPRESSED_TAB_WIDTH_REM = 13.5;
const COMPACT_TAB_WIDTH_REM = 7.5;

interface UseTabCompressionOptions {
  actionsRef: RefObject<HTMLDivElement | null>;
  addBtnWrapRef: RefObject<HTMLDivElement | null>;
  tabCount: number;
  topBarRef: RefObject<HTMLDivElement | null>;
}

interface TabCompressionState {
  tabsCompact: boolean;
  tabsCompressed: boolean;
  tabsOverflow: boolean;
}

/**
 * Observes the top bar width and computes adaptive tab compression tiers.
 */
export const useTabCompression = ({
  topBarRef,
  addBtnWrapRef,
  actionsRef,
  tabCount,
}: UseTabCompressionOptions): TabCompressionState => {
  const [tabsCompressed, setTabsCompressed] = useState(false);
  const [tabsCompact, setTabsCompact] = useState(false);

  useLayoutEffect(() => {
    const updateCompression = () => {
      const topBarEl = topBarRef.current;
      if (!topBarEl || tabCount <= 1) {
        setTabsCompressed(false);
        setTabsCompact(false);
        return;
      }

      const rootFs = getRootFontSize();
      const addW =
        addBtnWrapRef.current?.offsetWidth || FALLBACK_ADD_WRAP_REM * rootFs;
      const actionsW = actionsRef.current?.offsetWidth || 0;
      const availForTabs = Math.max(
        MIN_TAB_AREA_PX,
        topBarEl.clientWidth - actionsW - addW - TAB_AREA_GUTTER_REM * rootFs
      );
      const perTabW = availForTabs / tabCount;

      setTabsCompressed(perTabW < COMPRESSED_TAB_WIDTH_REM * rootFs);
      setTabsCompact(perTabW < COMPACT_TAB_WIDTH_REM * rootFs);
    };

    updateCompression();
    const ro = new ResizeObserver(updateCompression);
    if (topBarRef.current) {
      ro.observe(topBarRef.current);
    }

    return () => {
      ro.disconnect();
    };
  }, [tabCount, topBarRef, addBtnWrapRef, actionsRef]);

  return {
    tabsCompressed,
    tabsCompact,
    tabsOverflow: tabsCompressed,
  };
};
