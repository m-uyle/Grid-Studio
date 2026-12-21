/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type RefObject, useCallback, useRef, useState } from "react";

export interface UseInlineRenameOptions {
  activeId: string | undefined;
  onCommit: (id: string, nextName: string) => void;
}

export interface UseInlineRenameResult {
  cancelRename: () => void;
  commitRename: () => void;
  isRenaming: boolean;
  renameDraft: string;
  resetRename: () => void;
  restoreSelectorFocus: () => void;
  selectorRowRef: RefObject<HTMLDivElement | null>;
  setRenameDraft: (value: string) => void;
  startRename: (id: string, initialName: string) => void;
}

/**
 * Manages inline preset rename draft state and keyboard focus restoration.
 */
export const useInlineRename = ({
  activeId,
  onCommit,
}: UseInlineRenameOptions): UseInlineRenameResult => {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const selectorRowRef = useRef<HTMLDivElement | null>(null);

  const isRenaming = Boolean(renamingId && activeId && renamingId === activeId);

  const startRename = useCallback((id: string, initialName: string) => {
    setRenameDraft(initialName);
    setRenamingId(id);
  }, []);

  const commitRename = useCallback(() => {
    const trimmed = renameDraft.trim();
    if (activeId && trimmed) {
      onCommit(activeId, trimmed);
    }
    setRenamingId(null);
  }, [activeId, onCommit, renameDraft]);

  const cancelRename = useCallback(() => {
    setRenamingId(null);
  }, []);

  const resetRename = useCallback(() => {
    setRenamingId(null);
  }, []);

  const restoreSelectorFocus = useCallback(() => {
    requestAnimationFrame(() => {
      selectorRowRef.current
        ?.querySelector<HTMLElement>(".ui-select-trigger, button, [tabindex]")
        ?.focus();
    });
  }, []);

  return {
    cancelRename,
    commitRename,
    isRenaming,
    renameDraft,
    resetRename,
    restoreSelectorFocus,
    selectorRowRef,
    setRenameDraft,
    startRename,
  };
};
