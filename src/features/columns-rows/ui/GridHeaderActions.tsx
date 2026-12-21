/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { AlertIcon } from "@/shared/icons";
import { Button } from "@/shared/ui";

export interface GridHeaderActionsProps {
  hasDegraded: boolean;
  hasSubpixel: boolean;
  isMarginsLocked: boolean;
  onShowDiagnostics: () => void;
  onSnapSubpixel: () => void;
}

/** Header action buttons for lattice constraint warnings and subpixel snapping. */
export const GridHeaderActions = ({
  hasDegraded,
  hasSubpixel,
  isMarginsLocked,
  onShowDiagnostics,
  onSnapSubpixel,
}: GridHeaderActionsProps) => (
  <>
    {hasDegraded ? (
      <Button
        aria-label="Lattice solver constraint warning"
        icon={<AlertIcon size="xs" />}
        isNested
        onClick={onShowDiagnostics}
        size="xs"
        variant="ghost-danger"
      >
        Constrained
      </Button>
    ) : null}
    {hasSubpixel ? (
      <Button
        aria-label="Snap columns to whole units"
        data-tooltip="Absorb fractional column remainder into horizontal margins"
        disabled={isMarginsLocked}
        isNested
        onClick={onSnapSubpixel}
        size="xs"
        variant="ghost-danger"
      >
        Subpixel alert!
      </Button>
    ) : null}
  </>
);
