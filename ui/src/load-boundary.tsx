import { Component, Fragment, type ReactNode } from "react";
import { plainError } from "./request";
import { Button } from "./ui";

/** A live query that is refused throws while it draws. This says why in a line instead of leaving a blank page. */
export class LoadBoundary extends Component<{ children: ReactNode }, { error: unknown; attempt: number }> {
  override state: { error: unknown; attempt: number } = { error: null, attempt: 0 };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  override render() {
    // A new key on each try makes the page ask again from the start.
    if (this.state.error === null) return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
    return (
      <>
        <p className="problem" role="alert">
          {plainError(this.state.error)}
        </p>
        <Button kind="text" onClick={() => this.setState({ error: null, attempt: this.state.attempt + 1 })}>
          Try again
        </Button>
      </>
    );
  }
}
