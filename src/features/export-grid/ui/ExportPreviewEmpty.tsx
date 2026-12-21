/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { ImageIcon } from "@/shared/icons";
import { EmptyState } from "@/shared/ui";

interface ExportPreviewEmptyProps {
  description: string;
}

/** Shared empty-state placeholder for visual PNG and SVG export previews. */
export const ExportPreviewEmpty = ({
  description,
}: ExportPreviewEmptyProps) => (
  <EmptyState
    description={description}
    icon={<ImageIcon size="lg" />}
    role="status"
    title="No Preview Available"
  />
);
