import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ClipSplit Pro runtime error:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  private handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0B0F1A] p-6 text-[#E8ECF8]">
          <div className="w-full max-w-md rounded-2xl border border-[#262E48] bg-[#121829] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-bold">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#8B94B3]">
              Your project is auto-saved in this browser. Try recovering or reload ClipSplit Pro.
            </p>
            {this.state.errorMessage && (
              <div className="mt-4 rounded-xl border border-[#262E48] bg-[#0B0F1A] px-3 py-2 text-xs font-mono text-red-300 break-words">
                {this.state.errorMessage}
              </div>
            )}
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={this.handleRecover}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#262E48] bg-[#1A2138] px-4 text-sm font-semibold hover:border-[#7C5CFF]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C5CFF] to-[#3B82F6] px-4 text-sm font-bold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
