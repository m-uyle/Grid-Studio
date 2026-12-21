/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { cx } from "../../../lib";
import "./ControlActionRow.css";

export type ControlActionRowProps = ComponentPropsWithoutRef<"div"> & {
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
};

/**
 * Lays out a primary stretchable control alongside one or more trailing action buttons.
 */
export const ControlActionRow = ({
  children,
  className,
  ref,
  ...rest
}: ControlActionRowProps) => (
  <div className={cx("control-action-row", className)} ref={ref} {...rest}>
    {children}
  </div>
);
