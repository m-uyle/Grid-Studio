/**
 * @license
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { Button } from "../../controls/button/Button";
import { ErrorState } from "../error-state/ErrorState";
import "./ErrorBoundary.css";

const reloadPage = (): void => {
  if (typeof window !== "undefined") {
    window.location.reload();
  }
};

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  code?: string;
  description?: string;
  onError?: (error: Error, info: React.ErrorInfo) => void;
  onRecover?: () => void;
  onReset?: () => void;
  recoverLabel?: string;
  reloadLabel?: string;
  resetLabel?: string;
  title?: string;
}

export interface ErrorBoundaryState {
  errorKey: number;
  errorMessage?: string;
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: undefined,
    errorKey: 0,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, errorMessage: error.message || String(error) };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (this.props.onError) {
      this.props.onError(error, info);
      return;
    }
    console.error("[ErrorBoundary]", {
      name: error.name,
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
      timestamp: new Date().toISOString(),
    });
  }

  private readonly handleRecover = () => {
    this.setState((prev) => ({
      hasError: false,
      errorMessage: undefined,
      errorKey: prev.errorKey + 1,
    }));
    this.props.onRecover?.();
  };

  private readonly handleResetAndRecover = () => {
    this.props.onReset?.();
    this.setState((prev) => ({
      hasError: false,
      errorMessage: undefined,
      errorKey: prev.errorKey + 1,
    }));
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return (
        <React.Fragment key={this.state.errorKey}>
          {this.props.children}
        </React.Fragment>
      );
    }

    const {
      code = "Runtime Error",
      title = "Something went wrong",
      description = "An unexpected rendering error occurred in this view.",
      recoverLabel = "Try Again",
      reloadLabel = "Reload",
      resetLabel = "Reset",
      onReset,
    } = this.props;

    return (
      <div className="ui-error-boundary">
        <div className="ui-error-boundary-card">
          <ErrorState
            action={
              onReset ? (
                <Button
                  onClick={this.handleResetAndRecover}
                  size="md"
                  variant="tonal"
                >
                  {resetLabel}
                </Button>
              ) : (
                <Button onClick={reloadPage} size="md" variant="tonal">
                  {reloadLabel}
                </Button>
              )
            }
            code={code}
            description={
              <>
                {description}
                {this.state.errorMessage ? (
                  <p className="ui-error-boundary-detail">
                    {this.state.errorMessage}
                  </p>
                ) : null}
              </>
            }
            onRetry={this.handleRecover}
            retryLabel={recoverLabel}
            title={title}
          />
        </div>
      </div>
    );
  }
}
