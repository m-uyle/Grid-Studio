/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { cx } from "../../../lib";
import "./PairedRow.css";

export interface PairedRowProps extends ComponentPropsWithoutRef<"div"> {
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export const PairedRow = ({
  children,
  className = "",
  ref,
  ...rest
}: PairedRowProps) => (
  <div className={cx("panel-paired-row", className)} ref={ref} {...rest}>
    {children}
  </div>
);
