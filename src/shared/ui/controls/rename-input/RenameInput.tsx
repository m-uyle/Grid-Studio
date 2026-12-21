/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type ChangeEvent,
  type ComponentPropsWithRef,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { useInlineEditInput } from "../use-inline-edit-input";
import "./RenameInput.css";

export interface RenameInputProps
  extends Omit<ComponentPropsWithRef<"input">, "onChange" | "type" | "value"> {
  onCancel: () => void;
  onChange: (value: string) => void;
  onCommit: () => void;
  onRestoreFocus?: () => void;
  value: string;
}

export const RenameInput = ({
  "aria-label": ariaLabel = "Rename item",
  autoComplete = "off",
  className,
  onBlur,
  onCancel,
  onChange,
  onCommit,
  onCompositionEnd,
  onFocus,
  onKeyDown,
  onRestoreFocus,
  ref,
  spellCheck = false,
  value,
  ...rest
}: RenameInputProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    },
    [ref]
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleCommit = useCallback(
    (restoreFocus: boolean) => {
      onCommit();
      if (restoreFocus) {
        onRestoreFocus?.();
      }
    },
    [onCommit, onRestoreFocus]
  );

  const handleCancel = useCallback(() => {
    onCancel();
    onRestoreFocus?.();
  }, [onCancel, onRestoreFocus]);

  const { handleBlur, handleCompositionEnd, handleFocus, handleKeyDown } =
    useInlineEditInput({
      onBlur,
      onCancel: handleCancel,
      onCommit: handleCommit,
      onCompositionEnd,
      onFocus,
      onKeyDown,
    });

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const mergedClassName = className
    ? `ui-inline-input ui-rename-input ${className}`
    : "ui-inline-input ui-rename-input";

  return (
    <input
      {...rest}
      aria-label={ariaLabel}
      autoComplete={autoComplete}
      className={mergedClassName}
      onBlur={handleBlur}
      onChange={handleChange}
      onCompositionEnd={handleCompositionEnd}
      onFocus={handleFocus}
      onKeyDown={handleKeyDown}
      ref={setInputRef}
      spellCheck={spellCheck}
      type="text"
      value={value}
    />
  );
};
