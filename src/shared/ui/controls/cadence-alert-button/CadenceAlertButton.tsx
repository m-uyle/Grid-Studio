/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { Button } from "../button/Button";

export interface CadenceAlertButtonProps {
  ariaLabel: string;
  canSnap: boolean;
  lockedTooltip: string;
  offTooltip: string;
  onSnap: () => void;
}

/** Nested header action button shown when a panel's values drift off the active spatial cadence. */
export const CadenceAlertButton = ({
  ariaLabel,
  canSnap,
  lockedTooltip,
  offTooltip,
  onSnap,
}: CadenceAlertButtonProps) => (
  <Button
    aria-label={ariaLabel}
    data-tooltip={canSnap ? offTooltip : lockedTooltip}
    disabled={!canSnap}
    isNested
    onClick={onSnap}
    size="xs"
    variant="ghost-danger"
  >
    Unit alert!
  </Button>
);
