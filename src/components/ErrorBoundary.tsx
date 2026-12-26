import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full flex items-center justify-center bg-[#0A1D2E] text-slate-100 p-6">
          <div className="max-w-md w-full rounded-2xl bg-white text-slate-900 p-6 shadow-2xl space-y-3">
            <h1 className="font-display text-lg font-semibold">Portfolio view couldn&apos;t load</h1>
            <p className="text-sm text-slate-600">
              {this.state.message}
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Reload page
              </button>
              <a
                href="./assets/aistudio/Boyega_Resume_cb62e6a9.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
              >
                Open CV (PDF)
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
