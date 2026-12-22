import { Component, type ErrorInfo, type ReactNode } from "react";

/** Keeps a crash on one screen from leaving the whole app blank. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Nook screen error:", error, info.componentStack); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="px-5 pb-28 pt-16 text-center">
      <h1 className="text-2xl font-semibold">This screen couldn't be shown</h1>
      <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">Your data is safe. Reload to try again.</p>
      <button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-emerald-700">Reload</button>
    </main>;
  }
}
