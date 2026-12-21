/**
 * @license
 * SPDX-License-Identifier: MIT
 */

let supportsDisplayTransition: boolean | undefined;

const canTransitionDisplay = (): boolean => {
  if (supportsDisplayTransition !== undefined) {
    return supportsDisplayTransition;
  }
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    !(
      window.CSS?.supports?.("transition-behavior", "allow-discrete") &&
      document.body
    )
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  const initialDisplay = getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition =
    initialDisplay === "block" && getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
};

export const supportsTopLayerExit = (): boolean =>
  typeof window !== "undefined" &&
  Boolean(window.CSS?.supports?.("overlay", "auto")) &&
  canTransitionDisplay();

export const supportsClosedBy = (): boolean =>
  typeof HTMLDialogElement !== "undefined" &&
  "closedBy" in HTMLDialogElement.prototype;

export const isPointerOutsideDialog = (
  dialog: HTMLDialogElement,
  clientX: number,
  clientY: number
): boolean => {
  const rect = dialog.getBoundingClientRect();
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
};

export const waitForAnimations = (
  element: HTMLElement,
  timeoutMs: number,
  onDone: () => void
): (() => void) | undefined => {
  const animations = element.getAnimations({ subtree: true });
  if (animations.length === 0) {
    onDone();
    return undefined;
  }

  let cancelled = false;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<void>((resolve) => {
    timeoutId = setTimeout(resolve, timeoutMs);
  });

  Promise.race([
    Promise.allSettled(animations.map((animation) => animation.finished)),
    timeoutPromise,
  ]).then(() => {
    if (!cancelled) {
      onDone();
    }
  });

  return () => {
    cancelled = true;
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
  };
};
