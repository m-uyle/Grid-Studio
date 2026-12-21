/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type GridScene, r2 } from "@/entities/grid";

export type MetricsIslandDensity = "full" | "compact" | "grid2x2" | "stacked";

/** Estimated base dimensions (at 16px root font size) for each `HudMetricsIsland` density mode. */
export const METRICS_ISLAND_BASE_SIZE: Record<
  MetricsIslandDensity,
  { readonly width: number; readonly height: number }
> = {
  full: { width: 605, height: 36 },
  compact: { width: 435, height: 28 },
  grid2x2: { width: 280, height: 44 },
  stacked: { width: 170, height: 80 },
};

export const formatMarginsText = (
  margins: GridScene["margins"],
  unit: GridScene["format"]["unit"],
  density: MetricsIslandDensity
): string => {
  const mTop = r2(margins.top);
  const mRight = r2(margins.right);
  const mBottom = r2(margins.bottom);
  const mLeft = r2(margins.left);

  if (density === "full") {
    return `${mTop} / ${mRight} / ${mBottom} / ${mLeft} ${unit}`;
  }

  const isUniformPad =
    mTop === mRight && mRight === mBottom && mBottom === mLeft;
  if (isUniformPad) {
    return `${mTop} ${unit} (all)`;
  }

  const isSymmetricPad = mTop === mBottom && mLeft === mRight;
  if (isSymmetricPad) {
    return `${mTop}/${mLeft} ${unit}`;
  }

  return `${mTop}/${mRight}/${mBottom}/${mLeft} ${unit}`;
};

export const formatBaselineCadence = (scene: GridScene): string => {
  if (scene.engineMode === "strict") {
    return "free";
  }
  const { linesPerModule } = scene.baseline;
  return linesPerModule === null ? "snap" : `${linesPerModule} ln/mod`;
};

export const buildIslandClassNames = ({
  density,
  isActive,
  collapsible,
  isExpanded,
  className,
}: {
  density: MetricsIslandDensity;
  isActive: boolean;
  collapsible: boolean;
  isExpanded: boolean;
  className: string;
}): string => {
  const classes = ["floating-island", "island-metrics", "ui-scroll-hidden"];
  if (density !== "full") {
    classes.push(`density-${density}`);
  }
  if (isActive) {
    classes.push("is-active");
  }
  if (collapsible) {
    classes.push("is-collapsible", isExpanded ? "is-expanded" : "is-collapsed");
  }
  if (className) {
    classes.push(className);
  }
  return classes.join(" ");
};
