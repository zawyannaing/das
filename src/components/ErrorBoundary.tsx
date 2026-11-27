import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  detail: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    detail: null,
  };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    let detail: string | null = null;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
        detail = `${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'database'}`;
      }
    } catch {
      // Standard error string
    }
    return { hasError: true, message, detail };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-3 text-rose-700">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <div>
              <h2 className="font-display font-bold text-base text-slate-900">
                Smart Ledger Ops — Sync Notice
              </h2>
              {this.state.detail && (
                <p className="text-[11px] font-mono text-slate-500">{this.state.detail}</p>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed bg-rose-50/60 border border-rose-200 rounded-lg p-3">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '', detail: null })}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload Workspace</span>
          </button>
        </div>
      </div>
    );
  }
}
