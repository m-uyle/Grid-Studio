/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type React from "react";
import { useCallback, useMemo, useRef } from "react";
import {
  type FormatPreset,
  getFormat,
  getShortFormatName,
} from "@/entities/grid";
import { CloseIcon } from "@/shared/icons";
import type { FormatBarState } from "../model/format-bar-state";
import "./FormatTabList.css";

interface FormatTabListProps {
  onRequestRemove: (fid: string) => void;
  onSelectFormat: (fid: string) => void;
  pool: readonly FormatPreset[];
  state: FormatBarState;
  tabsCompact: boolean;
  tabsCompressed: boolean;
}

const resolveTabTargetIndex = (
  key: string,
  idx: number,
  length: number
): number | null => {
  if (key === "ArrowRight") {
    return (idx + 1) % length;
  }
  if (key === "ArrowLeft") {
    return (idx - 1 + length) % length;
  }
  if (key === "Home") {
    return 0;
  }
  if (key === "End") {
    return length - 1;
  }
  return null;
};

/**
 * Workspace format tab strip with roving-tabindex keyboard navigation.
 */
export const FormatTabList: React.FC<FormatTabListProps> = ({
  state,
  pool,
  tabsCompressed,
  tabsCompact,
  onSelectFormat,
  onRequestRemove,
}) => {
  const formatTabListRef = useRef<HTMLDivElement>(null);

  const visibleTabs = useMemo(
    () =>
      state.familyFormatIds
        .map((fid) => ({ fid, fmt: pool.find((f) => f.id === fid) }))
        .filter((entry): entry is { fid: string; fmt: FormatPreset } =>
          Boolean(entry.fmt)
        ),
    [state.familyFormatIds, pool]
  );

  const handleSelectTabClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const { fid } = e.currentTarget.dataset;
      if (fid) {
        onSelectFormat(fid);
      }
    },
    [onSelectFormat]
  );

  const handleRemoveFormatClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      const { fid } = e.currentTarget.dataset;
      if (fid) {
        onRequestRemove(fid);
      }
    },
    [onRequestRemove]
  );

  const handleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        state.familyFormatIds.length > 1
      ) {
        const { fid } = e.currentTarget.dataset;
        if (fid) {
          e.preventDefault();
          onRequestRemove(fid);
        }
        return;
      }
      const idx = Number(e.currentTarget.dataset.idx);
      if (!Number.isFinite(idx)) {
        return;
      }
      const tabs = Array.from(
        formatTabListRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="tab"]'
        ) ?? []
      );
      if (tabs.length === 0) {
        return;
      }
      const targetIdx = resolveTabTargetIndex(e.key, idx, tabs.length);
      if (targetIdx === null) {
        return;
      }
      e.preventDefault();
      const nextTab = tabs[targetIdx];
      const nextFid = nextTab?.dataset.fid;
      if (nextFid) {
        onSelectFormat(nextFid);
      }
      nextTab?.focus();
    },
    [onRequestRemove, onSelectFormat, state.familyFormatIds.length]
  );

  const listClassName = [
    "format-tab-list",
    tabsCompressed ? "is-compressed" : "",
    tabsCompact ? "is-compact" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      aria-label="Workspace formats"
      className={listClassName}
      id="formatTabList"
      ref={formatTabListRef}
      role="tablist"
    >
      {visibleTabs.map(({ fid, fmt }, idx) => {
        const effectiveFmt = getFormat(state, fid);
        const isActive = fid === state.formatId;
        const shortName = getShortFormatName(fmt.name);
        const itemClassName = [
          "format-tab-item",
          isActive ? "active" : "",
          visibleTabs.length === 1 ? "is-single" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div className={itemClassName} key={fid} role="presentation">
            <button
              aria-selected={isActive}
              className="format-tab-trigger"
              data-fid={fid}
              data-idx={idx}
              onClick={handleSelectTabClick}
              onKeyDown={handleTabKeyDown}
              role="tab"
              tabIndex={isActive ? 0 : -1}
              type="button"
            >
              <span className="ui-truncate">{shortName}</span>
              <span className="format-tab-meta">
                {effectiveFmt.width}×{effectiveFmt.height}
              </span>
            </button>
            {state.familyFormatIds.length > 1 ? (
              <button
                aria-label={`Remove ${shortName} tab`}
                className="format-remove-btn format-tab-remove"
                data-fid={fid}
                onClick={handleRemoveFormatClick}
                tabIndex={-1}
                type="button"
              >
                <CloseIcon size="0.75rem" />
              </button>
            ) : null}
            {isActive && idx > 0 ? (
              <span aria-hidden="true" className="format-tab-fillet is-left" />
            ) : null}
            {isActive ? (
              <span aria-hidden="true" className="format-tab-fillet is-right" />
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
