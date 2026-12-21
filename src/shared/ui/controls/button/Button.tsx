/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ComponentPropsWithoutRef, ReactNode, Ref } from "react";
import { hasRenderableNode } from "../../../lib";
import "./Button.css";

export type ButtonVariant =
  | "tonal"
  | "solid"
  | "ghost"
  | "ghost-danger"
  | "danger";
type ButtonSize = "md" | "sm" | "xs";

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  active?: boolean;
  "data-tooltip"?: string;
  icon?: ReactNode;
  iconOnly?: boolean;
  isNested?: boolean;
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
  size?: ButtonSize;
  variant?: ButtonVariant;
}

export const Button = ({
  active = false,
  variant = "tonal",
  size = "md",
  icon,
  isNested = false,
  iconOnly,
  loading = false,
  disabled = false,
  children,
  className = "",
  type = "button",
  title,
  "data-tooltip": dataTooltip,
  ref,
  ...rest
}: ButtonProps) => {
  const hasIcon = hasRenderableNode(icon);
  const hasVisibleText = hasRenderableNode(children);
  const isActuallyIconOnly = iconOnly ?? (hasIcon && !hasVisibleText);
  const tooltipText = title ?? dataTooltip;
  const resolvedAriaLabel =
    rest["aria-label"] ?? (hasVisibleText ? undefined : tooltipText);

  const classNames = [
    "ui-btn",
    `variant-${variant}`,
    `size-${size}`,
    active ? "is-active" : "",
    isActuallyIconOnly ? "icon-only" : "",
    isNested ? "is-nested" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      {...rest}
      aria-busy={loading || undefined}
      aria-label={resolvedAriaLabel}
      className={classNames}
      data-tooltip={dataTooltip}
      disabled={disabled || loading}
      ref={ref}
      title={dataTooltip ? undefined : title}
      type={type}
    >
      {hasIcon ? (
        <span
          aria-hidden={isActuallyIconOnly || undefined}
          className="ui-icon-slot ui-btn-icon"
        >
          {icon}
        </span>
      ) : null}
      {hasVisibleText ? <span className="ui-btn-label">{children}</span> : null}
    </button>
  );
};
