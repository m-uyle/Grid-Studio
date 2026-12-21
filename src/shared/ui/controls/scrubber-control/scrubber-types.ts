/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { RefObject } from "react";

/**
 * Callback fired during scrubbing (isCommit = false) or when a value is finalized (isCommit = true).
 */
type ScrubberChangeHandler = (value: number, isCommit: boolean) => void;

/**
 * Shared numeric range and change contract for scrubber components and hooks.
 */
export interface ScrubberNumericBase {
  readonly max: number;
  readonly min: number;
  readonly onChange: ScrubberChangeHandler;
  readonly value: number;
}

/**
 * Numeric scrubber contract with a required step increment.
 */
export interface ScrubberSteppedBase extends ScrubberNumericBase {
  readonly step: number;
}

/**
 * Shared options contract for scrubber interaction hooks (`useScrubberDrag`, `useScrubberKeyboard`).
 */
export interface ScrubberInteractionBase extends ScrubberSteppedBase {
  readonly currentValRef: RefObject<number>;
  readonly isEditing: boolean;
  readonly isLocked: boolean;
  readonly onOpenEdit: () => void;
}
