/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ComponentPropsWithoutRef, Ref } from "react";
import { LinkIcon, UnlinkIcon } from "../../../icons";
import "./AxisLinkToggle.css";

type NativeButtonProps = Omit<
  ComponentPropsWithoutRef<"button">,
  "aria-label" | "aria-pressed" | "children" | "onClick" | "type"
>;

export interface AxisLinkToggleProps extends NativeButtonProps {
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  linked: boolean;
  onClick: () => void;
  ref?: Ref<HTMLButtonElement>;
  tooltip?: string;
}

/** Shared icon toggle button for linking paired axis values (e.g. gutters or margins). */
export const AxisLinkToggle = ({
  ariaLabel,
  className,
  disabled = false,
  linked,
  onClick,
  ref,
  tooltip,
  ...rest
}: AxisLinkToggleProps) => {
  const isLinked = !disabled && linked;
  const classes = [
    "axis-link-toggle",
    isLinked ? "is-linked" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const handleClick = () => {
    if (disabled) {
      return;
    }
    onClick();
  };

  return (
    <button
      {...rest}
      aria-disabled={disabled || undefined}
      aria-label={ariaLabel}
      aria-pressed={isLinked}
      className={classes}
      data-tooltip={tooltip}
      onClick={handleClick}
      ref={ref}
      type="button"
    >
      {isLinked ? <LinkIcon size="sm" /> : <UnlinkIcon size="sm" />}
    </button>
  );
};
