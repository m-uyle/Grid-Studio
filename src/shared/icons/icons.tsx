/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Grid2X2,
  Link,
  Lock,
  type LucideIcon,
  LucideImage,
  type LucideProps,
  Menu,
  Plus,
  RotateCcw,
  Unlink,
  Upload,
  X,
} from "lucide-react";
import type React from "react";
import "./Icon.css";

const DEFAULT_ROOT_FONT_SIZE_PX = 16;
const DEFAULT_STROKE_WIDTH = 2;
const LARGE_ICON_STROKE_WIDTH = 1.85;
const NUMERIC_LITERAL_RE = /^\d+(?:\.\d+)?$/u;

const ICON_SIZE_TOKENS = {
  xs: "0.75rem",
  sm: "0.875rem",
  md: "1rem",
  lg: "1.25rem",
} as const;

const OPTICAL_STROKE_STOPS: ReadonlyArray<{
  maxPx: number;
  strokeWidth: number;
}> = [
  { maxPx: 12.5, strokeWidth: 2.5 },
  { maxPx: 14.5, strokeWidth: 2.25 },
  { maxPx: 16.5, strokeWidth: 2 },
];

type IconSizeToken = keyof typeof ICON_SIZE_TOKENS;
type IconSize = IconSizeToken | number | (string & {});

interface IconProps extends Omit<LucideProps, "size"> {
  className?: string;
  size?: IconSize;
  strokeWidth?: number;
}

const isIconSizeToken = (size: IconSize): size is IconSizeToken =>
  typeof size === "string" && Object.hasOwn(ICON_SIZE_TOKENS, size);

const resolveIconSize = (size: IconSize): number | string =>
  isIconSizeToken(size) ? ICON_SIZE_TOKENS[size] : size;

const parseSizeToPx = (resolvedSize: number | string): number | null => {
  if (typeof resolvedSize === "number") {
    return Number.isFinite(resolvedSize) && resolvedSize > 0
      ? resolvedSize
      : null;
  }

  const trimmed = resolvedSize.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.endsWith("rem") || trimmed.endsWith("em")) {
    const value = Number.parseFloat(trimmed);
    return Number.isFinite(value) && value > 0
      ? value * DEFAULT_ROOT_FONT_SIZE_PX
      : null;
  }

  if (trimmed.endsWith("px") || NUMERIC_LITERAL_RE.test(trimmed)) {
    const value = Number.parseFloat(trimmed);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  return null;
};

/* Calibrated for smooth ~1.35-1.5px rendered strokes (matching Chrome / Material UI icons on 1x-2x displays) */
const getOpticalStrokeWidth = (size: IconSize): number => {
  const px = parseSizeToPx(resolveIconSize(size));
  if (px === null) {
    return DEFAULT_STROKE_WIDTH;
  }

  for (const stop of OPTICAL_STROKE_STOPS) {
    if (px <= stop.maxPx) {
      return stop.strokeWidth;
    }
  }

  return LARGE_ICON_STROKE_WIDTH;
};

const createIcon = (
  Icon: LucideIcon,
  displayName: string,
  defaultSize: IconSize = "md"
): React.FC<IconProps> => {
  const Wrapped: React.FC<IconProps> = ({
    size = defaultSize,
    strokeWidth,
    className,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    ...props
  }) => {
    const resolvedSize = resolveIconSize(size);
    const resolvedStrokeWidth =
      strokeWidth ?? getOpticalStrokeWidth(resolvedSize);
    const mergedClassName = className ? `ui-icon ${className}` : "ui-icon";
    const isDecorative = !(ariaLabel || ariaLabelledBy);

    return (
      <Icon
        aria-hidden={isDecorative ? true : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={mergedClassName}
        size={resolvedSize}
        strokeWidth={resolvedStrokeWidth}
        {...props}
      />
    );
  };

  Wrapped.displayName = displayName;
  return Wrapped;
};

export const AlertIcon = createIcon(AlertTriangle, "AlertIcon");
export const FlipIcon = createIcon(ArrowLeftRight, "FlipIcon");
export const ActualValueIcon = createIcon(ArrowRight, "ActualValueIcon", "xs");
export const CheckIcon = createIcon(Check, "CheckIcon");
export const ChevronDownIcon = createIcon(ChevronDown, "ChevronDownIcon");
export const ChevronRightIcon = createIcon(ChevronRight, "ChevronRightIcon");
export const TemplateIcon = createIcon(Grid2X2, "TemplateIcon");
export const ImageIcon = createIcon(LucideImage, "ImageIcon");
export const UploadIcon = createIcon(Upload, "UploadIcon");
export const LinkIcon = createIcon(Link, "LinkIcon");
export const LockIcon = createIcon(Lock, "LockIcon");
export const MenuIcon = createIcon(Menu, "MenuIcon");
export const PlusIcon = createIcon(Plus, "PlusIcon");
export const ResetIcon = createIcon(RotateCcw, "ResetIcon");
export const UnlinkIcon = createIcon(Unlink, "UnlinkIcon");
export const CloseIcon = createIcon(X, "CloseIcon");
