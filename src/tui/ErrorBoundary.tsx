/**
 * Error boundary component for catching React errors and logging them
 */

import React, { Component, type ReactNode } from "react";
import { Box, Text } from "ink";
import { logger } from "../utils/logger.js";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
  errorInfo?: React.ErrorInfo;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    logger.error(
      "ui",
      "React error boundary caught error",
      {
        error: error.message,
        stack: error.stack,
      },
      error
    );

    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error(
      "ui",
      "React component error details",
      {
        error: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack,
      },
      error
    );

    this.setState({
      hasError: true,
      error,
      errorInfo,
    });
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Box flexDirection="column" padding={1}>
          <Text color="red" bold>
            ⚠️ An error occurred in the application
          </Text>
          <Text color="red">
            {this.state.error?.message ?? "Unknown error"}
          </Text>
          <Text color="gray" dimColor>
            Check the debug logs for more details
          </Text>
          <Text color="gray" dimColor>
            Press Escape to exit
          </Text>
        </Box>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
