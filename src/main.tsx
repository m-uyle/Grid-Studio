/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import { type ErrorInfo, StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Must precede component imports so @layer order is established before any feature/widget CSS.
import "./app/styles/index.css";
import { gridStore } from "@/entities/grid";
import { registerAppServiceWorker } from "@/shared/lib";
import { ErrorBoundary } from "@/shared/ui";
import { App } from "./app/app";

const ROOT_ELEMENT_SELECTOR = "#root";

const ROOT_ERROR_BOUNDARY_PROPS = {
  description:
    "An unexpected error interrupted the application. You can reset the workspace or try again to recover.",
  recoverLabel: "Try Again",
  resetLabel: "Reset Workspace",
  title: "Grid Studio encountered an error",
} as const;

const createRootErrorHandler =
  (kind: "UncaughtError" | "RecoverableError") =>
  (error: unknown, errorInfo: ErrorInfo): void => {
    console.error("[Root]", {
      kind,
      error,
      componentStack: errorInfo.componentStack,
      timestamp: new Date().toISOString(),
    });
  };

const handleUncaughtError = createRootErrorHandler("UncaughtError");
const handleRecoverableError = createRootErrorHandler("RecoverableError");

const handleRootReset = (): void => {
  gridStore.reset();
};

registerAppServiceWorker();

const rootElement = document.querySelector(ROOT_ELEMENT_SELECTOR);
if (!rootElement) {
  throw new Error(`Root element ${ROOT_ELEMENT_SELECTOR} not found`);
}

createRoot(rootElement, {
  onRecoverableError: handleRecoverableError,
  onUncaughtError: handleUncaughtError,
}).render(
  <StrictMode>
    <ErrorBoundary
      description={ROOT_ERROR_BOUNDARY_PROPS.description}
      onReset={handleRootReset}
      recoverLabel={ROOT_ERROR_BOUNDARY_PROPS.recoverLabel}
      resetLabel={ROOT_ERROR_BOUNDARY_PROPS.resetLabel}
      title={ROOT_ERROR_BOUNDARY_PROPS.title}
    >
      <App />
    </ErrorBoundary>
  </StrictMode>
);
