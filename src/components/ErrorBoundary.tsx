import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const CHUNK_RELOAD_KEY = 'card_atelier_chunk_reload_at';

function isChunkLoadError(error: Error): boolean {
  const msg = error.message || '';
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('Loading chunk') ||
    error.name === 'ChunkLoadError'
  );
}

/**
 * React ErrorBoundary catching unexpected runtime, module-load, or Firestore errors
 * without crashing the entire studio UI.
 */
export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    if (!isChunkLoadError(error)) return;
    try {
      const lastReload = Number(
        window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0',
      );
      if (Date.now() - lastReload > 10_000) {
        window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }

  private handleReturnToStudio = () => {
    if (window.location.pathname !== '/studio') {
      window.history.replaceState(null, '', '/studio');
    }
    this.setState({hasError: false, message: ''});
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E6EA] rounded-2xl p-6 flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-[#171A1D]">
              Unable to complete request
            </h2>
            <p className="text-xs text-[#5A626A] leading-relaxed break-words">
              {this.state.message}
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleReturnToStudio}
                className="px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
              >
                Return to Studio
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
