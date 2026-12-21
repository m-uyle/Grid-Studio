/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ComponentPropsWithoutRef, CSSProperties, Ref } from "react";
import "./Skeleton.css";

type SkeletonVariant = "rect" | "circle" | "text";

type SkeletonStyle = CSSProperties & {
  "--skeleton-h"?: string;
  "--skeleton-radius"?: string;
  "--skeleton-w"?: string;
};

const toCssSize = (value: number | string): string =>
  typeof value === "number" ? `${value}px` : value;

const buildSkeletonStyle = (
  style: CSSProperties | undefined,
  width: number | string | undefined,
  height: number | string | undefined,
  radius: number | string | undefined
): SkeletonStyle | undefined => {
  const customVars: SkeletonStyle = {};
  let hasCustomVars = false;

  if (width !== undefined) {
    customVars["--skeleton-w"] = toCssSize(width);
    hasCustomVars = true;
  }
  if (height !== undefined) {
    customVars["--skeleton-h"] = toCssSize(height);
    hasCustomVars = true;
  }
  if (radius !== undefined) {
    customVars["--skeleton-radius"] = toCssSize(radius);
    hasCustomVars = true;
  }

  if (!(style || hasCustomVars)) {
    return undefined;
  }

  return {
    ...style,
    ...customVars,
  };
};

/**
 * Props for {@link Skeleton}.
 * Renders a decorative (`aria-hidden="true"`) loading placeholder;
 * pair with `aria-busy="true"` on the loading container and an external `role="status"` live region.
 */
export interface SkeletonProps extends ComponentPropsWithoutRef<"div"> {
  height?: number | string;
  lines?: number;
  radius?: number | string;
  ref?: Ref<HTMLDivElement>;
  variant?: SkeletonVariant;
  width?: number | string;
}

const resolveLineCount = (
  variant: SkeletonVariant,
  lines: number | undefined
): number => {
  if (variant !== "text" || lines === undefined || !Number.isFinite(lines)) {
    return 1;
  }
  return Math.max(1, Math.floor(lines));
};

/**
 * Shared feedback primitive for reserving layout space during async loading.
 */
export const Skeleton = ({
  "aria-hidden": ariaHidden = true,
  className = "",
  height,
  lines,
  radius,
  ref,
  style,
  variant = "rect",
  width,
  ...rest
}: SkeletonProps) => {
  const mergedStyle = buildSkeletonStyle(style, width, height, radius);
  const lineCount = resolveLineCount(variant, lines);

  if (lineCount > 1) {
    const groupClassNames = ["ui-skeleton-group", className]
      .filter(Boolean)
      .join(" ");
    const lineSlots = Array.from(
      { length: lineCount },
      (_, offset) => `line-${offset + 1}`
    );

    return (
      <div
        {...rest}
        aria-hidden={ariaHidden}
        className={groupClassNames}
        ref={ref}
        style={mergedStyle}
      >
        {lineSlots.map((slotKey, offset) => (
          <div
            className="ui-skeleton"
            data-line={offset === lineCount - 1 ? "last" : undefined}
            data-variant="text"
            key={slotKey}
          />
        ))}
      </div>
    );
  }

  const classNames = ["ui-skeleton", className].filter(Boolean).join(" ");

  return (
    <div
      {...rest}
      aria-hidden={ariaHidden}
      className={classNames}
      data-variant={variant}
      ref={ref}
      style={mergedStyle}
    />
  );
};
