/**
 * @license
 * SPDX-License-Identifier: MIT
 */

const OFFSCREEN_TEXTAREA_STYLE =
  "position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0;pointer-events:none;";

const legacyCopyText = (text: string): boolean => {
  const previousFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const textArea = document.createElement("textarea");

  textArea.value = text;
  textArea.readOnly = true;
  textArea.tabIndex = -1;
  textArea.setAttribute("aria-hidden", "true");
  textArea.style.cssText = OFFSCREEN_TEXTAREA_STYLE;

  try {
    document.body.append(textArea);
    textArea.select();
    textArea.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textArea.remove();
    // Restore focus only if selecting the temporary textarea moved it
    if (previousFocus && document.activeElement !== previousFocus) {
      previousFocus.focus({ preventScroll: true });
    }
  }
};

/**
 * Copy plain text to the system clipboard using the Async Clipboard API,
 * falling back to `document.execCommand("copy")` in non-secure or restricted contexts.
 */
export const copyTextToClipboard = async (text: string): Promise<boolean> => {
  if (
    !text ||
    typeof window === "undefined" ||
    typeof document === "undefined"
  ) {
    return false;
  }

  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand for restricted embed contexts
    }
  }

  return legacyCopyText(text);
};
