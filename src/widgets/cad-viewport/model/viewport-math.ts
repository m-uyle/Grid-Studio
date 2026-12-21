/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const MIN_ZOOM_SCALE = 0.05;
const MAX_ZOOM_SCALE = 32;

const FIT_SNAP_MIN_SCALE = 0.98;
const FIT_SNAP_MAX_SCALE = 1.05;
const STEP_SNAP_EPSILON = 0.008;
const MIN_AVAILABLE_EXTENT_PX = 10;

const MOBILE_PAD_X_PX = 16;
const DESKTOP_PAD_X_PX = 48;
const MOBILE_PAD_Y_PX = 24;
const DESKTOP_PAD_Y_PX = 36;

const FALLBACK_PAGE_HEIGHT_PX = 800;
const WHEEL_LINE_HEIGHT_PX = 16;
const WHEEL_DELTA_CLAMP_PX = 120;
const TRACKPAD_PINCH_DELTA_THRESHOLD = 40;
const TRACKPAD_PINCH_SENSITIVITY = 0.0045;
const MOUSE_WHEEL_SENSITIVITY = 0.0012;

export interface ViewTransform {
  scale: number;
  tx: number;
  ty: number;
}

export interface WheelDeltaInput {
  deltaMode: number;
  deltaX: number;
  deltaY: number;
}

export interface FitTransformParams {
  boxHeight: number;
  boxWidth: number;
  contentHeight: number;
  contentWidth: number;
  extraPadBottom: number;
  isMobile: boolean;
  topClearance: number;
  uiScale: number;
}

/**
 * Clamps a zoom scale factor within `[MIN_ZOOM_SCALE, MAX_ZOOM_SCALE]`.
 */
export const clampScale = (scale: number): number =>
  Math.min(MAX_ZOOM_SCALE, Math.max(MIN_ZOOM_SCALE, scale));

/**
 * Creates a `ViewTransform`, snapping translations to integer pixels at `scale === 1`.
 */
export const createViewTransform = (
  scale: number,
  rawTx: number,
  rawTy: number
): ViewTransform => ({
  scale,
  tx: scale === 1 ? Math.round(rawTx) : rawTx,
  ty: scale === 1 ? Math.round(rawTy) : rawTy,
});

/**
 * Computes a new `ViewTransform` after scaling around `(anchorX, anchorY)`,
 * optionally accounting for an anchor translation from `(prevAnchorX, prevAnchorY)`.
 */
export const zoomAroundAnchor = (
  current: ViewTransform,
  nextScale: number,
  anchorX: number,
  anchorY: number,
  prevAnchorX = anchorX,
  prevAnchorY = anchorY
): ViewTransform => {
  const ratio = nextScale / current.scale;
  const rawTx = anchorX - (prevAnchorX - current.tx) * ratio;
  const rawTy = anchorY - (prevAnchorY - current.ty) * ratio;
  return createViewTransform(nextScale, rawTx, rawTy);
};

/**
 * Snaps a stepped zoom scale to `1` when it lands within `STEP_SNAP_EPSILON`.
 */
export const snapSteppedScale = (
  prevScale: number,
  multiplier: number
): number => {
  const nextScale = clampScale(prevScale * multiplier);
  if (prevScale !== 1 && Math.abs(nextScale - 1) < STEP_SNAP_EPSILON) {
    return 1;
  }
  return nextScale;
};

/**
 * Normalizes `WheelEvent` deltas across pixel, line, and page modes.
 */
export const normalizeWheelDelta = (
  event: WheelDeltaInput,
  clientHeight: number
): { dx: number; dy: number } => {
  const pageH = clientHeight > 0 ? clientHeight : FALLBACK_PAGE_HEIGHT_PX;
  let modeScale = 1;
  if (event.deltaMode === 1) {
    modeScale = WHEEL_LINE_HEIGHT_PX;
  } else if (event.deltaMode === 2) {
    modeScale = pageH;
  }
  return {
    dx: event.deltaX * modeScale,
    dy: event.deltaY * modeScale,
  };
};

/**
 * Computes the exponential zoom multiplier from normalized vertical wheel delta.
 */
export const computeWheelZoomFactor = (
  rawDy: number,
  isModifierZoom: boolean
): number => {
  const clampedDy = Math.max(
    -WHEEL_DELTA_CLAMP_PX,
    Math.min(WHEEL_DELTA_CLAMP_PX, rawDy)
  );
  // Trackpad pinch sends small ctrlKey deltas (~2-15px); mouse wheel sends ~100px notches
  const isTrackpadPinch =
    isModifierZoom && Math.abs(rawDy) < TRACKPAD_PINCH_DELTA_THRESHOLD;
  const sensitivity = isTrackpadPinch
    ? TRACKPAD_PINCH_SENSITIVITY
    : MOUSE_WHEEL_SENSITIVITY;
  return Math.exp(-clampedDy * sensitivity);
};

/**
 * Computes the centered fit-to-screen `ViewTransform`, or `null` when dimensions are invalid.
 */
export const computeFitTransform = ({
  boxWidth,
  boxHeight,
  contentWidth,
  contentHeight,
  uiScale,
  isMobile,
  extraPadBottom,
  topClearance,
}: FitTransformParams): ViewTransform | null => {
  if (
    boxWidth <= 0 ||
    boxHeight <= 0 ||
    contentWidth <= 0 ||
    contentHeight <= 0
  ) {
    return null;
  }

  const basePadX = isMobile ? MOBILE_PAD_X_PX : DESKTOP_PAD_X_PX;
  const basePadY = isMobile ? MOBILE_PAD_Y_PX : DESKTOP_PAD_Y_PX;
  const padX = Math.round(basePadX * uiScale);
  const padTop = Math.max(Math.round(basePadY * uiScale), topClearance);
  const padBottom = Math.round((basePadY + extraPadBottom) * uiScale);

  const availW = Math.max(MIN_AVAILABLE_EXTENT_PX, boxWidth - padX * 2);
  const availH = Math.max(
    MIN_AVAILABLE_EXTENT_PX,
    boxHeight - padTop - padBottom
  );

  let scale = Math.min(availW / contentWidth, availH / contentHeight);
  if (!Number.isFinite(scale) || scale <= 0) {
    scale = 1;
  } else if (scale >= FIT_SNAP_MIN_SCALE && scale <= FIT_SNAP_MAX_SCALE) {
    scale = 1;
  }
  scale = clampScale(scale);

  return {
    scale,
    tx: Math.round((boxWidth - contentWidth * scale) / 2),
    ty: Math.round(padTop + (availH - contentHeight * scale) / 2),
  };
};
