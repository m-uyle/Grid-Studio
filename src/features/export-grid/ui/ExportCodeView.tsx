/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { RefObject } from "react";
import { useId } from "react";

interface ExportCodeViewProps {
  ariaLabel: string;
  code: string;
  codeRef?: RefObject<HTMLPreElement | null>;
  id?: string;
}

/** Accessible read-only code preview box with literal monospace rendering and keyboard scrollability. */
export const ExportCodeView = ({
  ariaLabel,
  code,
  codeRef,
  id,
}: ExportCodeViewProps) => {
  const generatedId = useId();

  return (
    <section aria-label={ariaLabel} className="export-code-region">
      <pre
        className="export-code-box"
        id={id ?? generatedId}
        ref={codeRef}
        tabIndex={-1}
      >
        <code>{code}</code>
      </pre>
    </section>
  );
};
