/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  SUPPORTS_ANCHOR_POSITIONING,
  SUPPORTS_POPOVER,
  SUPPORTS_SCROLL_TIMELINE,
} from "../../../lib";
import "./DropdownMenu.css";

const SCROLL_EDGE_THRESHOLD_PX = 3;

export interface DropdownMenuProps extends ComponentPropsWithoutRef<"div"> {
  anchorElement?: HTMLElement | null;
  anchorRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
  popover?: "auto" | "manual";
  ref?: Ref<HTMLDivElement>;
}

type PopoverElement = HTMLDivElement & {
  showPopover: (options?: { source?: HTMLElement }) => void;
};

export const DropdownMenu = ({
  anchorElement,
  anchorRef,
  ref,
  className = "",
  children,
  popover = "manual",
  ...rest
}: DropdownMenuProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scrollEdges, setScrollEdges] = useState<{
    top: boolean;
    bottom: boolean;
  }>({
    top: false,
    bottom: false,
  });

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      return;
    }
    const maxScroll = el.scrollHeight - el.clientHeight;
    const nextTop = el.scrollTop > SCROLL_EDGE_THRESHOLD_PX;
    const nextBottom =
      maxScroll > SCROLL_EDGE_THRESHOLD_PX &&
      el.scrollTop < maxScroll - SCROLL_EDGE_THRESHOLD_PX;
    setScrollEdges((prev) =>
      prev.top === nextTop && prev.bottom === nextBottom
        ? prev
        : { top: nextTop, bottom: nextBottom }
    );
  }, []);

  useEffect(() => {
    if (SUPPORTS_SCROLL_TIMELINE) {
      return;
    }

    let rafId = window.requestAnimationFrame(updateScrollEdges);
    const el = scrollRef.current;
    if (!el) {
      return () => window.cancelAnimationFrame(rafId);
    }

    const scheduleUpdate = () => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(updateScrollEdges);
    };

    const ro = new ResizeObserver(scheduleUpdate);
    ro.observe(el);

    const mo = new MutationObserver(scheduleUpdate);
    mo.observe(el, { childList: true, subtree: true });

    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [updateScrollEdges]);

  // Activate Top Layer via native Popover API on mount when conditionally rendered
  useEffect(() => {
    const el = innerRef.current;
    if (!(el && SUPPORTS_POPOVER && popover)) {
      return;
    }
    const anchor = anchorElement ?? anchorRef?.current ?? null;
    try {
      if (!el.matches(":popover-open")) {
        if (anchor) {
          (el as PopoverElement).showPopover({ source: anchor });
        } else {
          el.showPopover();
        }
      }
    } catch {
      // Popover may already be open, disconnected during rapid toggle, or reject { source }
      try {
        if (!el.matches(":popover-open")) {
          el.showPopover();
        }
      } catch {
        // Ignore if element cannot enter top layer in current DOM state
      }
    }
  }, [anchorElement, anchorRef, popover]);

  const setMenuRef = useCallback(
    (node: HTMLDivElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && "current" in ref) {
        ref.current = node;
      }
    },
    [ref]
  );

  const menuClassName = [
    "ui-dropdown-menu",
    SUPPORTS_POPOVER ? "" : "is-open",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const scrollClassName = [
    "ui-dropdown-scroll",
    !SUPPORTS_SCROLL_TIMELINE && scrollEdges.top ? "fade-top" : "",
    !SUPPORTS_SCROLL_TIMELINE && scrollEdges.bottom ? "fade-bottom" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={menuClassName}
      data-anchored={
        (anchorElement || anchorRef) && SUPPORTS_ANCHOR_POSITIONING
          ? "true"
          : undefined
      }
      data-ui-overlay="menu"
      popover={popover}
      ref={setMenuRef}
      {...rest}
    >
      <div
        className={scrollClassName}
        onScroll={SUPPORTS_SCROLL_TIMELINE ? undefined : updateScrollEdges}
        ref={scrollRef}
      >
        {children}
      </div>
    </div>
  );
};

DropdownMenu.displayName = "DropdownMenu";
