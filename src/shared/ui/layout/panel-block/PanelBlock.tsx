/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  type Ref,
  useId,
} from "react";
import { cx, hasRenderableNode } from "../../../lib/react";
import "./PanelBlock.css";

type PanelHeadingLevel = 2 | 3 | 4;

type PanelSectionProps = Omit<ComponentPropsWithoutRef<"section">, "title">;

export interface PanelBlockProps extends PanelSectionProps {
  /** Optional controls rendered on the right side of the panel header. */
  actions?: ReactNode;
  children?: ReactNode;
  /** Semantic heading level for `title` (defaults to `2`). */
  headingLevel?: PanelHeadingLevel;
  ref?: Ref<HTMLElement>;
  /** Optional heading content; omitting both `title` and `actions` hides the header. */
  title?: ReactNode;
}

export const PanelBlock = ({
  actions,
  children,
  className,
  headingLevel = 2,
  ref,
  title,
  ...rest
}: PanelBlockProps) => {
  const headingId = useId();
  const HeadingTag = `h${headingLevel}` as const;
  const rootClassName = cx("panel-block", className);
  const hasTitle = hasRenderableNode(title);
  const hasActions = hasRenderableNode(actions);
  const hasBody = hasRenderableNode(children);
  const hasHeading = hasTitle || hasActions;
  const hasExternalLabel = Boolean(
    rest["aria-label"] || rest["aria-labelledby"]
  );
  const labelledBy = hasTitle && !hasExternalLabel ? headingId : undefined;

  return (
    <section
      aria-labelledby={labelledBy}
      className={rootClassName}
      ref={ref}
      {...rest}
    >
      {hasHeading ? (
        <div className="panel-heading">
          {hasTitle ? (
            <HeadingTag className="panel-heading-label" id={labelledBy}>
              {title}
            </HeadingTag>
          ) : null}
          {hasActions ? (
            <div className="panel-heading-actions">{actions}</div>
          ) : null}
        </div>
      ) : null}

      {hasBody ? <div className="panel-body">{children}</div> : null}
    </section>
  );
};
