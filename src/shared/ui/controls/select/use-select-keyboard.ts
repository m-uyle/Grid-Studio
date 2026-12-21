/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { SelectOption } from "./parse-select-children";

const TYPEAHEAD_RESET_MS = 500;
const PAGE_STEP = 8;

const findEnabledIndex = (
  options: readonly SelectOption[],
  startIndex: number,
  step: 1 | -1
): number => {
  let idx = startIndex;
  while (idx >= 0 && idx < options.length) {
    if (!options[idx]?.disabled) {
      return idx;
    }
    idx += step;
  }
  return -1;
};

const findPagedIndex = (
  options: readonly SelectOption[],
  currentIndex: number,
  delta: number
): number => {
  if (options.length === 0) {
    return -1;
  }
  const base = Math.max(0, currentIndex);
  const clamped = Math.max(0, Math.min(options.length - 1, base + delta));
  const step: 1 | -1 = delta >= 0 ? 1 : -1;
  const candidate = findEnabledIndex(options, clamped, step);
  if (candidate >= 0) {
    return candidate;
  }
  const fallback = findEnabledIndex(options, clamped, step === 1 ? -1 : 1);
  return fallback >= 0 ? fallback : currentIndex;
};

const findTypeaheadMatch = (
  options: readonly SelectOption[],
  query: string,
  startIndex: number
): number => {
  const normalizedQuery = query.toLowerCase();
  const fromCurrent = options.findIndex(
    (opt, idx) =>
      idx >= startIndex &&
      !opt.disabled &&
      opt.label.toLowerCase().startsWith(normalizedQuery)
  );
  if (fromCurrent >= 0) {
    return fromCurrent;
  }
  return options.findIndex(
    (opt) =>
      !opt.disabled && opt.label.toLowerCase().startsWith(normalizedQuery)
  );
};

const isRepeatedSingleChar = (query: string): boolean => {
  if (query.length < 2) {
    return false;
  }
  const [first] = query;
  for (const ch of query) {
    if (ch !== first) {
      return false;
    }
  }
  return true;
};

const CLOSED_OPEN_KEYS = new Set(["ArrowDown", "ArrowUp", "Enter", " "]);

const isPrintableTypeaheadKey = (e: React.KeyboardEvent): boolean =>
  e.key.length === 1 &&
  !e.metaKey &&
  !e.ctrlKey &&
  !e.altKey &&
  !e.nativeEvent.isComposing;

interface UseSelectKeyboardOptions {
  disabled: boolean;
  flatOptions: readonly SelectOption[];
  highlightedIndex: number;
  isOpen: boolean;
  onClose: (restoreFocus?: boolean) => void;
  onOpen: () => void;
  onSelect: (value: string) => void;
  setHighlightedIndex: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * Manages combobox/listbox keyboard navigation (Arrow, Page, Home/End, Enter/Space,
 * Escape, Tab) and debounced typeahead search.
 */
export const useSelectKeyboard = (options: UseSelectKeyboardOptions) => {
  const { disabled, isOpen } = options;
  // Keep latest props in a ref so handleKeyDown maintains a stable identity.
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const typeBufferRef = useRef<string>("");
  const typeTimerRef = useRef<number | null>(null);

  const clearTypeahead = useCallback(() => {
    typeBufferRef.current = "";
    if (typeTimerRef.current !== null) {
      window.clearTimeout(typeTimerRef.current);
      typeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (disabled || !isOpen) {
      clearTypeahead();
    }
  }, [disabled, isOpen, clearTypeahead]);

  useEffect(() => () => clearTypeahead(), [clearTypeahead]);

  const handleTypeaheadChar = useCallback((key: string) => {
    if (typeTimerRef.current !== null) {
      window.clearTimeout(typeTimerRef.current);
    }
    typeBufferRef.current += key.toLowerCase();
    typeTimerRef.current = window.setTimeout(() => {
      typeBufferRef.current = "";
      typeTimerRef.current = null;
    }, TYPEAHEAD_RESET_MS);

    const { flatOptions, highlightedIndex, setHighlightedIndex } =
      optionsRef.current;
    const query = typeBufferRef.current;
    const startIndex =
      query.length === 1 ? highlightedIndex + 1 : Math.max(0, highlightedIndex);

    let found = findTypeaheadMatch(flatOptions, query, startIndex);
    if (found < 0 && isRepeatedSingleChar(query)) {
      found = findTypeaheadMatch(
        flatOptions,
        query[0] ?? "",
        highlightedIndex + 1
      );
    }
    if (found >= 0) {
      setHighlightedIndex(found);
    }
  }, []);

  const handleNavigationKey = useCallback(
    (key: string): boolean => {
      const { flatOptions, setHighlightedIndex } = optionsRef.current;
      switch (key) {
        case "ArrowDown":
          clearTypeahead();
          setHighlightedIndex((prev) => {
            const next = findEnabledIndex(flatOptions, prev + 1, 1);
            return next >= 0 ? next : prev;
          });
          return true;
        case "ArrowUp":
          clearTypeahead();
          setHighlightedIndex((prev) => {
            const next = findEnabledIndex(flatOptions, prev - 1, -1);
            return next >= 0 ? next : prev;
          });
          return true;
        case "PageDown":
          clearTypeahead();
          setHighlightedIndex((prev) =>
            findPagedIndex(flatOptions, prev, PAGE_STEP)
          );
          return true;
        case "PageUp":
          clearTypeahead();
          setHighlightedIndex((prev) =>
            findPagedIndex(flatOptions, prev, -PAGE_STEP)
          );
          return true;
        case "Home": {
          clearTypeahead();
          const firstIdx = findEnabledIndex(flatOptions, 0, 1);
          if (firstIdx >= 0) {
            setHighlightedIndex(firstIdx);
          }
          return true;
        }
        case "End": {
          clearTypeahead();
          const lastIdx = findEnabledIndex(
            flatOptions,
            flatOptions.length - 1,
            -1
          );
          if (lastIdx >= 0) {
            setHighlightedIndex(lastIdx);
          }
          return true;
        }
        default:
          return false;
      }
    },
    [clearTypeahead]
  );

  const commitHighlighted = useCallback(() => {
    const { flatOptions, highlightedIndex, onSelect } = optionsRef.current;
    const opt = flatOptions[highlightedIndex];
    if (opt && !opt.disabled) {
      onSelect(opt.value);
    }
  }, []);

  const handleOpenKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const { onClose } = optionsRef.current;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose(true);
        return;
      }
      if (e.key === "Tab") {
        onClose(false);
        return;
      }
      if (handleNavigationKey(e.key)) {
        e.preventDefault();
        return;
      }
      if (
        e.key === "Enter" ||
        (e.key === " " && typeBufferRef.current.length === 0)
      ) {
        e.preventDefault();
        commitHighlighted();
        return;
      }
      if (isPrintableTypeaheadKey(e)) {
        if (e.key === " ") {
          e.preventDefault();
        }
        handleTypeaheadChar(e.key);
      }
    },
    [handleNavigationKey, commitHighlighted, handleTypeaheadChar]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const {
        disabled: isDisabled,
        isOpen: menuOpen,
        onOpen,
      } = optionsRef.current;
      if (isDisabled) {
        return;
      }
      if (!menuOpen) {
        if (CLOSED_OPEN_KEYS.has(e.key)) {
          e.preventDefault();
          onOpen();
        }
        return;
      }
      handleOpenKeyDown(e);
    },
    [handleOpenKeyDown]
  );

  return { handleKeyDown };
};
