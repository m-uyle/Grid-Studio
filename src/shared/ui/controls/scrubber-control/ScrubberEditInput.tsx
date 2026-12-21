/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type ChangeEvent, useCallback, useState } from "react";
import { useInlineEditInput } from "../use-inline-edit-input";
import { parseAndSnapEditValue } from "./scrubber-math";
import type { ScrubberSteppedBase } from "./scrubber-types";

interface ScrubberEditInputProps extends ScrubberSteppedBase {
  ariaLabel?: string;
  onClose: (restoreFocus?: boolean) => void;
  onSnapAdjust?: (entered: number, snapped: number) => void;
}

/**
 * Inline numeric editor for `ScrubberControl`, supporting IME-safe Enter commit and Escape cancel.
 */
export const ScrubberEditInput = ({
  value,
  min,
  max,
  step,
  ariaLabel,
  onChange,
  onSnapAdjust,
  onClose,
}: ScrubberEditInputProps) => {
  const [editValue, setEditValue] = useState(() => String(value));

  const focusInputRef = useCallback((node: HTMLInputElement | null) => {
    node?.focus();
  }, []);

  const handleCommit = useCallback(
    (restoreFocus: boolean) => {
      onClose(restoreFocus);
      const result = parseAndSnapEditValue(editValue, min, max, step);
      if (!result) {
        return;
      }
      if (onSnapAdjust && result.didSnap) {
        onSnapAdjust(result.bounded, result.clamped);
      }
      if (result.clamped !== value) {
        onChange(result.clamped, true);
      }
    },
    [editValue, max, min, onChange, onClose, onSnapAdjust, step, value]
  );

  const handleCancel = useCallback(() => {
    onClose(true);
  }, [onClose]);

  const { handleBlur, handleCompositionEnd, handleFocus, handleKeyDown } =
    useInlineEditInput({
      onCancel: handleCancel,
      onCommit: handleCommit,
      stopEscapeAndEnterPropagation: true,
    });

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setEditValue(e.target.value);
  }, []);

  return (
    <input
      aria-label={ariaLabel ? `${ariaLabel} value` : "Edit value"}
      autoComplete="off"
      className="ui-inline-input scrubber-edit-input"
      inputMode="decimal"
      onBlur={handleBlur}
      onChange={handleChange}
      onCompositionEnd={handleCompositionEnd}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      ref={focusInputRef}
      spellCheck={false}
      type="text"
      value={editValue}
    />
  );
};
