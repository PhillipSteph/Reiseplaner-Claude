import { Component, type ReactNode } from "react";
import { Button } from "./ui";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-lg font-semibold">Da ist etwas schiefgelaufen.</p>
        <Button onClick={() => location.reload()}>Neu laden</Button>
      </div>
    );
  }
}
