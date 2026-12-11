"use client";

import { Component } from "react";
import type { ReactNode } from "react";

type BoundaryProps = {
  children: ReactNode;
  /** Shown in place of the 3D view after a failure. */
  fallback?: ReactNode;
  onError?: (error: Error) => void;
};

/**
 * Catches a 3D view that fails (missing file, damaged file, no 3D graphics
 * on the device) so the rest of the page keeps working and can say what
 * went wrong.
 *
 * This file does not import three.js, so a page can use it around a lazily
 * loaded 3D view. To try again after a failure, give it a new `key`.
 */
export class ModelErrorBoundary extends Component<
  BoundaryProps,
  { error: Error | null }
> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    this.props.onError?.(error);
  }

  render() {
    if (this.state.error) {
      return this.props.fallback === undefined ? (
        <div className="text-muted flex h-full items-center justify-center p-6 text-center text-sm">
          The 3D model could not be loaded.
        </div>
      ) : (
        this.props.fallback
      );
    }
    return this.props.children;
  }
}
