import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let display = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(display) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        display = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'read'} on ${parsed.path})` : ''}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: display };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-5 py-20 bg-[#F6E6D5] text-[#230A1C]">
          <div className="max-w-lg w-full glass-panel rounded-3xl p-8 sm:p-10 text-center space-y-5 border border-[#4D1D38]/15 bg-[#FFF9F2]/85">
            <div className="w-12 h-12 rounded-2xl bg-[#C82B52]/12 border border-[#C82B52]/30 text-[#8C1838] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-editorial text-3xl font-semibold text-[#230A1C]">
                Something Went Wrong
              </h1>
              <p className="text-sm text-[#3E172D]/80 leading-relaxed break-words">
                {this.state.message}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[44px] px-5 py-2.5 rounded-xl glass-btn-primary text-xs uppercase tracking-[0.1em] inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl glass-btn-secondary text-xs uppercase tracking-[0.1em]"
              >
                Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
