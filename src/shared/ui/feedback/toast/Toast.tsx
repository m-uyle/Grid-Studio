/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useId, useRef } from "react";
import { CloseIcon } from "../../../icons";
import { SUPPORTS_ARIA_NOTIFY, SUPPORTS_POPOVER } from "../../../lib";
import type { ToastPayload } from "../../../lib/toast";
import "./Toast.css";

const DEFAULT_DISMISS_LABEL = "Dismiss notification";
const DEFAULT_REGION_LABEL = "Notifications";
const ACTIONS_AVAILABLE_SUFFIX = ". Actions available";

export interface ToastProps {
  className?: string;
  dismissLabel?: string;
  id?: string;
  onDismiss: () => void;
  onPause?: () => void;
  onResume?: () => void;
  regionLabel?: string;
  toast: ToastPayload | null;
}

type AriaNotifyElement = HTMLElement & {
  ariaNotify?: (
    announcement: string,
    options?: { priority?: "high" | "normal" }
  ) => void;
};

const showPopoverSafe = (el: HTMLDivElement): void => {
  if (!(SUPPORTS_POPOVER && typeof el.showPopover === "function")) {
    return;
  }
  try {
    if (!el.matches(":popover-open")) {
      el.showPopover();
    }
  } catch {
    // Ignore if element is not in a popover-ready state
  }
};

const hidePopoverSafe = (el: HTMLDivElement): void => {
  if (!(SUPPORTS_POPOVER && typeof el.hidePopover === "function")) {
    return;
  }
  try {
    if (el.matches(":popover-open")) {
      el.hidePopover();
    }
  } catch {
    // Ignore if already hidden
  }
};

const announceToast = (el: HTMLDivElement, toast: ToastPayload): void => {
  if (!SUPPORTS_ARIA_NOTIFY) {
    return;
  }
  const notifyEl = el as AriaNotifyElement;
  const suffix = toast.action ? ACTIONS_AVAILABLE_SUFFIX : "";
  notifyEl.ariaNotify?.(`${toast.message}${suffix}`, {
    priority: toast.variant === "error" ? "high" : "normal",
  });
};

export const Toast = ({
  toast,
  onDismiss,
  onPause,
  onResume,
  className = "",
  id,
  dismissLabel = DEFAULT_DISMISS_LABEL,
  regionLabel = DEFAULT_REGION_LABEL,
}: ToastProps) => {
  const generatedId = useId();
  const resolvedId = id ?? generatedId;
  const toastRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const timerCallbacksRef = useRef({ onPause, onResume });
  const isError = toast?.variant === "error";

  useEffect(() => {
    timerCallbacksRef.current = { onPause, onResume };
  }, [onPause, onResume]);

  const restoreFocusIfNeeded = useCallback(() => {
    const el = toastRef.current;
    const prev = previousFocusRef.current;
    if (el?.contains(document.activeElement) && prev?.isConnected) {
      prev.focus();
    }
    previousFocusRef.current = null;
  }, []);

  useEffect(() => {
    const el = toastRef.current;
    if (!el) {
      return;
    }
    if (toast) {
      showPopoverSafe(el);
      announceToast(el, toast);
    } else {
      restoreFocusIfNeeded();
      hidePopoverSafe(el);
    }
  }, [restoreFocusIfNeeded, toast]);

  useEffect(() => {
    const el = toastRef.current;
    if (!el) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;

    el.addEventListener(
      "mouseenter",
      () => {
        timerCallbacksRef.current.onPause?.();
      },
      { signal }
    );
    el.addEventListener(
      "mouseleave",
      () => {
        timerCallbacksRef.current.onResume?.();
      },
      { signal }
    );
    el.addEventListener(
      "focusin",
      (event: FocusEvent) => {
        if (
          !el.contains(event.relatedTarget as Node | null) &&
          event.relatedTarget instanceof HTMLElement
        ) {
          previousFocusRef.current = event.relatedTarget;
        }
        timerCallbacksRef.current.onPause?.();
      },
      { signal }
    );
    el.addEventListener(
      "focusout",
      (event: FocusEvent) => {
        if (!el.contains(event.relatedTarget as Node | null)) {
          timerCallbacksRef.current.onResume?.();
        }
      },
      { signal }
    );

    return () => {
      controller.abort();
    };
  }, []);

  const handleDismiss = useCallback(() => {
    restoreFocusIfNeeded();
    onDismiss();
  }, [onDismiss, restoreFocusIfNeeded]);

  const handleActionClick = useCallback(() => {
    const cb = toast?.action?.onClick;
    restoreFocusIfNeeded();
    onDismiss();
    cb?.();
  }, [onDismiss, restoreFocusIfNeeded, toast]);

  let ariaLiveValue: "assertive" | "polite" | undefined;
  let roleValue: "alert" | "status" | undefined;
  if (!SUPPORTS_ARIA_NOTIFY) {
    ariaLiveValue = isError ? "assertive" : "polite";
    roleValue = isError ? "alert" : "status";
  }

  const toastClassNames = [
    "ui-toast",
    toast ? "show" : "",
    isError ? "is-error" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section aria-label={regionLabel} className="ui-toast-region">
      <div
        aria-atomic="true"
        aria-live={ariaLiveValue}
        className={toastClassNames}
        id={resolvedId}
        popover="manual"
        ref={toastRef}
        role={roleValue}
      >
        <span className="ui-toast-msg">{toast?.message ?? ""}</span>
        {toast?.action ? (
          <button
            className="ui-toast-action"
            onClick={handleActionClick}
            type="button"
          >
            {toast.action.label}
          </button>
        ) : null}
        {toast ? (
          <button
            aria-label={dismissLabel}
            className="ui-toast-close"
            onClick={handleDismiss}
            popoverTarget={resolvedId}
            popoverTargetAction="hide"
            type="button"
          >
            <CloseIcon size="xs" />
          </button>
        ) : null}
      </div>
    </section>
  );
};

Toast.displayName = "Toast";
