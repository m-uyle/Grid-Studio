/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const VIEWPORT_PAD_PX = 10;
const OFFSET_PX = 8;
const WHITESPACE_RE = /\s+/gu;

export const normalizeText = (value: string | null | undefined): string =>
  value ? value.replace(WHITESPACE_RE, " ").trim() : "";

export const findTipTarget = (
  target: EventTarget | null
): HTMLElement | null => {
  if (!(target instanceof Element)) {
    return null;
  }
  return target.closest<HTMLElement>("[data-tooltip]");
};

export const detectPopoverMode = (): "hint" | "manual" => {
  if (typeof document === "undefined") {
    return "manual";
  }
  const probe = document.createElement("div");
  probe.popover = "hint";
  return probe.popover === "hint" ? "hint" : "manual";
};

export const isTextDuplicateOfAccessibleName = (
  trigger: HTMLElement,
  tipText: string
): boolean => {
  const normalizedTip = normalizeText(tipText);
  const ariaLabel = normalizeText(trigger.getAttribute("aria-label"));
  if (ariaLabel && ariaLabel === normalizedTip) {
    return true;
  }
  const textContent = normalizeText(trigger.textContent);
  return Boolean(textContent && textContent === normalizedTip);
};

export const positionTooltip = (
  tooltipEl: HTMLElement,
  triggerEl: HTMLElement
): void => {
  const triggerRect = triggerEl.getBoundingClientRect();
  const tipRect = tooltipEl.getBoundingClientRect();
  const spaceAbove = triggerRect.top - VIEWPORT_PAD_PX;
  const spaceBelow = window.innerHeight - triggerRect.bottom - VIEWPORT_PAD_PX;
  const fitsAbove = spaceAbove >= tipRect.height + OFFSET_PX;
  const placement = fitsAbove || spaceAbove >= spaceBelow ? "top" : "bottom";

  const anchorX = triggerRect.left + triggerRect.width / 2;
  const halfW = tipRect.width / 2;
  const minX = VIEWPORT_PAD_PX + halfW;
  const maxX = Math.max(minX, window.innerWidth - VIEWPORT_PAD_PX - halfW);
  const clampedX = Math.max(minX, Math.min(maxX, anchorX));

  const rawY =
    placement === "top"
      ? triggerRect.top - OFFSET_PX
      : triggerRect.bottom + OFFSET_PX;
  const minY =
    placement === "top" ? VIEWPORT_PAD_PX + tipRect.height : VIEWPORT_PAD_PX;
  const maxY =
    placement === "top"
      ? window.innerHeight - VIEWPORT_PAD_PX
      : Math.max(minY, window.innerHeight - VIEWPORT_PAD_PX - tipRect.height);
  const clampedY = Math.max(minY, Math.min(maxY, rawY));

  tooltipEl.style.setProperty("--tip-x", `${clampedX}px`);
  tooltipEl.style.setProperty("--tip-y", `${clampedY}px`);
  tooltipEl.classList.toggle("is-top", placement === "top");
  tooltipEl.classList.toggle("is-bottom", placement === "bottom");
};

export const safeShowPopover = (el: HTMLElement): void => {
  if (typeof el.showPopover !== "function") {
    el.classList.add("is-open");
    return;
  }
  try {
    if (!el.matches(":popover-open")) {
      el.showPopover();
    }
  } catch {
    el.classList.add("is-open");
  }
};

export const safeHidePopover = (el: HTMLElement): void => {
  el.classList.remove("is-open");
  if (typeof el.hidePopover !== "function") {
    return;
  }
  try {
    if (el.matches(":popover-open")) {
      el.hidePopover();
    }
  } catch {
    // Ignore when element is already closed or detached.
  }
};

export const createTooltipObserver = (
  el: HTMLElement,
  onTextChange: (nextText: string) => void,
  onEmpty: () => void
): MutationObserver | null => {
  if (typeof MutationObserver === "undefined") {
    return null;
  }
  const observer = new MutationObserver(() => {
    const updated = normalizeText(el.getAttribute("data-tooltip"));
    if (updated) {
      onTextChange(updated);
    } else {
      onEmpty();
    }
  });
  observer.observe(el, {
    attributeFilter: ["data-tooltip"],
    attributes: true,
  });
  return observer;
};
