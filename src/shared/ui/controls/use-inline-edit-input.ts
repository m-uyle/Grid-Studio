/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type CompositionEvent,
  type FocusEvent,
  type KeyboardEvent,
  useCallback,
  useRef,
} from "react";

const IME_COMPOSITION_WINDOW_MS = 50;

interface UseInlineEditInputOptions {
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
  onCancel: () => void;
  onCommit: (restoreFocus: boolean) => void;
  onCompositionEnd?: (e: CompositionEvent<HTMLInputElement>) => void;
  onFocus?: (e: FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
  stopEscapeAndEnterPropagation?: boolean;
}

/**
 * Shared IME-safe inline-edit input behavior (single-settlement guard,
 * WebKit bug 165004 composition window, select-on-focus, Enter/Escape handling).
 */
export const useInlineEditInput = ({
  onBlur,
  onCancel,
  onCommit,
  onCompositionEnd,
  onFocus,
  onKeyDown,
  stopEscapeAndEnterPropagation = false,
}: UseInlineEditInputOptions) => {
  // Why: Enter/Escape triggers unmount, which fires onBlur before React removes
  // the node; this guard ensures exactly one terminal callback runs.
  const settledRef = useRef<boolean>(false);
  // Why: Safari (WebKit bug 165004) can dispatch compositionend before the
  // confirming Enter keydown, resetting isComposing to false.
  const lastCompositionEndAtRef = useRef<number | null>(null);

  const settle = useCallback((action: () => void) => {
    if (settledRef.current) {
      return;
    }
    settledRef.current = true;
    action();
  }, []);

  const handleFocus = useCallback(
    (e: FocusEvent<HTMLInputElement>) => {
      e.currentTarget.select();
      onFocus?.(e);
    },
    [onFocus]
  );

  const handleBlur = useCallback(
    (e: FocusEvent<HTMLInputElement>) => {
      settle(() => onCommit(false));
      onBlur?.(e);
    },
    [onBlur, onCommit, settle]
  );

  const handleCompositionEnd = useCallback(
    (e: CompositionEvent<HTMLInputElement>) => {
      lastCompositionEndAtRef.current = e.timeStamp;
      onCompositionEnd?.(e);
    },
    [onCompositionEnd]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) {
        return;
      }

      if (e.key === "Enter") {
        const isWithinCompositionWindow =
          lastCompositionEndAtRef.current !== null &&
          Math.abs(e.timeStamp - lastCompositionEndAtRef.current) <
            IME_COMPOSITION_WINDOW_MS;
        if (e.nativeEvent.isComposing || isWithinCompositionWindow) {
          return;
        }
        e.preventDefault();
        if (stopEscapeAndEnterPropagation) {
          e.stopPropagation();
        }
        settle(() => onCommit(true));
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (stopEscapeAndEnterPropagation) {
          e.stopPropagation();
        }
        settle(onCancel);
      }
    },
    [onCancel, onCommit, onKeyDown, settle, stopEscapeAndEnterPropagation]
  );

  return {
    handleBlur,
    handleCompositionEnd,
    handleFocus,
    handleKeyDown,
  };
};
