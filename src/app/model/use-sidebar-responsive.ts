/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { isMobileViewport, MOBILE_MEDIA_QUERY } from "@/shared/lib";

export const useSidebarResponsive = () => {
  const [isMobile, setIsMobile] = useState(isMobileViewport);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(isMobileViewport);
  const autoCollapsedOnMobileRef = useRef(sidebarCollapsed);
  const sidebarCollapsedRef = useRef(sidebarCollapsed);
  sidebarCollapsedRef.current = sidebarCollapsed;

  const toggleSidebar = useCallback(() => {
    autoCollapsedOnMobileRef.current = false;
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const collapseSidebar = useCallback(() => {
    autoCollapsedOnMobileRef.current = false;
    setSidebarCollapsed(true);
  }, []);

  const collapseIfOpen = useCallback((): boolean => {
    if (!sidebarCollapsedRef.current) {
      autoCollapsedOnMobileRef.current = false;
      setSidebarCollapsed(true);
      return true;
    }
    return false;
  }, []);

  // Auto-collapse sidebar when crossing into mobile breakpoint and restore on return if auto-collapsed
  useEffect(() => {
    if (typeof window.matchMedia !== "function") {
      return;
    }

    const controller = new AbortController();
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleBreakpoint = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (e.matches) {
        if (!sidebarCollapsedRef.current) {
          autoCollapsedOnMobileRef.current = true;
          setSidebarCollapsed(true);
        }
      } else if (autoCollapsedOnMobileRef.current) {
        autoCollapsedOnMobileRef.current = false;
        setSidebarCollapsed(false);
      }
    };
    mq.addEventListener("change", handleBreakpoint, {
      signal: controller.signal,
    });
    return () => controller.abort();
  }, []);

  return {
    isMobile,
    sidebarCollapsed,
    toggleSidebar,
    collapseSidebar,
    collapseIfOpen,
  };
};
