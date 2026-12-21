/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import type { ComponentPropsWithoutRef, ReactNode } from "react";

/**
 * Allowed semantic heading elements (or paragraph fallback) for feedback states.
 */
type FeedbackHeadingLevel = "h2" | "h3" | "h4" | "h5" | "h6" | "p";

type FeedbackDivProps = Omit<ComponentPropsWithoutRef<"div">, "title">;

/**
 * Shared base props for feedback state primitives (`EmptyState`, `ErrorState`).
 */
export interface FeedbackStateBaseProps extends FeedbackDivProps {
  action?: ReactNode;
  description?: ReactNode;
  headingAs?: FeedbackHeadingLevel;
  icon?: ReactNode;
  title?: ReactNode;
}
