/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type {
  ComponentPropsWithoutRef,
  MouseEvent,
  ReactNode,
  Ref,
} from "react";
import { cx, hasRenderableNode } from "../../../lib";
import "./PanelHeadingToggle.css";

type NativeButtonProps = Omit<ComponentPropsWithoutRef<"button">, "children">;

export interface PanelHeadingToggleProps extends NativeButtonProps {
  /** Whether the toggle state is active; drives `aria-pressed` unless overridden. */
  active?: boolean;
  /** Optional custom tooltip text rendered by the app's tooltip layer. */
  "data-tooltip"?: string;
  /** Primary heading text or node inside the toggle button. */
  label: ReactNode;
  /** Ref forwarded to the underlying `<button>` element. */
  ref?: Ref<HTMLButtonElement>;
  /** Optional secondary status text or node shown after `label`. */
  status?: ReactNode;
  /** Marks `status` as `aria-hidden` when it visually mirrors `aria-pressed`. */
  statusDecorative?: boolean;
}

/** Interactive toggle button intended for panel headings inside `PanelBlock`. */
export const PanelHeadingToggle = ({
  active = false,
  className,
  "data-tooltip": dataTooltip,
  label,
  onClick,
  ref,
  status,
  statusDecorative = false,
  title,
  type = "button",
  ...rest
}: PanelHeadingToggleProps) => {
  const hasStatus = hasRenderableNode(status);
  const ariaDisabled = rest["aria-disabled"];
  const isDisabled = Boolean(
    rest.disabled || ariaDisabled === true || ariaDisabled === "true"
  );

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <button
      aria-pressed={rest["aria-pressed"] ?? (isDisabled ? false : active)}
      className={cx(
        "panel-heading-toggle",
        !isDisabled && active ? "is-active" : "",
        className
      )}
      data-tooltip={dataTooltip}
      onClick={handleClick}
      ref={ref}
      title={dataTooltip ? undefined : title}
      type={type}
      {...rest}
    >
      <span>{label}</span>
      {hasStatus ? (
        <span
          aria-hidden={statusDecorative || undefined}
          className="panel-heading-status"
        >
          {status}
        </span>
      ) : null}
    </button>
  );
};
