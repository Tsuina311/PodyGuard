import { Component, type ReactNode } from 'react';

/** A failed optional game chunk must never take down the wake screen or its exit button. */
export class QuizBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
