/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import { hasRenderableNode } from "../../../lib";
import type { FeedbackStateBaseProps } from "../feedback-types";
import "../FeedbackState.css";
import "./EmptyState.css";

export interface EmptyStateProps extends FeedbackStateBaseProps {
  title: ReactNode;
}

export const EmptyState = ({
  action,
  className = "",
  description,
  headingAs: Heading = "h4",
  icon,
  title,
  ...rest
}: EmptyStateProps) => {
  const classNames = ["ui-feedback-state", "ui-empty-state", className]
    .filter(Boolean)
    .join(" ");

  return (
    <div {...rest} className={classNames}>
      {hasRenderableNode(icon) ? (
        <div aria-hidden="true" className="ui-empty-state-icon">
          {icon}
        </div>
      ) : null}
      {hasRenderableNode(title) ? (
        <Heading className="ui-feedback-state-title">{title}</Heading>
      ) : null}
      {hasRenderableNode(description) ? (
        <div className="ui-feedback-state-description">{description}</div>
      ) : null}
      {hasRenderableNode(action) ? (
        <div className="ui-empty-state-action">{action}</div>
      ) : null}
    </div>
  );
};
