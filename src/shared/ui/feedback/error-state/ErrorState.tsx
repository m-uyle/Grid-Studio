/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import { AlertIcon } from "../../../icons";
import { hasRenderableNode } from "../../../lib";
import { Button } from "../../controls/button/Button";
import type { FeedbackStateBaseProps } from "../feedback-types";
import "../FeedbackState.css";
import "./ErrorState.css";

const DEFAULT_ERROR_TITLE = "Operation Failed";
const DEFAULT_ERROR_DESCRIPTION =
  "An unexpected error occurred while processing this view.";
const DEFAULT_RETRY_LABEL = "Retry";

/**
 * Props for {@link ErrorState}.
 * Defaults `role` to `"alert"` (overridable via `...rest`).
 * `description` renders inside a `<div>` so callers may pass block or fragment content safely.
 */
export interface ErrorStateProps extends FeedbackStateBaseProps {
  code?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}

/**
 * Shared feedback primitive for recoverable and fatal error states.
 */
export const ErrorState = ({
  action,
  className = "",
  code,
  description = DEFAULT_ERROR_DESCRIPTION,
  headingAs: Heading = "h4",
  icon = <AlertIcon size="lg" />,
  onRetry,
  retryLabel = DEFAULT_RETRY_LABEL,
  role = "alert",
  title = DEFAULT_ERROR_TITLE,
  ...rest
}: ErrorStateProps) => {
  const hasIcon = hasRenderableNode(icon);
  const hasCode = hasRenderableNode(code);
  const hasHeader = hasIcon || hasCode;
  const hasTitle = hasRenderableNode(title);
  const hasDescription = hasRenderableNode(description);
  const hasAction = hasRenderableNode(action);
  const hasActions = Boolean(onRetry) || hasAction;

  const classNames = ["ui-feedback-state", "ui-error-state", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div {...rest} className={classNames} role={role}>
      {hasHeader ? (
        <div className="ui-error-state-header">
          {hasIcon ? (
            <div aria-hidden="true" className="ui-error-state-icon">
              {icon}
            </div>
          ) : null}
          {hasCode ? <span className="ui-error-state-code">{code}</span> : null}
        </div>
      ) : null}
      {hasTitle ? (
        <Heading className="ui-feedback-state-title">{title}</Heading>
      ) : null}
      {hasDescription ? (
        <div className="ui-feedback-state-description">{description}</div>
      ) : null}
      {hasActions ? (
        <div className="ui-error-state-actions">
          {onRetry ? (
            <Button onClick={onRetry} size="md" variant="solid">
              {retryLabel}
            </Button>
          ) : null}
          {hasAction ? action : null}
        </div>
      ) : null}
    </div>
  );
};
